import { sql, type Kysely } from "kysely";
import type {
  Confidence,
  Database,
  InvestigationStatus,
  Severity,
} from "@honingbee/database";
import { recordAudit } from "../audit";
import type { OrganizationAuthorizer, TenantActor } from "../authorization";
import { resolveOrganizationPlan } from "../billing/service";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError, isPostgresError } from "../errors";
import { stripControlCharacters } from "../text-formatting";
import {
  buildInvestigationTitle,
  computeInvestigationSignals,
  computeInvestigationSignalsFromCounts,
  isInvestigationClassification,
  isInvestigationStatus,
  type InvestigationClassification,
  type InvestigationEventSignal,
} from "./rules";

const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_LIST_LIMIT = 200;
const EVENT_TIMELINE_LIMIT = 200;

export interface LinkEventToInvestigationInput extends InvestigationEventSignal {
  organizationId: string;
  eventId: string;
  credentialId: string;
  honeytokenName: string | null;
}

export interface LinkEventToInvestigationResult {
  investigationId: string | null;
  created: boolean;
}

/**
 * Groups a freshly inserted event into an active investigation for the same
 * credential, opening a new case when none is active. Locks the credential row
 * so concurrent ingestion for the same credential is serialized.
 */
export async function linkEventToInvestigation(
  db: Kysely<Database>,
  input: LinkEventToInvestigationInput,
): Promise<LinkEventToInvestigationResult> {
  const { definition: plan } = await resolveOrganizationPlan(db, input.organizationId);
  if (!plan.features.investigations) {
    return { investigationId: null, created: false };
  }
  const now = new Date();
  const credential = await db
    .selectFrom("credentials")
    .select(["id", "status"])
    .where("id", "=", input.credentialId)
    .where("organization_id", "=", input.organizationId)
    .forUpdate()
    .executeTakeFirst();
  if (!credential) {
    return { investigationId: null, created: false };
  }

  let investigation = await db
    .selectFrom("investigations")
    .select(["id"])
    .where("organization_id", "=", input.organizationId)
    .where("credential_id", "=", input.credentialId)
    .where("status", "in", ["open", "investigating"])
    .orderBy("opened_at", "desc")
    .forUpdate()
    .executeTakeFirst();
  let created = false;

  if (!investigation) {
    const signals = computeInvestigationSignals([
      {
        service: input.service,
        operation: input.operation,
        sourceIp: input.sourceIp,
        region: input.region,
        credentialStatus: credential.status,
      },
    ]);
    try {
      investigation = await db
        .insertInto("investigations")
        .values({
          organization_id: input.organizationId,
          credential_id: input.credentialId,
          title: buildInvestigationTitle(input.honeytokenName),
          description: null,
          status: "open",
          severity: signals.severity,
          confidence: signals.confidence,
          classification: null,
          opened_at: now,
          resolved_at: null,
          created_at: now,
          updated_at: now,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      created = true;
    } catch (error) {
      if (!isPostgresError(error, "23505")) throw error;
      // A concurrent request opened the active case first; reuse it.
      investigation = await db
        .selectFrom("investigations")
        .select(["id"])
        .where("organization_id", "=", input.organizationId)
        .where("credential_id", "=", input.credentialId)
        .where("status", "in", ["open", "investigating"])
        .orderBy("opened_at", "desc")
        .forUpdate()
        .executeTakeFirst();
      if (!investigation) throw error;
      created = false;
    }
  }

  await db
    .insertInto("investigation_events")
    .values({
      investigation_id: investigation.id,
      event_id: input.eventId,
      relationship: created ? "triggered" : "related",
      created_at: now,
    })
    .onConflict((oc) => oc.columns(["investigation_id", "event_id"]).doNothing())
    .execute();

  if (!created) {
    const stats = await db
      .selectFrom("investigation_events")
      .innerJoin("events", "events.id", "investigation_events.event_id")
      .select([
        sql<string>`count(*)`.as("event_count"),
        sql<string>`count(distinct events.service)`.as("service_count"),
        sql<string>`count(distinct events.operation)`.as("operation_count"),
        sql<string>`count(distinct events.source_ip)`.as("source_ip_count"),
        sql<string>`count(distinct events.region)`.as("region_count"),
      ])
      .where("investigation_events.investigation_id", "=", investigation.id)
      .executeTakeFirstOrThrow();
    const signals = computeInvestigationSignalsFromCounts({
      eventCount: Number(stats.event_count),
      serviceCount: Number(stats.service_count),
      operationCount: Number(stats.operation_count),
      sourceIpCount: Number(stats.source_ip_count),
      regionCount: Number(stats.region_count),
      inactivatedCredential: ["revoking", "revoked", "deleted", "failed"].includes(
        credential.status,
      ),
    });
    await db
      .updateTable("investigations")
      .set({
        severity: signals.severity,
        confidence: signals.confidence,
        updated_at: now,
      })
      .where("id", "=", investigation.id)
      .execute();
  }

  return { investigationId: investigation.id, created };
}

export interface InvestigationListItem {
  id: string;
  organization_id: string;
  credential_id: string | null;
  honeytoken_name: string | null;
  title: string;
  description: string | null;
  status: InvestigationStatus;
  severity: Severity;
  confidence: Confidence;
  classification: string | null;
  event_count: number;
  last_event_at: Date | null;
  opened_at: Date;
  resolved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface InvestigationEventItem {
  id: string;
  occurred_at: Date;
  received_at: Date;
  service: string | null;
  operation: string | null;
  outcome: string | null;
  source_ip: string | null;
  region: string | null;
  error_code: string | null;
  credential_id: string | null;
  honeytoken_name: string | null;
  relationship: string | null;
}

export interface InvestigationDetail extends InvestigationListItem {
  canManage: boolean;
  events_truncated: boolean;
  events: InvestigationEventItem[];
}

export interface UpdateInvestigationInput {
  status?: InvestigationStatus;
  classification?: InvestigationClassification | null;
  description?: string | null;
}

async function getInvestigationCutoff(
  db: Kysely<Database>,
  organizationId: string,
): Promise<Date> {
  const { definition: plan } = await resolveOrganizationPlan(db, organizationId);
  if (!plan.features.investigations) {
    throw new ForbiddenError(
      "Investigations are available on the Essential plan",
      "plan_upgrade_required",
    );
  }
  return new Date(
    Date.now() - plan.limits.activityRetentionDays * 24 * 60 * 60 * 1000,
  );
}

function isVisibleAt(cutoff: Date) {
  return sql<boolean>`COALESCE((
    SELECT MAX(e.occurred_at)
    FROM investigation_events ie
    JOIN events e ON e.id = ie.event_id
    WHERE ie.investigation_id = investigations.id
  ), investigations.opened_at) >= ${cutoff}`;
}

function normalizeDescription(value: string | null | undefined): string | null {
  if (value == null) return null;
  const normalized = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => stripControlCharacters(line))
    .join("\n")
    .trim();
  if (!normalized) return null;
  if (normalized.length > MAX_DESCRIPTION_LENGTH) {
    throw new ValidationError(
      `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
    );
  }
  return normalized;
}

export class InvestigationService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
  ) {}

  async list(
    actor: TenantActor,
    options: { status?: InvestigationStatus } = {},
  ): Promise<InvestigationListItem[]> {
    await this.authorizer.assertInvestigationPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    if (options.status !== undefined && !isInvestigationStatus(options.status)) {
      throw new ValidationError(`Invalid investigation status: ${String(options.status)}`);
    }
    const cutoff = await getInvestigationCutoff(this.db, actor.organizationId);
    let query = this.db
      .selectFrom("investigations")
      .leftJoin("credentials", "credentials.id", "investigations.credential_id")
      .leftJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
      .select([
        "investigations.id",
        "investigations.organization_id",
        "investigations.credential_id",
        "honeytokens.name as honeytoken_name",
        "investigations.title",
        "investigations.description",
        "investigations.status",
        "investigations.severity",
        "investigations.confidence",
        "investigations.classification",
        "investigations.opened_at",
        "investigations.resolved_at",
        "investigations.created_at",
        "investigations.updated_at",
      ])
      .where("investigations.organization_id", "=", actor.organizationId)
      .where(isVisibleAt(cutoff));
    if (options.status !== undefined) {
      query = query.where("investigations.status", "=", options.status);
    }
    const rows = await query
      .orderBy("investigations.updated_at", "desc")
      .limit(MAX_LIST_LIMIT)
      .execute();
    const ids = rows.map((row) => row.id);
    const stats =
      ids.length === 0
        ? []
        : await this.db
            .selectFrom("investigation_events")
            .innerJoin("events", "events.id", "investigation_events.event_id")
            .select([
              "investigation_events.investigation_id",
              (eb) => eb.fn.countAll<string>().as("event_count"),
              (eb) => eb.fn.max("events.occurred_at").as("last_event_at"),
            ])
            .where("investigation_events.investigation_id", "in", ids)
            .where("events.organization_id", "=", actor.organizationId)
            .where("events.occurred_at", ">=", cutoff)
            .groupBy("investigation_events.investigation_id")
            .execute();
    const statsById = new Map(
      stats.map((stat) => [
        stat.investigation_id,
        {
          event_count: Number(stat.event_count),
          last_event_at: stat.last_event_at ? new Date(stat.last_event_at) : null,
        },
      ]),
    );
    return rows.map((row) => ({
      ...row,
      event_count: statsById.get(row.id)?.event_count ?? 0,
      last_event_at: statsById.get(row.id)?.last_event_at ?? null,
    }));
  }

  async get(actor: TenantActor, investigationId: string): Promise<InvestigationDetail> {
    await this.authorizer.assertInvestigationPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    let canManage = true;
    try {
      await this.authorizer.assertInvestigationPermission({
        userId: actor.userId,
        organizationId: actor.organizationId,
        action: "manage",
      });
    } catch (error) {
      if (error instanceof ForbiddenError) {
        canManage = false;
      } else {
        throw error;
      }
    }
    const cutoff = await getInvestigationCutoff(this.db, actor.organizationId);
    const row = await this.db
      .selectFrom("investigations")
      .leftJoin("credentials", "credentials.id", "investigations.credential_id")
      .leftJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
      .select([
        "investigations.id",
        "investigations.organization_id",
        "investigations.credential_id",
        "honeytokens.name as honeytoken_name",
        "investigations.title",
        "investigations.description",
        "investigations.status",
        "investigations.severity",
        "investigations.confidence",
        "investigations.classification",
        "investigations.opened_at",
        "investigations.resolved_at",
        "investigations.created_at",
        "investigations.updated_at",
      ])
      .where("investigations.id", "=", investigationId)
      .where("investigations.organization_id", "=", actor.organizationId)
      .where(isVisibleAt(cutoff))
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundError("Investigation not found");
    }
    const eventStats = await this.db
      .selectFrom("investigation_events")
      .innerJoin("events", "events.id", "investigation_events.event_id")
      .select([
        sql<string>`count(*)`.as("event_count"),
        sql<Date | null>`max(events.occurred_at)`.as("last_event_at"),
      ])
      .where("investigation_events.investigation_id", "=", investigationId)
      .where("events.organization_id", "=", actor.organizationId)
      .where("events.occurred_at", ">=", cutoff)
      .executeTakeFirstOrThrow();
    const eventRows = await this.db
      .selectFrom("investigation_events")
      .innerJoin("events", "events.id", "investigation_events.event_id")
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
        "investigation_events.relationship",
      ])
      .where("investigation_events.investigation_id", "=", investigationId)
      .where("events.organization_id", "=", actor.organizationId)
      .where("events.occurred_at", ">=", cutoff)
      .orderBy("events.occurred_at", "desc")
      .limit(EVENT_TIMELINE_LIMIT)
      .execute();
    const totalEvents = Number(eventStats.event_count);
    const chronologicalEvents = [...eventRows].reverse();
    return {
      ...row,
      event_count: totalEvents,
      last_event_at: eventStats.last_event_at ? new Date(eventStats.last_event_at) : null,
      events_truncated: totalEvents > chronologicalEvents.length,
      canManage,
      events: chronologicalEvents.map((event) => {
        const data =
          event.event_data && typeof event.event_data === "object"
            ? (event.event_data as Record<string, unknown>)
            : {};
        return {
          id: event.id,
          occurred_at: event.occurred_at,
          received_at: event.received_at,
          service: event.service,
          operation: event.operation,
          outcome: event.outcome,
          source_ip: event.source_ip,
          region: event.region,
          error_code: typeof data.errorCode === "string" ? data.errorCode : null,
          credential_id: event.credential_id,
          honeytoken_name: event.honeytoken_name,
          relationship: event.relationship,
        };
      }),
    };
  }

  async update(
    actor: TenantActor,
    investigationId: string,
    input: UpdateInvestigationInput,
  ): Promise<InvestigationDetail> {
    await this.authorizer.assertInvestigationPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "manage",
    });
    if (
      input.status === undefined &&
      input.classification === undefined &&
      input.description === undefined
    ) {
      throw new ValidationError("At least one field is required");
    }
    if (input.status !== undefined && !isInvestigationStatus(input.status)) {
      throw new ValidationError(`Invalid investigation status: ${String(input.status)}`);
    }
    if (
      input.classification !== undefined &&
      input.classification !== null &&
      !isInvestigationClassification(input.classification)
    ) {
      throw new ValidationError(
        `Invalid investigation classification: ${String(input.classification)}`,
      );
    }
    const description =
      input.description !== undefined ? normalizeDescription(input.description) : undefined;
    const cutoff = await getInvestigationCutoff(this.db, actor.organizationId);
    const now = new Date();

    try {
      await this.db.transaction().execute(async (trx) => {
        const existing = await trx
          .selectFrom("investigations")
          .selectAll()
          .where("id", "=", investigationId)
          .where("organization_id", "=", actor.organizationId)
          .where(isVisibleAt(cutoff))
          .executeTakeFirst();
        if (!existing) {
          throw new NotFoundError("Investigation not found");
        }
        if (
          input.status !== undefined &&
          (input.status === "open" || input.status === "investigating") &&
          existing.credential_id
        ) {
          // Match ingestion's credential -> investigation lock order so a
          // concurrent reopen and ingestion cannot deadlock or race the index.
          await trx
            .selectFrom("credentials")
            .select("id")
            .where("id", "=", existing.credential_id)
            .where("organization_id", "=", actor.organizationId)
            .forUpdate()
            .executeTakeFirst();
          const conflict = await trx
            .selectFrom("investigations")
            .select(["id"])
            .where("organization_id", "=", actor.organizationId)
            .where("credential_id", "=", existing.credential_id)
            .where("status", "in", ["open", "investigating"])
            .where("id", "!=", investigationId)
            .executeTakeFirst();
          if (conflict) {
            throw new ConflictError(
              "An active investigation already exists for this decoy",
              "investigation_active_exists",
            );
          }
        }

        const nextStatus = input.status ?? existing.status;
        const nextResolvedAt =
          nextStatus === "resolved" || nextStatus === "dismissed"
            ? existing.resolved_at ?? now
            : null;
        const updateSet: {
          status?: InvestigationStatus;
          classification?: string | null;
          description?: string | null;
          resolved_at?: Date | null;
          updated_at: Date;
        } = { updated_at: now };
        if (input.status !== undefined) {
          updateSet.status = input.status;
          updateSet.resolved_at = nextResolvedAt;
        }
        if (input.classification !== undefined) updateSet.classification = input.classification;
        if (description !== undefined) updateSet.description = description;

        const result = await trx
          .updateTable("investigations")
          .set(updateSet)
          .where("id", "=", investigationId)
          .where("organization_id", "=", actor.organizationId)
          .where(isVisibleAt(cutoff))
          .executeTakeFirst();
        if (Number(result.numUpdatedRows) === 0) {
          throw new NotFoundError("Investigation not found");
        }
        await recordAudit(trx, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "investigation.updated",
          resourceType: "investigation",
          resourceId: investigationId,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: {
            changedFields: [
              ...(input.status !== undefined ? ["status"] : []),
              ...(input.classification !== undefined ? ["classification"] : []),
              ...(description !== undefined ? ["description"] : []),
            ],
            ...(input.status !== undefined ? { status: nextStatus } : {}),
            ...(input.classification !== undefined
              ? { classification: input.classification }
              : {}),
          },
        });
      });
    } catch (error) {
      if (isPostgresError(error, "23505")) {
        throw new ConflictError(
          "An active investigation already exists for this decoy",
          "investigation_active_exists",
        );
      }
      throw error;
    }
    return this.get(actor, investigationId);
  }
}
