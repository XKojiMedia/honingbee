import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AWS_PROVIDER_CODE, AwsIamCredentialProvider } from "@honingbee/providers-aws";
import { createFakeAwsClient } from "../../../packages/providers/aws/test/fake-iam-client";
import {
  createOrganizationViaHttp,
  createTestContext,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

const INGEST_KEY = "test-honeybee-ingest-key-0123456789abcdef";
let sequence = 0;

function cloudTrailEventBridgeEvent(input: {
  accountId: string;
  eventId: string;
  accessKeyId: string;
}) {
  return {
    version: "0",
    id: `eventbridge-${input.eventId}`,
    "detail-type": "AWS API Call via CloudTrail",
    source: "aws.iam",
    account: input.accountId,
    time: new Date().toISOString(),
    region: "us-east-1",
    detail: {
      eventVersion: "1.09",
      eventID: input.eventId,
      eventSource: "iam.amazonaws.com",
      eventName: "ListUsers",
      eventTime: new Date().toISOString(),
      awsRegion: "us-east-1",
      recipientAccountId: input.accountId,
      sourceIPAddress: "203.0.113.10",
      errorCode: "AccessDenied",
      errorMessage: "denied",
      userIdentity: {
        type: "IAMUser",
        accessKeyId: input.accessKeyId,
        arn: "arn:aws:iam::111122223333:user/ht-test",
      },
      requestID: "request-1",
    },
  };
}

describe("EventBridge CloudTrail ingest endpoint", () => {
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
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function seedCredential() {
    const owner = await signUpViaHttp(ctx.app, {
      name: "Ingest Owner",
      email: `ingest-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Ingest Org");
    const headers = { cookie: owner.cookie, "x-organization-id": organization.id };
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
        payload: { name: "Ingest decoy" },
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
      organization,
      credentialId: created.credential.id as string,
      accessKeyId: created.detectionIdentifiers[0].value as string,
    };
  }

  it("authenticates, ingests, and deduplicates EventBridge CloudTrail events", async () => {
    const seed = await seedCredential();
    const payload = cloudTrailEventBridgeEvent({
      accountId: "111122223333",
      eventId: "ingest-event-1",
      accessKeyId: seed.accessKeyId,
    });

    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });

    const rows = await ctx.db.selectFrom("events").selectAll().execute();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      organization_id: seed.organization.id,
      credential_id: seed.credentialId,
      provider_event_id: "ingest-event-1",
      operation: "ListUsers",
      outcome: "failure",
    });

    const duplicate = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload,
    });
    expect(duplicate.statusCode).toBe(200);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);

    const wrongKey = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": "wrong-key" },
      payload: cloudTrailEventBridgeEvent({
        accountId: "111122223333",
        eventId: "ingest-event-2",
        accessKeyId: seed.accessKeyId,
      }),
    });
    expect(wrongKey.statusCode).toBe(401);

    const missingKey = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      payload,
    });
    expect(missingKey.statusCode).toBe(401);

    const invalid = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: { "detail-type": "AWS API Call via CloudTrail", detail: {} },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe("validation_error");
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);

    const rawDetailPayload = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: cloudTrailEventBridgeEvent({
        accountId: "111122223333",
        eventId: "ingest-event-raw",
        accessKeyId: seed.accessKeyId,
      }).detail,
    });
    expect(rawDetailPayload.statusCode).toBe(400);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);

    const mismatchedEnvelopeAccount = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: {
        ...cloudTrailEventBridgeEvent({
          accountId: "111122223333",
          eventId: "ingest-event-mismatch",
          accessKeyId: seed.accessKeyId,
        }),
        account: "999988887777",
      },
    });
    expect(mismatchedEnvelopeAccount.statusCode).toBe(400);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);

    const staleEvent = cloudTrailEventBridgeEvent({
      accountId: "111122223333",
      eventId: "ingest-event-stale",
      accessKeyId: seed.accessKeyId,
    });
    staleEvent.detail.eventTime = "2020-01-01T00:00:00Z";
    const staleResponse = await ctx.app.inject({
      method: "POST",
      url: "/api/ingest/aws/cloudtrail",
      headers: { "x-honeybee-ingest-key": INGEST_KEY },
      payload: staleEvent,
    });
    expect(staleResponse.statusCode).toBe(400);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);
  });

  it("returns generic 404 when ingest is not configured", async () => {
    const unconfigured = await createTestContext();
    try {
      const response = await unconfigured.app.inject({
        method: "POST",
        url: "/api/ingest/aws/cloudtrail",
        headers: { "x-honeybee-ingest-key": INGEST_KEY },
        payload: {},
      });
      expect(response.statusCode).toBe(404);
      expect(response.json().error.code).toBe("not_found");
    } finally {
      await unconfigured.close();
    }
  });
});
