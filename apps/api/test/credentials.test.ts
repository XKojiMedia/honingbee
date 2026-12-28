import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "kysely";
import {
  AWS_PROVIDER_CODE,
  AwsIamCredentialProvider,
} from "@honingbee/providers-aws";
import {
  createFakeAwsClient,
  type FakeAwsClientOptions,
} from "../../../packages/providers/aws/test/fake-iam-client";
import {
  acceptInvitationViaHttp,
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

let sequence = 0;
function unique(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}@example.com`;
}

async function createWorkspace(ctx: TestContext, label: string) {
  const owner = await signUpViaHttp(ctx.app, { name: `${label} Owner`, email: unique(label) });
  const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, label);
  return {
    owner,
    organization,
    headers: { cookie: owner.cookie, "x-organization-id": organization.id },
  };
}

async function createProviderAccount(
  ctx: TestContext,
  options: { externalId?: string; capacityLimit?: number; metadata?: Record<string, unknown> } = {},
) {
  const provider = await ctx.db
    .selectFrom("providers")
    .select("id")
    .where("code", "=", AWS_PROVIDER_CODE)
    .executeTakeFirstOrThrow();
  return ctx.db
    .insertInto("provider_accounts")
    .values({
      provider_id: provider.id,
      external_id: options.externalId ?? `acct-${Date.now()}-${++sequence}`,
      capacity_limit: options.capacityLimit ?? 10,
      metadata: options.metadata ?? {},
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

async function createHoneytoken(ctx: TestContext, headers: Record<string, string>, name = "Token") {
  const response = await ctx.app.inject({
    method: "POST",
    url: "/api/honeytokens",
    headers,
    payload: { name },
  });
  expect(response.statusCode).toBe(201);
  return response.json();
}

describe("credential provisioning lifecycle", () => {
  let ctx: TestContext;
  const fakeAws = createFakeAwsClient();

  beforeAll(async () => {
    ctx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(fakeAws.client),
      accountAllocationMaxUtilization: 0.9,
    });
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("provisions, encrypts, stores, reveals, and audits an AWS credential", async () => {
    const workspace = await createWorkspace(ctx, "lifecycle");
    const account = await createProviderAccount(ctx, {
      capacityLimit: 10,
      metadata: { region: "eu-west-1" },
    });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Lifecycle token");

    const createResponse = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.headers["cache-control"]).toBe("no-store");
    const created = createResponse.json();
    expect(created.credential).toMatchObject({
      organization_id: workspace.organization.id,
      honeytoken_id: honeytoken.id,
      provider_account_id: account.id,
      credential_type: "aws_iam_access_key",
      status: "active",
      generation: 1,
    });
    expect(created.credential.provider_resource_id).toBe(
      `ht-${created.credential.id}`,
    );
    expect(created.secrets).toHaveLength(1);
    expect(created.secrets[0].type).toBe("aws_secret_access_key");
    expect(created.secrets[0].value).toMatch(/^secret-\d+$/);
    expect(created.detectionIdentifiers).toEqual([
      { type: "aws_access_key_id", value: expect.stringMatching(/^AKIAFAKE\d+$/) },
    ]);

    const storedCredential = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", created.credential.id)
      .executeTakeFirstOrThrow();
    expect(storedCredential.status).toBe("active");
    expect(storedCredential.provisioned_at).toBeInstanceOf(Date);

    const components = await ctx.db
      .selectFrom("credential_components")
      .selectAll()
      .where("credential_id", "=", created.credential.id)
      .execute();
    expect(components).toHaveLength(1);
    expect(components[0]?.component_type).toBe("aws_secret_access_key");
    expect(components[0]?.nonce).toHaveLength(12);
    expect(components[0]?.key_version).toBe(1);
    expect(components[0]?.encryption_algorithm).toBe("AES-256-GCM");
    expect(components[0]?.ciphertext.toString("utf8")).not.toContain(
      created.secrets[0].value,
    );

    const identifiers = await ctx.db
      .selectFrom("detection_identifiers")
      .selectAll()
      .where("credential_id", "=", created.credential.id)
      .execute();
    expect(identifiers).toHaveLength(1);
    expect(identifiers[0]).toMatchObject({
      provider_account_id: account.id,
      identifier_type: "aws_access_key_id",
      identifier_value: created.detectionIdentifiers[0].value,
    });

    const updatedProviderAccount = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(updatedProviderAccount.allocated_count).toBe(1);
    expect(fakeAws.users.has(created.credential.provider_resource_id)).toBe(true);
    expect(fakeAws.keys.get(created.credential.provider_resource_id)?.size).toBe(1);

    const duplicateActive = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(duplicateActive.statusCode).toBe(409);
    expect(duplicateActive.json().error.code).toBe("credential_already_active");
    const accountAfterDuplicate = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterDuplicate.allocated_count).toBe(1);
    expect(fakeAws.users.size).toBe(1);
    expect(fakeAws.keys.get(created.credential.provider_resource_id)?.size).toBe(1);

    const listResponse = await ctx.app.inject({
      method: "GET",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
    });
    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);
    expect(listResponse.json()[0].secrets).toBeUndefined();

    const revealResponse = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/reveal`,
      headers: workspace.headers,
    });
    expect(revealResponse.statusCode).toBe(200);
    expect(revealResponse.headers["cache-control"]).toBe("no-store");
    expect(revealResponse.json().secrets).toEqual(created.secrets);
    expect(revealResponse.json().detectionIdentifiers).toEqual(
      created.detectionIdentifiers,
    );

    const audits = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("organization_id", "=", workspace.organization.id)
      .orderBy("created_at", "asc")
      .execute();
    expect(audits.map((entry) => entry.action)).toEqual([
      "honeytoken.created",
      "credential.provisioned",
      "credential.revealed",
    ]);
    expect(JSON.stringify(audits)).not.toContain(created.secrets[0].value);

    const member = await signUpViaHttp(ctx.app, {
      name: "Lifecycle Member",
      email: unique("lifecycle-member"),
    });
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      workspace.owner.cookie,
      workspace.organization.id,
      member.user.email,
      "member",
    );
    await acceptInvitationViaHttp(ctx.app, member.cookie, invitation.id);
    const memberHeaders = {
      cookie: member.cookie,
      "x-organization-id": workspace.organization.id,
    };
    const memberList = await ctx.app.inject({
      method: "GET",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: memberHeaders,
    });
    expect(memberList.statusCode).toBe(200);

    for (const request of [
      {
        method: "POST" as const,
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        payload: {},
        expected: 403,
      },
      {
        method: "POST" as const,
        url: `/api/credentials/${created.credential.id}/reveal`,
        expected: 403,
      },
      {
        method: "POST" as const,
        url: `/api/credentials/${created.credential.id}/revoke`,
        expected: 403,
      },
      {
        method: "POST" as const,
        url: `/api/credentials/${created.credential.id}/rotate`,
        expected: 403,
      },
    ]) {
      const response = await ctx.app.inject({
        method: request.method,
        url: request.url,
        headers: memberHeaders,
        payload: request.payload,
      });
      expect(response.statusCode).toBe(request.expected);
      expect(response.json().error.code).toBe("permission_denied");
    }

    const otherWorkspace = await createWorkspace(ctx, "other-lifecycle");
    const crossOrgReveal = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/reveal`,
      headers: otherWorkspace.headers,
    });
    expect(crossOrgReveal.statusCode).toBe(404);
    const spoofedOrg = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/reveal`,
      headers: {
        cookie: otherWorkspace.owner.cookie,
        "x-organization-id": workspace.organization.id,
      },
    });
    expect(spoofedOrg.statusCode).toBe(403);
  });

  it("revokes idempotently and removes the IAM user and capacity slot", async () => {
    const workspace = await createWorkspace(ctx, "revoke");
    const account = await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Revoke token");
    const createdResponse = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(createdResponse.statusCode).toBe(201);
    const created = createdResponse.json();
    const resourceId = created.credential.provider_resource_id;

    const revokeResponse = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/revoke`,
      headers: workspace.headers,
    });
    expect(revokeResponse.statusCode).toBe(200);
    expect(revokeResponse.json().status).toBe("revoked");
    expect(revokeResponse.json().revoked_at).toBeTruthy();
    expect(fakeAws.keys.get(resourceId)?.size ?? 0).toBe(0);
    expect(fakeAws.users.has(resourceId)).toBe(false);

    const accountAfter = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfter.allocated_count).toBe(0);

    const secondRevoke = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/revoke`,
      headers: workspace.headers,
    });
    expect(secondRevoke.statusCode).toBe(200);
    expect(secondRevoke.json().status).toBe("revoked");
    const accountAfterSecondRevoke = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterSecondRevoke.allocated_count).toBe(0);

    const audits = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_id", "=", created.credential.id)
      .where("action", "=", "credential.revoked")
      .execute();
    expect(audits).toHaveLength(1);
    expect(audits[0]?.metadata).toMatchObject({ capacityReleased: true });

    const replacement = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(replacement.statusCode).toBe(201);
    expect(replacement.json().credential.generation).toBe(2);
    const accountAfterReplacement = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterReplacement.allocated_count).toBe(1);
  });

  it("keeps a revoking claim when provider deletion fails and recovers on retry", async () => {
    const fakeOptions: FakeAwsClientOptions = {};
    const failingFake = createFakeAwsClient(fakeOptions);
    const failingCtx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(failingFake.client),
    });
    try {
      const workspace = await createWorkspace(failingCtx, "revoke-failure");
      const account = await createProviderAccount(failingCtx, { capacityLimit: 10 });
      const honeytoken = await createHoneytoken(
        failingCtx,
        workspace.headers,
        "Revoke failure token",
      );
      const created = (
        await failingCtx.app.inject({
          method: "POST",
          url: `/api/honeytokens/${honeytoken.id}/credentials`,
          headers: workspace.headers,
          payload: {},
        })
      ).json();
      fakeOptions.failDeleteAccessKeyId = created.detectionIdentifiers[0].value;

      const failed = await failingCtx.app.inject({
        method: "POST",
        url: `/api/credentials/${created.credential.id}/revoke`,
        headers: workspace.headers,
      });
      expect(failed.statusCode).toBe(502);

      const afterFailure = await failingCtx.db
        .selectFrom("credentials")
        .selectAll()
        .where("id", "=", created.credential.id)
        .executeTakeFirstOrThrow();
      expect(afterFailure.status).toBe("revoking");
      expect(afterFailure.metadata).toMatchObject({
        providerResourceCleanup: "pending",
        providerResourceCleanupStartedAt: expect.any(String),
      });
      const accountAfterFailure = await failingCtx.db
        .selectFrom("provider_accounts")
        .selectAll()
        .where("id", "=", account.id)
        .executeTakeFirstOrThrow();
      expect(accountAfterFailure.allocated_count).toBe(1);
      expect(failingFake.users.has(created.credential.provider_resource_id)).toBe(true);

      fakeOptions.failDeleteAccessKeyId = undefined;
      const retried = await failingCtx.app.inject({
        method: "POST",
        url: `/api/credentials/${created.credential.id}/revoke`,
        headers: workspace.headers,
      });
      expect(retried.statusCode).toBe(200);
      expect(retried.json().status).toBe("revoked");
      expect(failingFake.users.has(created.credential.provider_resource_id)).toBe(false);
      const accountAfterRetry = await failingCtx.db
        .selectFrom("provider_accounts")
        .selectAll()
        .where("id", "=", account.id)
        .executeTakeFirstOrThrow();
      expect(accountAfterRetry.allocated_count).toBe(0);
      const audits = await failingCtx.db
        .selectFrom("audit_logs")
        .selectAll()
        .where("resource_id", "=", created.credential.id)
        .where("action", "=", "credential.revoked")
        .execute();
      expect(audits).toHaveLength(1);
    } finally {
      await failingCtx.close();
    }
  });

  it("rolls back revoke status and capacity release when the audit insert fails", async () => {
    const workspace = await createWorkspace(ctx, "revoke-audit-failure");
    const account = await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Audit failure token");
    const created = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers: workspace.headers,
        payload: {},
      })
    ).json();

    await sql
      .raw(
        `CREATE OR REPLACE FUNCTION test_fail_revoke_audit() RETURNS trigger AS $$
         BEGIN
           IF NEW.action = 'credential.revoked' THEN
             RAISE EXCEPTION 'audit insert denied';
           END IF;
           RETURN NEW;
         END;
         $$ LANGUAGE plpgsql`,
      )
      .execute(ctx.db);
    await sql
      .raw(
        `CREATE TRIGGER test_fail_revoke_audit_trigger
         BEFORE INSERT ON audit_logs
         FOR EACH ROW EXECUTE FUNCTION test_fail_revoke_audit()`,
      )
      .execute(ctx.db);
    try {
      const failed = await ctx.app.inject({
        method: "POST",
        url: `/api/credentials/${created.credential.id}/revoke`,
        headers: workspace.headers,
      });
      expect(failed.statusCode).toBe(500);

      const afterFailure = await ctx.db
        .selectFrom("credentials")
        .selectAll()
        .where("id", "=", created.credential.id)
        .executeTakeFirstOrThrow();
      expect(afterFailure.status).toBe("revoking");
      expect(afterFailure.metadata.providerResourceCleaned).toBeUndefined();
      const accountAfterFailure = await ctx.db
        .selectFrom("provider_accounts")
        .selectAll()
        .where("id", "=", account.id)
        .executeTakeFirstOrThrow();
      expect(accountAfterFailure.allocated_count).toBe(1);
      expect(fakeAws.users.has(created.credential.provider_resource_id)).toBe(false);
      const auditsAfterFailure = await ctx.db
        .selectFrom("audit_logs")
        .selectAll()
        .where("resource_id", "=", created.credential.id)
        .where("action", "=", "credential.revoked")
        .execute();
      expect(auditsAfterFailure).toHaveLength(0);
    } finally {
      await sql.raw(`DROP TRIGGER IF EXISTS test_fail_revoke_audit_trigger ON audit_logs`).execute(ctx.db);
      await sql.raw(`DROP FUNCTION IF EXISTS test_fail_revoke_audit()`).execute(ctx.db);
    }

    const retried = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/revoke`,
      headers: workspace.headers,
    });
    expect(retried.statusCode).toBe(200);
    expect(retried.json().status).toBe("revoked");
    const accountAfterRetry = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterRetry.allocated_count).toBe(0);
    const auditsAfterRetry = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_id", "=", created.credential.id)
      .where("action", "=", "credential.revoked")
      .execute();
    expect(auditsAfterRetry).toHaveLength(1);
  });

  it("records a mismatch marker and warning when revoke releases no capacity row", async () => {
    const workspace = await createWorkspace(ctx, "revoke-mismatch");
    const account = await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Mismatch revoke token");
    const created = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers: workspace.headers,
        payload: {},
      })
    ).json();
    await ctx.db
      .updateTable("provider_accounts")
      .set({ allocated_count: 0 })
      .where("id", "=", account.id)
      .execute();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const response = await ctx.app.inject({
        method: "POST",
        url: `/api/credentials/${created.credential.id}/revoke`,
        headers: workspace.headers,
      });
      expect(response.statusCode).toBe(200);
      expect(response.json().metadata).toMatchObject({ capacityReservation: "mismatch" });
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("credential revoke capacity accounting mismatch"),
      );
    } finally {
      warn.mockRestore();
    }
    const audit = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_id", "=", created.credential.id)
      .where("action", "=", "credential.revoked")
      .executeTakeFirstOrThrow();
    expect(audit.metadata).toMatchObject({
      capacityReservationHeld: true,
      capacityReleased: false,
    });
  });

  it("reclaims stale provisioning credentials but rejects fresh provisioning", async () => {
    const workspace = await createWorkspace(ctx, "stale-provisioning");
    const account = await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Stale token");

    const fresh = await ctx.db
      .insertInto("credentials")
      .values({
        organization_id: workspace.organization.id,
        honeytoken_id: honeytoken.id,
        provider_account_id: account.id,
        credential_type: "aws_iam_access_key",
        status: "provisioning",
        generation: 1,
        metadata: { capacityReservation: "held" },
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    await ctx.db
      .updateTable("provider_accounts")
      .set({ allocated_count: 1 })
      .where("id", "=", account.id)
      .execute();

    const blocked = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error.code).toBe("credential_provisioning");

    await ctx.db
      .updateTable("credentials")
      .set({ updated_at: new Date(Date.now() - 11 * 60 * 1000) })
      .where("id", "=", fresh.id)
      .execute();

    const recovered = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(recovered.statusCode).toBe(201);
    expect(recovered.json().credential.generation).toBe(2);

    const old = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", fresh.id)
      .executeTakeFirstOrThrow();
    expect(old.status).toBe("failed");
    expect(old.failure_reason).toBe("provisioning timed out");
    expect(old.metadata).toMatchObject({ capacityReservation: "released" });
    const accountAfterRecovery = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfterRecovery.allocated_count).toBe(1);
  });

  it("warns when stale provisioning reclaim cannot release capacity", async () => {
    const workspace = await createWorkspace(ctx, "stale-mismatch");
    const disabledAccount = await createProviderAccount(ctx, { capacityLimit: 10 });
    await ctx.db
      .updateTable("provider_accounts")
      .set({ status: "disabled" })
      .where("id", "=", disabledAccount.id)
      .execute();
    const activeAccount = await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Stale mismatch token");
    const stale = await ctx.db
      .insertInto("credentials")
      .values({
        organization_id: workspace.organization.id,
        honeytoken_id: honeytoken.id,
        provider_account_id: disabledAccount.id,
        credential_type: "aws_iam_access_key",
        status: "provisioning",
        generation: 1,
        metadata: { capacityReservation: "held" },
        updated_at: new Date(Date.now() - 11 * 60 * 1000),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const response = await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers: workspace.headers,
        payload: {},
      });
      expect(response.statusCode).toBe(201);
      expect(response.json().credential.provider_account_id).toBe(activeAccount.id);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("stale provisioning reclaim capacity accounting mismatch"),
      );
    } finally {
      warn.mockRestore();
    }
    const old = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", stale.id)
      .executeTakeFirstOrThrow();
    expect(old.status).toBe("failed");
    expect(old.metadata).toMatchObject({ capacityReservation: "mismatch" });
  });

  it("rotates to a new credential generation and marks the old one revoked", async () => {
    const workspace = await createWorkspace(ctx, "rotate");
    const account = await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Rotate token");
    const created = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers: workspace.headers,
        payload: {},
      })
    ).json();

    const rotateResponse = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/rotate`,
      headers: workspace.headers,
    });
    expect(rotateResponse.statusCode).toBe(200);
    expect(rotateResponse.headers["cache-control"]).toBe("no-store");
    const rotated = rotateResponse.json();
    expect(rotated.credential).toMatchObject({
      honeytoken_id: honeytoken.id,
      provider_account_id: account.id,
      status: "active",
      generation: 2,
    });
    expect(rotated.credential.id).not.toBe(created.credential.id);
    expect(rotated.credential.provider_resource_id).toBe(
      created.credential.provider_resource_id,
    );
    expect(rotated.secrets[0].value).not.toBe(created.secrets[0].value);
    expect(rotated.detectionIdentifiers[0].value).not.toBe(
      created.detectionIdentifiers[0].value,
    );

    const oldCredential = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("id", "=", created.credential.id)
      .executeTakeFirstOrThrow();
    expect(oldCredential.status).toBe("revoked");
    expect(oldCredential.revoked_at).toBeTruthy();
    expect(oldCredential.metadata).toMatchObject({ capacityReservation: "released" });
    expect(rotated.credential.metadata).toMatchObject({ capacityReservation: "held" });

    const allCredentials = await ctx.db
      .selectFrom("credentials")
      .selectAll()
      .where("honeytoken_id", "=", honeytoken.id)
      .orderBy("generation", "asc")
      .execute();
    expect(allCredentials.map((credential) => credential.generation)).toEqual([1, 2]);

    const identifiers = await ctx.db
      .selectFrom("detection_identifiers")
      .selectAll()
      .where("provider_account_id", "=", account.id)
      .execute();
    expect(identifiers).toHaveLength(2);

    const accountAfter = await ctx.db
      .selectFrom("provider_accounts")
      .selectAll()
      .where("id", "=", account.id)
      .executeTakeFirstOrThrow();
    expect(accountAfter.allocated_count).toBe(1);
    expect(fakeAws.keys.get(created.credential.provider_resource_id)?.size).toBe(1);

    const revealNew = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${rotated.credential.id}/reveal`,
      headers: workspace.headers,
    });
    expect(revealNew.statusCode).toBe(200);
    expect(revealNew.json().secrets[0].value).toBe(rotated.secrets[0].value);

    const rotateRevoked = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${created.credential.id}/rotate`,
      headers: workspace.headers,
    });
    expect(rotateRevoked.statusCode).toBe(409);
    expect(rotateRevoked.json().error.code).toBe("credential_not_active");

    const audits = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("organization_id", "=", workspace.organization.id)
      .where("action", "=", "credential.rotated")
      .execute();
    expect(audits).toHaveLength(1);
    expect(audits[0]?.resource_id).toBe(rotated.credential.id);
  });

  it("releases capacity and records a failed credential when provisioning fails", async () => {
    const failingFake = createFakeAwsClient({ failCreateAccessKey: true });
    const failingCtx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(failingFake.client),
    });
    try {
      const workspace = await createWorkspace(failingCtx, "failure");
      const account = await createProviderAccount(failingCtx, { capacityLimit: 10 });
      const honeytoken = await createHoneytoken(failingCtx, workspace.headers, "Failure token");

      const response = await failingCtx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers: workspace.headers,
        payload: {},
      });
      expect(response.statusCode).toBe(502);
      expect(response.json().error.code).toBe("provider_error");

      const credentials = await failingCtx.db
        .selectFrom("credentials")
        .selectAll()
        .where("honeytoken_id", "=", honeytoken.id)
        .execute();
      expect(credentials).toHaveLength(1);
      expect(credentials[0]?.status).toBe("failed");
      expect(credentials[0]?.failure_reason).toBe("Error");
      expect(credentials[0]?.failure_reason).not.toContain("access key denied");
      expect(credentials[0]?.provider_resource_id).toBeNull();

      const components = await failingCtx.db
        .selectFrom("credential_components")
        .selectAll()
        .where("credential_id", "=", credentials[0]!.id)
        .execute();
      expect(components).toHaveLength(0);
      const identifiers = await failingCtx.db
        .selectFrom("detection_identifiers")
        .selectAll()
        .where("credential_id", "=", credentials[0]!.id)
        .execute();
      expect(identifiers).toHaveLength(0);

      const accountAfter = await failingCtx.db
        .selectFrom("provider_accounts")
        .selectAll()
        .where("id", "=", account.id)
        .executeTakeFirstOrThrow();
      expect(accountAfter.allocated_count).toBe(0);
      expect(failingFake.users.size).toBe(0);

      const audits = await failingCtx.db
        .selectFrom("audit_logs")
        .selectAll()
        .where("organization_id", "=", workspace.organization.id)
        .where("action", "=", "credential.provisioning_failed")
        .execute();
      expect(audits).toHaveLength(1);
    } finally {
      await failingCtx.close();
    }
  });

  it("distributes credentials across provider accounts and rejects exhausted capacity", async () => {
    const workspace = await createWorkspace(ctx, "capacity");
    const firstAccount = await createProviderAccount(ctx, { capacityLimit: 2 });
    const secondAccount = await createProviderAccount(ctx, { capacityLimit: 2 });
    const tokens = [];
    for (const label of ["A", "B", "C"]) {
      tokens.push(await createHoneytoken(ctx, workspace.headers, `Capacity ${label}`));
    }
    // Insert extra decoys directly to test allocator capacity beyond the
    // per-organization decoy limit.
    for (const label of ["D", "E"]) {
      tokens.push(
        await ctx.db
          .insertInto("honeytokens")
          .values({
            organization_id: workspace.organization.id,
            name: `Capacity ${label}`,
          })
          .returningAll()
          .executeTakeFirstOrThrow(),
      );
    }

    const provision = (tokenId: string) =>
      ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${tokenId}/credentials`,
        headers: workspace.headers,
        payload: {},
      });

    const first = await provision(tokens[0].id);
    expect(first.statusCode).toBe(201);
    expect(first.json().credential.provider_account_id).toBe(firstAccount.id);

    const second = await provision(tokens[1].id);
    expect(second.statusCode).toBe(201);
    expect(second.json().credential.provider_account_id).toBe(secondAccount.id);

    const third = await provision(tokens[2].id);
    expect(third.statusCode).toBe(201);
    expect(third.json().credential.provider_account_id).toBe(firstAccount.id);

    const fourth = await provision(tokens[3].id);
    expect(fourth.statusCode).toBe(201);
    expect(fourth.json().credential.provider_account_id).toBe(secondAccount.id);

    const noCapacity = await provision(tokens[4].id);
    expect(noCapacity.statusCode).toBe(409);
    expect(noCapacity.json().error.code).toBe("capacity_exhausted");
  });

  it("rejects provisioning for archived honeytokens", async () => {
    const workspace = await createWorkspace(ctx, "archived");
    await createProviderAccount(ctx, { capacityLimit: 10 });
    const honeytoken = await createHoneytoken(ctx, workspace.headers, "Archived token");

    const archive = await ctx.app.inject({
      method: "PATCH",
      url: `/api/honeytokens/${honeytoken.id}`,
      headers: workspace.headers,
      payload: { status: "archived" },
    });
    expect(archive.statusCode).toBe(200);

    const response = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers: workspace.headers,
      payload: {},
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("honeytoken_not_active");
  });
});
