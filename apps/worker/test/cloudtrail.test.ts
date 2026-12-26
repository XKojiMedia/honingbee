import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parseCloudTrailLog } from "../src/cloudtrail";
import { loadWorkerConfig } from "../src/config";

describe("worker cloudtrail parsing and config", () => {
  it("extracts records from a gzip-compressed CloudTrail log object", () => {
    const compressed = gzipSync(
      Buffer.from(JSON.stringify({ Records: [{ eventID: "1" }, { eventID: "2" }] })),
    );
    expect(parseCloudTrailLog(compressed)).toEqual([{ eventID: "1" }, { eventID: "2" }]);
    expect(parseCloudTrailLog(gzipSync(Buffer.from(JSON.stringify({}))))).toEqual([]);
  });

  it("validates required worker config and defaults", () => {
    const config = loadWorkerConfig({
      DATABASE_URL: "postgres://example",
      REDIS_URL: "redis://localhost:6379",
      CLOUDTRAIL_BUCKET: "honingbee-cloudtrail-123",
    });
    expect(config.AWS_REGION).toBe("us-east-1");
    expect(config.CLOUDTRAIL_PREFIX).toBe("AWSLogs/");
    expect(config.WORKER_POLL_INTERVAL_SECONDS).toBe(60);
    expect(() =>
      loadWorkerConfig({
        DATABASE_URL: "postgres://example",
        REDIS_URL: "redis://localhost:6379",
      }),
    ).toThrow("CLOUDTRAIL_BUCKET");
    expect(() =>
      loadWorkerConfig({
        DATABASE_URL: "postgres://example",
        REDIS_URL: "redis://redis:6379",
        CLOUDTRAIL_BUCKET: "honingbee-cloudtrail-123",
      }),
    ).toThrow("REDIS_URL");
    expect(
      loadWorkerConfig({
        DATABASE_URL: "postgres://example",
        REDIS_URL: "redis://:secret@redis:6379",
        CLOUDTRAIL_BUCKET: "honingbee-cloudtrail-123",
      }).REDIS_URL,
    ).toBe("redis://:secret@redis:6379");
  });
});
