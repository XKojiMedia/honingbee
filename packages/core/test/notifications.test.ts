import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DiscordNotificationProvider,
  SlackNotificationProvider,
  ValidationError,
  createDefaultNotificationProviderRegistry,
} from "../src";

const slackUrl = "https://hooks.slack.com/services/T000/B000/XXXX";
const discordUrl = "https://discord.com/api/webhooks/123456789/abcdefghijklmnopqrstuvwxyz";

describe("notification providers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates provider-specific webhook URLs and rejects unsafe or mismatched URLs", () => {
    const registry = createDefaultNotificationProviderRegistry();
    expect(registry.list().map((provider) => provider.providerCode)).toEqual(["slack", "discord"]);
    const slack = registry.get("slack");
    const discord = registry.get("discord");
    expect(slack.validateConfig({ webhookUrl: ` ${slackUrl} ` }).webhookUrl).toBe(slackUrl);
    expect(discord.validateConfig({ webhookUrl: discordUrl }).webhookUrl).toBe(discordUrl);

    for (const bad of [
      "http://hooks.slack.com/services/T/B/X",
      "https://hooks.slack.com/services/T/B",
      "https://hooks.slack.com/services/T/B/X?x=1",
      "https://user:pass@hooks.slack.com/services/T/B/X",
      "https://evil.example/services/T/B/X",
    ]) {
      expect(() => slack.validateConfig({ webhookUrl: bad })).toThrow(ValidationError);
    }
    for (const bad of [
      "https://discord.com/api/webhooks/not-numeric/token",
      "https://discord.com/api/webhooks/123/token?wait=true",
      "https://discordapp.com:8443/api/webhooks/123/token",
      "https://evil.example/api/webhooks/123/token",
    ]) {
      expect(() => discord.validateConfig({ webhookUrl: bad })).toThrow(ValidationError);
    }
  });

  it("sends Slack messages with mrkdwn escaping and Discord embeds without mentions", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const message = {
      title: "Decoy key used [click](https://evil.example)",
      text: "Docs decoy <@U123> was used with `code` and \u202Ehidden\u200B.",
      fields: [{ name: "Action", value: "ListUsers on iam.amazonaws.com" }],
    };

    const slack = new SlackNotificationProvider();
    const slackConfig = slack.validateConfig({ webhookUrl: slackUrl });
    await slack.send(slackConfig, message);
    expect(fetchMock).toHaveBeenCalledWith(
      slackUrl,
      expect.objectContaining({ method: "POST", redirect: "error" }),
    );
    const slackBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(slackBody.text).toContain("*Decoy key used [click](https://evil.example)*");
    expect(slackBody.text).toContain("&lt;@U123&gt;");
    expect(slackBody.text).not.toContain("<@U123>");

    const discord = new DiscordNotificationProvider();
    const discordConfig = discord.validateConfig({ webhookUrl: discordUrl });
    await discord.send(discordConfig, message);
    const discordBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(discordBody.allowed_mentions).toEqual({ parse: [] });
    expect(discordBody.embeds[0].title).toBe(
      "Decoy key used \\[click\\]\\(https://evil.example\\)",
    );
    expect(JSON.stringify(discordBody)).not.toContain("[click](");
    expect(discordBody.embeds[0].description).toContain("\\`code\\`");
    expect(discordBody.embeds[0].description).toContain("\\<@U123\\>");
    expect(discordBody.embeds[0].description).not.toContain("\u202E");
    expect(discordBody.embeds[0].description).not.toContain("\u200B");
    expect(discordBody.embeds[0].description).toContain("hidden.");
    expect(discordBody.embeds[0].fields[0]).toMatchObject({
      name: "Action",
      value: "ListUsers on iam.amazonaws.com",
    });
  });

  it("maps non-2xx responses to sanitized delivery errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 429 }));
    const provider = new SlackNotificationProvider();
    const config = provider.validateConfig({ webhookUrl: slackUrl });
    await expect(
      provider.send(config, { title: "Test", text: "Test", fields: [] }),
    ).rejects.toMatchObject({
      name: "NotificationDeliveryError",
      code: "http_429",
    });
  });

  it("validates and sends Resend email notifications without exposing the API key", async () => {
    const registry = createDefaultNotificationProviderRegistry({
      email: { apiKey: "re_test_notify_key", from: "Honingbee <alerts@honingbee.test>" },
    });
    expect(registry.list().map((provider) => provider.providerCode)).toEqual([
      "slack",
      "discord",
      "email",
    ]);
    const email = registry.get("email");
    expect(email.validateConfig({ email: " security@example.com " })).toEqual({
      email: "security@example.com",
    });
    for (const bad of [
      "",
      "not-an-email",
      "a@b",
      "user@example.com\r\nBcc: evil@example.com",
      "user\u0000@example.com",
    ]) {
      expect(() => email.validateConfig({ email: bad })).toThrow(ValidationError);
    }
    expect(() => email.validateConfig({ webhookUrl: slackUrl })).toThrow(ValidationError);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const config = email.validateConfig({ email: "security@example.com" });
    await email.send(config, {
      title: "Decoy key used",
      text: "Docs decoy was used \u202Ewith hidden text.",
      fields: [{ name: "Action", value: "ListUsers on iam.amazonaws.com" }],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        headers: expect.objectContaining({
          "content-type": "application/json",
          authorization: "Bearer re_test_notify_key",
        }),
      }),
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({
      from: "Honingbee <alerts@honingbee.test>",
      to: ["security@example.com"],
      subject: "Decoy key used",
    });
    expect(body.text).toContain("Docs decoy was used");
    expect(body.text).toContain("Action: ListUsers on iam.amazonaws.com");
    expect(body.text).not.toContain("\u202E");

    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    await expect(
      email.send(config, { title: "Test", text: "Test", fields: [] }),
    ).rejects.toMatchObject({
      name: "NotificationDeliveryError",
      code: "http_500",
    });
  });
});
