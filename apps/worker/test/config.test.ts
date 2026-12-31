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
});
