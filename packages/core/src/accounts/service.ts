import type { Kysely } from "kysely";
import type {
  Database,
  ProviderAccountStatus,
  JsonObject,
  ProviderAccount,
  ProviderAccountUpdate,
} from "@honingbee/database";
import { recordAudit } from "../audit";
import type { PlatformActor, PlatformAdminAuthorizer } from "../authorization";
import { ConflictError, isPostgresError, NotFoundError, ValidationError } from "../errors";

const PROVIDER_ACCOUNT_STATUSES: readonly ProviderAccountStatus[] = [
  "active",
  "disabled",
  "maintenance",
  "unavailable",
];

export interface RegisterProviderAccountInput {
  providerCode: string;
  externalId: string;
  name?: string | null;
  capacityLimit: number;
  status?: ProviderAccountStatus;
  metadata?: JsonObject;
}

export interface UpdateProviderAccountInput {
  name?: string | null;
  capacityLimit?: number;
  status?: ProviderAccountStatus;
  metadata?: JsonObject;
}

export interface ProviderAccountView extends ProviderAccount {
  provider_code: string;
  provider_name: string;
}

export class ProviderAccountService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: PlatformAdminAuthorizer,
  ) {}

  async list(actor: PlatformActor): Promise<ProviderAccountView[]> {
    await this.authorizer.assertPlatformAdmin(actor.userId);
    return this.selectViews().orderBy("provider_accounts.created_at", "asc").execute();
  }

  async register(actor: PlatformActor, input: RegisterProviderAccountInput): Promise<ProviderAccountView> {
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
    if (input.status !== undefined && !PROVIDER_ACCOUNT_STATUSES.includes(input.status)) {
      throw new ValidationError(`Invalid provider account status: ${String(input.status)}`);
    }

    let accountId: string;
    try {
      const inserted = await this.db
        .insertInto("provider_accounts")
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
      accountId = inserted.id;
    } catch (error) {
      if (isPostgresError(error, "23505")) {
        throw new ConflictError(
          "A provider account already exists for this provider and external ID",
          "provider_account_exists",
        );
      }
      throw error;
    }

    await recordAudit(this.db, {
      actorUserId: actor.userId,
      actorType: "administrator",
      action: "provider_account.registered",
      resourceType: "provider_account",
      resourceId: accountId,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        providerCode: provider.code,
        externalId: input.externalId,
        capacityLimit: input.capacityLimit,
      },
    });

    return this.getView(accountId);
  }

  async update(
    actor: PlatformActor,
    accountId: string,
    patch: UpdateProviderAccountInput,
  ): Promise<ProviderAccountView> {
    await this.authorizer.assertPlatformAdmin(actor.userId);

    const existing = await this.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", accountId)
      .executeTakeFirst();
    if (!existing) {
      throw new NotFoundError("Provider account not found");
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
    if (patch.status !== undefined && !PROVIDER_ACCOUNT_STATUSES.includes(patch.status)) {
      throw new ValidationError(`Invalid provider account status: ${String(patch.status)}`);
    }

    const update: ProviderAccountUpdate = { updated_at: new Date() };
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.capacityLimit !== undefined) update.capacity_limit = patch.capacityLimit;
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.metadata !== undefined) update.metadata = patch.metadata;

    await this.db
      .updateTable("provider_accounts")
      .set(update)
      .where("id", "=", accountId)
      .execute();

    await recordAudit(this.db, {
      actorUserId: actor.userId,
      actorType: "administrator",
      action: "provider_account.updated",
      resourceType: "provider_account",
      resourceId: accountId,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        changedFields: Object.entries(patch)
          .filter(([, value]) => value !== undefined)
          .map(([key]) => key),
      },
    });

    return this.getView(accountId);
  }

  private async getView(accountId: string): Promise<ProviderAccountView> {
    const view = await this.selectViews()
      .where("provider_accounts.id", "=", accountId)
      .executeTakeFirst();
    if (!view) {
      throw new NotFoundError("Provider account not found");
    }
    return view;
  }

  private selectViews() {
    return this.db
      .selectFrom("provider_accounts")
      .innerJoin("providers", "providers.id", "provider_accounts.provider_id")
      .selectAll("provider_accounts")
      .select(["providers.code as provider_code", "providers.name as provider_name"]);
  }
}
