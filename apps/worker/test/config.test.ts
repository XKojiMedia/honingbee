import { describe, expect, it } from "vitest";
import { loadWorkerConfig } from "../src/config";

const baseEnv = {
  DATABASE_URL: "postgres://localhost/honingbee",
  REDIS_URL: "redis://localhost:6379",
  CLOUDTRAIL_BUCKET: "honingbee-cloudtrail-test",
};

describe("worker config", () => {
  it("validates the optional platform admin Discord webhook without echoing its token", () => {
    const secretToken = "super-secret-webhook-token";
    let message = "";
    try {
      loadWorkerConfig({
        ...baseEnv,
        PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: `https://discord.com/api/webhooks/123/${secretToken}?wait=true`,
      });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("PLATFORM_ADMIN_DISCORD_WEBHOOK_URL");
    expect(message).not.toContain(secretToken);
    expect(
      loadWorkerConfig({ ...baseEnv, PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: "   " })
        .PLATFORM_ADMIN_DISCORD_WEBHOOK_URL,
    ).toBeUndefined();
    expect(
      loadWorkerConfig({
        ...baseEnv,
        PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/123/abc",
      }).PLATFORM_ADMIN_DISCORD_WEBHOOK_URL,
    ).toBe("https://discord.com/api/webhooks/123/abc");
  });

  it("configures retention cleanup with bounded values", () => {
    const defaults = loadWorkerConfig(baseEnv);
    expect(defaults.RETENTION_CLEANUP_ENABLED).toBe(true);
    expect(defaults.RETENTION_CLEANUP_INTERVAL_SECONDS).toBe(3600);
    expect(defaults.AUDIT_LOG_RETENTION_DAYS).toBe(365);
    expect(defaults.BILLING_WEBHOOK_EVENT_RETENTION_DAYS).toBe(30);
    expect(
      loadWorkerConfig({
        ...baseEnv,
        RETENTION_CLEANUP_ENABLED: "false",
        RETENTION_CLEANUP_INTERVAL_SECONDS: "300",
        AUDIT_LOG_RETENTION_DAYS: "90",
        BILLING_WEBHOOK_EVENT_RETENTION_DAYS: "14",
      }),
    ).toMatchObject({
      RETENTION_CLEANUP_ENABLED: false,
      RETENTION_CLEANUP_INTERVAL_SECONDS: 300,
      AUDIT_LOG_RETENTION_DAYS: 90,
      BILLING_WEBHOOK_EVENT_RETENTION_DAYS: 14,
    });
    expect(() =>
      loadWorkerConfig({ ...baseEnv, RETENTION_CLEANUP_INTERVAL_SECONDS: "30" }),
    ).toThrow("RETENTION_CLEANUP_INTERVAL_SECONDS");
    expect(() =>
      loadWorkerConfig({ ...baseEnv, AUDIT_LOG_RETENTION_DAYS: "7" }),
    ).toThrow("AUDIT_LOG_RETENTION_DAYS");
    expect(() =>
      loadWorkerConfig({ ...baseEnv, BILLING_WEBHOOK_EVENT_RETENTION_DAYS: "1" }),
    ).toThrow("BILLING_WEBHOOK_EVENT_RETENTION_DAYS");
    expect(() =>
      loadWorkerConfig({ ...baseEnv, RETENTION_CLEANUP_INTERVAL_SECONDS: "86401" }),
    ).toThrow("RETENTION_CLEANUP_INTERVAL_SECONDS");
    expect(() => loadWorkerConfig({ ...baseEnv, AUDIT_LOG_RETENTION_DAYS: "3651" })).toThrow(
      "AUDIT_LOG_RETENTION_DAYS",
    );
    expect(() =>
      loadWorkerConfig({ ...baseEnv, BILLING_WEBHOOK_EVENT_RETENTION_DAYS: "366" }),
    ).toThrow("BILLING_WEBHOOK_EVENT_RETENTION_DAYS");
    expect(() =>
      loadWorkerConfig({ ...baseEnv, RETENTION_CLEANUP_ENABLED: "yes" }),
    ).toThrow("RETENTION_CLEANUP_ENABLED");
    expect(
      loadWorkerConfig({
        ...baseEnv,
        RETENTION_CLEANUP_INTERVAL_SECONDS: "86400",
        AUDIT_LOG_RETENTION_DAYS: "3650",
        BILLING_WEBHOOK_EVENT_RETENTION_DAYS: "365",
      }),
    ).toMatchObject({
      RETENTION_CLEANUP_INTERVAL_SECONDS: 86400,
      AUDIT_LOG_RETENTION_DAYS: 3650,
      BILLING_WEBHOOK_EVENT_RETENTION_DAYS: 365,
    });
  });

  it("validates optional Resend email configuration only when both values are set", () => {
    expect(() =>
      loadWorkerConfig({ ...baseEnv, RESEND_API_KEY: "re_test_example" }),
    ).toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL must be set together");
    expect(() =>
      loadWorkerConfig({ ...baseEnv, RESEND_FROM_EMAIL: "Honingbee <alerts@example.com>" }),
    ).toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL must be set together");
    const config = loadWorkerConfig({
      ...baseEnv,
      RESEND_API_KEY: " re_test_example ",
      RESEND_FROM_EMAIL: " Honingbee <alerts@example.com> ",
    });
    expect(config.RESEND_API_KEY).toBe("re_test_example");
    expect(config.RESEND_FROM_EMAIL).toBe("Honingbee <alerts@example.com>");
  });
});
