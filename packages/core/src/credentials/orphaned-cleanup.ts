import { randomUUID } from "node:crypto";
import { sql, type Kysely } from "kysely";
import type { Database } from "@honingbee/database";
import type { CredentialProvider, ProviderAccountContext } from "../providers/types";
import type { ProviderRegistry } from "../providers/registry";

export const REVOKING_STALE_MS = 10 * 60 * 1000;
const PENDING_CLAIM_STALE_MS = 5 * 60 * 1000;
const SCAN_BATCH_SIZE = 500;

export interface OrphanedCredentialCandidate {
  credentialId: string;
  organizationId: string;
  providerAccountId: string;
  providerResourceId: string;
  providerCode: string;
  credentialType: string;
  status: string;
  metadata: Record<string, unknown>;
  account: ProviderAccountContext;
}

export interface CleanupResult {
  credentialId: string;
  organizationId: string;
  providerAccountId: string;
  providerResourceId: string;
  action: "deleted" | "would_delete" | "skipped" | "failed";
  reason?: string;
}

export interface CleanupOptions {
  apply: boolean;
  log?: (entry: Record<string, unknown>) => void;
  signal?: AbortSignal;
}

export function errorIdentifier(error: unknown): string {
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

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw Object.assign(new Error("Cleanup aborted"), { name: "AbortError" });
  }
}

function resourceKey(accountId: string, resourceId: string): string {
  // IAM user names are case-insensitive.
  return `${accountId}:${resourceId.toLowerCase()}`;
}

interface CandidateRow {
  credential_id: string;
  organization_id: string;
  provider_account_id: string;
  provider_resource_id: string | null;
  credential_type: string;
  status: string;
  metadata: unknown;
  provider_code: string;
  account_external_id: string;
  account_metadata: unknown;
  created_at: Date;
}

export async function findOrphanedCredentialCandidates(
  db: Kysely<Database>,
  signal?: AbortSignal,
): Promise<OrphanedCredentialCandidate[]> {
  const staleCutoff = new Date(Date.now() - REVOKING_STALE_MS);

  const liveResources = new Set<string>();
  let liveCursor: string | null = null;
  while (true) {
    throwIfAborted(signal);
    let query = db
      .selectFrom("credentials")
      .select(["id", "provider_account_id", "provider_resource_id"])
      .where("provider_resource_id", "is not", null)
      .where(
        sql<boolean>`credentials.status in ('active', 'provisioning') or (credentials.status = 'revoking' and credentials.updated_at > ${staleCutoff})`,
      );
    if (liveCursor) query = query.where("id", ">", liveCursor);
    const batch = await query.orderBy("id", "asc").limit(SCAN_BATCH_SIZE).execute();
    for (const row of batch) {
      if (row.provider_resource_id) {
        liveResources.add(resourceKey(row.provider_account_id, row.provider_resource_id));
      }
    }
    if (batch.length < SCAN_BATCH_SIZE) break;
    liveCursor = batch[batch.length - 1]!.id;
  }

  const cleanedResources = new Set<string>();
  let cleanedCursor: string | null = null;
  while (true) {
    throwIfAborted(signal);
    let query = db
      .selectFrom("credentials")
      .select(["id", "provider_account_id", "provider_resource_id"])
      .where("provider_resource_id", "is not", null)
      .where(sql<boolean>`metadata->>'providerResourceCleaned' = 'true'`);
    if (cleanedCursor) query = query.where("id", ">", cleanedCursor);
    const batch = await query.orderBy("id", "asc").limit(SCAN_BATCH_SIZE).execute();
    for (const row of batch) {
      if (row.provider_resource_id) {
        cleanedResources.add(resourceKey(row.provider_account_id, row.provider_resource_id));
      }
    }
    if (batch.length < SCAN_BATCH_SIZE) break;
    cleanedCursor = batch[batch.length - 1]!.id;
  }

  const rows: CandidateRow[] = [];
  let candidateCursor: string | null = null;
  while (true) {
    throwIfAborted(signal);
    let query = db
      .selectFrom("credentials")
      .innerJoin("provider_accounts", "provider_accounts.id", "credentials.provider_account_id")
      .innerJoin("providers", "providers.id", "provider_accounts.provider_id")
      .select([
        "credentials.id as credential_id",
        "credentials.organization_id",
        "credentials.provider_account_id",
        "credentials.provider_resource_id",
        "credentials.credential_type",
        "credentials.status",
        "credentials.metadata",
        "credentials.created_at",
        "providers.code as provider_code",
        "provider_accounts.external_id as account_external_id",
        "provider_accounts.metadata as account_metadata",
      ])
      .where(
        sql<boolean>`(credentials.status in ('revoked', 'failed') or (credentials.status = 'revoking' and credentials.updated_at <= ${staleCutoff}))`,
      )
      .where("credentials.provider_resource_id", "is not", null)
      .where("credentials.deleted_at", "is", null)
      .where(
        sql<boolean>`coalesce(credentials.metadata->>'providerResourceCleaned', 'false') <> 'true'`,
      );
    if (candidateCursor) query = query.where("credentials.id", ">", candidateCursor);
    const batch = await query.orderBy("credentials.id", "asc").limit(SCAN_BATCH_SIZE).execute();
    rows.push(...batch);
    if (batch.length < SCAN_BATCH_SIZE) break;
    candidateCursor = batch[batch.length - 1]!.credential_id;
  }

  // Prefer stale revoking rows so a crashed revoke of a rotated credential
  // finalizes the row sharing the IAM user before older revoked generations.
  rows.sort((left, right) => {
    const leftPriority = left.status === "revoking" ? 0 : 1;
    const rightPriority = right.status === "revoking" ? 0 : 1;
    return leftPriority - rightPriority || left.created_at.getTime() - right.created_at.getTime();
  });

  const seen = new Set<string>();
  const candidates: OrphanedCredentialCandidate[] = [];
  for (const row of rows) {
    if (!row.provider_resource_id) continue;
    const key = resourceKey(row.provider_account_id, row.provider_resource_id);
    if (liveResources.has(key) || cleanedResources.has(key) || seen.has(key)) continue;
    seen.add(key);
    candidates.push({
      credentialId: row.credential_id,
      organizationId: row.organization_id,
      providerAccountId: row.provider_account_id,
      providerResourceId: row.provider_resource_id,
      providerCode: row.provider_code,
      credentialType: row.credential_type,
      status: row.status,
      metadata:
        row.metadata && typeof row.metadata === "object"
          ? (row.metadata as Record<string, unknown>)
          : {},
      account: {
        providerCode: row.provider_code,
        externalId: row.account_external_id,
        metadata:
          row.account_metadata && typeof row.account_metadata === "object"
            ? (row.account_metadata as Record<string, unknown>)
            : {},
      },
    });
  }
  return candidates;
}

