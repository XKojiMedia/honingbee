import { z } from "zod";
import { ValidationError } from "../errors";
import {
  escapeDiscordMarkdown,
  escapeSlackMrkdwn,
  stripControlCharacters,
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
  webhookUrl?: string;
  email?: string;
}

export interface NotificationProvider {
  readonly providerCode: string;
  readonly displayName: string;
  readonly helpText: string;
  readonly secretComponentType: string | null;
  validateConfig(input: unknown): NotificationProviderConfig;
  describeDestination(config: NotificationProviderConfig): string;
  extractSecret(config: NotificationProviderConfig): string | null;
  restoreConfig(
    destination: string,
    secret: string | null,
  ): NotificationProviderConfig;
  send(
    config: NotificationProviderConfig,
    message: NotificationMessage,
    options?: { signal?: AbortSignal },
  ): Promise<void>;
}

export interface ResendEmailConfig {
  apiKey: string;
  from: string;
}

const webhookConfigSchema = z.object({
  webhookUrl: z.string().trim().min(1).max(2048),
});

const NOTIFICATION_TIMEOUT_MS = 8_000;
const RESEND_EMAIL_ENDPOINT = "https://api.resend.com/emails";
const EMAIL_ADDRESS_PATTERN = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f-\u009f]/;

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

function parseEmailAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > 320 ||
    CONTROL_CHARACTER_PATTERN.test(trimmed) ||
    !EMAIL_ADDRESS_PATTERN.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function parseEmailConfig(input: unknown): NotificationProviderConfig {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ValidationError("Email address is required", "invalid_email");
  }
  const email = parseEmailAddress((input as { email?: unknown }).email);
  if (!email) {
    throw new ValidationError("Email address is invalid", "invalid_email");
  }
  return { email };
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
  headers: Record<string, string> = {},
): Promise<void> {
  const timeout = AbortSignal.timeout(NOTIFICATION_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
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
  readonly secretComponentType = "webhook_url";
  readonly destinationLabel = "Slack webhook";

  validateConfig(input: unknown): NotificationProviderConfig {
    const config = parseWebhookConfig(input, this.displayName);
    const url = parseUrl(config.webhookUrl ?? "", this.displayName);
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

  extractSecret(config: NotificationProviderConfig): string | null {
    return config.webhookUrl ?? null;
  }

  restoreConfig(
    _destination: string,
    secret: string | null,
  ): NotificationProviderConfig {
    return this.validateConfig({ webhookUrl: secret ?? "" });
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
    await postJson(
      config.webhookUrl ?? "",
      { text: truncateText(lines.join("\n"), 3900) },
      options,
    );
  }
}

export class DiscordNotificationProvider implements NotificationProvider {
  readonly providerCode = "discord";
  readonly displayName = "Discord";
  readonly helpText = "Incoming webhook from your Discord channel settings.";
  readonly secretComponentType = "webhook_url";
  readonly destinationLabel = "Discord webhook";

  validateConfig(input: unknown): NotificationProviderConfig {
    const config = parseWebhookConfig(input, this.displayName);
    const url = parseUrl(config.webhookUrl ?? "", this.displayName);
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

  extractSecret(config: NotificationProviderConfig): string | null {
    return config.webhookUrl ?? null;
  }

  restoreConfig(
    _destination: string,
    secret: string | null,
  ): NotificationProviderConfig {
    return this.validateConfig({ webhookUrl: secret ?? "" });
  }

  async send(
    config: NotificationProviderConfig,
    message: NotificationMessage,
    options: { signal?: AbortSignal } = {},
  ): Promise<void> {
    await postJson(
      config.webhookUrl ?? "",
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

export function isValidResendFromAddress(value: string): boolean {
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > 320 ||
    CONTROL_CHARACTER_PATTERN.test(trimmed)
  ) {
    return false;
  }
  const displayNameMatch = /^([^<>]+)<([^<>\s]+)>$/.exec(trimmed);
  if (displayNameMatch) {
    return (
      displayNameMatch[1]!.trim().length > 0 &&
      parseEmailAddress(displayNameMatch[2]) !== null
    );
  }
  return parseEmailAddress(trimmed) !== null;
}

export function validateResendEmailConfig(config: ResendEmailConfig): ResendEmailConfig {
  const apiKey = config.apiKey.trim();
  const from = config.from.trim();
  if (!apiKey || apiKey.length > 512 || CONTROL_CHARACTER_PATTERN.test(apiKey)) {
    throw new ValidationError("Resend API key is invalid", "invalid_resend_config");
  }
  if (!from || from.length > 320 || !isValidResendFromAddress(from)) {
    throw new ValidationError("Resend sender address is invalid", "invalid_resend_config");
  }
  return { apiKey, from };
}

export interface ResendEmailMessage {
  to: string;
  subject: string;
  text: string;
}

export async function sendResendEmail(
  config: ResendEmailConfig,
  message: ResendEmailMessage,
  options: { signal?: AbortSignal } = {},
): Promise<void> {
  const safeConfig = validateResendEmailConfig(config);
  const to = parseEmailAddress(message.to);
  if (!to) {
    throw new ValidationError("Email address is invalid", "invalid_email");
  }
  await postJson(
    RESEND_EMAIL_ENDPOINT,
    {
      from: safeConfig.from,
      to: [to],
      subject: truncateText(stripControlCharacters(message.subject), 200),
      text: truncateText(message.text, 10_000),
    },
    options,
    { authorization: `Bearer ${safeConfig.apiKey}` },
  );
}

export class ResendEmailNotificationProvider implements NotificationProvider {
  readonly providerCode = "email";
  readonly displayName = "Email";
  readonly helpText = "Send alerts to an email address. Delivery is powered by Resend.";
  readonly secretComponentType = null;
  private readonly config: ResendEmailConfig;

  constructor(config: ResendEmailConfig) {
    this.config = validateResendEmailConfig(config);
  }

  validateConfig(input: unknown): NotificationProviderConfig {
    return parseEmailConfig(input);
  }

  describeDestination(config: NotificationProviderConfig): string {
    return config.email ?? "Email";
  }

  extractSecret(_config: NotificationProviderConfig): string | null {
    return null;
  }

  restoreConfig(
    destination: string,
    _secret: string | null,
  ): NotificationProviderConfig {
    return this.validateConfig({ email: destination });
  }

  async send(
    config: NotificationProviderConfig,
    message: NotificationMessage,
    options: { signal?: AbortSignal } = {},
  ): Promise<void> {
    const to = parseEmailAddress(config.email);
    if (!to) {
      throw new ValidationError("Email address is invalid", "invalid_email");
    }
    const fields = message.fields.map(
      (field) => `${stripControlCharacters(field.name)}: ${stripControlCharacters(field.value)}`,
    );
    const text = [stripControlCharacters(message.text), "", ...fields].join("\n").trim();
    await sendResendEmail(
      this.config,
      {
        to,
        subject: message.title,
        text,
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

export interface NotificationProviderRegistryOptions {
  email?: ResendEmailConfig;
}

export function createDefaultNotificationProviderRegistry(
  options: NotificationProviderRegistryOptions = {},
): NotificationProviderRegistry {
  const registry = new NotificationProviderRegistry();
  registry.register(new SlackNotificationProvider());
  registry.register(new DiscordNotificationProvider());
  if (options.email) {
    registry.register(new ResendEmailNotificationProvider(options.email));
  }
  return registry;
}
