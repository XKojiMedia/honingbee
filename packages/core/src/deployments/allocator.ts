import { sql, type Kysely } from "kysely";
import type { Database } from "@honingbee/database";
import { ConflictError, ValidationError } from "../errors";
import type {
  AllocationRequest,
  ProviderAccountAllocator,
  ProviderDeploymentRef,
} from "../providers/types";

export interface DatabaseAccountAllocatorOptions {
  /**
   * Maximum fraction of a deployment's capacity that may be allocated.
   * Defaults to 0.9 to leave a safety margin below the configured limit.
   */
  maxUtilization?: number;
}

/**
 * Database-backed account allocator shared by providers.
 * Capacity is reserved transactionally with a row lock before provider work
 * begins; distribution favours the least-utilized active deployment.
 */
export class DatabaseAccountAllocator implements ProviderAccountAllocator {
  readonly providerCode: string;
  private readonly maxUtilization: number;

  constructor(
    private readonly db: Kysely<Database>,
    providerCode: string,
    options: DatabaseAccountAllocatorOptions = {},
  ) {
    const maxUtilization = options.maxUtilization ?? 0.9;
    if (!(maxUtilization > 0 && maxUtilization <= 1)) {
      throw new Error("maxUtilization must be greater than 0 and at most 1");
    }
    this.providerCode = providerCode;
    this.maxUtilization = maxUtilization;
  }

  async allocate(input: AllocationRequest): Promise<ProviderDeploymentRef> {
    const providerCode = input.providerCode;
    const reserveFraction = 1 - this.maxUtilization;

    return this.db.transaction().execute(async (trx) => {
      const provider = await trx
        .selectFrom("providers")
        .select("id")
        .where("code", "=", providerCode)
        .executeTakeFirst();
      if (!provider) {
        throw new ValidationError(`Unknown provider: ${providerCode}`, "unknown_provider");
      }

      const usableCapacity = sql<number>`greatest(1, provider_deployments.capacity_limit - floor(provider_deployments.capacity_limit * cast(${reserveFraction} as double precision)))::int`;
      const candidate = await trx
        .selectFrom("provider_deployments")
        .select(["id", "external_id"])
        .where("provider_id", "=", provider.id)
        .where("status", "=", "active")
        .where("allocated_count", "<", usableCapacity)
        .orderBy(sql`(provider_deployments.allocated_count + 1)::float / provider_deployments.capacity_limit`, "asc")
        .orderBy("provider_deployments.allocated_count", "asc")
        .orderBy("provider_deployments.created_at", "asc")
        .limit(1)
        .forUpdate()
        .skipLocked()
        .executeTakeFirst();

      if (!candidate) {
        throw new ConflictError(
          "No provider deployment capacity available",
          "capacity_exhausted",
        );
      }

      const updated = await trx
        .updateTable("provider_deployments")
        .set({
          allocated_count: sql<number>`allocated_count + 1`,
          updated_at: new Date(),
        })
        .where("id", "=", candidate.id)
        .returning(["id", "external_id"])
        .executeTakeFirstOrThrow();

      return {
        providerCode,
        deploymentId: updated.id,
        externalId: updated.external_id,
      };
    });
  }

  /**
   * Releases a capacity reservation made by allocate() after failed
   * provisioning. Safe to call once per reservation.
   */
  async releaseReservation(deploymentId: string): Promise<void> {
    await this.db
      .updateTable("provider_deployments")
      .set({
        allocated_count: sql<number>`allocated_count - 1`,
        updated_at: new Date(),
      })
      .where("id", "=", deploymentId)
      .where("allocated_count", ">", 0)
      .execute();
  }
}
