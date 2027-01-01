import { isIP } from "node:net";
import type { Kysely } from "kysely";
import type { Database, JsonObject } from "@honingbee/database";
import type { OrganizationAuthorizer, TenantActor } from "../authorization";
import { resolveOrganizationPlan } from "../billing/service";
import { formatCsvRow } from "../csv";
import { ForbiddenError, NotFoundError } from "../errors";
import { linkEventToInvestigation } from "../investigations/service";
import {
  emitPlatformEvent,
  noopPlatformEventSink,
  type PlatformEventSink,
} from "../platform-events";
import type { ProviderRegistry } from "../providers/registry";
import type { DetectionProvider, NormalizedSecurityEvent } from "../providers/types";

export type EventIngestionStatus =
  | "ingested"
  | "duplicate"
  | "ignored_unknown_account"
  | "ignored_unknown_credential";

export interface EventIngestionResult {
  status: EventIngestionStatus;
  eventId?: string;
}

/**
 * Turns provider events into normalized, idempotent customer security events.
 * Idempotency relies on the (provider_account_id, provider_event_id) unique
 * constraint so SQS/EventBridge redelivery does not create duplicate activity.
 */
export class EventIngestionService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly providerRegistry: ProviderRegistry,
    private readonly platformEvents: PlatformEventSink = noopPlatformEventSink,
  ) {}

  async ingestRaw(providerCode: string, rawEvent: unknown): Promise<EventIngestionResult[]> {
    const provider = this.providerRegistry.getDetectionProvider(providerCode);
    const normalizedEvents = await provider.normalizeEvent(rawEvent);
    const results: EventIngestionResult[] = [];
    for (const event of normalizedEvents) {
      results.push(await this.ingestNormalized(provider, event));
    }
    return results;
  }

  private async ingestNormalized(
    provider: DetectionProvider,
    event: NormalizedSecurityEvent,
  ): Promise<EventIngestionResult> {
    const providerAccount = await this.db
      .selectFrom("provider_accounts")
      .innerJoin("providers", "providers.id", "provider_accounts.provider_id")
      .select(["provider_accounts.id as provider_account_id"])
      .where("providers.code", "=", event.providerCode)
      .where("provider_accounts.external_id", "=", event.providerAccountExternalId)
      .executeTakeFirst();
    if (!providerAccount) {
      return { status: "ignored_unknown_account" };
    }

    const identifiers = await provider.resolveCredential(event);
    let match:
      | {
          credential_id: string;
          organization_id: string;
          honeytoken_id: string;
          honeytoken_name: string;
        }
      | undefined;
    for (const identifier of identifiers) {
      const row = await this.db
        .selectFrom("detection_identifiers")
        .innerJoin("credentials", "credentials.id", "detection_identifiers.credential_id")
        .innerJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
        .select([
          "detection_identifiers.credential_id",
          "credentials.organization_id",
          "credentials.honeytoken_id",
          "honeytokens.name as honeytoken_name",
        ])
        .where(
          "detection_identifiers.provider_account_id",
          "=",
          providerAccount.provider_account_id,
        )
        .where("detection_identifiers.identifier_type", "=", identifier.type)
        .where("detection_identifiers.identifier_value", "=", identifier.value)
        .executeTakeFirst();
      if (row) {
        match = row;
        break;
      }
    }
    if (!match) {
      return { status: "ignored_unknown_credential" };
    }

    const sourceIp = normalizeIp(event.sourceIp);
    const inserted = await this.db.transaction().execute(async (trx) => {
      // Lock the credential before inserting the event (which takes a KEY SHARE
      // FK lock) so concurrent ingestion cannot deadlock on a lock upgrade and
      // investigation grouping is serialized per credential.
      await trx
        .selectFrom("credentials")
        .select("id")
        .where("id", "=", match.credential_id)
        .where("organization_id", "=", match.organization_id)
        .forUpdate()
        .executeTakeFirst();
      const row = await trx
        .insertInto("events")
        .values({
          organization_id: match.organization_id,
          provider_account_id: providerAccount.provider_account_id,
          credential_id: match.credential_id,
          provider_event_id: event.providerEventId,
          event_type: event.eventType,
          service: event.service,
          operation: event.operation,
          source_ip: sourceIp,
          user_agent: event.userAgent,
          region: event.region,
          occurred_at: event.occurredAt,
          outcome: event.outcome,
          event_data: event.eventData as JsonObject,
          raw_event: normalizeRawEvent(event.rawEvent),
        })
        .onConflict((oc) => oc.columns(["provider_account_id", "provider_event_id"]).doNothing())
        .returning("id")
        .executeTakeFirst();
      if (!row) return null;

      const investigation = await linkEventToInvestigation(trx, {
        organizationId: match.organization_id,
        eventId: row.id,
        credentialId: match.credential_id,
        honeytokenName: match.honeytoken_name,
        service: event.service,
        operation: event.operation,
        sourceIp,
        region: event.region,
      });

      const { definition: plan } = await resolveOrganizationPlan(trx, match.organization_id);
      let channelsQuery = trx
        .selectFrom("notification_channels")
        .select(["id", "provider_code", "destination"])
        .where("organization_id", "=", match.organization_id)
        .where("enabled", "=", true);
      if (!plan.features.emailAlerts) {
        channelsQuery = channelsQuery.where("provider_code", "!=", "email");
      }
      const channels = await channelsQuery.execute();
      if (channels.length > 0) {
        const now = new Date();
        await trx
          .insertInto("notifications")
          .values(
            channels.map((channel) => ({
              organization_id: match.organization_id,
              event_id: row.id,
              investigation_id: investigation.investigationId,
              notification_channel_id: channel.id,
              channel: channel.provider_code,
              destination: channel.destination,
              status: "pending" as const,
              attempts: 0,
              next_attempt_at: now,
            })),
          )
          .execute();
      }
      return { id: row.id, investigationId: investigation.investigationId };
    });

    if (!inserted) {
      return { status: "duplicate" };
    }
    const eventData =
      event.eventData && typeof event.eventData === "object"
        ? (event.eventData as Record<string, unknown>)
        : {};
    emitPlatformEvent(this.platformEvents, {
      type: "honeytoken.triggered",
      occurredAt: event.occurredAt.toISOString(),
      organizationId: match.organization_id,
      honeytokenId: match.honeytoken_id,
      honeytokenName: match.honeytoken_name,
      credentialId: match.credential_id,
      eventId: inserted.id,
      operation: event.operation,
      service: event.service,
      outcome: event.outcome,
      sourceIp: event.sourceIp,
      region: event.region,
      errorCode: typeof eventData.errorCode === "string" ? eventData.errorCode : null,
    });
    return { status: "ingested", eventId: inserted.id };
  }
}

