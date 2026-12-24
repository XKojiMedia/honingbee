import type { Kysely } from "kysely";
import type {
  Database,
  DeploymentStatus,
  JsonObject,
  ProviderDeployment,
  ProviderDeploymentUpdate,
} from "@honingbee/database";
import { recordAudit } from "../audit";
import type { PlatformActor, PlatformAdminAuthorizer } from "../authorization";
import { ConflictError, isPostgresError, NotFoundError, ValidationError } from "../errors";

const DEPLOYMENT_STATUSES: readonly DeploymentStatus[] = [
  "active",
  "disabled",
  "maintenance",
  "unavailable",
];

export interface RegisterDeploymentInput {
  providerCode: string;
  externalId: string;
  name?: string | null;
  capacityLimit: number;
  status?: DeploymentStatus;
  metadata?: JsonObject;
}

export interface UpdateDeploymentInput {
  name?: string | null;
  capacityLimit?: number;
  status?: DeploymentStatus;
  metadata?: JsonObject;
}

export interface DeploymentView extends ProviderDeployment {
  provider_code: string;
  provider_name: string;
}

export class DeploymentService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: PlatformAdminAuthorizer,
  ) {}

  async list(actor: PlatformActor): Promise<DeploymentView[]> {
    await this.authorizer.assertPlatformAdmin(actor.userId);
    return this.selectViews().orderBy("provider_deployments.created_at", "asc").execute();
  }

  async register(actor: PlatformActor, input: RegisterDeploymentInput): Promise<DeploymentView> {
    await this.authorizer.assertPlatformAdmin(actor.userId);

    const provider = await this.db
      .selectFrom("providers")
      .select(["id", "code"])
      .where("code", "=", input.providerCode)
      .executeTakeFirst();
    if (!provider) {
      throw new ValidationError(`Unknown provider: ${input.providerCode}`, "unknown_provider");
    }

    if (!Number.isInteger(input.capacityLimit) || input.capacityLimit <= 0) {
      throw new ValidationError("capacityLimit must be a positive integer");
    }
    if (input.status !== undefined && !DEPLOYMENT_STATUSES.includes(input.status)) {
      throw new ValidationError(`Invalid deployment status: ${String(input.status)}`);
    }

    let deploymentId: string;
    try {
      const inserted = await this.db
        .insertInto("provider_deployments")
        .values({
          provider_id: provider.id,
          external_id: input.externalId,
          name: input.name ?? null,
          status: input.status ?? "active",
          capacity_limit: input.capacityLimit,
          metadata: input.metadata ?? {},
        })
        .returning(["id"])
        .executeTakeFirstOrThrow();
      deploymentId = inserted.id;
    } catch (error) {
      if (isPostgresError(error, "23505")) {
        throw new ConflictError(
          "A deployment already exists for this provider and external ID",
          "deployment_exists",
        );
      }
      throw error;
    }

    await recordAudit(this.db, {
      actorUserId: actor.userId,
      actorType: "administrator",
      action: "deployment.registered",
      resourceType: "provider_deployment",
      resourceId: deploymentId,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        providerCode: provider.code,
        externalId: input.externalId,
        capacityLimit: input.capacityLimit,
      },
    });

    return this.getView(deploymentId);
  }

  async update(
    actor: PlatformActor,
    deploymentId: string,
    patch: UpdateDeploymentInput,
  ): Promise<DeploymentView> {
    await this.authorizer.assertPlatformAdmin(actor.userId);

    const existing = await this.db
      .selectFrom("provider_deployments")
      .selectAll()
      .where("id", "=", deploymentId)
      .executeTakeFirst();
    if (!existing) {
      throw new NotFoundError("Deployment not found");
    }

    if (patch.capacityLimit !== undefined) {
      if (!Number.isInteger(patch.capacityLimit) || patch.capacityLimit <= 0) {
        throw new ValidationError("capacityLimit must be a positive integer");
      }
      if (patch.capacityLimit < existing.allocated_count) {
        throw new ConflictError(
          "capacityLimit cannot be lower than allocatedCount",
          "capacity_below_allocated",
        );
      }
    }
    if (patch.status !== undefined && !DEPLOYMENT_STATUSES.includes(patch.status)) {
      throw new ValidationError(`Invalid deployment status: ${String(patch.status)}`);
    }

    const update: ProviderDeploymentUpdate = { updated_at: new Date() };
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.capacityLimit !== undefined) update.capacity_limit = patch.capacityLimit;
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.metadata !== undefined) update.metadata = patch.metadata;

    await this.db
      .updateTable("provider_deployments")
      .set(update)
      .where("id", "=", deploymentId)
      .execute();

    await recordAudit(this.db, {
      actorUserId: actor.userId,
      actorType: "administrator",
      action: "deployment.updated",
      resourceType: "provider_deployment",
      resourceId: deploymentId,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        changedFields: Object.entries(patch)
          .filter(([, value]) => value !== undefined)
          .map(([key]) => key),
      },
    });

    return this.getView(deploymentId);
  }

  private async getView(deploymentId: string): Promise<DeploymentView> {
    const view = await this.selectViews()
      .where("provider_deployments.id", "=", deploymentId)
      .executeTakeFirst();
    if (!view) {
      throw new NotFoundError("Deployment not found");
    }
    return view;
  }

  private selectViews() {
    return this.db
      .selectFrom("provider_deployments")
      .innerJoin("providers", "providers.id", "provider_deployments.provider_id")
      .selectAll("provider_deployments")
      .select(["providers.code as provider_code", "providers.name as provider_name"]);
  }
}
