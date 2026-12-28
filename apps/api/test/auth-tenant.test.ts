import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  TEST_BASE_URL,
  acceptInvitationViaHttp,
  cookieFrom,
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  signInViaHttp,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

describe("authentication, organizations and tenant authorization", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("supports sign up, sign in, organization creation, invitations and acceptance", async () => {
    const owner = await signUpViaHttp(ctx.app, {
      name: "Owner",
      email: "owner@example.com",
    });
    const signedIn = await signInViaHttp(ctx.app, { email: "owner@example.com" });
    expect(signedIn.user.id).toBe(owner.user.id);

    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Acme");
    expect(organization.name).toBe("Acme");

    const memberships = await ctx.db
      .selectFrom("member")
      .selectAll()
      .where("organizationId", "=", organization.id)
      .execute();
    expect(memberships).toHaveLength(1);
    expect(memberships[0]?.role).toBe("owner");

    const sessionResponse = await ctx.app.inject({
      method: "GET",
      url: "/api/auth/get-session",
      headers: { cookie: owner.cookie },
    });
    expect(sessionResponse.statusCode).toBe(200);
    expect(sessionResponse.json().session.activeOrganizationId).toBe(organization.id);

    const member = await signUpViaHttp(ctx.app, {
      name: "Member",
      email: "member@example.com",
    });
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      owner.cookie,
      organization.id,
      "member@example.com",
      "member",
    );

    const storedInvitation = await ctx.db
      .selectFrom("invitation")
      .selectAll()
      .where("id", "=", invitation.id)
      .executeTakeFirstOrThrow();
    expect(storedInvitation.status).toBe("pending");
    expect(storedInvitation.organizationId).toBe(organization.id);

    await acceptInvitationViaHttp(ctx.app, member.cookie, invitation.id);

    const memberRow = await ctx.db
      .selectFrom("member")
      .selectAll()
      .where("organizationId", "=", organization.id)
      .where("userId", "=", member.user.id)
      .executeTakeFirstOrThrow();
    expect(memberRow.role).toBe("member");

    const listResponse = await ctx.app.inject({
      method: "GET",
      url: "/api/honeytokens",
      headers: { cookie: member.cookie, "x-organization-id": organization.id },
    });
    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual([]);
  });

  it("isolates honeytokens by organization and enforces member read-only access", async () => {
    const ownerA = await signUpViaHttp(ctx.app, { name: "Owner A", email: "a@example.com" });
    const ownerB = await signUpViaHttp(ctx.app, { name: "Owner B", email: "b@example.com" });
    const orgA = await createOrganizationViaHttp(ctx.app, ownerA.cookie, "Org A");
    const orgB = await createOrganizationViaHttp(ctx.app, ownerB.cookie, "Org B");

    const tokenBResponse = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: { cookie: ownerB.cookie, "x-organization-id": orgB.id },
      payload: { name: "Org B token" },
    });
    expect(tokenBResponse.statusCode).toBe(201);
    const tokenB = tokenBResponse.json();

    const createA = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: { cookie: ownerA.cookie, "x-organization-id": orgA.id },
      payload: {
        name: "  Git leak token  ",
        description: "Planted in docs",
        placementType: "git_repository",
        placementDescription: "Public docs repo",
        tags: ["docs", "aws"],
      },
    });
    expect(createA.statusCode).toBe(201);
    expect(createA.json()).toMatchObject({
      organization_id: orgA.id,
      name: "Git leak token",
      placement_type: "git_repository",
      tags: ["docs", "aws"],
      created_by_user_id: ownerA.user.id,
      status: "active",
    });

    const listA = await ctx.app.inject({
      method: "GET",
      url: "/api/honeytokens",
      headers: { cookie: ownerA.cookie, "x-organization-id": orgA.id },
    });
    expect(listA.statusCode).toBe(200);
    expect(listA.json().map((token: { id: string }) => token.id)).toEqual([createA.json().id]);

    const crossOrgRead = await ctx.app.inject({
      method: "GET",
      url: `/api/honeytokens/${tokenB.id}`,
      headers: { cookie: ownerA.cookie, "x-organization-id": orgA.id },
    });
    expect(crossOrgRead.statusCode).toBe(404);

    const spoofedOrgHeader = await ctx.app.inject({
      method: "GET",
      url: `/api/honeytokens/${tokenB.id}`,
      headers: { cookie: ownerA.cookie, "x-organization-id": orgB.id },
    });
    expect(spoofedOrgHeader.statusCode).toBe(403);
    expect(spoofedOrgHeader.json().error.code).toBe("not_organization_member");

    const spoofedCreate = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: { cookie: ownerA.cookie, "x-organization-id": orgB.id },
      payload: { name: "Injected" },
    });
    expect(spoofedCreate.statusCode).toBe(403);

    const member = await signUpViaHttp(ctx.app, {
      name: "Member A",
      email: "member-a@example.com",
    });
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      ownerA.cookie,
      orgA.id,
      "member-a@example.com",
      "member",
    );
    await acceptInvitationViaHttp(ctx.app, member.cookie, invitation.id);

    const memberHeaders = { cookie: member.cookie, "x-organization-id": orgA.id };
    const memberRead = await ctx.app.inject({
      method: "GET",
      url: "/api/honeytokens",
      headers: memberHeaders,
    });
    expect(memberRead.statusCode).toBe(200);
    expect(memberRead.json()).toHaveLength(1);

    const memberCreate = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: memberHeaders,
      payload: { name: "Should fail" },
    });
    expect(memberCreate.statusCode).toBe(403);
    expect(memberCreate.json().error.code).toBe("permission_denied");

    const memberUpdate = await ctx.app.inject({
      method: "PATCH",
      url: `/api/honeytokens/${createA.json().id}`,
      headers: memberHeaders,
      payload: { name: "Renamed" },
    });
    expect(memberUpdate.statusCode).toBe(403);

    const memberSpoofOrg = await ctx.app.inject({
      method: "GET",
      url: "/api/honeytokens",
      headers: { cookie: member.cookie, "x-organization-id": orgB.id },
    });
    expect(memberSpoofOrg.statusCode).toBe(403);
    expect(memberSpoofOrg.json().error.code).toBe("not_organization_member");

    const unauthenticated = await ctx.app.inject({
      method: "GET",
      url: "/api/honeytokens",
      headers: { "x-organization-id": orgA.id },
    });
    expect(unauthenticated.statusCode).toBe(401);

    const noOrganization = await signUpViaHttp(ctx.app, {
      name: "No Org",
      email: "no-org@example.com",
    });
    const noOrgResponse = await ctx.app.inject({
      method: "GET",
      url: "/api/honeytokens",
      headers: { cookie: noOrganization.cookie },
    });
    expect(noOrgResponse.statusCode).toBe(400);
    expect(noOrgResponse.json().error.code).toBe("organization_required");
  });

  it("limits each organization to three decoys", async () => {
    const owner = await signUpViaHttp(ctx.app, {
      name: "Limit Owner",
      email: "limit@example.com",
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Limit Org");
    const headers = { cookie: owner.cookie, "x-organization-id": organization.id };

    for (const name of ["One", "Two", "Three"]) {
      const created = await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers,
        payload: { name },
      });
      expect(created.statusCode).toBe(201);
    }
    const blocked = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers,
      payload: { name: "Four" },
    });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error.code).toBe("honeytoken_limit_reached");
    expect(
      await ctx.db
        .selectFrom("audit_logs")
        .selectAll()
        .where("organization_id", "=", organization.id)
        .where("action", "=", "honeytoken.created")
        .execute(),
    ).toHaveLength(3);

    const firstToken = await ctx.db
      .selectFrom("honeytokens")
      .select("id")
      .where("organization_id", "=", organization.id)
      .limit(1)
      .executeTakeFirstOrThrow();
    const archived = await ctx.app.inject({
      method: "PATCH",
      url: `/api/honeytokens/${firstToken.id}`,
      headers,
      payload: { status: "archived" },
    });
    expect(archived.statusCode).toBe(200);
    const blockedAfterArchive = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers,
      payload: { name: "Four after archive" },
    });
    expect(blockedAfterArchive.statusCode).toBe(409);
    expect(blockedAfterArchive.json().error.code).toBe("honeytoken_limit_reached");

    const concurrentOwner = await signUpViaHttp(ctx.app, {
      name: "Concurrent Owner",
      email: "limit-concurrent@example.com",
    });
    const concurrentOrg = await createOrganizationViaHttp(
      ctx.app,
      concurrentOwner.cookie,
      "Concurrent Limit Org",
    );
    const concurrentHeaders = {
      cookie: concurrentOwner.cookie,
      "x-organization-id": concurrentOrg.id,
    };
    const concurrentResponses = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        ctx.app.inject({
          method: "POST",
          url: "/api/honeytokens",
          headers: concurrentHeaders,
          payload: { name: `Concurrent ${index}` },
        }),
      ),
    );
    expect(concurrentResponses.filter((response) => response.statusCode === 201)).toHaveLength(3);
    expect(concurrentResponses.filter((response) => response.statusCode === 409)).toHaveLength(2);
    expect(
      await ctx.db
        .selectFrom("honeytokens")
        .selectAll()
        .where("organization_id", "=", concurrentOrg.id)
        .execute(),
    ).toHaveLength(3);

    const otherOwner = await signUpViaHttp(ctx.app, {
      name: "Other Limit Owner",
      email: "limit-other@example.com",
    });
    const otherOrg = await createOrganizationViaHttp(
      ctx.app,
      otherOwner.cookie,
      "Other Limit Org",
    );
    const otherCreated = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: { cookie: otherOwner.cookie, "x-organization-id": otherOrg.id },
      payload: { name: "Separate limit" },
    });
    expect(otherCreated.statusCode).toBe(201);
  });

  it("updates honeytoken metadata, archives and restores it, and writes audit logs", async () => {
    const owner = await signUpViaHttp(ctx.app, { name: "Owner", email: "audit@example.com" });
    const org = await createOrganizationViaHttp(ctx.app, owner.cookie, "Audit Org");
    const headers = { cookie: owner.cookie, "x-organization-id": org.id };

    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers,
      payload: { name: "Original", tags: ["one"] },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id;

    const patched = await ctx.app.inject({
      method: "PATCH",
      url: `/api/honeytokens/${id}`,
      headers,
      payload: { name: "Renamed", description: null, tags: ["two"], status: "archived" },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({
      name: "Renamed",
      description: null,
      tags: ["two"],
      status: "archived",
    });
    expect(patched.json().archived_at).toBeTruthy();

    const restored = await ctx.app.inject({
      method: "PATCH",
      url: `/api/honeytokens/${id}`,
      headers,
      payload: { status: "active" },
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json().status).toBe("active");
    expect(restored.json().archived_at).toBeNull();

    const invalid = await ctx.app.inject({
      method: "PATCH",
      url: `/api/honeytokens/${id}`,
      headers,
      payload: {},
    });
    expect(invalid.statusCode).toBe(400);

    const invalidCreate = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers,
      payload: { name: "   " },
    });
    expect(invalidCreate.statusCode).toBe(400);

    const audits = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("organization_id", "=", org.id)
      .orderBy("created_at", "asc")
      .execute();
    expect(audits.map((entry) => entry.action)).toEqual([
      "honeytoken.created",
      "honeytoken.updated",
      "honeytoken.updated",
    ]);
    expect(audits[0]).toMatchObject({
      actor_user_id: owner.user.id,
      resource_type: "honeytoken",
      resource_id: id,
    });
  });

  it("allows cross-origin browser auth requests from configured web origins", async () => {
    const preflight = await ctx.app.inject({
      method: "OPTIONS",
      url: "/api/auth/sign-in/email",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(preflight.headers["access-control-allow-credentials"]).toBe("true");
    expect(String(preflight.headers["access-control-allow-methods"])).toContain("POST");
    expect(String(preflight.headers["access-control-allow-headers"]).toLowerCase()).toContain(
      "content-type",
    );
  });

  it("accepts browser organization creation from a configured trusted web origin", async () => {
    const owner = await signUpViaHttp(ctx.app, {
      name: "Browser Owner",
      email: "browser-owner@example.com",
    });
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/organization/create",
      headers: { cookie: owner.cookie, origin: "http://localhost:5173" },
      payload: { name: "Browser Org", slug: "browser-org" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().id).toBeTruthy();
  });

  it("returns session cookie data from the Auth HTTP bridge for org endpoints", async () => {
    const owner = await signUpViaHttp(ctx.app, { name: "Owner", email: "bridge@example.com" });
    const org = await createOrganizationViaHttp(ctx.app, owner.cookie, "Bridge Org");

    const setActive = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/organization/set-active",
      headers: { cookie: owner.cookie, origin: TEST_BASE_URL },
      payload: { organizationId: org.id },
    });
    expect(setActive.statusCode).toBe(200);

    const orgList = await ctx.app.inject({
      method: "GET",
      url: "/api/auth/organization/list",
      headers: { cookie: owner.cookie },
    });
    expect(orgList.statusCode).toBe(200);
    expect(orgList.json().map((item: { id: string }) => item.id)).toContain(org.id);

    const signUpResponse = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { origin: TEST_BASE_URL },
      payload: { name: "Cookies", email: "cookies@example.com", password: "password1234" },
    });
    expect(cookieFrom(signUpResponse)).toContain("better-auth.session_token=");
  });
});
