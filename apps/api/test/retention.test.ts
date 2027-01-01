import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanupExpiredData } from "@honingbee/core";
import {
  createOrganizationViaHttp,
  createTestContext,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

let sequence = 0;

describe("retention cleanup", () => {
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

  async function createOrganization(label: string) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `retention-${label}-${++sequence}@example.com`,
    });
    return createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
  }

  async function setPlan(
    organizationId: string,
    planCode: "essential",
    status: "active" | "trialing" | "past_due" | "canceled",
  ) {
    await ctx.db
      .insertInto("organization_plans")
      .values({
        organization_id: organizationId,
        plan_code: planCode,
        status,
        source: "admin",
        provider: null,
        provider_customer_id: null,
        provider_subscription_id: null,
        current_period_end: null,
        last_provider_event_created_at: null,
        pending_checkout_id: null,
        pending_checkout_expires_at: null,
        assigned_by_user_id: null,
      })
      .execute();
  }

  it("deletes expired events, notifications, audit logs, and billing webhook events", async () => {
    const now = new Date("2027-01-15T12:00:00.000Z");
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const free = await createOrganization("free");
    const essential = await createOrganization("essential");
    const trialing = await createOrganization("trialing");
    const pastDue = await createOrganization("pastdue");
    const canceled = await createOrganization("canceled");
    await setPlan(essential.id, "essential", "active");
    await setPlan(trialing.id, "essential", "trialing");
    await setPlan(pastDue.id, "essential", "past_due");
    await setPlan(canceled.id, "essential", "canceled");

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

    for (const organization of [free, essential, trialing, pastDue, canceled]) {
      for (const [label, age] of [
        ["recent", 1],
        ["eight", 8],
        ["hundred", 100],
      ] as const) {
        await ctx.db
          .insertInto("events")
          .values({
            organization_id: organization.id,
            provider_account_id: account.id,
            credential_id: null,
            provider_event_id: `${organization.id}-${label}`,
            event_type: "aws_api_call",
            service: "iam.amazonaws.com",
            operation: "ListUsers",
            occurred_at: daysAgo(age),
            outcome: "failure",
            event_data: {},
          })
          .execute();
        await ctx.db
          .insertInto("notifications")
          .values({
            organization_id: organization.id,
            event_id: null,
            investigation_id: null,
            notification_channel_id: null,
            channel: "slack",
            destination: "Slack webhook",
            status: "sent",
            attempts: 1,
            last_error: null,
            next_attempt_at: daysAgo(age),
            last_attempt_at: null,
            sent_at: null,
            created_at: daysAgo(age),
          })
          .execute();
      }
    }

    await ctx.db
      .insertInto("audit_logs")
      .values([
        {
          organization_id: free.id,
          actor_user_id: null,
          actor_type: "system",
          action: "old.audit",
          resource_type: null,
          resource_id: null,
          source_ip: null,
          user_agent: null,
          metadata: {},
          created_at: daysAgo(400),
        },
        {
          organization_id: free.id,
          actor_user_id: null,
          actor_type: "system",
          action: "recent.audit",
          resource_type: null,
          resource_id: null,
          source_ip: null,
          user_agent: null,
          metadata: {},
          created_at: daysAgo(10),
        },
      ])
      .execute();

    await ctx.db
      .insertInto("billing_webhook_events")
      .values([
        {
          provider: "stripe",
          provider_event_id: "evt_old",
          event_type: "customer.subscription.updated",
          event_created_at: daysAgo(40),
          received_at: daysAgo(40),
          processed_at: daysAgo(40),
        },
        {
          provider: "stripe",
          provider_event_id: "evt_recent",
          event_type: "customer.subscription.updated",
          event_created_at: daysAgo(2),
          received_at: daysAgo(2),
          processed_at: daysAgo(2),
        },
      ])
      .execute();

    await ctx.db
      .insertInto("investigations")
      .values([
        {
          organization_id: free.id,
          credential_id: null,
          title: "Old free case",
          description: null,
          status: "resolved",
          severity: "medium",
          confidence: "low",
          classification: null,
          opened_at: daysAgo(10),
          resolved_at: daysAgo(9),
          updated_at: daysAgo(10),
        },
        {
          organization_id: free.id,
          credential_id: null,
          title: "Recent free case",
          description: null,
          status: "open",
          severity: "medium",
          confidence: "low",
          classification: null,
          opened_at: daysAgo(1),
          resolved_at: null,
          updated_at: daysAgo(1),
        },
        {
          organization_id: essential.id,
          credential_id: null,
          title: "Old essential case",
          description: null,
          status: "resolved",
          severity: "medium",
          confidence: "low",
          classification: null,
          opened_at: daysAgo(100),
          resolved_at: daysAgo(99),
          updated_at: daysAgo(100),
        },
      ])
      .execute();

    const result = await cleanupExpiredData(ctx.db, {
      now,
      auditLogRetentionDays: 365,
      billingWebhookEventRetentionDays: 30,
    });
    expect(result).toEqual({
      events: 8,
      notifications: 8,
      investigations: 2,
      auditLogs: 1,
      billingWebhookEvents: 1,
    });
    const remainingInvestigations = await ctx.db
      .selectFrom("investigations")
      .select(["title"])
      .orderBy("title", "asc")
      .execute();
    expect(remainingInvestigations.map((row) => row.title)).toEqual(["Recent free case"]);

    const remainingEvents = await ctx.db
      .selectFrom("events")
      .select(["organization_id", "provider_event_id"])
      .orderBy("provider_event_id", "asc")
      .execute();
    expect(remainingEvents).toHaveLength(7);
    expect(remainingEvents.map((event) => event.provider_event_id).sort()).toEqual(
      [
        `${free.id}-recent`,
        `${essential.id}-recent`,
        `${essential.id}-eight`,
        `${trialing.id}-recent`,
        `${trialing.id}-eight`,
        `${pastDue.id}-recent`,
        `${canceled.id}-recent`,
      ].sort(),
    );

    expect(
      await ctx.db.selectFrom("notifications").selectAll().execute(),
    ).toHaveLength(7);
    const audits = await ctx.db.selectFrom("audit_logs").select(["action"]).execute();
    expect(audits.map((row) => row.action)).toEqual(["recent.audit"]);
    const webhookEvents = await ctx.db
      .selectFrom("billing_webhook_events")
      .select(["provider_event_id"])
      .execute();
    expect(webhookEvents.map((row) => row.provider_event_id)).toEqual(["evt_recent"]);
  });

  it("anchors investigation retention on the latest linked event and cascades event links", async () => {
    const now = new Date("2027-01-15T12:00:00.000Z");
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const free = await createOrganization("anchor");
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", "aws")
      .executeTakeFirstOrThrow();
    const account = await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: "123456789013",
        capacity_limit: 10,
        metadata: {},
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const oldEvent = await ctx.db
      .insertInto("events")
      .values({
        organization_id: free.id,
        provider_account_id: account.id,
        credential_id: null,
        provider_event_id: "anchor-old",
        event_type: "aws_api_call",
        occurred_at: daysAgo(10),
        outcome: "failure",
        event_data: {},
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const recentEvent = await ctx.db
      .insertInto("events")
      .values({
        organization_id: free.id,
        provider_account_id: account.id,
        credential_id: null,
        provider_event_id: "anchor-recent",
        event_type: "aws_api_call",
        occurred_at: daysAgo(1),
        outcome: "failure",
        event_data: {},
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const investigationRows = await ctx.db
      .insertInto("investigations")
      .values([
        {
          organization_id: free.id,
          credential_id: null,
          title: "Touched old case",
          description: null,
          status: "open",
          severity: "medium",
          confidence: "low",
          classification: null,
          opened_at: daysAgo(10),
          resolved_at: null,
          updated_at: daysAgo(1),
        },
        {
          organization_id: free.id,
          credential_id: null,
          title: "Recent activity case",
          description: null,
          status: "open",
          severity: "medium",
          confidence: "low",
          classification: null,
          opened_at: daysAgo(10),
          resolved_at: null,
          updated_at: daysAgo(10),
        },
        {
          organization_id: free.id,
          credential_id: null,
          title: "Cascade case",
          description: null,
          status: "open",
          severity: "medium",
          confidence: "low",
          classification: null,
          opened_at: daysAgo(1),
          resolved_at: null,
          updated_at: daysAgo(1),
        },
      ])
      .returning(["id", "title"])
      .execute();
    const touchedOld = investigationRows.find(
      (row) => row.title === "Touched old case",
    )!;
    const recentCase = investigationRows.find(
      (row) => row.title === "Recent activity case",
    )!;
    const cascade = investigationRows.find((row) => row.title === "Cascade case")!;
    await ctx.db
      .insertInto("investigation_events")
      .values([
        {
          investigation_id: recentCase.id,
          event_id: recentEvent.id,
          relationship: "related",
        },
        {
          investigation_id: cascade.id,
          event_id: oldEvent.id,
          relationship: "triggered",
        },
      ])
      .execute();
    const notification = await ctx.db
      .insertInto("notifications")
      .values({
        organization_id: free.id,
        event_id: oldEvent.id,
        investigation_id: touchedOld.id,
        notification_channel_id: null,
        channel: "slack",
        destination: "Slack webhook",
        status: "sent",
        attempts: 1,
        last_error: null,
        next_attempt_at: daysAgo(1),
        last_attempt_at: null,
        sent_at: null,
        created_at: daysAgo(1),
      })
      .returning("id")
      .executeTakeFirstOrThrow();

    const result = await cleanupExpiredData(ctx.db, { now });
    expect(result.events).toBe(1);
    expect(result.investigations).toBe(1);
    const remaining = await ctx.db
      .selectFrom("investigations")
      .select(["title"])
      .orderBy("title", "asc")
      .execute();
    expect(remaining.map((row) => row.title)).toEqual(["Cascade case", "Recent activity case"]);
    const links = await ctx.db
      .selectFrom("investigation_events")
      .select(["investigation_id", "event_id"])
      .execute();
    expect(links).toEqual([
      { investigation_id: recentCase.id, event_id: recentEvent.id },
    ]);
    const storedNotification = await ctx.db
      .selectFrom("notifications")
      .select(["event_id", "investigation_id"])
      .where("id", "=", notification.id)
      .executeTakeFirstOrThrow();
    expect(storedNotification).toEqual({ event_id: null, investigation_id: null });
  });

  it("deletes in bounded batches across runs", async () => {
    const now = new Date("2027-01-15T12:00:00.000Z");
    const free = await createOrganization("batch");
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", "aws")
      .executeTakeFirstOrThrow();
    const account = await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: "123456789099",
        capacity_limit: 10,
        metadata: {},
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const oldDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    for (let index = 0; index < 3; index += 1) {
      await ctx.db
        .insertInto("events")
        .values({
          organization_id: free.id,
          provider_account_id: account.id,
          credential_id: null,
          provider_event_id: `batch-${index}`,
          event_type: "aws_api_call",
          occurred_at: oldDate,
          outcome: "failure",
          event_data: {},
        })
        .execute();
    }
    const first = await cleanupExpiredData(ctx.db, {
      now,
      batchSize: 1,
      maxBatchesPerTable: 2,
    });
    expect(first.events).toBe(2);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);
    const second = await cleanupExpiredData(ctx.db, { now, batchSize: 1 });
    expect(second.events).toBe(1);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(0);
  });
});
