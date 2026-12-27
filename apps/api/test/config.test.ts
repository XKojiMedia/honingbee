import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";

const baseEnv = {
  DATABASE_URL: "postgres://localhost/honingbee",
  BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("API config", () => {
  it("accepts a valid Discord webhook URL", () => {
    const config = loadConfig({
      ...baseEnv,
      PLATFORM_ADMIN_DISCORD_WEBHOOK_URL:
        " https://discord.com/api/webhooks/123456789/secret-token ",
    });
    expect(config.PLATFORM_ADMIN_DISCORD_WEBHOOK_URL).toBe(
      "https://discord.com/api/webhooks/123456789/secret-token",
    );
  });

  it("rejects malformed webhook URLs without including the token in the error", () => {
    const secretToken = "super-secret-webhook-token";
    let message = "";
    try {
      loadConfig({
        ...baseEnv,
        PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: `discord.com/api/webhooks/123/${secretToken}`,
      });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("PLATFORM_ADMIN_DISCORD_WEBHOOK_URL");
    expect(message).not.toContain(secretToken);
  });

  it("validates DETECTION_INGEST_API_KEY with whitespace trimmed", () => {
    expect(() =>
      loadConfig({ ...baseEnv, DETECTION_INGEST_API_KEY: "too-short" }),
    ).toThrow("DETECTION_INGEST_API_KEY");
    expect(() =>
      loadConfig({
        ...baseEnv,
        DETECTION_INGEST_API_KEY: `${" ".repeat(27)}abcde`,
      }),
    ).toThrow("DETECTION_INGEST_API_KEY");
    const key = "0123456789abcdef0123456789abcdef";
    const config = loadConfig({
      ...baseEnv,
      DETECTION_INGEST_API_KEY: ` ${key} `,
    });
    expect(config.DETECTION_INGEST_API_KEY).toBe(key);
  });

  it("configures startup cleanup with a bounded timeout and optional disable switch", () => {
    const defaults = loadConfig(baseEnv);
    expect(defaults.STARTUP_CLEANUP_ENABLED).toBe(true);
    expect(defaults.STARTUP_CLEANUP_TIMEOUT_MS).toBe(30_000);
    expect(defaults.STARTUP_CLEANUP_SHUTDOWN_TIMEOUT_MS).toBe(5_000);
    expect(loadConfig({ ...baseEnv, STARTUP_CLEANUP_ENABLED: "false" }).STARTUP_CLEANUP_ENABLED).toBe(
      false,
    );
    expect(() => loadConfig({ ...baseEnv, STARTUP_CLEANUP_TIMEOUT_MS: "0" })).toThrow(
      "STARTUP_CLEANUP_TIMEOUT_MS",
    );
    expect(() => loadConfig({ ...baseEnv, STARTUP_CLEANUP_SHUTDOWN_TIMEOUT_MS: "0" })).toThrow(
      "STARTUP_CLEANUP_SHUTDOWN_TIMEOUT_MS",
    );
  });

  it("rejects webhook URLs with credentials, ports, queries, or non-Discord hosts", () => {
    for (const value of [
      "https://user:secret@discord.com/api/webhooks/1/2",
      "https://discord.com:8443/api/webhooks/1/2",
      "https://discord.com/api/webhooks/1/2?wait=true",
      "https://evil.example/api/webhooks/1/2",
      "http://discord.com/api/webhooks/1/2",
    ]) {
      expect(() =>
        loadConfig({ ...baseEnv, PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: value }),
      ).toThrow("Invalid environment configuration");
    }
  });
});
