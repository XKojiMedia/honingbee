import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createOrganizationViaHttp,
  createTestContext,
  resetTestData,
  signInViaHttp,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

const SLACK_URL = "https://hooks.slack.com/services/T000/B000/XXXX";
let sequence = 0;

describe("organization plans and limits", () => {
  let ctx: TestContext;
  let adminId: string;
  let adminCookie: string;

  beforeAll(async () => {
    ctx = await createTestContext({ platformAdminUserIds: [] });
    await resetTestData(ctx.db);
    const admin = await ctx.auth.api.signUpEmail({
      body: { name: "Plan Admin", email: "plan-admin@example.com", password: "password1234" },
    });
    adminId = admin.user.id;
    await ctx.close();

    ctx = await createTestContext({ platformAdminUserIds: [adminId] });
    const signedIn = await signInViaHttp(ctx.app, { email: "plan-admin@example.com" });
    adminCookie = signedIn.cookie;
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function createWorkspace(label: string) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `plan-${label}-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
    const headers = { cookie: owner.cookie, "x-organization-id": organization.id };
    return { owner, organization, headers };
  }

  it("starts organizations on Free and exposes plan limits and usage", async () => {
    const workspace = await createWorkspace("default");

    const plan = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(plan.statusCode).toBe(200);
    expect(plan.headers["cache-control"]).toBe("no-store");
    expect(plan.json()).toMatchObject({
      planCode: "free",
      planName: "Free",
      status: "active",
      source: "default",
      limits: {
        decoys: 3,
        notificationChannels: 1,
        activityRetentionDays: 7,
      },
      features: {
        activityExport: false,
        emailAlerts: false,
        investigations: false,
      },
      usage: { decoys: 0, notificationChannels: 0 },
      canManageBilling: true,
      billingAvailable: false,
    });

    const anonymous = await ctx.app.inject({ method: "GET", url: "/api/plan" });
    expect(anonymous.statusCode).toBe(401);

    const outsider = await signUpViaHttp(ctx.app, {
      name: "Plan Outsider",
      email: `plan-outsider-${++sequence}@example.com`,
    });
    const outsiderPlan = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: {
        cookie: outsider.cookie,
        "x-organization-id": workspace.organization.id,
      },
    });
    expect(outsiderPlan.statusCode).toBe(403);
  });

  it("enforces decoy limits by plan", async () => {
    const workspace = await createWorkspace("decoys");
    for (let index = 1; index <= 3; index += 1) {
      const created = await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers: workspace.headers,
        payload: { name: `Free decoy ${index}` },
      });
      expect(created.statusCode).toBe(201);
    }
    const freeBlocked = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: workspace.headers,
      payload: { name: "Free decoy 4" },
    });
    expect(freeBlocked.statusCode).toBe(409);
    expect(freeBlocked.json().error.code).toBe("honeytoken_limit_reached");

    await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential" },
    });
    for (let index = 4; index <= 10; index += 1) {
      const created = await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers: workspace.headers,
        payload: { name: `Essential decoy ${index}` },
      });
      expect(created.statusCode).toBe(201);
    }
    const essentialBlocked = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers: workspace.headers,
      payload: { name: "Essential decoy 11" },
    });
    expect(essentialBlocked.statusCode).toBe(409);
    expect(essentialBlocked.json().error.code).toBe("honeytoken_limit_reached");
  });

  it("lists organizations and assigns plans as a platform admin with audit logging", async () => {
    const workspace = await createWorkspace("upgrade");

    const nonAdminList = await ctx.app.inject({
      method: "GET",
      url: "/api/admin/organizations",
      headers: workspace.headers,
    });
    expect(nonAdminList.statusCode).toBe(404);
    expect(nonAdminList.json().error.code).toBe("not_found");

    const nonAdminPatch = await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: workspace.headers,
      payload: { planCode: "essential" },
    });
    expect(nonAdminPatch.statusCode).toBe(404);

    const listed = await ctx.app.inject({
      method: "GET",
      url: "/api/admin/organizations",
      headers: { cookie: adminCookie },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.headers["cache-control"]).toBe("no-store");
    expect(listed.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          organizationId: workspace.organization.id,
          organizationName: "upgrade Org",
          planCode: "free",
          limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
        }),
      ]),
    );

    const assigned = await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential" },
    });
    expect(assigned.statusCode).toBe(200);
    expect(assigned.headers["cache-control"]).toBe("no-store");
    expect(assigned.json()).toMatchObject({
      organizationId: workspace.organization.id,
      planCode: "essential",
      planName: "Essential",
      status: "active",
      source: "admin",
      limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
    });

    const invalid = await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "business" },
    });
    expect(invalid.statusCode).toBe(400);

    const extraField = await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential", status: "canceled" },
    });
    expect(extraField.statusCode).toBe(400);

    const unknown = await ctx.app.inject({
      method: "PATCH",
      url: "/api/admin/organizations/missing-org/plan",
      headers: { cookie: adminCookie },
      payload: { planCode: "free" },
    });
    expect(unknown.statusCode).toBe(404);

    const tenantPlan = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(tenantPlan.json().planCode).toBe("essential");

    const audit = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("organization_id", "=", workspace.organization.id)
      .where("action", "=", "organization_plan.updated")
      .executeTakeFirstOrThrow();
    expect(audit).toMatchObject({
      organization_id: workspace.organization.id,
      actor_user_id: adminId,
      actor_type: "administrator",
      resource_type: "organization_plan",
      resource_id: workspace.organization.id,
      metadata: {
        planCode: "essential",
        previousPlanCode: null,
        previousEffectivePlanCode: "free",
        previousStatus: null,
        previousSource: null,
        source: "admin",
      },
    });
  });

  it("enforces notification channel limits by plan", async () => {
    const workspace = await createWorkspace("channels");

    const first = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Primary", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(first.statusCode).toBe(201);

    const blocked = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Second", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error.code).toBe("notification_channel_limit_reached");

    await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential" },
    });

    const second = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Second", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(second.statusCode).toBe(201);
    const third = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Third", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(third.statusCode).toBe(201);
    const fourth = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Fourth", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(fourth.statusCode).toBe(409);
    expect(fourth.json().error.code).toBe("notification_channel_limit_reached");
  });

  it("serializes concurrent channel creation at the plan limit", async () => {
    const workspace = await createWorkspace("concurrent-channels");
    const responses = await Promise.all(
      ["Concurrent A", "Concurrent B"].map((name) =>
        ctx.app.inject({
          method: "POST",
          url: "/api/notifications/channels",
          headers: workspace.headers,
          payload: { name, providerCode: "slack", webhookUrl: SLACK_URL },
        }),
      ),
    );
    expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409]);
    const blocked = responses.find((response) => response.statusCode === 409);
    expect(blocked?.json().error.code).toBe("notification_channel_limit_reached");
    const rows = await ctx.db
      .selectFrom("notification_channels")
      .selectAll()
      .where("organization_id", "=", workspace.organization.id)
      .execute();
    expect(rows).toHaveLength(1);
  });

  it("treats canceled plans as Free and blocks new channels after downgrade", async () => {
    const workspace = await createWorkspace("downgrade");
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential" },
    });
    for (const name of ["First", "Second"]) {
      const created = await ctx.app.inject({
        method: "POST",
        url: "/api/notifications/channels",
        headers: workspace.headers,
        payload: { name, providerCode: "slack", webhookUrl: SLACK_URL },
      });
      expect(created.statusCode).toBe(201);
    }
    await ctx.db
      .updateTable("organization_plans")
      .set({ status: "canceled" })
      .where("organization_id", "=", workspace.organization.id)
      .execute();

    const plan = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(plan.json()).toMatchObject({
      planCode: "free",
      status: "canceled",
      usage: { notificationChannels: 2 },
    });

    const blocked = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Third", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error.code).toBe("notification_channel_limit_reached");
    const list = await ctx.app.inject({
      method: "GET",
      url: "/api/notifications/channels",
      headers: workspace.headers,
    });
    expect(list.json()).toHaveLength(2);
  });

  it("applies activity retention by plan", async () => {
    const workspace = await createWorkspace("retention");
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", "aws")
      .executeTakeFirstOrThrow();
    const account = await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: "123456789012",
        capacity_limit: 10,
        metadata: {},
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    await ctx.db
      .insertInto("events")
      .values({
        organization_id: workspace.organization.id,
        provider_account_id: account.id,
        credential_id: null,
        provider_event_id: "old-event",
        event_type: "aws_api_call",
        service: "iam.amazonaws.com",
        operation: "ListUsers",
        occurred_at: oldDate,
        outcome: "failure",
        event_data: {},
      })
      .execute();

    const freeEvents = await ctx.app.inject({
      method: "GET",
      url: "/api/events",
      headers: workspace.headers,
    });
    expect(freeEvents.json()).toEqual([]);

    await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${workspace.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential" },
    });
    const essentialEvents = await ctx.app.inject({
      method: "GET",
      url: "/api/events",
      headers: workspace.headers,
    });
    expect(essentialEvents.json()).toHaveLength(1);
    expect(essentialEvents.json()[0].operation).toBe("ListUsers");

    const fresh = await createWorkspace("export");
    const freshProvider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", "aws")
      .executeTakeFirstOrThrow();
    const freshAccount = await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: freshProvider.id,
        external_id: "123456789013",
        capacity_limit: 10,
        metadata: {},
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await ctx.db
      .insertInto("events")
      .values({
        organization_id: fresh.organization.id,
        provider_account_id: freshAccount.id,
        credential_id: null,
        provider_event_id: "export-event",
        event_type: "aws_api_call",
        service: "iam.amazonaws.com",
        operation: "ListUsers",
        occurred_at: new Date(),
        outcome: "failure",
        event_data: { errorCode: "AccessDenied" },
      })
      .execute();
    const freeExport = await ctx.app.inject({
      method: "GET",
      url: "/api/events/export",
      headers: fresh.headers,
    });
    expect(freeExport.statusCode).toBe(403);
    expect(freeExport.json().error.code).toBe("plan_upgrade_required");

    await ctx.app.inject({
      method: "PATCH",
      url: `/api/admin/organizations/${fresh.organization.id}/plan`,
      headers: { cookie: adminCookie },
      payload: { planCode: "essential" },
    });
    const essentialExport = await ctx.app.inject({
      method: "GET",
      url: "/api/events/export",
      headers: fresh.headers,
    });
    expect(essentialExport.statusCode).toBe(200);
    expect(essentialExport.headers["content-type"]).toContain("text/csv");
    expect(essentialExport.headers["cache-control"]).toBe("no-store");
    expect(essentialExport.headers["content-disposition"]).toContain("attachment");
    expect(essentialExport.body).toContain(
      "occurred_at,received_at,service,operation,outcome,source_ip,region,access_key_id,error_code,credential_id,honeytoken_name",
    );
    expect(essentialExport.body).toContain("iam.amazonaws.com,ListUsers,failure");
    expect(essentialExport.body).toContain("AccessDenied");
  });
});
