import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PlatformEvent } from "@honingbee/core";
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

describe("platform admin event sink", () => {
  let ctx: TestContext;
  const events: PlatformEvent[] = [];
  const fakeAws = createFakeAwsClient();

  beforeAll(async () => {
    ctx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(fakeAws.client),
      platformEventSink: {
        emit(event) {
          events.push(event);
        },
      },
    });
  });

  beforeEach(async () => {
    events.length = 0;
    await resetTestData(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("emits user, decoy, and credential events without secret material", async () => {
    const owner = await signUpViaHttp(ctx.app, {
      name: "Events Owner",
      email: `events-${++sequence}@example.com`,
    });
    expect(events).toEqual([
      expect.objectContaining({
        type: "user.signed_up",
        userId: owner.user.id,
        email: owner.user.email,
      }),
    ]);

    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Events Org");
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
        external_id: `events-acct-${++sequence}`,
        capacity_limit: 10,
        metadata: {},
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const honeytokenResponse = await ctx.app.inject({
      method: "POST",
      url: "/api/honeytokens",
      headers,
      payload: { name: "Docs decoy" },
    });
    expect(honeytokenResponse.statusCode).toBe(201);
    const honeytoken = honeytokenResponse.json();
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "honeytoken.created",
        organizationId: organization.id,
        honeytokenId: honeytoken.id,
        name: "Docs decoy",
        actorUserId: owner.user.id,
      }),
    );

    const credentialResponse = await ctx.app.inject({
      method: "POST",
      url: `/api/honeytokens/${honeytoken.id}/credentials`,
      headers,
      payload: {},
    });
    expect(credentialResponse.statusCode).toBe(201);
    const created = credentialResponse.json();
    expect(created.credential.provider_account_id).toBe(account.id);

    const provisioned = events.find((event) => event.type === "credential.provisioned");
    expect(provisioned).toMatchObject({
      type: "credential.provisioned",
      organizationId: organization.id,
      honeytokenId: honeytoken.id,
      credentialId: created.credential.id,
      credentialType: "aws_iam_access_key",
      actorUserId: owner.user.id,
    });
    expect(JSON.stringify(events)).not.toContain(created.secrets[0].value);
    expect(JSON.stringify(events)).not.toContain(created.detectionIdentifiers[0].value);

    events.length = 0;
    const rawEvent = {
      eventVersion: "1.09",
      eventID: "triggered-event-1",
      eventSource: "iam.amazonaws.com",
      eventName: "ListUsers",
      eventTime: new Date().toISOString(),
      awsRegion: "us-east-1",
      recipientAccountId: account.external_id,
      sourceIPAddress: "203.0.113.10",
      errorCode: "AccessDenied",
      userIdentity: {
        type: "IAMUser",
        accessKeyId: created.detectionIdentifiers[0].value,
        arn: "arn:aws:iam::111122223333:user/ht-test",
      },
      requestID: "request-triggered",
    };
    const ingested = await ctx.app.eventIngestionService.ingestRaw("aws", rawEvent);
    expect(ingested).toEqual([{ status: "ingested", eventId: expect.any(String) }]);
    expect(events).toEqual([
      expect.objectContaining({
        type: "honeytoken.triggered",
        organizationId: organization.id,
        honeytokenId: honeytoken.id,
        honeytokenName: "Docs decoy",
        credentialId: created.credential.id,
        eventId: ingested[0]?.eventId,
        operation: "ListUsers",
        service: "iam.amazonaws.com",
        outcome: "failure",
        sourceIp: "203.0.113.10",
        region: "us-east-1",
        errorCode: "AccessDenied",
      }),
    ]);
    expect(JSON.stringify(events)).not.toContain(created.secrets[0].value);
    expect(JSON.stringify(events)).not.toContain(created.detectionIdentifiers[0].value);
    await ctx.app.eventIngestionService.ingestRaw("aws", rawEvent);
    expect(events).toHaveLength(1);
  });

  it("keeps customer requests working when the sink throws", async () => {
    const failingCtx = await createTestContext({
      platformEventSink: {
        emit() {
          throw new Error("sink unavailable");
        },
      },
    });
    const errorSpy = console.error;
    console.error = () => {};
    try {
      const user = await signUpViaHttp(failingCtx.app, {
        name: "Resilient Owner",
        email: `resilient-${++sequence}@example.com`,
      });
      expect(user.user.email).toContain("resilient-");
    } finally {
      console.error = errorSpy;
      await failingCtx.close();
      await resetTestData(ctx.db);
    }
  });
});
