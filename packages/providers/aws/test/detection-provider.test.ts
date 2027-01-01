import { describe, expect, it } from "vitest";
import {
  AWS_ACCESS_KEY_ID_IDENTIFIER,
  AWS_PROVIDER_CODE,
  AwsDetectionProvider,
} from "../src/index";

const envelope = {
  version: "0",
  id: "eventbridge-id-1",
  "detail-type": "AWS API Call via CloudTrail",
  source: "aws.s3",
  account: "111122223333",
  time: "2026-12-26T10:00:00Z",
  region: "us-east-1",
  detail: {
    eventVersion: "1.09",
    eventID: "cloudtrail-event-id-1",
    eventSource: "s3.amazonaws.com",
    eventName: "ListBuckets",
    eventTime: "2026-12-26T10:00:00Z",
    awsRegion: "us-east-1",
    recipientAccountId: "111122223333",
    sourceIPAddress: "203.0.113.10",
    userAgent: "aws-cli/2.0",
    userIdentity: {
      type: "IAMUser",
      accessKeyId: "AKIATESTEXAMPLE",
      arn: "arn:aws:iam::111122223333:user/ht-cred",
    },
    errorCode: "AccessDenied",
    errorMessage: "not authorized",
    requestID: "req-123",
    requestParameters: {
      bucketName: "example",
      secret: "do-not-store",
      password: "do-not-store",
      accessKeyId: "AKIATESTEXAMPLE",
    },
  },
};

describe("AwsDetectionProvider", () => {
  it("normalizes an EventBridge CloudTrail envelope and redacts sensitive request data", async () => {
    const provider = new AwsDetectionProvider();
    const [event] = await provider.normalizeEvent(envelope);
    expect(event).toMatchObject({
      providerCode: AWS_PROVIDER_CODE,
      providerAccountExternalId: "111122223333",
      providerEventId: "cloudtrail-event-id-1",
      eventType: "aws_api_call",
      service: "s3.amazonaws.com",
      operation: "ListBuckets",
      sourceIp: "203.0.113.10",
      region: "us-east-1",
      outcome: "failure",
    });
    expect(event?.occurredAt).toEqual(new Date("2026-12-26T10:00:00Z"));
    expect(event?.eventData).toMatchObject({
      accessKeyId: "AKIATESTEXAMPLE",
      principalArn: "arn:aws:iam::111122223333:user/ht-cred",
      errorCode: "AccessDenied",
      requestId: "req-123",
      requestParameters: {
        bucketName: "[redacted]",
        secret: "[redacted]",
        password: "[redacted]",
        accessKeyId: "[redacted]",
      },
    });
    expect(event?.eventData.errorMessage).toBeUndefined();
    expect(event?.rawEvent).toBeNull();
    expect(JSON.stringify(event)).not.toContain("do-not-store");

    expect(await provider.resolveCredential(event!)).toEqual([
      { type: AWS_ACCESS_KEY_ID_IDENTIFIER, value: "AKIATESTEXAMPLE" },
    ]);
  });

  it("redacts high-risk request parameter keys and bounds stored size", async () => {
    const provider = new AwsDetectionProvider();
    const bulk = Object.fromEntries(
      Array.from({ length: 80 }, (_, index) => [`field${index}`, "x".repeat(512)]),
    );
    const [event] = await provider.normalizeEvent({
      ...envelope,
      detail: {
        ...envelope.detail,
        requestParameters: {
          userData: "cloud-config-secret",
          value: "ssm-secret",
          message: "sns-secret",
          plaintext: "kms-secret",
          templateBody: "cfn-secret",
          roleArn: "arn:aws:iam::123456789012:role/example",
          bucketName: "secret-bucket",
          ...bulk,
        },
      },
    });
    expect(event?.eventData.requestParameters).toMatchObject({
      userData: "[redacted]",
      value: "[redacted]",
      message: "[redacted]",
      plaintext: "[redacted]",
      templateBody: "[redacted]",
      roleArn: "[redacted]",
      bucketName: "[redacted]",
    });
    const requestParameters = event?.eventData.requestParameters as Record<string, unknown>;
    expect(Object.keys(requestParameters).length).toBeLessThanOrEqual(50);
    expect(requestParameters.field43).toBeUndefined();
    const serialized = JSON.stringify(requestParameters);
    for (const secret of [
      "cloud-config-secret",
      "ssm-secret",
      "sns-secret",
      "kms-secret",
      "cfn-secret",
      "123456789012",
      "secret-bucket",
    ]) {
      expect(serialized).not.toContain(secret);
    }
    expect(serialized.length).toBeLessThan(7000);
  });

  it("never reads or stores responseElements from CloudTrail detail", async () => {
    const provider = new AwsDetectionProvider();
    const [event] = await provider.normalizeEvent({
      ...envelope,
      detail: {
        ...envelope.detail,
        requestID: undefined,
        responseElements: {
          requestId: "from-response-elements",
          credentials: {
            accessKeyId: "ASIASECRETEXAMPLE",
            secretAccessKey: "response-secret-do-not-store",
            sessionToken: "response-token-do-not-store",
          },
        },
      },
    });
    expect(event?.eventData.requestId).toBeUndefined();
    expect(JSON.stringify(event)).not.toContain("response-secret-do-not-store");
    expect(JSON.stringify(event)).not.toContain("response-token-do-not-store");
    expect(JSON.stringify(event)).not.toContain("from-response-elements");
  });

  it("normalizes a raw CloudTrail log record (S3 polling path)", async () => {
    const provider = new AwsDetectionProvider();
    const [event] = await provider.normalizeEvent(envelope.detail);
    expect(event).toMatchObject({
      providerAccountExternalId: "111122223333",
      providerEventId: "cloudtrail-event-id-1",
      operation: "ListBuckets",
      outcome: "failure",
    });
    expect(event?.eventData.accessKeyId).toBe("AKIATESTEXAMPLE");
  });

  it("sets non-IP source addresses to null and ignores non-API EventBridge events", async () => {
    const provider = new AwsDetectionProvider();
    const [event] = await provider.normalizeEvent({
      ...envelope,
      detail: { ...envelope.detail, sourceIPAddress: "AWS Internal", errorCode: undefined, errorMessage: undefined },
    });
    expect(event?.sourceIp).toBeNull();
    expect(event?.eventData.sourceIpAddress).toBe("AWS Internal");
    expect(event?.outcome).toBe("success");

    expect(
      await provider.normalizeEvent({ ...envelope, "detail-type": "Something Else" }),
    ).toEqual([]);
  });

  it("returns no identifiers when the event has no access key", async () => {
    const provider = new AwsDetectionProvider();
    const [event] = await provider.normalizeEvent({
      ...envelope,
      detail: { ...envelope.detail, userIdentity: { type: "AWSAccount" } },
    });
    expect(event?.eventData.accessKeyId).toBeUndefined();
    expect(await provider.resolveCredential(event!)).toEqual([]);
  });
});
