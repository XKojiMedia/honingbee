import type { Kysely } from "kysely";
import type { Database, OrganizationPlanRecord } from "@honingbee/database";
import { recordAudit } from "../audit";
import type {
  OrganizationAuthorizer,
  PlatformActor,
  PlatformAdminAuthorizer,
  TenantActor,
} from "../authorization";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors";
import {
  DEFAULT_PLAN_CODE,
  PLAN_CATALOG,
  isPlanCode,
  type PlanCode,
  type PlanDefinition,
  type PlanFeatures,
  type PlanLimits,
  type PlanSource,
  type PlanStatus,
} from "./plans";

export interface PlanUsage {
  decoys: number;
  notificationChannels: number;
}

export interface OrganizationPlanView {
  planCode: PlanCode;
  planName: string;
  status: PlanStatus;
  source: PlanSource;
  limits: PlanLimits;
  features: PlanFeatures;
  pricing: {
    currency: string;
    monthlyAmountCents: number;
    yearlyAmountCents: number;
  };
  usage: PlanUsage;
  currentPeriodEnd: Date | null;
  updatedAt: Date | null;
}

export interface TenantPlanView extends OrganizationPlanView {
  canManageBilling: boolean;
}

export interface PlatformOrganizationPlanView extends OrganizationPlanView {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationCreatedAt: Date;
}

export interface AssignOrganizationPlanInput {
  planCode: PlanCode;
}

function effectivePlanCode(record: OrganizationPlanRecord | null): PlanCode {
  if (
    !record ||
    (record.status !== "active" && record.status !== "trialing") ||
    !isPlanCode(record.plan_code)
  ) {
    return DEFAULT_PLAN_CODE;
  }
  return record.plan_code;
}

export async function resolveOrganizationPlan(
  db: Kysely<Database>,
  organizationId: string,
): Promise<{ definition: PlanDefinition; record: OrganizationPlanRecord | null }> {
  const record = await db
    .selectFrom("organization_plans")
    .selectAll()
    .where("organization_id", "=", organizationId)
    .executeTakeFirst();
  return {
    definition: PLAN_CATALOG[effectivePlanCode(record ?? null)],
    record: record ?? null,
  };
}

function planView(
  definition: PlanDefinition,
  record: OrganizationPlanRecord | null,
  usage: PlanUsage,
): OrganizationPlanView {
  return {
    planCode: definition.code,
    planName: definition.name,
    status: record?.status ?? "active",
    source: record?.source ?? "default",
    limits: { ...definition.limits },
    features: { ...definition.features },
    pricing: {
      currency: definition.currency,
      monthlyAmountCents: definition.monthlyPriceCents,
      yearlyAmountCents: definition.yearlyPriceCents,
    },
    usage,
    currentPeriodEnd: record?.current_period_end ?? null,
    updatedAt: record?.updated_at ?? null,
  };
}

async function loadUsage(db: Kysely<Database>, organizationId: string): Promise<PlanUsage> {
  const [decoys, channels] = await Promise.all([
    db
      .selectFrom("honeytokens")
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .where("organization_id", "=", organizationId)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("notification_channels")
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .where("organization_id", "=", organizationId)
      .executeTakeFirstOrThrow(),
  ]);
  return {
    decoys: Number(decoys.count),
    notificationChannels: Number(channels.count),
  };
}

