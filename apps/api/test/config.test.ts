import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";

const baseEnv = {
  NODE_ENV: "test",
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

  it("configures Google OAuth and disables email/password auth by default", () => {
    const defaults = loadConfig({
      ...baseEnv,
      GOOGLE_CLIENT_ID: "google-client-id",
      GOOGLE_CLIENT_SECRET: "google-client-secret",
    });
    expect(defaults.GOOGLE_CLIENT_ID).toBe("google-client-id");
    expect(defaults.GOOGLE_CLIENT_SECRET).toBe("google-client-secret");
    expect(defaults.AUTH_EMAIL_PASSWORD_ENABLED).toBe(false);
    expect(loadConfig({ ...baseEnv, AUTH_EMAIL_PASSWORD_ENABLED: "true" }).AUTH_EMAIL_PASSWORD_ENABLED).toBe(
      true,
    );
    expect(() =>
      loadConfig({
        ...baseEnv,
        NODE_ENV: "production",
        AUTH_EMAIL_PASSWORD_ENABLED: "true",
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      }),
    ).toThrow("AUTH_EMAIL_PASSWORD_ENABLED must be false in production");
    expect(() =>
      loadConfig({ ...baseEnv, NODE_ENV: "production", AUTH_EMAIL_PASSWORD_ENABLED: "false" }),
    ).toThrow("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required in production");
    expect(
      loadConfig({
        ...baseEnv,
        NODE_ENV: "production",
        WEB_ORIGINS: "https://honingbee.com",
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      }).AUTH_EMAIL_PASSWORD_ENABLED,
    ).toBe(false);
    const withoutNodeEnv = { ...baseEnv };
    delete (withoutNodeEnv as { NODE_ENV?: string }).NODE_ENV;
    expect(() =>
      loadConfig({
        ...withoutNodeEnv,
        WEB_ORIGINS: "https://honingbee.com",
        AUTH_EMAIL_PASSWORD_ENABLED: "true",
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      }),
    ).toThrow("AUTH_EMAIL_PASSWORD_ENABLED must be false in production");
    expect(() => loadConfig({ ...baseEnv, NODE_ENV: "prod" })).toThrow(
      "Invalid environment configuration",
    );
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

  it("validates WEB_ORIGINS as clean HTTPS origins in production", () => {
    expect(() =>
      loadConfig({
        ...baseEnv,
        NODE_ENV: "production",
        WEB_ORIGINS: "http://localhost:5173",
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      }),
    ).toThrow("WEB_ORIGINS");
    expect(() =>
      loadConfig({
        ...baseEnv,
        NODE_ENV: "production",
        WEB_ORIGINS: "https://honingbee.com/path",
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      }),
    ).toThrow("WEB_ORIGINS");
    expect(
      loadConfig({
        ...baseEnv,
        WEB_ORIGINS: "http://localhost:5173",
      }).WEB_ORIGINS,
    ).toEqual(["http://localhost:5173"]);
  });

  it("accepts Stripe configuration only when both keys are set", () => {
    expect(() =>
      loadConfig({ ...baseEnv, STRIPE_SECRET_KEY: "rk_test_example" }),
    ).toThrow("STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET must be set together");
    expect(() =>
      loadConfig({ ...baseEnv, STRIPE_WEBHOOK_SECRET: "whsec_example" }),
    ).toThrow("STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET must be set together");
    const config = loadConfig({
      ...baseEnv,
      STRIPE_SECRET_KEY: " rk_test_example ",
      STRIPE_WEBHOOK_SECRET: " whsec_example ",
    });
    expect(config.STRIPE_SECRET_KEY).toBe("rk_test_example");
    expect(config.STRIPE_WEBHOOK_SECRET).toBe("whsec_example");
    expect(loadConfig({ ...baseEnv, STRIPE_SECRET_KEY: "  " }).STRIPE_SECRET_KEY).toBeUndefined();
  });

  it("validates optional Resend email configuration only when both values are set", () => {
    expect(() =>
      loadConfig({ ...baseEnv, RESEND_API_KEY: "re_test_example" }),
    ).toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL must be set together");
    expect(() =>
      loadConfig({
        ...baseEnv,
        RESEND_API_KEY: "re_test_example",
        RESEND_FROM_EMAIL: "not-an-email",
      }),
    ).toThrow("RESEND_FROM_EMAIL");
    expect(() =>
      loadConfig({ ...baseEnv, RESEND_FROM_EMAIL: "Honingbee <alerts@example.com>" }),
    ).toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL must be set together");
    expect(() =>
      loadConfig({
        ...baseEnv,
        RESEND_API_KEY: "re_test_example",
        RESEND_FROM_EMAIL: "bad\nfrom@example.com",
      }),
    ).toThrow("RESEND_FROM_EMAIL");
    const config = loadConfig({
      ...baseEnv,
      RESEND_API_KEY: " re_test_example ",
      RESEND_FROM_EMAIL: " Honingbee <alerts@example.com> ",
    });
    expect(config.RESEND_API_KEY).toBe("re_test_example");
    expect(config.RESEND_FROM_EMAIL).toBe("Honingbee <alerts@example.com>");
    expect(loadConfig({ ...baseEnv, RESEND_API_KEY: " ", RESEND_FROM_EMAIL: " " })).toMatchObject({
      RESEND_API_KEY: undefined,
      RESEND_FROM_EMAIL: undefined,
    });
  });
});
