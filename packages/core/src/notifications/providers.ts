import { z } from "zod";
import { ValidationError } from "../errors";
import {
  escapeDiscordMarkdown,
  escapeSlackMrkdwn,
  truncateText,
} from "../text-formatting";

export interface NotificationMessageField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface NotificationMessage {
  title: string;
  text: string;
  fields: NotificationMessageField[];
}

export interface NotificationProviderConfig {
  webhookUrl: string;
}

export interface NotificationProvider {
  readonly providerCode: string;
  readonly displayName: string;
  readonly helpText: string;
  validateConfig(input: unknown): NotificationProviderConfig;
  describeDestination(config: NotificationProviderConfig): string;
  send(
    config: NotificationProviderConfig,
    message: NotificationMessage,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
}

const webhookConfigSchema = z.object({
  webhookUrl: z.string().trim().min(1).max(2048),
});

const DISCORD_TIMEOUT_MS = 8_000;

function parseUrl(raw: string, providerName: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ValidationError(`${providerName} webhook URL is invalid`, "invalid_webhook_url");
  }
  if (
    url.protocol !== "https:" ||
    url.username !== "" ||
    url.password !== "" ||
    url.port !== "" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    throw new ValidationError(
      `${providerName} webhook URL must be HTTPS without credentials, port, query, or fragment`,
      "invalid_webhook_url",
    );
  }
  return url;
}

function parseWebhookConfig(input: unknown, providerName: string): NotificationProviderConfig {
  const parsed = webhookConfigSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(
      `${providerName} webhook URL is required and must be at most 2048 characters`,
      "invalid_webhook_url",
    );
  }
  return { webhookUrl: parsed.data.webhookUrl };
}

function deliveryError(code: string): Error {
  return Object.assign(new Error("Notification provider request failed"), {
    name: "NotificationDeliveryError",
    code,
  });
}

async function postJson(
  url: string,
  payload: Record<string, unknown>,
  options: { signal?: AbortSignal } = {},
): Promise<void> {
  const timeout = AbortSignal.timeout(DISCORD_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal,
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw deliveryError(error.name === "TimeoutError" ? "timeout" : "aborted");
    }
    throw deliveryError("network_error");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw deliveryError(`http_${response.status}`);
  }
  await response.body?.cancel().catch(() => {});
}

export class SlackNotificationProvider implements NotificationProvider {
  readonly providerCode = "slack";
  readonly displayName = "Slack";
  readonly helpText = "Incoming webhook from your Slack app settings.";
  readonly destinationLabel = "Slack webhook";

  validateConfig(input: unknown): NotificationProviderConfig {
    const config = parseWebhookConfig(input, this.displayName);
    const url = parseUrl(config.webhookUrl, this.displayName);
    const validHost = url.hostname === "hooks.slack.com";
    const validPath = /^\/services\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(
      url.pathname,
    );
    if (!validHost || !validPath) {
      throw new ValidationError(
        "Slack webhook URL must match https://hooks.slack.com/services/...",
        "invalid_webhook_url",
      );
    }
    return { webhookUrl: url.toString() };
  }

  describeDestination(_config: NotificationProviderConfig): string {
    return this.destinationLabel;
  }

  async send(
    config: NotificationProviderConfig,
    message: NotificationMessage,
    options: { signal?: AbortSignal } = {},
  ): Promise<void> {
    const lines = [
      `*${escapeSlackMrkdwn(message.title)}*`,
      escapeSlackMrkdwn(message.text),
      ...message.fields.map(
        (field) => `*${escapeSlackMrkdwn(field.name)}:* ${escapeSlackMrkdwn(field.value)}`,
      ),
    ];
    await postJson(config.webhookUrl, { text: truncateText(lines.join("\n"), 3900) }, options);
  }
}

export class DiscordNotificationProvider implements NotificationProvider {
  readonly providerCode = "discord";
  readonly displayName = "Discord";
  readonly helpText = "Incoming webhook from your Discord channel settings.";
  readonly destinationLabel = "Discord webhook";

  validateConfig(input: unknown): NotificationProviderConfig {
    const config = parseWebhookConfig(input, this.displayName);
    const url = parseUrl(config.webhookUrl, this.displayName);
    const validHost = url.hostname === "discord.com" || url.hostname === "discordapp.com";
    const validPath = /^\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_.-]+$/.test(url.pathname);
    if (!validHost || !validPath) {
      throw new ValidationError(
        "Discord webhook URL must match https://discord.com/api/webhooks/<id>/<token>",
        "invalid_webhook_url",
      );
    }
    return { webhookUrl: url.toString() };
  }

  describeDestination(_config: NotificationProviderConfig): string {
    return this.destinationLabel;
  }

  async send(
    config: NotificationProviderConfig,
    message: NotificationMessage,
    options: { signal?: AbortSignal } = {},
  ): Promise<void> {
    await postJson(
      config.webhookUrl,
      {
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: truncateText(escapeDiscordMarkdown(message.title), 256),
            description: truncateText(escapeDiscordMarkdown(message.text), 4096),
            color: 0xe0a400,
            fields: message.fields.slice(0, 25).map((field) => ({
              name: truncateText(escapeDiscordMarkdown(field.name), 256),
              value: truncateText(escapeDiscordMarkdown(field.value), 1024),
              inline: field.inline ?? false,
            })),
            timestamp: new Date().toISOString(),
          },
        ],
      },
      options,
    );
  }
}

export class NotificationProviderRegistry {
  private readonly providers = new Map<string, NotificationProvider>();

  register(provider: NotificationProvider): void {
    if (this.providers.has(provider.providerCode)) {
      throw new Error(`Notification provider already registered: ${provider.providerCode}`);
    }
    this.providers.set(provider.providerCode, provider);
  }

  get(providerCode: string): NotificationProvider {
    const provider = this.providers.get(providerCode);
    if (!provider) {
      throw new ValidationError(
        `Unknown notification provider: ${providerCode}`,
        "unknown_notification_provider",
      );
    }
    return provider;
  }

  list(): Array<{ providerCode: string; displayName: string; helpText: string }> {
    return [...this.providers.values()].map((provider) => ({
      providerCode: provider.providerCode,
      displayName: provider.displayName,
      helpText: provider.helpText,
    }));
  }
}

export function createDefaultNotificationProviderRegistry(): NotificationProviderRegistry {
  const registry = new NotificationProviderRegistry();
  registry.register(new SlackNotificationProvider());
  registry.register(new DiscordNotificationProvider());
  return registry;
}
