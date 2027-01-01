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
  setTestOrganizationPlan,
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
      requestParameters: { bucketName: "[redacted]" },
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
    expect(response.headers["cache-control"]).toBe("no-store");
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

  it("paginates event lists with a keyset cursor and returns safe detail", async () => {
    const seed = await seedCredential();
    const base = Date.now() - 60_000;
    for (let index = 0; index < 3; index += 1) {
      await ingestion.ingestRaw(
        AWS_PROVIDER_CODE,
        cloudTrailEnvelope({
          accountId: seed.accountId,
          eventId: `event-page-${index}`,
          accessKeyId: seed.accessKeyId,
          eventName: `Action${index}`,
          occurredAt: new Date(base + index * 1000).toISOString(),
        }),
      );
    }

    const first = await ctx.app.inject({
      method: "GET",
      url: "/api/events?limit=2",
      headers: seed.headers,
    });
    expect(first.statusCode).toBe(200);
    const firstPage = first.json();
    expect(firstPage.map((event: { operation: string }) => event.operation)).toEqual([
      "Action2",
      "Action1",
    ]);

    const second = await ctx.app.inject({
      method: "GET",
      url: `/api/events?limit=2&before=${encodeURIComponent(firstPage[1].occurred_at)}&beforeId=${firstPage[1].id}`,
      headers: seed.headers,
    });
    expect(second.statusCode).toBe(200);
    expect(second.json()).toEqual([
      expect.objectContaining({ id: expect.any(String), operation: "Action0" }),
    ]);

    for (const badQuery of [
      `limit=2&before=${encodeURIComponent(firstPage[1].occurred_at)}`,
      `limit=2&beforeId=${firstPage[1].id}`,
      "limit=0",
      "limit=101",
      "limit=abc",
      "before=not-a-date&beforeId=" + firstPage[1].id,
    ]) {
      const bad = await ctx.app.inject({
        method: "GET",
        url: `/api/events?${badQuery}`,
        headers: seed.headers,
      });
      expect(bad.statusCode, badQuery).toBe(400);
    }

    const detail = await ctx.app.inject({
      method: "GET",
      url: `/api/events/${firstPage[0].id}`,
      headers: seed.headers,
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.headers["cache-control"]).toBe("no-store");
    expect(detail.json()).toMatchObject({
      id: firstPage[0].id,
      operation: "Action2",
      principal_type: "IAMUser",
      user_agent: "aws-cli/2.0",
      provider_event_id: "event-page-2",
      request_id: "request-event-page-2",
      error_code: null,
    });
    expect(detail.json().request_parameters).toBeUndefined();
    const serialized = JSON.stringify(detail.body);
    expect(serialized).not.toContain(seed.accountId);
    expect(serialized).not.toContain("principalArn");
    expect(serialized).not.toContain("requestParameters");

    const invalidId = await ctx.app.inject({
      method: "GET",
      url: "/api/events/not-a-uuid",
      headers: seed.headers,
    });
    expect(invalidId.statusCode).toBe(400);

    const other = await signUpViaHttp(ctx.app, {
      name: "Detail Other",
      email: `detection-detail-other-${++sequence}@example.com`,
    });
    const otherOrg = await createOrganizationViaHttp(ctx.app, other.cookie, "Detail Other Org");
    const crossTenant = await ctx.app.inject({
      method: "GET",
      url: `/api/events/${firstPage[0].id}`,
      headers: { cookie: other.cookie, "x-organization-id": otherOrg.id },
    });
    expect(crossTenant.statusCode).toBe(404);
  });

  it("paginates same-timestamp events without duplicates or skips", async () => {
    const seed = await seedCredential();
    const occurredAt = new Date(Date.now() - 30_000).toISOString();
    for (let index = 0; index < 3; index += 1) {
      await ingestion.ingestRaw(
        AWS_PROVIDER_CODE,
        cloudTrailEnvelope({
          accountId: seed.accountId,
          eventId: `event-tie-${index}`,
          accessKeyId: seed.accessKeyId,
          eventName: `Tie${index}`,
          occurredAt,
        }),
      );
    }
    const first = await ctx.app.inject({
      method: "GET",
      url: "/api/events?limit=2",
      headers: seed.headers,
    });
    expect(first.statusCode).toBe(200);
    const firstPage = first.json();
    expect(firstPage).toHaveLength(2);
    const second = await ctx.app.inject({
      method: "GET",
      url: `/api/events?limit=2&before=${encodeURIComponent(firstPage[1].occurred_at)}&beforeId=${firstPage[1].id}`,
      headers: seed.headers,
    });
    expect(second.statusCode).toBe(200);
    const all = [...firstPage, ...second.json()];
    expect(all).toHaveLength(3);
    expect(new Set(all.map((event: { id: string }) => event.id)).size).toBe(3);
    expect(all.map((event: { operation: string }) => event.operation).sort()).toEqual([
      "Tie0",
      "Tie1",
      "Tie2",
    ]);
  });

  it("enforces the plan retention cutoff on event detail", async () => {
    const seed = await seedCredential();
    await ingestion.ingestRaw(
      AWS_PROVIDER_CODE,
      cloudTrailEnvelope({
        accountId: seed.accountId,
        eventId: "event-old-detail",
        accessKeyId: seed.accessKeyId,
        occurredAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    );
    const event = await ctx.db
      .selectFrom("events")
      .select("id")
      .executeTakeFirstOrThrow();
    const freeDetail = await ctx.app.inject({
      method: "GET",
      url: `/api/events/${event.id}`,
      headers: seed.headers,
    });
    expect(freeDetail.statusCode).toBe(404);
    expect(freeDetail.headers["cache-control"]).toBe("no-store");

    await setTestOrganizationPlan(ctx.db, seed.organization.id, "essential");
    const essentialDetail = await ctx.app.inject({
      method: "GET",
      url: `/api/events/${event.id}`,
      headers: seed.headers,
    });
    expect(essentialDetail.statusCode).toBe(200);
    expect(essentialDetail.json().id).toBe(event.id);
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
