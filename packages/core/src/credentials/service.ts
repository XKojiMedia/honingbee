import { sql, type Kysely } from "kysely";
import type { Credential, Database } from "@honingbee/database";
import { recordAudit } from "../audit";
import type { CredentialAction, OrganizationAuthorizer, TenantActor } from "../authorization";
import { ConflictError, NotFoundError, ProviderOperationError } from "../errors";
import {
  emitPlatformEvent,
  noopPlatformEventSink,
  type PlatformEventSink,
} from "../platform-events";
import type { ProviderRegistry } from "../providers/registry";
import type {
  CredentialComponentValue,
  CredentialProvider,
  DetectionIdentifierValue,
  ProviderCredentialRef,
  ProviderAccountContext,
  ProvisionedCredential,
} from "../providers/types";
import {
  credentialComponentAad,
  decryptCredentialComponent,
  encryptCredentialComponent,
  type CredentialKeyring,
} from "./encryption";

export interface ProvisionCredentialInput {
  providerCode: string;
  credentialType: string;
}

export interface CredentialAccessResult {
  credential: Credential;
  secrets: CredentialComponentValue[];
  detectionIdentifiers: DetectionIdentifierValue[];
}

const PROVISIONING_STALE_MS = 10 * 60 * 1000;

/**
 * Coordinates credential lifecycle across the database, capacity allocator and
 * provider adapters. Secret values are encrypted before persistence and only
 * returned in plain text for explicit create/rotate/reveal operations.
 */