export class OrganizationPlanService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly organizationAuthorizer: OrganizationAuthorizer,
    private readonly platformAdminAuthorizer: PlatformAdminAuthorizer,
  ) {}

  async getForTenant(actor: TenantActor): Promise<TenantPlanView> {
    await this.organizationAuthorizer.assertBillingPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    let canManageBilling = true;
    try {
      await this.organizationAuthorizer.assertBillingPermission({
        userId: actor.userId,
        organizationId: actor.organizationId,
        action: "manage",
      });
    } catch (error) {
      if (error instanceof ForbiddenError) {
        canManageBilling = false;
      } else {
        throw error;
      }
    }
    return { ...(await this.getView(actor.organizationId)), canManageBilling };
  }

  async listOrganizations(actor: PlatformActor): Promise<PlatformOrganizationPlanView[]> {
    await this.platformAdminAuthorizer.assertPlatformAdmin(actor);
    const organizations = await this.db
      .selectFrom("organization")
      .select(["id", "name", "slug", "createdAt"])
      .orderBy("createdAt", "desc")
      .execute();
    if (organizations.length === 0) return [];

    const [plans, decoyCounts, channelCounts] = await Promise.all([
      this.db.selectFrom("organization_plans").selectAll().execute(),
      this.db
        .selectFrom("honeytokens")
        .select(["organization_id", ({ fn }) => fn.countAll<string>().as("count")])
        .groupBy("organization_id")
        .execute(),
      this.db
        .selectFrom("notification_channels")
        .select(["organization_id", ({ fn }) => fn.countAll<string>().as("count")])
        .groupBy("organization_id")
        .execute(),
    ]);
    const planByOrg = new Map(plans.map((plan) => [plan.organization_id, plan]));
    const decoyCountByOrg = new Map(
      decoyCounts.map((row) => [row.organization_id, Number(row.count)]),
    );
    const channelCountByOrg = new Map(
      channelCounts.map((row) => [row.organization_id, Number(row.count)]),
    );

    return organizations.map((organization) => {
      const record = planByOrg.get(organization.id) ?? null;
      const definition = PLAN_CATALOG[effectivePlanCode(record)];
      const usage = {
        decoys: decoyCountByOrg.get(organization.id) ?? 0,
        notificationChannels: channelCountByOrg.get(organization.id) ?? 0,
      };
      return {
        organizationId: organization.id,
        organizationName: organization.name,
        organizationSlug: organization.slug,
        organizationCreatedAt: organization.createdAt,
        ...planView(definition, record, usage),
      };
    });
  }

  async assignPlan(
    actor: PlatformActor,
    organizationId: string,
    input: AssignOrganizationPlanInput,
  ): Promise<PlatformOrganizationPlanView> {
    await this.platformAdminAuthorizer.assertPlatformAdmin(actor);
    if (!isPlanCode(input.planCode)) {
      throw new ValidationError(`Unknown plan: ${String(input.planCode)}`);
    }
    const now = new Date();
    await this.db.transaction().execute(async (trx) => {
      const organization = await trx
        .selectFrom("organization")
        .select(["id"])
        .where("id", "=", organizationId)
        .executeTakeFirst();
      if (!organization) {
        throw new NotFoundError("Organization not found");
      }
      const previous = await trx
        .selectFrom("organization_plans")
        .selectAll()
        .where("organization_id", "=", organizationId)
        .executeTakeFirst();
      const alreadyAssigned =
        previous !== undefined &&
        previous.plan_code === input.planCode &&
        previous.status === "active" &&
        previous.source === "admin" &&
        previous.provider === null &&
        previous.provider_customer_id === null &&
        previous.provider_subscription_id === null &&
        previous.current_period_end === null;
      if (!alreadyAssigned) {
        await trx
          .insertInto("organization_plans")
          .values({
            organization_id: organizationId,
            plan_code: input.planCode,
            status: "active",
            source: "admin",
            provider: null,
            provider_customer_id: null,
            provider_subscription_id: null,
            current_period_end: null,
            last_provider_event_created_at: null,
            pending_checkout_id: null,
            pending_checkout_expires_at: null,
            assigned_by_user_id: actor.userId,
            updated_at: now,
          })
          .onConflict((oc) =>
            oc.columns(["organization_id"]).doUpdateSet({
              plan_code: input.planCode,
              status: "active",
              source: "admin",
              provider: null,
              provider_customer_id: null,
              provider_subscription_id: null,
              current_period_end: null,
              pending_checkout_id: null,
              pending_checkout_expires_at: null,
              assigned_by_user_id: actor.userId,
              updated_at: now,
            }),
          )
          .execute();
        await recordAudit(trx, {
          organizationId,
          actorUserId: actor.userId,
          actorType: "administrator",
          action: "organization_plan.updated",
          resourceType: "organization_plan",
          resourceId: organizationId,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: {
            planCode: input.planCode,
            previousPlanCode: previous?.plan_code ?? null,
            previousEffectivePlanCode: effectivePlanCode(previous ?? null),
            previousStatus: previous?.status ?? null,
            previousSource: previous?.source ?? null,
            source: "admin",
          },
        });
      }
    });
    const view = await this.getPlatformView(organizationId);
    if (!view) {
      throw new NotFoundError("Organization not found");
    }
    return view;
  }

  private async getView(organizationId: string): Promise<OrganizationPlanView> {
    const [record, usage] = await Promise.all([
      this.db
        .selectFrom("organization_plans")
        .selectAll()
        .where("organization_id", "=", organizationId)
        .executeTakeFirst(),
      loadUsage(this.db, organizationId),
    ]);
    const definition = PLAN_CATALOG[effectivePlanCode(record ?? null)];
    return planView(definition, record ?? null, usage);
  }

  private async getPlatformView(
    organizationId: string,
  ): Promise<PlatformOrganizationPlanView | null> {
    const organization = await this.db
      .selectFrom("organization")
      .select(["id", "name", "slug", "createdAt"])
      .where("id", "=", organizationId)
      .executeTakeFirst();
    if (!organization) return null;
    const view = await this.getView(organizationId);
    return {
      organizationId: organization.id,
      organizationName: organization.name,
      organizationSlug: organization.slug,
      organizationCreatedAt: organization.createdAt,
      ...view,
    };
  }
}
