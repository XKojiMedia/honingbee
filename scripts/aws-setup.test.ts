import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "./aws-setup";

describe("aws-setup config", () => {
  it("loads the example config and fills default account capacity", () => {
    const path = resolve(process.cwd(), "infra/terraform/setup.example.json");
    const config = loadConfig(path);
    expect(config.managementAccountId).toBe("111111111111");
    expect(config.platformAccountId).toBe("222222222222");
    expect(Object.keys(config.honeytokenAccounts)).toHaveLength(4);
    expect(config.honeytokenAccounts.honeytoken_1?.capacityLimit).toBe(3750);
  });

  it("validates optional EventBridge detection ingest URL", () => {
    const dir = mkdtempSync(join(tmpdir(), "honeybee-config-ingest-"));
    try {
      const base = JSON.parse(
        readFileSync(resolve(process.cwd(), "infra/terraform/setup.example.json"), "utf8"),
      );

      for (const badUrl of [
        "http://honingbee-api.example.com/api/ingest/aws/cloudtrail",
        "https://user:pass@honingbee-api.example.com/api/ingest/aws/cloudtrail",
        "https://honingbee-api.example.com:8443/api/ingest/aws/cloudtrail",
        "https://honingbee-api.example.com/api/ingest/aws/cloudtrail?wait=true",
        "https://honingbee-api.example.com/other",
      ]) {
        const path = join(dir, "bad-url.json");
        writeFileSync(path, JSON.stringify({ ...base, detectionIngestUrl: badUrl }));
        expect(() => loadConfig(path)).toThrow("detectionIngestUrl");
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects duplicate account root emails and matching management/platform accounts", () => {
    const dir = mkdtempSync(join(tmpdir(), "honebee-config-test-"));
    try {
      const valid = JSON.parse(
        readFileSync(resolve(process.cwd(), "infra/terraform/setup.example.json"), "utf8"),
      );
      valid.honeytokenAccounts.honeytoken_2.email = valid.honeytokenAccounts.honeytoken_1.email;
      const duplicatePath = join(dir, "duplicate.json");
      writeFileSync(duplicatePath, JSON.stringify(valid));
      expect(() => loadConfig(duplicatePath)).toThrow("Duplicate root email");

      const sameAccounts = JSON.parse(
        readFileSync(resolve(process.cwd(), "infra/terraform/setup.example.json"), "utf8"),
      );
      sameAccounts.platformAccountId = sameAccounts.managementAccountId;
      const samePath = join(dir, "same.json");
      writeFileSync(samePath, JSON.stringify(sameAccounts));
      expect(() => loadConfig(samePath)).toThrow("must be different accounts");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
