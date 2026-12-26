import { isIP } from "node:net";
import type { Kysely } from "kysely";
import type { Database, JsonObject } from "@honingbee/database";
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
      | { credential_id: string; organization_id: string; honeytoken_id: string }
      | undefined;
    for (const identifier of identifiers) {
      const row = await this.db
        .selectFrom("detection_identifiers")
        .innerJoin("credentials", "credentials.id", "detection_identifiers.credential_id")
        .select([
          "detection_identifiers.credential_id",
          "credentials.organization_id",
          "credentials.honeytoken_id",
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

    const inserted = await this.db
      .insertInto("events")
      .values({
        organization_id: match.organization_id,
        provider_account_id: providerAccount.provider_account_id,
        credential_id: match.credential_id,
        provider_event_id: event.providerEventId,
        event_type: event.eventType,
        service: event.service,
        operation: event.operation,
        source_ip: normalizeIp(event.sourceIp),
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

    if (!inserted) {
      return { status: "duplicate" };
    }
    return { status: "ingested", eventId: inserted.id };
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
