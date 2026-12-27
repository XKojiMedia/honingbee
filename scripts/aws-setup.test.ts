import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { annotateProfileAuthError, loadConfig } from "./aws-setup";

describe("aws-setup config", () => {
  it("loads the example config and fills default account capacity", () => {
    const path = resolve(process.cwd(), "infra/terraform/setup.example.json");
    const config = loadConfig(path);
    expect(config.managementAccountId).toBe("111111111111");
    expect(config.platformAccountId).toBe("222222222222");
    expect(Object.keys(config.honeytokenAccounts)).toHaveLength(4);
    expect(config.honeytokenAccounts.honeytoken_1?.capacityLimit).toBe(3750);
  });

  it("adds copy-paste aws login commands for expired profiles", () => {
    const expired = annotateProfileAuthError(
      new Error(
        "Command failed: aws sts get-caller-identity\naws: [ERROR]: Your session has expired. Please reauthenticate using 'aws login'.",
      ),
      "xkojimedia-management-admin",
    );
    expect(expired.message).toContain("aws login --profile xkojimedia-management-admin");
    expect(expired.message).toContain("pnpm aws:setup -- --yes");

    const withAccount = annotateProfileAuthError(
      new Error("Your session has expired"),
      "xkojimedia-management-admin",
      { accountId: "672405541018", label: "Management account" },
    );
    expect(withAccount.message).toContain("Expected AWS account ID: 672405541018");
    expect(withAccount.message).toContain("Management account");

    const unrelated = annotateProfileAuthError(new Error("some terraform error"), "platform");
    expect(unrelated.message).toBe("some terraform error");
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

  it("validates optional alarm email", () => {
    const dir = mkdtempSync(join(tmpdir(), "honeybee-config-alarm-"));
    try {
      const base = JSON.parse(
        readFileSync(resolve(process.cwd(), "infra/terraform/setup.example.json"), "utf8"),
      );
      const validPath = join(dir, "valid-alarm.json");
      writeFileSync(validPath, JSON.stringify({ ...base, alarmEmail: " ops@example.com " }));
      expect(loadConfig(validPath).alarmEmail).toBe("ops@example.com");
      const badPath = join(dir, "bad-alarm.json");
      writeFileSync(badPath, JSON.stringify({ ...base, alarmEmail: "not-an-email" }));
      expect(() => loadConfig(badPath)).toThrow("alarmEmail");
      const { detectionIngestUrl: _omitted, ...withoutIngest } = base;
      const noIngestPath = join(dir, "alarm-without-ingest.json");
      writeFileSync(
        noIngestPath,
        JSON.stringify({ ...withoutIngest, alarmEmail: "ops@example.com" }),
      );
      expect(() => loadConfig(noIngestPath)).toThrow("alarmEmail requires detectionIngestUrl");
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
