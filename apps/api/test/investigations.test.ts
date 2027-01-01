import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanupExpiredData } from "@honingbee/core";
import { AWS_PROVIDER_CODE, AwsIamCredentialProvider } from "@honingbee/providers-aws";
import { createFakeAwsClient } from "../../../packages/providers/aws/test/fake-iam-client";
import {
  acceptInvitationViaHttp,
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  setTestOrganizationPlan,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

const INGEST_KEY = "test-honeybee-ingest-key-0123456789abcdef";
const SLACK_URL = "https://hooks.slack.com/services/T000/B000/XXXX";
let sequence = 0;

function cloudTrailEvent(input: {
  accountId: string;
  eventId: string;
  accessKeyId: string;
  eventSource?: string;
  eventName?: string;
  region?: string;
  sourceIPAddress?: string;
  errorCode?: string | null;
}) {
  return {
    version: "0",
    id: `eventbridge-${input.eventId}`,
    "detail-type": "AWS API Call via CloudTrail",
    source: "aws.iam",
    account: input.accountId,
    time: new Date().toISOString(),
    region: input.region ?? "us-east-1",
    detail: {
      eventVersion: "1.09",
      eventID: input.eventId,
      eventSource: input.eventSource ?? "iam.amazonaws.com",
      eventName: input.eventName ?? "ListUsers",
      eventTime: new Date().toISOString(),
      awsRegion: input.region ?? "us-east-1",
      recipientAccountId: input.accountId,
      sourceIPAddress: input.sourceIPAddress ?? "203.0.113.10",
      ...(input.errorCode === null ? {} : { errorCode: input.errorCode ?? "AccessDenied" }),
      userIdentity: {
        type: "IAMUser",
        accessKeyId: input.accessKeyId,
        arn: `arn:aws:iam::${input.accountId}:user/ht-test`,
      },
      requestID: `request-${input.eventId}`,
    },
  };
}

describe("investigations workflow", () => {
  let ctx: TestContext;
  const fakeAws = createFakeAwsClient();

  beforeAll(async () => {
    ctx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(fakeAws.client),
      detectionIngestApiKey: INGEST_KEY,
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

  async function createWorkspace(
    label: string,
    planCode: "free" | "essential" = "essential",
  ) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `investigation-${label}-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
    if (planCode !== "free") {
      await setTestOrganizationPlan(ctx.db, organization.id, planCode);
    }
    return {
      owner,
      organization,
      headers: { cookie: owner.cookie, "x-organization-id": organization.id },
    };
  }

  async function seedCredential(headers: Record<string, string>) {
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", AWS_PROVIDER_CODE)
      .executeTakeFirstOrThrow();
    await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: "111122223333",
        capacity_limit: 10,
        metadata: {},
      })
      .execute();
    const honeytoken = (
      await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers,
        payload: { name: "Investigation decoy" },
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

  async function ingest(payload: ReturnType<typeof cloudTrailEvent>) {
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload,
    });
    expect(response.statusCode).toBe(200);
  }

  it("groups related events, links notifications, updates cases and isolates tenants/roles", async () => {
    const workspace = await createWorkspace("workflow");
    const other = await createWorkspace("other");
    await ctx.app.inject({
      method: "POST",
      url: "/api/notifications/channels",
      headers: workspace.headers,
      payload: { name: "Slack alerts", providerCode: "slack", webhookUrl: SLACK_URL },
    });
    const seed = await seedCredential(workspace.headers);
    const first = {
      accountId: "111122223333",
      eventId: "inv-event-1",
      accessKeyId: seed.accessKeyId,
    };

    await ingest(cloudTrailEvent(first));
    await ingest(cloudTrailEvent(first));
    const investigations = await ctx.db.selectFrom("investigations").selectAll().execute();
    expect(investigations).toHaveLength(1);
    expect(investigations[0]).toMatchObject({
      organization_id: workspace.organization.id,
      credential_id: seed.credentialId,
      title: "Decoy key used: Investigation decoy",
      status: "open",
      severity: "medium",
      confidence: "low",
      classification: null,
    });
    const linked = await ctx.db.selectFrom("investigation_events").selectAll().execute();
    expect(linked).toHaveLength(1);
    expect(linked[0]).toMatchObject({
      investigation_id: investigations[0]!.id,
      relationship: "triggered",
    });
    const notification = await ctx.db
      .selectFrom("notifications")
      .selectAll()
      .where("notification_channel_id", "is not", null)
      .executeTakeFirstOrThrow();
    expect(notification.investigation_id).toBe(investigations[0]!.id);

    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-event-2",
        accessKeyId: seed.accessKeyId,
        eventSource: "s3.amazonaws.com",
        eventName: "ListBuckets",
        region: "eu-west-1",
        sourceIPAddress: "198.51.100.7",
      }),
    );
    const afterSecond = await ctx.db.selectFrom("investigations").selectAll().execute();
    expect(afterSecond).toHaveLength(1);
    expect(afterSecond[0]).toMatchObject({
      severity: "high",
      confidence: "medium",
    });
    const links = await ctx.db
      .selectFrom("investigation_events")
      .selectAll()
      .orderBy("relationship", "asc")
      .execute();
    expect(links).toHaveLength(2);
    expect(links.map((link) => link.relationship)).toEqual(["related", "triggered"]);

    const detailResponse = await ctx.app.inject({
      method: "GET",
      url: `/api/investigations/${investigations[0]!.id}`,
      headers: workspace.headers,
    });
    expect(detailResponse.statusCode).toBe(200);
    expect(detailResponse.headers["cache-control"]).toBe("no-store");
    expect(detailResponse.json()).toMatchObject({
      id: investigations[0]!.id,
      canManage: true,
      status: "open",
    });
    expect(detailResponse.json().events).toHaveLength(2);
    expect(JSON.stringify(detailResponse.body)).not.toContain("AKIA");

    const listResponse = await ctx.app.inject({
      method: "GET",
      url: "/api/investigations",
      headers: workspace.headers,
    });
    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);
    expect(listResponse.json()[0]).toMatchObject({
      id: investigations[0]!.id,
      event_count: 2,
    });

    const updated = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${investigations[0]!.id}`,
      headers: workspace.headers,
      payload: {
        status: "resolved",
        classification: "false_positive",
        description: "Checked repo; key was a test.",
      },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({
      status: "resolved",
      classification: "false_positive",
      description: "Checked repo; key was a test.",
    });
    expect(updated.json().resolved_at).toBeTruthy();
    const audits = await ctx.db
      .selectFrom("audit_logs")
      .select(["action", "resource_id", "metadata"])
      .where("action", "=", "investigation.updated")
      .execute();
    expect(audits).toHaveLength(1);
    expect(audits[0]?.resource_id).toBe(investigations[0]!.id);
    expect(JSON.stringify(audits[0]?.metadata)).not.toContain("Checked repo");

    // A new use after resolution opens a fresh case while keeping the old one.
    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-event-3",
        accessKeyId: seed.accessKeyId,
        eventSource: "ec2.amazonaws.com",
        eventName: "DescribeInstances",
      }),
    );
    const finalInvestigations = await ctx.db
      .selectFrom("investigations")
      .selectAll()
      .orderBy("opened_at", "asc")
      .execute();
    expect(finalInvestigations).toHaveLength(2);
    expect(finalInvestigations[0]?.status).toBe("resolved");
    expect(finalInvestigations[1]?.status).toBe("open");

    const member = await signUpViaHttp(ctx.app, {
      name: "Member",
      email: `investigation-member-${++sequence}@example.com`,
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
    const memberDetail = await ctx.app.inject({
      method: "GET",
      url: `/api/investigations/${finalInvestigations[1]!.id}`,
      headers: memberHeaders,
    });
    expect(memberDetail.statusCode).toBe(200);
    expect(memberDetail.json().canManage).toBe(false);
    const memberUpdate = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${finalInvestigations[1]!.id}`,
      headers: memberHeaders,
      payload: { status: "investigating" },
    });
    expect(memberUpdate.statusCode).toBe(403);

    const crossTenantDetail = await ctx.app.inject({
      method: "GET",
      url: `/api/investigations/${finalInvestigations[1]!.id}`,
      headers: other.headers,
    });
    expect(crossTenantDetail.statusCode).toBe(404);
    const crossTenantUpdate = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${finalInvestigations[1]!.id}`,
      headers: other.headers,
      payload: { status: "dismissed" },
    });
    expect(crossTenantUpdate.statusCode).toBe(404);

    await ctx.db
      .insertInto("investigations")
      .values({
        organization_id: other.organization.id,
        credential_id: null,
        title: "Other tenant case",
        description: null,
        status: "open",
        severity: "low",
        confidence: "low",
        classification: null,
        opened_at: new Date(),
        resolved_at: null,
        updated_at: new Date(),
      })
      .execute();
    const otherList = await ctx.app.inject({
      method: "GET",
      url: "/api/investigations",
      headers: other.headers,
    });
    expect(otherList.statusCode).toBe(200);
    expect(otherList.json().map((item: { title: string }) => item.title)).toEqual([
      "Other tenant case",
    ]);

    const reopenConflict = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${finalInvestigations[0]!.id}`,
      headers: workspace.headers,
      payload: { status: "open" },
    });
    expect(reopenConflict.statusCode).toBe(409);
    expect(reopenConflict.json().error.code).toBe("investigation_active_exists");
    const auditScope = await ctx.db
      .selectFrom("audit_logs")
      .select(["organization_id", "resource_id"])
      .where("action", "=", "investigation.updated")
      .execute();
    expect(auditScope).toEqual([
      {
        organization_id: workspace.organization.id,
        resource_id: finalInvestigations[0]!.id,
      },
    ]);

    const invalidStatus = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${finalInvestigations[1]!.id}`,
      headers: workspace.headers,
      payload: { status: "unknown" },
    });
    expect(invalidStatus.statusCode).toBe(400);
    const invalidClassification = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${finalInvestigations[1]!.id}`,
      headers: workspace.headers,
      payload: { classification: "bogus" },
    });
    expect(invalidClassification.statusCode).toBe(400);
  });

  it("sanitizes description control characters and rejects invalid update fields", async () => {
    const workspace = await createWorkspace("validation");
    const seed = await seedCredential(workspace.headers);
    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-validation-1",
        accessKeyId: seed.accessKeyId,
      }),
    );
    const investigation = await ctx.db
      .selectFrom("investigations")
      .select("id")
      .executeTakeFirstOrThrow();

    const sanitized = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${investigation.id}`,
      headers: workspace.headers,
      payload: { description: "\u0000Checked\u202E repo\r\nSecond line" },
    });
    expect(sanitized.statusCode).toBe(200);
    expect(sanitized.json().description).toBe("Checked repo\nSecond line");

    const unknownField = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${investigation.id}`,
      headers: workspace.headers,
      payload: { organization_id: workspace.organization.id },
    });
    expect(unknownField.statusCode).toBe(400);
    const overlong = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${investigation.id}`,
      headers: workspace.headers,
      payload: { description: "a".repeat(2001) },
    });
    expect(overlong.statusCode).toBe(400);
  });

  it("keeps the case visible and updatable after linked events expire", async () => {
    const workspace = await createWorkspace("expired");
    const seed = await seedCredential(workspace.headers);
    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-expired-1",
        accessKeyId: seed.accessKeyId,
      }),
    );
    const investigation = await ctx.db
      .selectFrom("investigations")
      .select("id")
      .executeTakeFirstOrThrow();
    const oldDate = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
    await ctx.db
      .updateTable("events")
      .set({ occurred_at: oldDate })
      .execute();

    const cleaned = await cleanupExpiredData(ctx.db);
    expect(cleaned.events).toBe(1);
    const detail = await ctx.app.inject({
      method: "GET",
      url: `/api/investigations/${investigation.id}`,
      headers: workspace.headers,
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json()).toMatchObject({
      event_count: 0,
      last_event_at: null,
      events_truncated: false,
      events: [],
    });
    const updated = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${investigation.id}`,
      headers: workspace.headers,
      payload: { classification: "test" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().classification).toBe("test");
  });

  it("gates investigations to Essential and pauses grouping after downgrade", async () => {
    const workspace = await createWorkspace("gated", "free");
    const seed = await seedCredential(workspace.headers);
    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-gated-1",
        accessKeyId: seed.accessKeyId,
      }),
    );
    expect(await ctx.db.selectFrom("investigations").selectAll().execute()).toHaveLength(0);
    const freeList = await ctx.app.inject({
      method: "GET",
      url: "/api/investigations",
      headers: workspace.headers,
    });
    expect(freeList.statusCode).toBe(403);
    expect(freeList.json().error.code).toBe("plan_upgrade_required");

    await setTestOrganizationPlan(ctx.db, workspace.organization.id, "essential");
    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-gated-2",
        accessKeyId: seed.accessKeyId,
      }),
    );
    const created = await ctx.db.selectFrom("investigations").selectAll().executeTakeFirstOrThrow();
    expect(
      await ctx.db.selectFrom("investigation_events").selectAll().execute(),
    ).toHaveLength(1);

    await setTestOrganizationPlan(ctx.db, workspace.organization.id, "free");
    const downgradedList = await ctx.app.inject({
      method: "GET",
      url: "/api/investigations",
      headers: workspace.headers,
    });
    expect(downgradedList.statusCode).toBe(403);
    expect(downgradedList.json().error.code).toBe("plan_upgrade_required");
    const downgradedDetail = await ctx.app.inject({
      method: "GET",
      url: `/api/investigations/${created.id}`,
      headers: workspace.headers,
    });
    expect(downgradedDetail.statusCode).toBe(403);
    const downgradedUpdate = await ctx.app.inject({
      method: "PATCH",
      url: `/api/investigations/${created.id}`,
      headers: workspace.headers,
      payload: { status: "resolved" },
    });
    expect(downgradedUpdate.statusCode).toBe(403);
    await ingest(
      cloudTrailEvent({
        accountId: "111122223333",
        eventId: "inv-gated-3",
        accessKeyId: seed.accessKeyId,
      }),
    );
    expect(
      await ctx.db.selectFrom("investigation_events").selectAll().execute(),
    ).toHaveLength(1);

    // Existing cases remain intact and become visible again after upgrading.
    await setTestOrganizationPlan(ctx.db, workspace.organization.id, "essential");
    const restored = await ctx.app.inject({
      method: "GET",
      url: `/api/investigations/${created.id}`,
      headers: workspace.headers,
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json()).toMatchObject({ event_count: 1 });
  });

  it("serializes concurrent ingestion into one active investigation", async () => {
    const workspace = await createWorkspace("concurrent");
    const seed = await seedCredential(workspace.headers);
    const responses = await Promise.all(
      [1, 2, 3].map((index) =>
        ctx.app.inject({
          method: "POST",
          url: "/api/ingest/aws/cloudtrail",
          headers: { "x-honeybee-ingest-key": INGEST_KEY },
          payload: cloudTrailEvent({
            accountId: "111122223333",
            eventId: `concurrent-event-${index}`,
            accessKeyId: seed.accessKeyId,
            sourceIPAddress: `203.0.113.${10 + index}`,
          }),
        }),
      ),
    );
    for (const response of responses) {
      expect(response.statusCode, response.body).toBe(200);
    }
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(3);
    const investigations = await ctx.db.selectFrom("investigations").selectAll().execute();
    expect(investigations).toHaveLength(1);
    const links = await ctx.db.selectFrom("investigation_events").selectAll().execute();
    expect(links).toHaveLength(3);
  });
});
