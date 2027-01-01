import { describe, expect, it, vi } from "vitest";
import {
  DiscordWebhookPlatformEventSink,
  emitPlatformEvent,
  formatDiscordPlatformEventPayload,
  type PlatformEvent,
} from "../src";

const event: PlatformEvent = {
  type: "user.signed_up",
  occurredAt: "2026-12-27T10:00:00.000Z",
  userId: "user-1",
  email: "owner@example.com",
  name: "@everyone",
};

describe("platform events", () => {
  it("formats Discord payloads without allowing mentions", () => {
    const payload = formatDiscordPlatformEventPayload(event);
    expect(payload).toMatchObject({
      allowed_mentions: { parse: [] },
      flags: 1 << 12,
      embeds: [
        {
          title: "New user signed up",
          timestamp: event.occurredAt,
          fields: expect.arrayContaining([
            { name: "Email", value: "`owner@example.com`", inline: true },
            { name: "Name", value: "`@everyone`", inline: true },
          ]),
        },
      ],
    });
  });

  it("formats decoy-triggered platform events", () => {
    const payload = formatDiscordPlatformEventPayload({
      type: "honeytoken.triggered",
      occurredAt: "2026-12-28T10:00:00.000Z",
      organizationId: "org-1",
      honeytokenId: "token-1",
      honeytokenName: "@everyone decoy",
      credentialId: "cred-1",
      eventId: "event-1",
      operation: "ListUsers",
      service: "iam.amazonaws.com",
      outcome: "failure",
      sourceIp: "203.0.113.10",
      region: "us-east-1",
      errorCode: "AccessDenied",
    });
    expect(payload).toMatchObject({
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: "Decoy key used",
          timestamp: "2026-12-28T10:00:00.000Z",
          fields: expect.arrayContaining([
            { name: "Decoy", value: "`@everyone decoy`", inline: true },
            { name: "Action", value: "`ListUsers · iam.amazonaws.com`" },
            { name: "Result", value: "`failure`", inline: true },
            { name: "Source IP", value: "`203.0.113.10`", inline: true },
            { name: "Region", value: "`us-east-1`", inline: true },
            { name: "Error", value: "`AccessDenied`", inline: true },
          ]),
        },
      ],
    });
  });

  it("formats billing webhook failure platform events", () => {
    const payload = formatDiscordPlatformEventPayload({
      type: "billing.webhook_failed",
      occurredAt: "2027-01-01T10:00:00.000Z",
      reason: "unknown_price",
      eventType: "customer.subscription.created",
      eventId: "evt_1",
    });
    expect(payload).toMatchObject({
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: "Billing webhook failed",
          color: 0xb3261e,
          timestamp: "2027-01-01T10:00:00.000Z",
          fields: expect.arrayContaining([
            { name: "Reason", value: "`unknown_price`", inline: true },
            {
              name: "Event type",
              value: "`customer.subscription.created`",
              inline: true,
            },
            { name: "Event ID", value: "`evt_1`" },
          ]),
        },
      ],
    });
  });

  it("posts to the Discord webhook and swallows delivery failures", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));
    const sink = new DiscordWebhookPlatformEventSink({
      webhookUrl: "https://discord.com/api/webhooks/1/token",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    sink.emit(event);
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(1));
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://discord.com/api/webhooks/1/token",
      expect.objectContaining({
        method: "POST",
        headers: { "content-type": "application/json" },
        redirect: "manual",
      }),
    );

    const failingFetch = vi.fn(async () => {
      throw new Error("network down");
    });
    const failingSink = new DiscordWebhookPlatformEventSink({
      webhookUrl: "https://discord.com/api/webhooks/1/token",
      fetchImpl: failingFetch as unknown as typeof fetch,
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      failingSink.emit(event);
      await vi.waitFor(() => expect(errorSpy).toHaveBeenCalled());
      const logged = String(errorSpy.mock.calls[0]?.[0] ?? "");
      expect(logged).toContain("platform event webhook failed");
      expect(logged).not.toContain("https://discord.com");
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("rejects webhook redirects without following them", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302 }));
    const sink = new DiscordWebhookPlatformEventSink({
      webhookUrl: "https://discord.com/api/webhooks/1/token",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      sink.emit(event);
      await vi.waitFor(() => expect(errorSpy).toHaveBeenCalled());
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(String(errorSpy.mock.calls[0]?.[0])).toContain("redirect rejected");
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("does not throw when a synchronous sink fails", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() =>
        emitPlatformEvent(
          {
            emit() {
              throw new Error("sink boom");
            },
          },
          event,
        ),
      ).not.toThrow();
      expect(errorSpy).toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });
});