export class CredentialService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
    private readonly providerRegistry: ProviderRegistry,
    private readonly keyring: CredentialKeyring,
    private readonly platformEvents: PlatformEventSink = noopPlatformEventSink,
  ) {}

  async create(
    actor: TenantActor,
    honeytokenId: string,
    input: ProvisionCredentialInput,
  ): Promise<CredentialAccessResult> {
    await this.assertPermission(actor, "create");

    const honeytoken = await this.db
      .selectFrom("honeytokens")
      .select(["id", "status"])
      .where("id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .executeTakeFirst();
    if (!honeytoken) {
      throw new NotFoundError("Honeytoken not found");
    }
    if (honeytoken.status !== "active") {
      throw new ConflictError(
        "Only active honeytokens can provision credentials",
        "honeytoken_not_active",
      );
    }

    const liveBefore = await this.db
      .selectFrom("credentials")
      .select(["id", "status", "updated_at"])
      .where("honeytoken_id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .where("status", "in", ["active", "provisioning"])
      .execute();
    if (liveBefore.some((credential) => credential.status === "active")) {
      throw new ConflictError(
        "This decoy already has an active key; replace it instead",
        "credential_already_active",
      );
    }
    if (
      liveBefore.some(
        (credential) =>
          credential.status === "provisioning" &&
          credential.updated_at.getTime() > Date.now() - PROVISIONING_STALE_MS,
      )
    ) {
      throw new ConflictError(
        "A key is already being generated for this decoy; try again shortly",
        "credential_provisioning",
      );
    }

    const provider = this.providerRegistry.getCredentialProvider(
      input.providerCode,
      input.credentialType,
    );
    const allocator = this.providerRegistry.getAccountAllocator(input.providerCode);
    const reservation = await allocator.allocate({ providerCode: input.providerCode });

    const staleReclaimMismatches: Array<{ credentialId: string; providerAccountId: string }> = [];
    let credential: Credential;
    try {
      credential = await this.db.transaction().execute(async (trx) => {
        const locked = await trx
          .selectFrom("honeytokens")
          .select(["id", "status"])
          .where("id", "=", honeytokenId)
          .where("organization_id", "=", actor.organizationId)
          .forUpdate()
          .executeTakeFirst();
        if (!locked) {
          throw new NotFoundError("Honeytoken not found");
        }
        if (locked.status !== "active") {
          throw new ConflictError(
            "Only active honeytokens can provision credentials",
            "honeytoken_not_active",
          );
        }

        const liveCredentials = await trx
          .selectFrom("credentials")
          .select(["id", "status", "updated_at", "provider_account_id", "metadata"])
          .where("honeytoken_id", "=", honeytokenId)
          .where("organization_id", "=", actor.organizationId)
          .where("status", "in", ["active", "provisioning"])
          .execute();
        if (liveCredentials.some((credential) => credential.status === "active")) {
          throw new ConflictError(
            "This decoy already has an active key; replace it instead",
            "credential_already_active",
          );
        }
        const staleCutoff = Date.now() - PROVISIONING_STALE_MS;
        if (
          liveCredentials.some(
            (credential) =>
              credential.status === "provisioning" &&
              credential.updated_at.getTime() > staleCutoff,
          )
        ) {
          throw new ConflictError(
            "A key is already being generated for this decoy; try again shortly",
            "credential_provisioning",
          );
        }
        if (liveCredentials.length > 0) {
          const reclaimedAt = new Date();
          const stale = [...liveCredentials].sort((left, right) =>
            left.provider_account_id.localeCompare(right.provider_account_id),
          );
          for (const staleCredential of stale) {
            const metadata =
              staleCredential.metadata && typeof staleCredential.metadata === "object"
                ? (staleCredential.metadata as Record<string, unknown>)
                : {};
            const reservationHeld = metadata.capacityReservation !== "released";
            let reservationMarker = "released";
            if (reservationHeld) {
              const release = await trx
                .updateTable("provider_accounts")
                .set({
                  allocated_count: sql<number>`allocated_count - 1`,
                  updated_at: reclaimedAt,
                })
                .where("id", "=", staleCredential.provider_account_id)
                .where("allocated_count", ">", 0)
                .executeTakeFirst();
              if (Number(release.numUpdatedRows) === 0) {
                reservationMarker = "mismatch";
                staleReclaimMismatches.push({
                  credentialId: staleCredential.id,
                  providerAccountId: staleCredential.provider_account_id,
                });
              }
            }
            await trx
              .updateTable("credentials")
              .set({
                status: "failed",
                failure_reason: "provisioning timed out",
                updated_at: reclaimedAt,
                metadata: sql`coalesce(metadata, '{}'::jsonb) || ${JSON.stringify({
                  capacityReservation: reservationMarker,
                })}::jsonb`,
              })
              .where("id", "=", staleCredential.id)
              .where("honeytoken_id", "=", honeytokenId)
              .where("organization_id", "=", actor.organizationId)
              .execute();
          }
        }

        const generationRow = await trx
          .selectFrom("credentials")
          .select(trx.fn.max("generation").as("max_generation"))
          .where("honeytoken_id", "=", honeytokenId)
          .executeTakeFirst();
        const generation = Number(generationRow?.max_generation ?? 0) + 1;

        return trx
          .insertInto("credentials")
          .values({
            organization_id: actor.organizationId,
            honeytoken_id: honeytokenId,
            provider_account_id: reservation.accountId,
            credential_type: input.credentialType,
            provider_resource_id: null,
            status: "provisioning",
            generation,
            metadata: { capacityReservation: "held" },
          })
          .returningAll()
          .executeTakeFirstOrThrow();
      });
    } catch (error) {
      await allocator.releaseReservation(reservation.accountId);
      throw error;
    }
    for (const mismatch of staleReclaimMismatches) {
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "stale provisioning reclaim capacity accounting mismatch",
          credentialId: mismatch.credentialId,
          organizationId: actor.organizationId,
          providerCode: input.providerCode,
          providerAccountId: mismatch.providerAccountId,
        }),
      );
    }

    const account = await this.getProviderAccountContext(reservation.accountId);

    let provisioned: ProvisionedCredential;
    try {
      provisioned = await provider.create({
        organizationId: actor.organizationId,
        honeytokenId,
        credentialId: credential.id,
        credentialType: input.credentialType,
        account,
      });
    } catch (error) {
      const reason = sanitizedError(error);
      try {
        await this.db
          .updateTable("credentials")
          .set({
            status: "failed",
            failure_reason: reason,
            updated_at: new Date(),
            metadata: sql`coalesce(metadata, '{}'::jsonb) || '{"capacityReservation":"released"}'::jsonb`,
          })
          .where("id", "=", credential.id)
          .where("organization_id", "=", actor.organizationId)
          .execute();
      } catch {
        // Best effort; preserve the provider error.
      } finally {
        await allocator.releaseReservation(reservation.accountId);
      }
      try {
        await recordAudit(this.db, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "credential.provisioning_failed",
          resourceType: "credential",
          resourceId: credential.id,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: {
            providerCode: input.providerCode,
            credentialType: input.credentialType,
            reason: reason.slice(0, 500),
          },
        });
      } catch {
        // Auditing failure must not mask the provider error.
      }
      throw new ProviderOperationError("Credential provider failed during provisioning", error);
    }

    let activated: CredentialAccessResult;
    try {
      activated = await this.activateProvisionedCredential(actor, credential, provisioned);
    } catch (error) {
      await this.cleanupAfterPersistenceFailure(
        actor,
        credential,
        provider,
        provisioned,
        account,
        input.providerCode,
        error,
      );
      throw error;
    }

    await recordAudit(this.db, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      action: "credential.provisioned",
      resourceType: "credential",
      resourceId: credential.id,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        providerCode: input.providerCode,
        credentialType: credential.credential_type,
        accountId: credential.provider_account_id,
        generation: activated.credential.generation,
      },
    });

    emitPlatformEvent(this.platformEvents, {
      type: "credential.provisioned",
      occurredAt: new Date().toISOString(),
      organizationId: actor.organizationId,
      honeytokenId,
      credentialId: activated.credential.id,
      credentialType: activated.credential.credential_type,
      actorUserId: actor.userId,
    });

    return activated;
  }

  async list(actor: TenantActor, honeytokenId: string): Promise<Omit<Credential, "failure_reason">[]> {
    await this.assertPermission(actor, "read");
    const honeytoken = await this.db
      .selectFrom("honeytokens")
      .select("id")
      .where("id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .executeTakeFirst();
    if (!honeytoken) {
      throw new NotFoundError("Honeytoken not found");
    }

    const credentials = await this.db
      .selectFrom("credentials")
      .selectAll()
      .where("honeytoken_id", "=", honeytokenId)
      .where("organization_id", "=", actor.organizationId)
      .orderBy("generation", "desc")
      .execute();
    return credentials.map(({ failure_reason: _failureReason, ...credential }) => credential);
  }

  async reveal(actor: TenantActor, credentialId: string): Promise<CredentialAccessResult> {
    await this.assertPermission(actor, "reveal");
    const credential = await this.loadCredential(credentialId, actor.organizationId);

    const components = await this.db
      .selectFrom("credential_components")
      .selectAll()
      .where("credential_id", "=", credentialId)
      .orderBy("component_type", "asc")
      .execute();
    if (components.length === 0) {
      throw new ConflictError(
        "Credential has no stored secret material",
        "credential_not_provisioned",
      );
    }

    const secrets: CredentialComponentValue[] = components.map((component) => ({
      type: component.component_type,
      value: decryptCredentialComponent({
        ciphertext: component.ciphertext,
        nonce: component.nonce,
        keyVersion: component.key_version,
        encryptionAlgorithm: component.encryption_algorithm,
        aad: credentialComponentAad({
          organizationId: actor.organizationId,
          credentialId,
          componentType: component.component_type,
        }),
        keyring: this.keyring,
      }),
    }));
    const detectionIdentifiers = await this.selectDetectionIdentifiers(this.db, credentialId);

    await recordAudit(this.db, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      action: "credential.revealed",
      resourceType: "credential",
      resourceId: credentialId,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        credentialType: credential.credential_type,
        componentTypes: secrets.map((secret) => secret.type),
      },
    });

    return { credential, secrets, detectionIdentifiers };
  }

  async revoke(actor: TenantActor, credentialId: string): Promise<Credential> {
    await this.assertPermission(actor, "revoke");
    let credential = await this.loadCredential(credentialId, actor.organizationId);
    if (credential.status === "revoked") {
      return credential;
    }
    if (credential.status === "active") {
      const claimStartedAt = new Date().toISOString();
      const claimed = await this.db
        .updateTable("credentials")
        .set({
          status: "revoking",
          updated_at: new Date(),
          metadata: sql`coalesce(metadata, '{}'::jsonb) || ${JSON.stringify({
            providerResourceCleanup: "pending",
            providerResourceCleanupStartedAt: claimStartedAt,
          })}::jsonb`,
        })
        .where("id", "=", credentialId)
        .where("organization_id", "=", actor.organizationId)
        .where("status", "=", "active")
        .returningAll()
        .executeTakeFirst();
      if (claimed) {
        credential = claimed;
      } else {
        credential = await this.loadCredential(credentialId, actor.organizationId);
        if (credential.status === "revoked") return credential;
        if (credential.status !== "revoking") {
          throw new ConflictError("Credential is no longer active", "credential_not_active");
        }
      }
    } else if (credential.status !== "revoking") {
      throw new ConflictError("Only active credentials can be revoked", "credential_not_active");
    }

    const account = await this.getProviderAccountContext(credential.provider_account_id);
    const provider = this.providerRegistry.getCredentialProvider(
      account.providerCode,
      credential.credential_type,
    );
    const ref = buildCredentialRef(credential, account);
    try {
      await provider.delete(ref);
    } catch (error) {
      // Keep the revoking claim so cleanup or a retry can finish the deletion.
      throw new ProviderOperationError("Credential provider failed during revocation", error);
    }

    const now = new Date();
    const revoked = await this.db.transaction().execute(async (trx) => {
      const locked = await trx
        .selectFrom("credentials")
        .selectAll()
        .where("id", "=", credentialId)
        .where("organization_id", "=", actor.organizationId)
        .forUpdate()
        .executeTakeFirst();
      if (!locked) {
        throw new NotFoundError("Credential not found");
      }
      if (locked.status === "revoked") {
        return locked;
      }
      if (locked.status !== "revoking") {
        throw new ConflictError("Credential is no longer active", "credential_not_active");
      }

      const metadata =
        locked.metadata && typeof locked.metadata === "object"
          ? (locked.metadata as Record<string, unknown>)
          : {};
      const reservationHeld = metadata.capacityReservation !== "released";
      let capacityReleased: boolean | null = null;
      if (reservationHeld) {
        const release = await trx
          .updateTable("provider_accounts")
          .set({
            allocated_count: sql<number>`allocated_count - 1`,
            updated_at: now,
          })
          .where("id", "=", locked.provider_account_id)
          .where("allocated_count", ">", 0)
          .executeTakeFirst();
        capacityReleased = Number(release.numUpdatedRows) > 0;
      }

      const reservationMarker =
        reservationHeld && capacityReleased === false ? "mismatch" : "released";
      const updated = await trx
        .updateTable("credentials")
        .set({
          status: "revoked",
          revoked_at: locked.revoked_at ?? now,
          updated_at: now,
          metadata: sql`coalesce(metadata, '{}'::jsonb) || ${JSON.stringify({
            providerResourceCleaned: true,
            providerResourceCleanup: "done",
            capacityReservation: reservationMarker,
          })}::jsonb`,
        })
        .where("id", "=", credentialId)
        .where("status", "=", "revoking")
        .returningAll()
        .executeTakeFirstOrThrow();

      await recordAudit(trx, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        action: "credential.revoked",
        resourceType: "credential",
        resourceId: credentialId,
        sourceIp: actor.sourceIp,
        userAgent: actor.userAgent,
        metadata: {
          providerCode: account.providerCode,
          credentialType: credential.credential_type,
          capacityReservationHeld: reservationHeld,
          capacityReleased,
        },
      });

      return updated;
    });
    const revokedMetadata =
      revoked.metadata && typeof revoked.metadata === "object"
        ? (revoked.metadata as Record<string, unknown>)
        : {};
    if (revokedMetadata.capacityReservation === "mismatch") {
      console.warn(
        JSON.stringify({
          level: "warn",
          message: "credential revoke capacity accounting mismatch",
          credentialId,
          organizationId: actor.organizationId,
          providerCode: account.providerCode,
          providerAccountId: credential.provider_account_id,
        }),
      );
    }
    return revoked;
  }

  async rotate(actor: TenantActor, credentialId: string): Promise<CredentialAccessResult> {
    await this.assertPermission(actor, "rotate");
    const credential = await this.loadCredential(credentialId, actor.organizationId);
    if (credential.status !== "active") {
      throw new ConflictError(
        "Only active credentials can be rotated",
        "credential_not_active",
      );
    }

    const account = await this.getProviderAccountContext(credential.provider_account_id);
    const provider = this.providerRegistry.getCredentialProvider(
      account.providerCode,
      credential.credential_type,
    );
    const ref = buildCredentialRef(credential, account);

    let provisioned: ProvisionedCredential;
    try {
      provisioned = await provider.rotate(ref);
    } catch (error) {
      throw new ProviderOperationError("Credential provider failed during rotation", error);
    }

    let renewed: Credential;
    try {
      const now = new Date();
      renewed = await this.db.transaction().execute(async (trx) => {
        await trx
          .selectFrom("honeytokens")
          .select("id")
          .where("id", "=", credential.honeytoken_id)
          .where("organization_id", "=", actor.organizationId)
          .forUpdate()
          .executeTakeFirstOrThrow();

        const lockedCredential = await trx
          .selectFrom("credentials")
          .selectAll()
          .where("id", "=", credentialId)
          .where("organization_id", "=", actor.organizationId)
          .forUpdate()
          .executeTakeFirst();
        if (!lockedCredential) {
          throw new NotFoundError("Credential not found");
        }
        if (lockedCredential.status !== "active") {
          throw new ConflictError("Credential is no longer active", "credential_not_active");
        }

        const otherLive = await trx
          .selectFrom("credentials")
          .select("id")
          .where("honeytoken_id", "=", credential.honeytoken_id)
          .where("organization_id", "=", actor.organizationId)
          .where("id", "!=", credentialId)
          .where("status", "in", ["active", "provisioning"])
          .executeTakeFirst();
        if (otherLive) {
          throw new ConflictError(
            "This decoy already has an active key; replace it instead",
            "credential_already_active",
          );
        }

        const generationRow = await trx
          .selectFrom("credentials")
          .select(trx.fn.max("generation").as("max_generation"))
          .where("honeytoken_id", "=", credential.honeytoken_id)
          .executeTakeFirst();
        const generation = Number(generationRow?.max_generation ?? 0) + 1;

        await trx
          .updateTable("credentials")
          .set({
            status: "revoked",
            revoked_at: now,
            updated_at: now,
            metadata: sql`coalesce(metadata, '{}'::jsonb) || '{"capacityReservation":"released"}'::jsonb`,
          })
          .where("id", "=", credentialId)
          .execute();

        const active = await trx
          .insertInto("credentials")
          .values({
            organization_id: credential.organization_id,
            honeytoken_id: credential.honeytoken_id,
            provider_account_id: credential.provider_account_id,
            credential_type: credential.credential_type,
            provider_resource_id: provisioned.providerResourceId,
            status: "active",
            generation,
            provisioned_at: now,
            metadata: { ...provisioned.metadata, capacityReservation: "held" },
          })
          .returningAll()
          .executeTakeFirstOrThrow();

        await this.writeDetectionIdentifiers(
          trx,
          active.id,
          active.provider_account_id,
          provisioned.detectionIdentifiers,
        );
        await this.writeEncryptedComponents(
          trx,
          actor.organizationId,
          active.id,
          provisioned.secrets,
        );

        return active;
      });
    } catch (error) {
      // Best effort: remove the new provider key if the database update failed.
      try {
        await provider.revoke({
          providerResourceId: provisioned.providerResourceId,
          metadata: provisioned.metadata,
          account,
        });
      } catch {
        // Preserve the database error.
      }
      throw error;
    }

    await recordAudit(this.db, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      action: "credential.rotated",
      resourceType: "credential",
      resourceId: renewed.id,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {
        providerCode: account.providerCode,
        credentialType: credential.credential_type,
        accountId: credential.provider_account_id,
        previousCredentialId: credentialId,
        generation: renewed.generation,
      },
    });

    return {
      credential: renewed,
      secrets: provisioned.secrets,
      detectionIdentifiers: provisioned.detectionIdentifiers,
    };
  }

  private async activateProvisionedCredential(
    actor: TenantActor,
    credential: Credential,
    provisioned: ProvisionedCredential,
  ): Promise<CredentialAccessResult> {
    const now = new Date();
    const active = await this.db.transaction().execute(async (trx) => {
      const honeytoken = await trx
        .selectFrom("honeytokens")
        .select("id")
        .where("id", "=", credential.honeytoken_id)
        .where("organization_id", "=", actor.organizationId)
        .forUpdate()
        .executeTakeFirst();
      if (!honeytoken) {
        throw new NotFoundError("Honeytoken not found");
      }
      const otherLive = await trx
        .selectFrom("credentials")
        .select("id")
        .where("honeytoken_id", "=", credential.honeytoken_id)
        .where("organization_id", "=", actor.organizationId)
        .where("id", "!=", credential.id)
        .where("status", "in", ["active", "provisioning"])
        .executeTakeFirst();
      if (otherLive) {
        throw new ConflictError(
          "This decoy already has an active key; replace it instead",
          "credential_already_active",
        );
      }
      const updated = await trx
        .updateTable("credentials")
        .set({
          status: "active",
          provider_resource_id: provisioned.providerResourceId,
          provisioned_at: now,
          metadata: { ...provisioned.metadata, capacityReservation: "held" },
          failure_reason: null,
          updated_at: now,
        })
        .where("id", "=", credential.id)
        .where("organization_id", "=", actor.organizationId)
        .returningAll()
        .executeTakeFirstOrThrow();

      await this.writeDetectionIdentifiers(
        trx,
        credential.id,
        credential.provider_account_id,
        provisioned.detectionIdentifiers,
      );
      await this.writeEncryptedComponents(
        trx,
        actor.organizationId,
        credential.id,
        provisioned.secrets,
      );

      return updated;
    });

    return {
      credential: active,
      secrets: provisioned.secrets,
      detectionIdentifiers: provisioned.detectionIdentifiers,
    };
  }

  private async cleanupAfterPersistenceFailure(
    actor: TenantActor,
    credential: Credential,
    provider: CredentialProvider,
    provisioned: ProvisionedCredential,
    account: ProviderAccountContext,
    providerCode: string,
    error: unknown,
  ): Promise<void> {
    const reason = sanitizedError(error);
    try {
      try {
        await provider.delete({
          providerResourceId: provisioned.providerResourceId,
          metadata: provisioned.metadata,
          account,
        });
      } catch {
        // Best effort; preserve the persistence error for the caller.
      }
      try {
        await this.db
          .updateTable("credentials")
          .set({
            status: "failed",
            failure_reason: `Persistence failed after provisioning: ${reason}`,
            updated_at: new Date(),
            metadata: sql`coalesce(metadata, '{}'::jsonb) || '{"capacityReservation":"released"}'::jsonb`,
          })
          .where("id", "=", credential.id)
          .where("organization_id", "=", actor.organizationId)
          .execute();
        await recordAudit(this.db, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "credential.provisioning_failed",
          resourceType: "credential",
          resourceId: credential.id,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: {
            providerCode,
            credentialType: credential.credential_type,
            reason,
          },
        });
      } catch {
        // Best effort; the original error is more useful.
      }
    } finally {
      await this.providerRegistry
        .getAccountAllocator(providerCode)
        .releaseReservation(credential.provider_account_id);
    }
  }

  private async writeDetectionIdentifiers(
    executor: Kysely<Database>,
    credentialId: string,
    accountId: string,
    identifiers: DetectionIdentifierValue[],
  ): Promise<void> {
    if (identifiers.length === 0) return;
    await executor
      .insertInto("detection_identifiers")
      .values(
        identifiers.map((identifier) => ({
          credential_id: credentialId,
          provider_account_id: accountId,
          identifier_type: identifier.type,
          identifier_value: identifier.value,
        })),
      )
      .execute();
  }

  private async writeEncryptedComponents(
    executor: Kysely<Database>,
    organizationId: string,
    credentialId: string,
    secrets: CredentialComponentValue[],
  ): Promise<void> {
    for (const secret of secrets) {
      const encrypted = encryptCredentialComponent({
        plaintext: secret.value,
        aad: credentialComponentAad({
          organizationId,
          credentialId,
          componentType: secret.type,
        }),
        keyring: this.keyring,
      });
      await executor
        .insertInto("credential_components")
        .values({
          credential_id: credentialId,
          component_type: secret.type,
          ciphertext: encrypted.ciphertext,
          nonce: encrypted.nonce,
          encryption_algorithm: encrypted.encryptionAlgorithm,
          key_version: encrypted.keyVersion,
        })
        .execute();
    }
  }

  private async selectDetectionIdentifiers(
    executor: Kysely<Database>,
    credentialId: string,
  ): Promise<DetectionIdentifierValue[]> {
    const rows = await executor
      .selectFrom("detection_identifiers")
      .select(["identifier_type", "identifier_value"])
      .where("credential_id", "=", credentialId)
      .orderBy("identifier_type", "asc")
      .execute();
    return rows.map((row) => ({
      type: row.identifier_type,
      value: row.identifier_value,
    }));
  }

  private async getProviderAccountContext(accountId: string): Promise<ProviderAccountContext> {
    const row = await this.db
      .selectFrom("provider_accounts")
      .innerJoin("providers", "providers.id", "provider_accounts.provider_id")
      .select([
        "providers.code as provider_code",
        "provider_accounts.external_id",
        "provider_accounts.metadata",
      ])
      .where("provider_accounts.id", "=", accountId)
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundError("Provider account not found");
    }
    return {
      providerCode: row.provider_code,
      externalId: row.external_id,
      metadata: row.metadata,
    };
  }

  private async loadCredential(credentialId: string, organizationId: string): Promise<Credential> {
    const credential = await this.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", credentialId)
      .where("organization_id", "=", organizationId)
      .executeTakeFirst();
    if (!credential) {
      throw new NotFoundError("Credential not found");
    }
    return credential;
  }

  private assertPermission(actor: TenantActor, action: CredentialAction): Promise<void> {
    return this.authorizer.assertCredentialPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action,
    });
  }
}

function buildCredentialRef(
  credential: Credential,
  account: ProviderAccountContext,
): ProviderCredentialRef {
  if (!credential.provider_resource_id) {
    throw new ConflictError("Credential is not provisioned", "credential_not_provisioned");
  }
  return {
    providerResourceId: credential.provider_resource_id,
    metadata: credential.metadata,
    account,
  };
}

function sanitizedError(error: unknown): string {
  if (error && typeof error === "object") {
    const name =
      "name" in error && typeof error.name === "string" && error.name ? error.name : "Error";
    const code =
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Za-z0-9_.:-]+$/.test(error.code)
        ? error.code
        : null;
    return code ? `${name} (${code})` : name;
  }
  return "UnknownError";
}
