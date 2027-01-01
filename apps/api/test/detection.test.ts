import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { EventIngestionService, ProviderRegistry } from "@honingbee/core";
import {
  AWS_PROVIDER_CODE,
  AwsDetectionProvider,
  AwsIamCredentialProvider,
} from "@honingbee/providers-aws";
import { createFakeAwsClient } from "../../../packages/providers/aws/test/fake-iam-client";
import {
  createOrganizationViaHttp,
  createTestContext,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

let sequence = 0;

function cloudTrailEnvelope(input: {
  accountId: string;
  eventId: string;
  accessKeyId: string;
  eventName?: string;
  errorCode?: string;
  sourceIp?: string;
  occurredAt?: string;
}) {
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  return {
    version: "0",
    id: `eventbridge-${input.eventId}`,
    "detail-type": "AWS API Call via CloudTrail",
    source: "aws.s3",
    account: input.accountId,
    time: occurredAt,
    region: "us-east-1",
    detail: {
      eventVersion: "1.09",
      eventID: input.eventId,
      eventSource: "s3.amazonaws.com",
      eventName: input.eventName ?? "ListBuckets",
      eventTime: occurredAt,
      awsRegion: "us-east-1",
      recipientAccountId: input.accountId,
      sourceIPAddress: input.sourceIp ?? "203.0.113.10",
      userAgent: "aws-cli/2.0",
      userIdentity: {
        type: "IAMUser",
        accessKeyId: input.accessKeyId,
        arn: "arn:aws:iam::111122223333:user/ht-test",
      },
      ...(input.errorCode
        ? { errorCode: input.errorCode, errorMessage: "denied" }
        : {}),
      requestID: `request-${input.eventId}`,
      requestParameters: { bucketName: "example" },
    },
  };
}

describe("event ingestion", () => {
  let ctx: TestContext;
  const fakeAws = createFakeAwsClient();
  let ingestion: EventIngestionService;

  beforeAll(async () => {
    ctx = await createTestContext({
      credentialProvider: new AwsIamCredentialProvider(fakeAws.client),
    });
    const registry = new ProviderRegistry();
    registry.registerDetectionProvider(new AwsDetectionProvider());
    ingestion = new EventIngestionService(ctx.db, registry);
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function seedCredential() {
    const provider = await ctx.db
      .selectFrom("providers")
      .select("id")
      .where("code", "=", AWS_PROVIDER_CODE)
      .executeTakeFirstOrThrow();
    const accountId = "111122223333";
    await ctx.db
      .insertInto("provider_accounts")
      .values({
        provider_id: provider.id,
        external_id: accountId,
        capacity_limit: 10,
        metadata: {},
      })
      .execute();

    const owner = await signUpViaHttp(ctx.app, {
      name: "Detection Owner",
      email: `detection-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Detection Org");
    const headers = { cookie: owner.cookie, "x-organization-id": organization.id };
    const honeytoken = (
      await ctx.app.inject({
        method: "POST",
        url: "/api/honeytokens",
        headers,
        payload: { name: "Detection token" },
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
      accountId,
      organization,
      honeytoken,
      headers,
      credential: created.credential,
      accessKeyId: created.detectionIdentifiers[0].value as string,
    };
  }

  it("attributes events to the credential/honeytoken, deduplicates redelivery, and ignores unknown keys", async () => {
    const seed = await seedCredential();

    const envelope = cloudTrailEnvelope({
      accountId: seed.accountId,
      eventId: "event-1",
      accessKeyId: seed.accessKeyId,
    });
    const first = await ingestion.ingestRaw(AWS_PROVIDER_CODE, envelope);
    expect(first).toEqual([{ status: "ingested", eventId: expect.any(String) }]);

    const duplicate = await ingestion.ingestRaw(AWS_PROVIDER_CODE, envelope);
    expect(duplicate).toEqual([{ status: "duplicate" }]);

    const rows = await ctx.db.selectFrom("events").selectAll().execute();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      organization_id: seed.organization.id,
      credential_id: seed.credential.id,
      provider_event_id: "event-1",
      event_type: "aws_api_call",
      service: "s3.amazonaws.com",
      operation: "ListBuckets",
      outcome: "success",
      source_ip: "203.0.113.10",
      region: "us-east-1",
    });
    expect(rows[0]?.event_data).toMatchObject({
      accessKeyId: seed.accessKeyId,
      requestParameters: { bucketName: "example" },
    });

    const unknown = await ingestion.ingestRaw(
      AWS_PROVIDER_CODE,
      cloudTrailEnvelope({
        accountId: seed.accountId,
        eventId: "event-unknown",
        accessKeyId: "AKIAUNKNOWN",
      }),
    );
    expect(unknown).toEqual([{ status: "ignored_unknown_credential" }]);
    expect(await ctx.db.selectFrom("events").selectAll().execute()).toHaveLength(1);
  });

  it("lists recent events for the organization with only safe summary fields", async () => {
    const seed = await seedCredential();
    await ingestion.ingestRaw(
      AWS_PROVIDER_CODE,
      cloudTrailEnvelope({
        accountId: seed.accountId,
        eventId: "event-list",
        accessKeyId: seed.accessKeyId,
      }),
    );

    const response = await ctx.app.inject({
      method: "GET",
      url: "/api/events",
      headers: seed.headers,
    });
    expect(response.statusCode).toBe(200);
    const events = response.json();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      operation: "ListBuckets",
      service: "s3.amazonaws.com",
      outcome: "success",
      source_ip: "203.0.113.10",
      region: "us-east-1",
      access_key_id: seed.accessKeyId,
      error_code: null,
      credential_id: seed.credential.id,
      honeytoken_name: "Detection token",
    });
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(seed.accountId);
    expect(serialized).not.toContain("principalArn");
    expect(serialized).not.toContain("requestParameters");

    const other = await signUpViaHttp(ctx.app, {
      name: "Other User",
      email: `detection-other-${++sequence}@example.com`,
    });
    const otherOrg = await createOrganizationViaHttp(ctx.app, other.cookie, "Other Org");
    const otherResponse = await ctx.app.inject({
      method: "GET",
      url: "/api/events",
      headers: { cookie: other.cookie, "x-organization-id": otherOrg.id },
    });
    expect(otherResponse.statusCode).toBe(200);
    expect(otherResponse.json()).toEqual([]);

    const anonymous = await ctx.app.inject({ method: "GET", url: "/api/events" });
    expect(anonymous.statusCode).toBe(401);
  });

  it("still records events for revoked credentials and rejects unknown accounts", async () => {
    const seed = await seedCredential();
    const revoke = await ctx.app.inject({
      method: "POST",
      url: `/api/credentials/${seed.credential.id}/revoke`,
      headers: seed.headers,
    });
    expect(revoke.statusCode).toBe(200);

    const result = await ingestion.ingestRaw(
      AWS_PROVIDER_CODE,
      cloudTrailEnvelope({
        accountId: seed.accountId,
        eventId: "event-revoked",
        accessKeyId: seed.accessKeyId,
        eventName: "GetCallerIdentity",
        errorCode: "InvalidClientTokenId",
      }),
    );
    expect(result).toEqual([{ status: "ingested", eventId: expect.any(String) }]);
    const event = await ctx.db.selectFrom("events").selectAll().executeTakeFirstOrThrow();
    expect(event).toMatchObject({
      organization_id: seed.organization.id,
      credential_id: seed.credential.id,
      operation: "GetCallerIdentity",
      outcome: "failure",
    });

    const unknownAccount = await ingestion.ingestRaw(
      AWS_PROVIDER_CODE,
      cloudTrailEnvelope({
        accountId: "999988887777",
        eventId: "event-unknown-account",
        accessKeyId: seed.accessKeyId,
      }),
    );
    expect(unknownAccount).toEqual([{ status: "ignored_unknown_account" }]);
  });
});
