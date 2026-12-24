import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createTestContext,
  resetTestData,
  signInViaHttp,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

describe("platform admin AWS deployment registry", () => {
  let ctx: TestContext;
  let adminId: string;
  let adminCookie: string;

  beforeAll(async () => {
    ctx = await createTestContext({ platformAdminUserIds: [] });
    await resetTestData(ctx.db);

    const admin = await ctx.auth.api.signUpEmail({
      body: { name: "Admin", email: "platform-admin@example.com", password: "password1234" },
    });
    adminId = admin.user.id;
    await ctx.close();

    ctx = await createTestContext({ platformAdminUserIds: [adminId] });
    const signedIn = await signInViaHttp(ctx.app, { email: "platform-admin@example.com" });
    adminCookie = signedIn.cookie;
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("registers, lists and updates deployments with capacity checks and audit logs", async () => {
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/deployments",
      headers: { cookie: adminCookie },
      payload: {
        providerCode: "aws",
        externalId: "111122223333",
        name: "Honeytoken account 1",
        capacityLimit: 3750,
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      provider_code: "aws",
      external_id: "111122223333",
      name: "Honeytoken account 1",
      status: "active",
      capacity_limit: 3750,
      allocated_count: 0,
    });
    const deploymentId = created.json().id;

    const listed = await ctx.app.inject({
      method: "GET",
      url: "/api/admin/deployments",
      headers: { cookie: adminCookie },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().map((item: { id: string }) => item.id)).toEqual([deploymentId]);

    const updated = await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/deployments/${deploymentId}`,
      headers: { cookie: adminCookie },
      payload: { capacityLimit: 4000, status: "maintenance", name: null },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({
      capacity_limit: 4000,
      status: "maintenance",
      name: null,
    });

    const duplicate = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/deployments",
      headers: { cookie: adminCookie },
      payload: { providerCode: "aws", externalId: "111122223333", capacityLimit: 10 },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe("deployment_exists");

    const unknownProvider = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/deployments",
      headers: { cookie: adminCookie },
      payload: { providerCode: "gcp", externalId: "proj-1", capacityLimit: 10 },
    });
    expect(unknownProvider.statusCode).toBe(400);
    expect(unknownProvider.json().error.code).toBe("unknown_provider");

    const invalidCapacity = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/deployments",
      headers: { cookie: adminCookie },
      payload: { providerCode: "aws", externalId: "999988887777", capacityLimit: 0 },
    });
    expect(invalidCapacity.statusCode).toBe(400);

    await ctx.db
      .updateTable("provider_deployments")
      .set({ allocated_count: 10 })
      .where("id", "=", deploymentId)
      .execute();
    const belowAllocated = await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/deployments/${deploymentId}`,
      headers: { cookie: adminCookie },
      payload: { capacityLimit: 5 },
    });
    expect(belowAllocated.statusCode).toBe(409);
    expect(belowAllocated.json().error.code).toBe("capacity_below_allocated");

    const audits = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("resource_type", "=", "provider_deployment")
      .orderBy("created_at", "asc")
      .execute();
    expect(audits.map((entry) => entry.action)).toEqual([
      "deployment.registered",
      "deployment.updated",
    ]);
    expect(audits[0]).toMatchObject({
      actor_type: "administrator",
      actor_user_id: adminId,
      resource_id: deploymentId,
    });
  });

  it("rejects non-admins and unauthenticated callers", async () => {
    const customer = await signUpViaHttp(ctx.app, {
      name: "Customer",
      email: "customer@example.com",
    });

    const nonAdminList = await ctx.app.inject({
      method: "GET",
      url: "/api/admin/deployments",
      headers: { cookie: customer.cookie },
    });
    expect(nonAdminList.statusCode).toBe(403);
    expect(nonAdminList.json().error.code).toBe("platform_admin_required");

    const nonAdminCreate = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/deployments",
      headers: { cookie: customer.cookie },
      payload: { providerCode: "aws", externalId: "444455556666", capacityLimit: 100 },
    });
    expect(nonAdminCreate.statusCode).toBe(403);

    const anonymous = await ctx.app.inject({
      method: "GET",
      url: "/api/admin/deployments",
    });
    expect(anonymous.statusCode).toBe(401);
  });
});
