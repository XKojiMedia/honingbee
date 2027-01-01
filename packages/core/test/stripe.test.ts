import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyStripeWebhookSignature } from "../src";

describe("Stripe webhook signature verification", () => {
  const secret = "whsec_test_secret";
  const payload = '{"id":"evt_1","type":"test"}';
  const now = 1_800_000_000;

  function sign(payloadValue: string, timestamp: number): string {
    // Node crypto is used here to construct a valid Stripe-style signature header.
    return `${timestamp}.${payloadValue}`;
  }

  it("accepts a valid HMAC signature and rejects stale or wrong-secret signatures", async () => {
    const { createHmac } = await import("node:crypto");
    const signature = createHmac("sha256", secret)
      .update(sign(payload, now), "utf8")
      .digest("hex");
    const header = `t=${now},v1=${signature}`;
    expect(verifyStripeWebhookSignature(payload, header, secret, now)).toBe(true);
    expect(verifyStripeWebhookSignature(payload, header, "wrong", now)).toBe(false);
    expect(
      verifyStripeWebhookSignature(payload, header, secret, now + 301),
    ).toBe(false);
    expect(verifyStripeWebhookSignature(payload, undefined, secret, now)).toBe(false);
    expect(verifyStripeWebhookSignature(payload, "v1=abc", secret, now)).toBe(false);
  });
});