export async function cleanupOrphanedCredentials(
  db: Kysely<Database>,
  providerRegistry: ProviderRegistry,
  options: CleanupOptions,
): Promise<CleanupResult[]> {
  const log = options.log ?? ((entry) => console.log(JSON.stringify(entry)));
  const runId = randomUUID();
  throwIfAborted(options.signal);
  const candidates = await findOrphanedCredentialCandidates(db, options.signal);
  const results: CleanupResult[] = [];

  for (const candidate of candidates) {
    throwIfAborted(options.signal);
    const base = {
      credentialId: candidate.credentialId,
      organizationId: candidate.organizationId,
      providerAccountId: candidate.providerAccountId,
      providerResourceId: candidate.providerResourceId,
    };

    let provider: CredentialProvider;
    try {
      provider = providerRegistry.getCredentialProvider(
        candidate.providerCode,
        candidate.credentialType,
      );
    } catch (error) {
      results.push({ ...base, action: "failed", reason: errorIdentifier(error) });
      continue;
    }

    const ref = {
      providerResourceId: candidate.providerResourceId,
      metadata: candidate.metadata,
      account: candidate.account,
    };

    if (!options.apply) {
      let providerStatus: string;
      try {
        throwIfAborted(options.signal);
        providerStatus = await provider.getStatus(ref, { signal: options.signal });
      } catch (error) {
        throwIfAborted(options.signal);
        results.push({ ...base, action: "failed", reason: errorIdentifier(error) });
        continue;
      }
      if (providerStatus === "deleted") {
        results.push({ ...base, action: "skipped", reason: "provider_status_deleted" });
      } else {
        results.push({
          ...base,
          action: "would_delete",
          reason: `provider_status_${providerStatus}`,
        });
      }
      continue;
    }

    const now = new Date();
    const staleCutoff = new Date(now.getTime() - REVOKING_STALE_MS);
    const claimedAt = now.toISOString();

    // Claim the candidate under a row lock before any destructive AWS call.
    // A fresh pending claim is skipped so concurrent replicas do not duplicate
    // provider calls; stale pending claims are retried after crashes.
    let claimable = false;
    try {
      claimable = await db.transaction().execute(async (trx) => {
        const locked = await trx
          .selectFrom("credentials")
          .select(["id", "status", "metadata", "updated_at", "deleted_at"])
          .where("id", "=", candidate.credentialId)
          .forUpdate()
          .executeTakeFirst();
        if (!locked || locked.deleted_at) return false;
        const staleRevoking =
          locked.status === "revoking" && locked.updated_at.getTime() <= staleCutoff.getTime();
        if (locked.status !== "revoked" && locked.status !== "failed" && !staleRevoking) {
          return false;
        }
        const metadata =
          locked.metadata && typeof locked.metadata === "object"
            ? (locked.metadata as Record<string, unknown>)
            : {};
        if (metadata.providerResourceCleaned === true) return false;
        const pendingStartedAt =
          typeof metadata.providerResourceCleanupStartedAt === "string"
            ? Date.parse(metadata.providerResourceCleanupStartedAt)
            : Number.NaN;
        if (
          metadata.providerResourceCleanup === "pending" &&
          Number.isFinite(pendingStartedAt) &&
          Date.now() - pendingStartedAt < PENDING_CLAIM_STALE_MS
        ) {
          return false;
        }
        const live = await trx
          .selectFrom("credentials")
          .select("id")
          .where("provider_account_id", "=", candidate.providerAccountId)
          .where("id", "!=", candidate.credentialId)
          .where(
            sql<boolean>`lower(provider_resource_id) = ${candidate.providerResourceId.toLowerCase()}`,
          )
          .where(
            sql<boolean>`credentials.status in ('active', 'provisioning') or (credentials.status = 'revoking' and credentials.updated_at > ${staleCutoff})`,
          )
          .where("deleted_at", "is", null)
          .executeTakeFirst();
        if (live) return false;
        await trx
          .updateTable("credentials")
          .set({
            metadata: sql`coalesce(metadata, '{}'::jsonb) || ${JSON.stringify({
              providerResourceCleanup: "pending",
              providerResourceCleanupStartedAt: claimedAt,
            })}::jsonb`,
            updated_at: now,
          })
          .where("id", "=", candidate.credentialId)
          .execute();
        return true;
      });
    } catch (error) {
      throwIfAborted(options.signal);
      results.push({ ...base, action: "failed", reason: errorIdentifier(error) });
      continue;
    }
    if (!claimable) {
      results.push({ ...base, action: "skipped", reason: "not_claimable" });
      continue;
    }

    // External AWS call outside the DB lock; if this fails, the pending claim
    // remains and the next run retries after the claim becomes stale.
    try {
      throwIfAborted(options.signal);
      const providerStatus = await provider.getStatus(ref, { signal: options.signal });
      if (providerStatus !== "deleted") {
        throwIfAborted(options.signal);
        await provider.delete(ref, { signal: options.signal });
      }
    } catch (error) {
      throwIfAborted(options.signal);
      results.push({ ...base, action: "failed", reason: errorIdentifier(error) });
      continue;
    }

    try {
      const outcome = await db.transaction().execute(async (trx) => {
        const locked = await trx
          .selectFrom("credentials")
          .select(["id", "status", "metadata", "revoked_at", "provider_account_id"])
          .where("id", "=", candidate.credentialId)
          .forUpdate()
          .executeTakeFirst();
        if (!locked) return { action: "skipped" as const, reason: "credential_missing" };
        if (locked.status === "active" || locked.status === "provisioning") {
          return { action: "skipped" as const, reason: "credential_live" };
        }
        const metadata =
          locked.metadata && typeof locked.metadata === "object"
            ? (locked.metadata as Record<string, unknown>)
            : {};
        if (metadata.providerResourceCleaned === true) {
          return { action: "skipped" as const, reason: "already_cleaned" };
        }

        const reservationHeld = metadata.capacityReservation !== "released";
        let capacityReleased: boolean | null = null;
        if (reservationHeld) {
          const release = await trx
            .updateTable("provider_accounts")
            .set({
              allocated_count: sql<number>`allocated_count - 1`,
              updated_at: new Date(),
            })
            .where("id", "=", locked.provider_account_id)
            .where("allocated_count", ">", 0)
            .executeTakeFirst();
          capacityReleased = Number(release.numUpdatedRows) > 0;
        }

        const finalizedAt = new Date();
        const reservationMarker =
          reservationHeld && capacityReleased === false ? "mismatch" : "released";
        await trx
          .updateTable("credentials")
          .set({
            status: locked.status === "revoking" ? "revoked" : locked.status,
            revoked_at:
              locked.status === "revoking" ? (locked.revoked_at ?? finalizedAt) : locked.revoked_at,
            metadata: sql`coalesce(metadata, '{}'::jsonb) || ${JSON.stringify({
              providerResourceCleaned: true,
              providerResourceCleanup: "done",
              capacityReservation: reservationMarker,
            })}::jsonb`,
            updated_at: finalizedAt,
          })
          .where("id", "=", candidate.credentialId)
          .execute();
        await trx
          .insertInto("audit_logs")
          .values({
            organization_id: candidate.organizationId,
            actor_user_id: null,
            actor_type: "system",
            action: "credential.orphaned_resource_cleanup",
            resource_type: "credential",
            resource_id: candidate.credentialId,
            metadata: {
              runId,
              providerCode: candidate.providerCode,
              providerAccountId: candidate.providerAccountId,
              providerResourceId: candidate.providerResourceId,
              capacityReservationHeld: reservationHeld,
              capacityReleased,
            },
          })
          .execute();
        return reservationHeld && capacityReleased === false
          ? { action: "deleted" as const, reason: "capacity_accounting_mismatch" }
          : { action: "deleted" as const };
      });
      results.push({ ...base, ...outcome });
    } catch (error) {
      throwIfAborted(options.signal);
      results.push({ ...base, action: "failed", reason: errorIdentifier(error) });
    }
  }

  log({
    level: "info",
    message: options.apply
      ? "orphaned credential cleanup completed"
      : "orphaned credential cleanup dry run",
    runId,
    scanned: candidates.length,
    deleted: results.filter((result) => result.action === "deleted").length,
    wouldDelete: results.filter((result) => result.action === "would_delete").length,
    skipped: results.filter((result) => result.action === "skipped").length,
    failed: results.filter((result) => result.action === "failed").length,
    results,
  });

  return results;
}
