import { sql, type Kysely } from "kysely";
import type { Database, Honeytoken, HoneytokenStatus, HoneytokenUpdate } from "@honingbee/database";
import { recordAudit } from "../audit";
import type { OrganizationAuthorizer, TenantActor } from "../authorization";
import { resolveOrganizationPlan } from "../billing/service";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import {
  emitPlatformEvent,
  noopPlatformEventSink,
  type PlatformEventSink,
} from "../platform-events";

const HONEYTOKEN_STATUSES: readonly HoneytokenStatus[] = ["active", "disabled", "archived"];

export interface CreateHoneytokenInput {
  name: string;
  description?: string | null;
  placementType?: string | null;
  placementDescription?: string | null;
  tags?: string[];
}

export interface UpdateHoneytokenInput {
  name?: string;
  description?: string | null;
  placementType?: string | null;
  placementDescription?: string | null;
  tags?: string[];
  status?: HoneytokenStatus;
}

export class HoneytokenService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
    private readonly platformEvents: PlatformEventSink = noopPlatformEventSink,
  ) {}

  async create(actor: TenantActor, input: CreateHoneytokenInput): Promise<Honeytoken> {
    await this.authorizer.assertHoneytokenPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "create",
    });

    const name = requireName(input.name);
    const honeytoken = await this.db.transaction().execute(async (trx) => {
      // Pin the isolation level so the post-lock COUNT always sees committed
      // inserts from concurrent creates even with non-default server settings.
      await sql`SET TRANSACTION ISOLATION LEVEL READ COMMITTED`.execute(trx);
      // Serialize creates per organization so concurrent requests cannot
      // exceed the per-organization decoy limit.
      const organization = await trx
        .selectFrom("organization")
        .select("id")
        .where("id", "=", actor.organizationId)
        .forUpdate()
        .executeTakeFirst();
      if (!organization) {
        throw new NotFoundError("Organization not found");
      }
      const { definition: plan } = await resolveOrganizationPlan(trx, actor.organizationId);
      const decoyLimit = plan.limits.decoys;
      const countRow = await trx
        .selectFrom("honeytokens")
        .select(({ fn }) => fn.countAll<string>().as("count"))
        .where("organization_id", "=", actor.organizationId)
        .executeTakeFirstOrThrow();
      if (Number(countRow.count) >= decoyLimit) {
        throw new ConflictError(
          `Your ${plan.name} plan allows at most ${decoyLimit} decoys`,
          "honeytoken_limit_reached",
        );
      }
      const inserted = await trx
        .insertInto("honeytokens")
        .values({
          organization_id: actor.organizationId,
          name,
          description: input.description ?? null,
          placement_type: input.placementType ?? null,
          placement_description: input.placementDescription ?? null,
          tags: input.tags ?? [],
          created_by_user_id: actor.userId,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await recordAudit(trx, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        action: "honeytoken.created",
        resourceType: "honeytoken",
        resourceId: inserted.id,
        sourceIp: actor.sourceIp,
        userAgent: actor.userAgent,
        metadata: { name },
      });
      return inserted;
    });

    emitPlatformEvent(this.platformEvents, {
      type: "honeytoken.created",
      occurredAt: new Date().toISOString(),
      organizationId: actor.organizationId,
      honeytokenId: honeytoken.id,
      name: honeytoken.name,
      actorUserId: actor.userId,
    });

    return honeytoken;
  }

  async list(actor: TenantActor): Promise<Honeytoken[]> {
    await this.assertPermission(actor, "read");
    return this.db
      .selectFrom("honeytokens")
      .selectAll()
      .where("organization_id", "=", actor.organizationId)
      .orderBy("created_at", "desc")
      .execute();
  }

  async get(actor: TenantActor, honeytokenId: string): Promise<Honeytoken> {
    await this.assertPermission(actor, "read");
    const honeytoken = await this.db
      .selectFrom("honeytokens")
      .selectAll()
      .where("id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .executeTakeFirst();
    if (!honeytoken) {
      throw new NotFoundError("Honeytoken not found");
    }
    return honeytoken;
  }

  async update(
    actor: TenantActor,
    honeytokenId: string,
    patch: UpdateHoneytokenInput,
  ): Promise<Honeytoken> {
    await this.assertPermission(actor, "update");
    const existing = await this.db
      .selectFrom("honeytokens")
      .selectAll()
      .where("id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .executeTakeFirst();
    if (!existing) {
      throw new NotFoundError("Honeytoken not found");
    }

    if (patch.status !== undefined && !HONEYTOKEN_STATUSES.includes(patch.status)) {
      throw new ValidationError(`Invalid honeytoken status: ${String(patch.status)}`);
    }

    const update: HoneytokenUpdate = { updated_at: new Date() };
    if (patch.name !== undefined) update.name = requireName(patch.name);
    if (patch.description !== undefined) update.description = patch.description;
    if (patch.placementType !== undefined) update.placement_type = patch.placementType;
    if (patch.placementDescription !== undefined) {
      update.placement_description = patch.placementDescription;
    }
    if (patch.tags !== undefined) update.tags = patch.tags;
    if (patch.status !== undefined) {
      update.status = patch.status;
      update.archived_at =
        patch.status === "archived" ? (existing.archived_at ?? new Date()) : null;
    }

    const updated = await this.db
      .updateTable("honeytokens")
      .set(update)
      .where("id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .returningAll()
      .executeTakeFirst();
    if (!updated) {
      throw new NotFoundError("Honeytoken not found");
    }

    await recordAudit(this.db, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      action: "honeytoken.updated",
      resourceType: "honeytoken",
      resourceId: updated.id,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        changedFields: Object.entries(patch)
          .filter(([, value]) => value !== undefined)
          .map(([key]) => key),
      },
    });

    return updated;
  }

  private assertPermission(actor: TenantActor, action: "read" | "update"): Promise<void> {
    return this.authorizer.assertHoneytokenPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action,
    });
  }
}

function requireName(value: string): string {
  const name = value.trim();
  if (!name) {
    throw new ValidationError("Honeytoken name is required");
  }
  return name;
}