export interface SecurityEventListItem {
  id: string;
  occurred_at: Date;
  received_at: Date;
  service: string | null;
  operation: string | null;
  outcome: string | null;
  source_ip: string | null;
  region: string | null;
  access_key_id: string | null;
  error_code: string | null;
  credential_id: string | null;
  honeytoken_name: string | null;
}

export interface SecurityEventDetail extends SecurityEventListItem {
  user_agent: string | null;
  provider_event_id: string;
  principal_type: string | null;
  request_id: string | null;
}

export interface SecurityEventListOptions {
  limit?: number;
  before?: { occurredAt: Date; id: string };
}

export class SecurityEventService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
  ) {}

  private retentionCutoff(days: number): Date {
    // Retention is a view-level cutoff; old rows remain stored until a cleanup job deletes them.
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  }

  private async getRetentionCutoff(actor: TenantActor): Promise<Date> {
    const { definition: plan } = await resolveOrganizationPlan(this.db, actor.organizationId);
    return this.retentionCutoff(plan.limits.activityRetentionDays);
  }

  async listRecent(
    actor: TenantActor,
    options: SecurityEventListOptions = {},
  ): Promise<SecurityEventListItem[]> {
    await this.authorizer.assertHoneytokenPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    const cutoff = await this.getRetentionCutoff(actor);
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);

    let query = this.db
      .selectFrom("events")
      .leftJoin("credentials", "credentials.id", "events.credential_id")
      .leftJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
      .select([
        "events.id",
        "events.occurred_at",
        "events.received_at",
        "events.service",
        "events.operation",
        "events.outcome",
        "events.source_ip",
        "events.region",
        "events.event_data",
        "events.credential_id",
        "honeytokens.name as honeytoken_name",
      ])
      .where("events.organization_id", "=", actor.organizationId)
      .where("events.occurred_at", ">=", cutoff);
    if (options.before) {
      const before = options.before;
      query = query.where((eb) =>
        eb.or([
          eb("events.occurred_at", "<", before.occurredAt),
          eb.and([
            eb("events.occurred_at", "=", before.occurredAt),
            eb("events.id", "<", before.id),
          ]),
        ]),
      );
    }
    const rows = await query
      .orderBy("events.occurred_at", "desc")
      .orderBy("events.id", "desc")
      .limit(limit)
      .execute();

    return rows.map((row) => {
      const data = row.event_data as Record<string, unknown>;
      return {
        id: row.id,
        occurred_at: row.occurred_at,
        received_at: row.received_at,
        service: row.service,
        operation: row.operation,
        outcome: row.outcome,
        source_ip: row.source_ip,
        region: row.region,
        access_key_id: typeof data.accessKeyId === "string" ? data.accessKeyId : null,
        error_code: typeof data.errorCode === "string" ? data.errorCode : null,
        credential_id: row.credential_id,
        honeytoken_name: row.honeytoken_name,
      };
    });
  }

  async getEvent(actor: TenantActor, eventId: string): Promise<SecurityEventDetail> {
    await this.authorizer.assertHoneytokenPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    const cutoff = await this.getRetentionCutoff(actor);
    const row = await this.db
      .selectFrom("events")
      .leftJoin("credentials", "credentials.id", "events.credential_id")
      .leftJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
      .select([
        "events.id",
        "events.occurred_at",
        "events.received_at",
        "events.service",
        "events.operation",
        "events.outcome",
        "events.source_ip",
        "events.user_agent",
        "events.region",
        "events.event_data",
        "events.credential_id",
        "events.provider_event_id",
        "honeytokens.name as honeytoken_name",
      ])
      .where("events.id", "=", eventId)
      .where("events.organization_id", "=", actor.organizationId)
      .where("events.occurred_at", ">=", cutoff)
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundError("Event not found");
    }
    const data = row.event_data as Record<string, unknown>;
    return {
      id: row.id,
      occurred_at: row.occurred_at,
      received_at: row.received_at,
      service: row.service,
      operation: row.operation,
      outcome: row.outcome,
      source_ip: row.source_ip,
      region: row.region,
      access_key_id: typeof data.accessKeyId === "string" ? data.accessKeyId : null,
      error_code: typeof data.errorCode === "string" ? data.errorCode : null,
      credential_id: row.credential_id,
      honeytoken_name: row.honeytoken_name,
      user_agent: row.user_agent,
      provider_event_id: row.provider_event_id,
      principal_type: typeof data.principalType === "string" ? data.principalType : null,
      request_id: typeof data.requestId === "string" ? data.requestId : null,
    };
  }

  async exportCsv(actor: TenantActor, limit = 5000): Promise<string> {
    await this.authorizer.assertHoneytokenPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    const { definition: plan } = await resolveOrganizationPlan(this.db, actor.organizationId);
    if (!plan.features.activityExport) {
      throw new ForbiddenError(
        "This feature is available on the Essential plan",
        "plan_upgrade_required",
      );
    }
    const cutoff = this.retentionCutoff(plan.limits.activityRetentionDays);
    const rows = await this.db
      .selectFrom("events")
      .leftJoin("credentials", "credentials.id", "events.credential_id")
      .leftJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
      .select([
        "events.occurred_at",
        "events.received_at",
        "events.service",
        "events.operation",
        "events.outcome",
        "events.source_ip",
        "events.region",
        "events.event_data",
        "events.credential_id",
        "honeytokens.name as honeytoken_name",
      ])
      .where("events.organization_id", "=", actor.organizationId)
      .where("events.occurred_at", ">=", cutoff)
      .orderBy("events.occurred_at", "desc")
      .limit(Math.min(Math.max(limit, 1), 10_000))
      .execute();
    const header = [
      "occurred_at",
      "received_at",
      "service",
      "operation",
      "outcome",
      "source_ip",
      "region",
      "access_key_id",
      "error_code",
      "credential_id",
      "honeytoken_name",
    ];
    const lines = [formatCsvRow(header)];
    for (const row of rows) {
      const data = row.event_data as Record<string, unknown>;
      lines.push(
        formatCsvRow([
          row.occurred_at.toISOString(),
          row.received_at.toISOString(),
          row.service,
          row.operation,
          row.outcome,
          row.source_ip,
          row.region,
          typeof data.accessKeyId === "string" ? data.accessKeyId : null,
          typeof data.errorCode === "string" ? data.errorCode : null,
          row.credential_id,
          row.honeytoken_name,
        ]),
      );
    }
    return `${lines.join("\n")}\n`;
  }
}

function normalizeIp(value: string | null): string | null {
  return value && isIP(value) ? value : null;
}

function normalizeRawEvent(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}
