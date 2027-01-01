import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AWS_PROVIDER_CODE, AwsIamCredentialProvider } from "@honingbee/providers-aws";
import {
  NotificationDeliveryService,
  createDefaultNotificationProviderRegistry,
} from "@honingbee/core";
import { createFakeAwsClient } from "../../../packages/providers/aws/test/fake-iam-client";
import {
  acceptInvitationViaHttp,
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  setTestOrganizationPlan,
  signUpViaHttp,
  testCredentialKeyring,
  type TestContext,
} from "./helpers";

const INGEST_KEY = "test-honeybee-ingest-key-0123456789abcdef";
const SLACK_URL = "https://hooks.slack.com/services/T000/B000/XXXX";
const DISCORD_URL = "https://discord.com/api/webhooks/123456789/abcdefghijklmnopqrstuvwxyz";
let sequence = 0;

describe("notification channels and delivery", () => {
  let ctx: TestContext;
  const fakeAws = createFakeAwsClient();

  beforeAll(async () => {
    ctx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(fakeAws.client),
      detectionIngestApiKey: INGEST_KEY,
      notificationProviderRegistry: createDefaultNotificationProviderRegistry({
        email: { apiKey: "re_test_notify_key", from: "Honingbee <alerts@honingbee.test>" },
      }),
    });
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
    fakeAws.users.clear();
    fakeAws.keys.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function createWorkspace(label: string) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `notify-${label}-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
    return {
      owner,
      organization,
      headers: { cookie: owner.cookie, "x-organization-id": organization.id },
    };
  }

  async function seedCredential(headers: Record<string, string>, accountExternalId: string) {
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", AWS_PROVIDER_CODE)
      .executeTakeFirstOrThrow();
    await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: accountExternalId,
        capacity_limit: 10,
        metadata: {},
      })
      .execute();
    const honeytoken = (
      await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers,
        payload: { name: "Notify decoy" },
      })
    ).json();
    const created = (
      await ctx.app.inject({
        method: "POST",
        url: `/api/honeytokens/${honeytoken.id}/credentials`,
        headers,
        payload: {},
      })
    ).json();
    return {
      honeytoken,
      credentialId: created.credential.id as string,
      accessKeyId: created.detectionIdentifiers[0].value as string,
    };
  }

  function cloudTrailEvent(accountId: string, eventId: string, accessKeyId: string) {
    return {
      version: "0",
      id: `eventbridge-${eventId}`,
      "detail-type": "AWS API Call via CloudTrail",
      source: "aws.iam",
      account: accountId,
      time: new Date().toISOString(),
      region: "us-east-1",
      detail: {
        eventVersion: "1.09",
        eventID: eventId,
        eventSource: "iam.amazonaws.com",
        eventName: "ListUsers",
        eventTime: new Date().toISOString(),
        awsRegion: "us-east-1",
        recipientAccountId: accountId,
        sourceIPAddress: "203.0.113.10",
        errorCode: "AccessDenied",
        userIdentity: {
          type: "IAMUser",
          accessKeyId,
          arn: `arn:aws:iam::${accountId}:user/ht-test`,
        },
        requestID: `request-${eventId}`,
        responseElements: {
          credentials: { secretAccessKey: "must-not-be-stored" },
        },
      },
    };
  }

  it("manages encrypted channels, tests sends, and enforces tenant/role isolation", async () => {
    const workspace = await createWorkspace("channels");
    const others = await createWorkspace("others");

    const providerList = await ctx.app.inject({
      method: "GET",
      url: "/api/notifications/providers",
      headers: workspace.headers,
    });
    expect(providerList.statusCode).toBe(200);
    expect(providerList.json().map((provider: { providerCode: string }) => provider.providerCode)).toEqual([
      "slack",
      "discord",
      "email",
    ]);

    const invalid = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Bad", providerCode: "slack", webhookUrl: "http://evil.example/x" },
    });
    expect(invalid.statusCode).toBe(400);

    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Slack alerts", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(created.statusCode).toBe(201);
    expect(created.headers["cache-control"]).toBe("no-store");
    const channel = created.json();
    expect(channel).toMatchObject({
      organization_id: workspace.organization.id,
      name: "Slack alerts",
      provider_code: "slack",
      destination: "Slack webhook",
      enabled: true,
    });
    expect(JSON.stringify(created.body)).not.toContain("hooks.slack.com");
    expect(created.body).not.toContain("webhookUrl");

    const components = await ctx.db
      .selectFrom("notification_channel_components")
      .selectAll()
      .where("channel_id", "=", channel.id)
      .execute();
    expect(components).toHaveLength(1);
    expect(components[0]?.ciphertext.toString("utf8")).not.toContain("hooks.slack.com");

    const duplicate = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "slack ALERTS", providerCode: "discord", webhookUrl: DISCORD_URL },
    });
    expect(duplicate.statusCode).toBe(409);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const tested = await ctx.app.inject({
      method: "POST",
      url: `/api/notifications/channels/${channel.id}/test`,
      headers: workspace.headers,
    });
    expect(tested.statusCode).toBe(200);
    expect(tested.json()).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      SLACK_URL,
      expect.objectContaining({ method: "POST", redirect: "error" }),
    );
    const delivery = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("notification_channel_id", "=", channel.id)
      .executeTakeFirstOrThrow();
    expect(delivery).toMatchObject({
      status: "sent",
      attempts: 1,
      event_id: null,
      channel: "slack",
    });
    expect(delivery.sent_at).toBeInstanceOf(Date);

    fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
    const failedTest = await ctx.app.inject({
      method: "POST",
      url: `/api/notifications/channels/${channel.id}/test`,
      headers: workspace.headers,
    });
    expect(failedTest.statusCode).toBe(502);
    expect(failedTest.body).not.toContain("hooks.slack.com");
    const failedRow = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("notification_channel_id", "=", channel.id)
      .where("status", "=", "failed")
      .executeTakeFirstOrThrow();
    expect(failedRow.last_error).toContain("http_429");

    const updated = await ctx.app.inject({
      method: "PATCH",
      url: `/api/notifications/channels/${channel.id}`,
      headers: workspace.headers,
      payload: { enabled: false, webhookUrl: SLACK_URL },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({
      enabled: false,
      provider_code: "slack",
      destination: "Slack webhook",
    });
    const updatedComponent = await ctx.db
      .selectFrom("notification_channel_components")
      .selectAll()
      .where("channel_id", "=", channel.id)
      .executeTakeFirstOrThrow();
    expect(updatedComponent.ciphertext.toString("utf8")).not.toContain("hooks.slack.com");

    const crossOrg = await ctx.app.inject({
      method: "POST",
      url: `/api/notifications/channels/${channel.id}/test`,
      headers: others.headers,
    });
    expect(crossOrg.statusCode).toBe(404);

    const member = await signUpViaHttp(ctx.app, {
      name: "Notify Member",
      email: `notify-member-${++sequence}@example.com`,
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
      url: "/api/notifications/channels",
      headers: memberHeaders,
    });
    expect(memberList.statusCode).toBe(200);
    const memberAccess = await ctx.app.inject({
      method: "GET",
      url: "/api/notifications/access",
      headers: memberHeaders,
    });
    expect(memberAccess.statusCode).toBe(200);
    expect(memberAccess.json()).toEqual({ canManage: false });
    const ownerAccess = await ctx.app.inject({
      method: "GET",
      url: "/api/notifications/access",
      headers: workspace.headers,
    });
    expect(ownerAccess.json()).toEqual({ canManage: true });
    const memberCreate = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: memberHeaders,
      payload: { name: "Member", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    expect(memberCreate.statusCode).toBe(403);

    const deleted = await ctx.app.inject({
      method: "DELETE",
      url: `/api/notifications/channels/${channel.id}`,
      headers: workspace.headers,
    });
    expect(deleted.statusCode).toBe(204);
    expect(
      await ctx.db.selectFrom("notification_channels").selectAll().execute(),
    ).toHaveLength(0);
  });

  it("creates Resend email channels without storing webhook secrets and sends test emails", async () => {
    const workspace = await createWorkspace("email");
    const invalid = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Bad email", providerCode: "email", email: "not-an-email" },
    });
    expect(invalid.statusCode).toBe(400);
    const freeBlocked = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Free email", providerCode: "email", email: "security@example.com" },
    });
    expect(freeBlocked.statusCode).toBe(403);
    expect(freeBlocked.json().error.code).toBe("plan_upgrade_required");

    await setTestOrganizationPlan(ctx.db, workspace.organization.id, "essential");
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Security email", providerCode: "email", email: " security@example.com " },
    });
    expect(created.statusCode).toBe(201);
    expect(created.headers["cache-control"]).toBe("no-store");
    expect(created.body).not.toContain("re_test_notify_key");
    const channel = created.json();
    expect(channel).toMatchObject({
      provider_code: "email",
      destination: "security@example.com",
    });
    const components = await ctx.db
      .selectFrom("notification_channel_components")
      .selectAll()
      .where("channel_id", "=", channel.id)
      .execute();
    expect(components).toHaveLength(0);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const tested = await ctx.app.inject({
      method: "POST",
      url: `/api/notifications/channels/${channel.id}/test`,
      headers: workspace.headers,
    });
    expect(tested.statusCode).toBe(200);
    expect(tested.json()).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        headers: expect.objectContaining({ authorization: "Bearer re_test_notify_key" }),
      }),
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({
      from: "Honingbee <alerts@honingbee.test>",
      to: ["security@example.com"],
      subject: "Test notification",
    });
    expect(body.text).toContain("This is a test alert from Honingbee.");
    const delivery = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("notification_channel_id", "=", channel.id)
      .executeTakeFirstOrThrow();
    expect(delivery).toMatchObject({
      channel: "email",
      destination: "security@example.com",
      status: "sent",
    });

    const updated = await ctx.app.inject({
      method: "PATCH",
      url: `/api/notifications/channels/${channel.id}`,
      headers: workspace.headers,
      payload: { email: "alerts@example.com" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ destination: "alerts@example.com" });

    await setTestOrganizationPlan(ctx.db, workspace.organization.id, "free");
    const blockedTest = await ctx.app.inject({
      method: "POST",
      url: `/api/notifications/channels/${channel.id}/test`,
      headers: workspace.headers,
    });
    expect(blockedTest.statusCode).toBe(403);
    expect(blockedTest.json().error.code).toBe("plan_upgrade_required");
    const blockedUpdate = await ctx.app.inject({
      method: "PATCH",
      url: `/api/notifications/channels/${channel.id}`,
      headers: workspace.headers,
      payload: { email: "other@example.com" },
    });
    expect(blockedUpdate.statusCode).toBe(403);
    expect(blockedUpdate.json().error.code).toBe("plan_upgrade_required");
    const blockedEnable = await ctx.app.inject({
      method: "PATCH",
      url: `/api/notifications/channels/${channel.id}`,
      headers: workspace.headers,
      payload: { enabled: true },
    });
    expect(blockedEnable.statusCode).toBe(403);
    expect(blockedEnable.json().error.code).toBe("plan_upgrade_required");
  });

  it("skips enabled email channels when enqueueing notifications on Free", async () => {
    const workspace = await createWorkspace("free-enqueue");
    const accountId = "111122223333";
    const seed = await seedCredential(workspace.headers, accountId);
    const slackChannel = await ctx.db
      .insertInto("notification_channels")
      .values({
        organization_id: workspace.organization.id,
        name: "Slack alerts",
        provider_code: "slack",
        destination: "Slack webhook",
        enabled: true,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await ctx.db
      .insertInto("notification_channels")
      .values({
        organization_id: workspace.organization.id,
        name: "Security email",
        provider_code: "email",
        destination: "security@example.com",
        enabled: true,
      })
      .execute();

    await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: cloudTrailEvent(accountId, "free-skip-email-1", seed.accessKeyId),
    });
    const rows = await ctx.db.selectFrom("notifications").selectAll().execute();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      notification_channel_id: slackChannel.id,
      channel: "slack",
      investigation_id: null,
    });
  });

  it("fails closed when delivering a queued email notification on Free", async () => {
    const workspace = await createWorkspace("free-delivery");
    const accountId = "111122223333";
    const seed = await seedCredential(workspace.headers, accountId);
    const emailChannel = await ctx.db
      .insertInto("notification_channels")
      .values({
        organization_id: workspace.organization.id,
        name: "Security email",
        provider_code: "email",
        destination: "security@example.com",
        enabled: true,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: cloudTrailEvent(accountId, "free-delivery-1", seed.accessKeyId),
    });
    const event = await ctx.db
      .selectFrom("events")
      .select("id")
      .executeTakeFirstOrThrow();
    const pending = await ctx.db
      .insertInto("notifications")
      .values({
        organization_id: workspace.organization.id,
        event_id: event.id,
        investigation_id: null,
        notification_channel_id: emailChannel.id,
        channel: "email",
        destination: "security@example.com",
        status: "pending",
        attempts: 0,
        last_error: null,
        next_attempt_at: new Date(Date.now() - 1000),
        last_attempt_at: null,
        sent_at: null,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const delivery = new NotificationDeliveryService(
      ctx.db,
      createDefaultNotificationProviderRegistry({
        email: { apiKey: "re_test_notify_key", from: "Honingbee <alerts@honingbee.test>" },
      }),
      testCredentialKeyring(),
      { maxAttempts: 1 },
    );
    expect(await delivery.deliverPending()).toEqual({ delivered: 0, failed: 1, retried: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
    const failedRow = await ctx.db
      .selectFrom("notifications")
      .select(["status", "last_error"])
      .where("id", "=", pending.id)
      .executeTakeFirstOrThrow();
    expect(failedRow.status).toBe("failed");
    expect(failedRow.last_error).toContain("plan_upgrade_required");
  });

  it("rate-limits synchronous test sends per organization", async () => {
    const workspace = await createWorkspace("ratelimit");
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Slack alerts", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    const channel = created.json();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    for (let index = 0; index < 5; index += 1) {
      const response = await ctx.app.inject({
        method: "POST",
        url: `/api/notifications/channels/${channel.id}/test`,
        headers: workspace.headers,
      });
      expect(response.statusCode).toBe(200);
    }
    const limited = await ctx.app.inject({
      method: "POST",
      url: `/api/notifications/channels/${channel.id}/test`,
      headers: workspace.headers,
    });
    expect(limited.statusCode).toBe(429);
    expect(limited.json().error.code).toBe("rate_limited");
  });

  it("creates pending notifications on event ingestion and delivers/retries via provider adapters", async () => {
    const workspace = await createWorkspace("delivery");
    const accountId = "111122223333";
    const seed = await seedCredential(workspace.headers, accountId);
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Slack alerts", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    const channel = created.json();

    const payload = cloudTrailEvent(accountId, "notify-event-1", seed.accessKeyId);
    const ingest = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload,
    });
    expect(ingest.statusCode).toBe(200);
    const duplicate = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload,
    });
    expect(duplicate.statusCode).toBe(200);

    const pending = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("notification_channel_id", "=", channel.id)
      .execute();
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ status: "pending", attempts: 0, channel: "slack" });
    const storedEvent = await ctx.db.selectFrom("events").selectAll().executeTakeFirstOrThrow();
    expect(JSON.stringify(storedEvent)).not.toContain("must-not-be-stored");

    const delivery = new NotificationDeliveryService(
      ctx.db,
      createDefaultNotificationProviderRegistry(),
      testCredentialKeyring(),
      { baseBackoffMs: 60_000 },
    );
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    expect(await delivery.deliverPending()).toEqual({ delivered: 1, failed: 0, retried: 0 });
    expect(fetchMock).toHaveBeenCalledWith(
      SLACK_URL,
      expect.objectContaining({ method: "POST", redirect: "error" }),
    );
    const body = String(fetchMock.mock.calls[0]?.[1]?.body);
    expect(body).toContain("Decoy key used");
    expect(body).toContain("Notify decoy");
    expect(body).toContain("ListUsers");
    const sent = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("id", "=", pending[0]!.id)
      .executeTakeFirstOrThrow();
    expect(sent).toMatchObject({ status: "sent", attempts: 1 });
    expect(sent.sent_at).toBeInstanceOf(Date);

    const secondPayload = cloudTrailEvent(accountId, "notify-event-2", seed.accessKeyId);
    await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: secondPayload,
    });
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    expect(await delivery.deliverPending()).toEqual({ delivered: 0, failed: 0, retried: 1 });
    const event2 = await ctx.db
      .selectFrom("events")
      .select("id")
      .where("provider_event_id", "=", "notify-event-2")
      .executeTakeFirstOrThrow();
    const retriedRow = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("event_id", "=", event2.id)
      .executeTakeFirstOrThrow();
    expect(retriedRow).toMatchObject({
      status: "pending",
      attempts: 1,
    });
    expect(retriedRow.last_error).toContain("http_500");
    await ctx.db
      .updateTable("notifications")
      .set({ next_attempt_at: new Date(Date.now() - 1000) })
      .where("id", "=", retriedRow.id)
      .execute();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    expect(await delivery.deliverPending()).toEqual({ delivered: 1, failed: 0, retried: 0 });
    const sentAfterRetry = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("id", "=", retriedRow.id)
      .executeTakeFirstOrThrow();
    expect(sentAfterRetry).toMatchObject({ status: "sent", attempts: 2 });

    // Disabled channels do not receive new notification intents.
    await ctx.app.inject({
      method: "PATCH",
      url: `/api/notifications/channels/${channel.id}`,
      headers: workspace.headers,
      payload: { enabled: false },
    });
    await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: cloudTrailEvent(accountId, "notify-event-3", seed.accessKeyId),
    });
    const allNotifications = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("notification_channel_id", "=", channel.id)
      .execute();
    expect(allNotifications).toHaveLength(2);
  });
});
