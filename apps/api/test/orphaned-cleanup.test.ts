import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ProviderRegistry,
  cleanupOrphanedCredentials,
  findOrphanedCredentialCandidates,
} from "@honingbee/core";
import { AWS_PROVIDER_CODE, AwsIamCredentialProvider } from "@honingbee/providers-aws";
import { createFakeAwsClient } from "../../../packages/providers/aws/test/fake-iam-client";
import {
  createOrganizationViaHttp,
  createTestContext,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

let sequence = 0;

describe("cleanup orphaned credentials", () => {
  let ctx: TestContext;
  const fakeAws = createFakeAwsClient();
  let registry: ProviderRegistry;

  beforeAll(async () => {
    ctx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(fakeAws.client),
    });
    registry = new ProviderRegistry();
    registry.registerCredentialProvider(new AwsIamCredentialProvider(fakeAws.client));
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
    fakeAws.users.clear();
    fakeAws.keys.clear();
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function createWorkspace(label: string) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `cleanup-${label}-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
    return { cookie: owner.cookie, organizationId: organization.id, headers: { cookie: owner.cookie, "x-organization-id": organization.id } };
  }

  async function createAccount(capacityLimit = 10) {
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", AWS_PROVIDER_CODE)
      .executeTakeFirstOrThrow();
    return ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: `11112222${++sequence}`,
        capacity_limit: capacityLimit,
        metadata: {},
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async function provisionCredential(headers: Record<string, string>, name: string) {
    const honeytoken = (
      await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers,
        payload: { name },
      })
    ).json();
    const credential = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers,
        payload: {},
      })
    ).json().credential;
    return { honeytoken, credential };
  }

  it("deletes orphaned revoked credentials with live provider keys and cleans empty legacy users", async () => {
    const owner = await signUpViaHttp(ctx.app, {
      name: "Cleanup Owner",
      email: `cleanup-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Cleanup Org");
    const headers = { cookie: owner.cookie, "x-organization-id": organization.id };
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", AWS_PROVIDER_CODE)
      .executeTakeFirstOrThrow();
    const account = await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: "111122223333",
        capacity_limit: 10,
        metadata: {},
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    const honeytoken = (
      await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers,
        payload: { name: "Cleanup decoy" },
      })
    ).json();

    const oldCredential = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers,
        payload: {},
      })
    ).json().credential;
    // Simulate migration 0002 revoking a legacy duplicate in DB only, leaving
    // the IAM user + access key alive in AWS.
    await ctx.db
      .updateTable("credentials")
      .set({ status: "revoked", revoked_at: new Date() })
      .where("id", "=", oldCredential.id)
      .execute();

    const newCredential = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers,
        payload: {},
      })
    ).json().credential;
    expect(fakeAws.users.has(oldCredential.provider_resource_id)).toBe(true);
    expect(fakeAws.users.has(newCredential.provider_resource_id)).toBe(true);

    const candidates = await findOrphanedCredentialCandidates(ctx.db);
    expect(candidates.map((candidate) => candidate.credentialId)).toEqual([
      oldCredential.id,
    ]);

    const logs: Array<Record<string, unknown>> = [];
    const dryRun = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: false,
      log: (entry) => logs.push(entry),
    });
    expect(dryRun[0]).toMatchObject({ action: "would_delete" });
    expect(fakeAws.users.has(oldCredential.provider_resource_id)).toBe(true);

    const applied = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: (entry) => logs.push(entry),
    });
    expect(applied[0]).toMatchObject({ action: "deleted" });
    expect(fakeAws.users.has(oldCredential.provider_resource_id)).toBe(false);
    expect(fakeAws.users.has(newCredential.provider_resource_id)).toBe(true);

    const accountAfter = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfter.allocated_count).toBe(1);

    const audits = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("action", "=", "credential.orphaned_resource_cleanup")
      .execute();
    expect(audits).toHaveLength(1);
    expect(audits[0]?.actor_type).toBe("system");
    expect(audits[0]?.metadata).toMatchObject({ capacityReleased: true });

    // Normal revoke deletes the IAM user/slot and marks the credential cleaned;
    // cleanup sees nothing left and releases no additional capacity.
    await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${newCredential.id}/revoke`,
      headers,
    });
    expect(fakeAws.users.has(newCredential.provider_resource_id)).toBe(false);
    const skipped = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(skipped).toEqual([]);
    const accountAfterRevoke = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterRevoke.allocated_count).toBe(0);

    // Legacy revoked credentials with an empty IAM user (key already deleted)
    // are also cleaned up so their IAM user and capacity slot are freed.
    const legacyEmpty = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers,
        payload: {},
      })
    ).json().credential;
    fakeAws.keys.get(legacyEmpty.provider_resource_id)?.clear();
    await ctx.db
      .updateTable("credentials")
      .set({ status: "revoked", revoked_at: new Date() })
      .where("id", "=", legacyEmpty.id)
      .execute();
    const cleanedEmpty = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(cleanedEmpty.find((result) => result.credentialId === legacyEmpty.id)).toMatchObject({
      action: "deleted",
    });
    expect(fakeAws.users.has(legacyEmpty.provider_resource_id)).toBe(false);
    const accountAfterEmptyCleanup = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterEmptyCleanup.allocated_count).toBe(0);
  });

  it("cleans up a stale revoking credential and marks it revoked", async () => {
    const workspace = await createWorkspace("stale-revoking");
    const account = await createAccount();
    const { credential } = await provisionCredential(workspace.headers, "Stale revoking");
    await ctx.db
      .updateTable("credentials")
      .set({
        status: "revoking",
        updated_at: new Date(Date.now() - 11 * 60 * 1000),
        metadata: { ...credential.metadata, providerResourceCleanup: "pending" },
      })
      .where("id", "=", credential.id)
      .execute();

    const results = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(results).toContainEqual(
      expect.objectContaining({ credentialId: credential.id, action: "deleted" }),
    );
    expect(fakeAws.users.has(credential.provider_resource_id)).toBe(false);
    const row = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", credential.id)
      .executeTakeFirstOrThrow();
    expect(row.status).toBe("revoked");
    expect(row.revoked_at).toBeTruthy();
    expect(row.metadata).toMatchObject({
      providerResourceCleaned: true,
      providerResourceCleanup: "done",
      capacityReservation: "released",
    });
    const accountAfter = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfter.allocated_count).toBe(0);
    const audit = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_id", "=", credential.id)
      .where("action", "=", "credential.orphaned_resource_cleanup")
      .executeTakeFirstOrThrow();
    expect(audit.actor_type).toBe("system");
    expect(audit.metadata).toMatchObject({ capacityReleased: true });
  });

  it("skips fresh pending cleanup claims and retries stale ones", async () => {
    const workspace = await createWorkspace("pending-claim");
    const account = await createAccount();
    const { credential } = await provisionCredential(workspace.headers, "Pending claim");
    await ctx.db
      .updateTable("credentials")
      .set({
        status: "revoked",
        revoked_at: new Date(),
        metadata: {
          ...credential.metadata,
          providerResourceCleanup: "pending",
          providerResourceCleanupStartedAt: new Date().toISOString(),
        },
      })
      .where("id", "=", credential.id)
      .execute();

    const skipped = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(skipped).toContainEqual(
      expect.objectContaining({
        credentialId: credential.id,
        action: "skipped",
        reason: "not_claimable",
      }),
    );
    expect(fakeAws.users.has(credential.provider_resource_id)).toBe(true);
    const accountAfterSkip = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterSkip.allocated_count).toBe(1);

    await ctx.db
      .updateTable("credentials")
      .set({
        metadata: {
          ...credential.metadata,
          providerResourceCleanup: "pending",
          providerResourceCleanupStartedAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
        },
      })
      .where("id", "=", credential.id)
      .execute();
    const retried = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(retried).toContainEqual(
      expect.objectContaining({ credentialId: credential.id, action: "deleted" }),
    );
    expect(fakeAws.users.has(credential.provider_resource_id)).toBe(false);
    const accountAfterRetry = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterRetry.allocated_count).toBe(0);
  });

  it("does not release capacity for a legacy row already marked released", async () => {
    const workspace = await createWorkspace("capacity-marker");
    const account = await createAccount();
    const active = await provisionCredential(workspace.headers, "Active credential");
    const legacy = await provisionCredential(workspace.headers, "Already released credential");
    await ctx.db
      .updateTable("credentials")
      .set({
        status: "revoked",
        revoked_at: new Date(),
        metadata: { ...legacy.credential.metadata, capacityReservation: "released" },
      })
      .where("id", "=", legacy.credential.id)
      .execute();
    await ctx.db
      .updateTable("provider_accounts")
      .set({ allocated_count: 1 })
      .where("id", "=", account.id)
      .execute();

    const results = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(results).toContainEqual(
      expect.objectContaining({ credentialId: legacy.credential.id, action: "deleted" }),
    );
    expect(fakeAws.users.has(legacy.credential.provider_resource_id)).toBe(false);
    expect(fakeAws.users.has(active.credential.provider_resource_id)).toBe(true);
    const accountAfter = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfter.allocated_count).toBe(1);
    const audit = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_id", "=", legacy.credential.id)
      .where("action", "=", "credential.orphaned_resource_cleanup")
      .executeTakeFirstOrThrow();
    expect(audit.metadata).toMatchObject({ capacityReservationHeld: false });
  });

  it("surfaces capacity accounting mismatches instead of clamping to zero", async () => {
    const workspace = await createWorkspace("capacity-mismatch");
    const account = await createAccount();
    const { credential } = await provisionCredential(workspace.headers, "Mismatch credential");
    await ctx.db
      .updateTable("credentials")
      .set({ status: "revoked", revoked_at: new Date() })
      .where("id", "=", credential.id)
      .execute();
    await ctx.db
      .updateTable("provider_accounts")
      .set({ allocated_count: 0 })
      .where("id", "=", account.id)
      .execute();

    const results = await cleanupOrphanedCredentials(ctx.db, registry, {
      apply: true,
      log: () => {},
    });
    expect(results).toContainEqual(
      expect.objectContaining({
        credentialId: credential.id,
        action: "deleted",
        reason: "capacity_accounting_mismatch",
      }),
    );
    const audit = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_id", "=", credential.id)
      .where("action", "=", "credential.orphaned_resource_cleanup")
      .executeTakeFirstOrThrow();
    expect(audit.metadata).toMatchObject({
      capacityReservationHeld: true,
      capacityReleased: false,
    });
    const row = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", credential.id)
      .executeTakeFirstOrThrow();
    expect(row.metadata).toMatchObject({
      providerResourceCleaned: true,
      capacityReservation: "mismatch",
    });
  });

  it("passes the abort signal to provider calls and stops between calls", async () => {
    const workspace = await createWorkspace("abort-in-flight");
    const account = await createAccount();
    const { credential } = await provisionCredential(workspace.headers, "Abort in flight");
    await ctx.db
      .updateTable("credentials")
      .set({ status: "revoked", revoked_at: new Date() })
      .where("id", "=", credential.id)
      .execute();

    const controller = new AbortController();
    const baseProvider = new AwsIamCredentialProvider(fakeAws.client);
    let receivedSignal: AbortSignal | undefined;
    const abortingRegistry = new ProviderRegistry();
    abortingRegistry.registerCredentialProvider({
      providerCode: baseProvider.providerCode,
      credentialType: baseProvider.credentialType,
      capabilities: baseProvider.capabilities,
      create: (input) => baseProvider.create(input),
      revoke: (ref) => baseProvider.revoke(ref),
      rotate: (ref) => baseProvider.rotate(ref),
      delete: (ref, options) => {
        receivedSignal = options?.signal;
        return baseProvider.delete(ref, options);
      },
      getStatus: (ref, options) => {
        receivedSignal = options?.signal;
        controller.abort();
        return Promise.resolve("active");
      },
    });

    await expect(
      cleanupOrphanedCredentials(ctx.db, abortingRegistry, {
        apply: true,
        signal: controller.signal,
        log: () => {},
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(receivedSignal).toBe(controller.signal);
    expect(fakeAws.users.has(credential.provider_resource_id)).toBe(true);
    const row = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", credential.id)
      .executeTakeFirstOrThrow();
    expect(row.metadata).toMatchObject({ providerResourceCleanup: "pending" });
    const accountAfter = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfter.allocated_count).toBe(1);
  });

  it("stops when the cleanup signal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      cleanupOrphanedCredentials(ctx.db, registry, {
        apply: true,
        signal: controller.signal,
        log: () => {},
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
