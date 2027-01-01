import { z } from "zod";
import { formatDiscordInlineCode } from "./text-formatting";

export const discordWebhookUrlSchema = z
  .string()
  .optional()
  .transform((value, ctx) => {
    const trimmed = value?.trim();
    if (!trimmed) return undefined;
    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "must be a valid https://discord.com/api/webhooks/... URL",
      });
      return z.NEVER;
    }
    const hostAllowed =
      url.hostname === "discord.com" ||
      url.hostname.endsWith(".discord.com") ||
      url.hostname === "discordapp.com" ||
      url.hostname.endsWith(".discordapp.com");
    const valid =
      url.protocol === "https:" &&
      hostAllowed &&
      url.username === "" &&
      url.password === "" &&
      url.port === "" &&
      url.search === "" &&
      url.hash === "" &&
      /^\/api\/webhooks\/[^/]+\/[^/]+$/.test(url.pathname);
    if (!valid) {
      ctx.addIssue({
        code: "custom",
        message:
          "must be an https://discord.com/api/webhooks/... URL without credentials, port, query, or fragment",
      });
      return z.NEVER;
    }
    return trimmed;
  });

export type PlatformEvent =
  | {
      type: "user.signed_up";
      occurredAt: string;
      userId: string;
      email: string;
      name: string | null;
    }
  | {
      type: "honeytoken.created";
      occurredAt: string;
      organizationId: string;
      honeytokenId: string;
      name: string;
      actorUserId: string;
    }
  | {
      type: "credential.provisioned";
      occurredAt: string;
      organizationId: string;
      honeytokenId: string;
      credentialId: string;
      credentialType: string;
      actorUserId: string;
    }
  | {
      type: "honeytoken.triggered";
      occurredAt: string;
      organizationId: string;
      honeytokenId: string;
      honeytokenName: string;
      credentialId: string;
      eventId: string;
      operation: string | null;
      service: string | null;
      outcome: string | null;
      sourceIp: string | null;
      region: string | null;
      errorCode: string | null;
    }
  | {
      type: "billing.webhook_failed";
      occurredAt: string;
      reason: string;
      eventType: string;
      eventId: string;
    };

export interface PlatformEventSink {
  emit(event: PlatformEvent): void | Promise<void>;
}

export const noopPlatformEventSink: PlatformEventSink = {
  emit() {},
};

function errorIdentifier(error: unknown): string {
  if (error && typeof error === "object") {
    const name =
      "name" in error &&
      typeof error.name === "string" &&
      /^[A-Za-z0-9_.:-]{1,64}$/.test(error.name)
        ? error.name
        : "Error";
    const code =
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Za-z0-9_.:-]+$/.test(error.code)
        ? error.code
        : null;
    return code ? `${name} (${code})` : name;
  }
  return "UnknownError";
}

/**
 * Fire-and-forget platform event emission. Sink failures are logged with only
 * the event type and error identifier (never payloads or webhook URLs) and
 * must not break customer requests.
 */
export function emitPlatformEvent(
  sink: PlatformEventSink | undefined,
  event: PlatformEvent,
): void {
  if (!sink) return;
  try {
    Promise.resolve(sink.emit(event)).catch((error) => {
      console.error(
        JSON.stringify({
          level: "error",
          message: "platform event sink failed",
          eventType: event.type,
          error: errorIdentifier(error),
        }),
      );
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "platform event sink failed",
        eventType: event.type,
        error: errorIdentifier(error),
      }),
    );
  }
}

const discordFieldValue = formatDiscordInlineCode;

export function formatDiscordPlatformEventPayload(event: PlatformEvent): Record<string, unknown> {
  const titleByType: Record<PlatformEvent["type"], string> = {
    "user.signed_up": "New user signed up",
    "honeytoken.created": "New decoy created",
    "credential.provisioned": "Decoy key generated",
    "honeytoken.triggered": "Decoy key used",
    "billing.webhook_failed": "Billing webhook failed",
  };

  let fields: Array<{ name: string; value: string; inline?: boolean }>;
  switch (event.type) {
    case "user.signed_up":
      fields = [
        { name: "Email", value: discordFieldValue(event.email), inline: true },
        { name: "Name", value: discordFieldValue(event.name || "—"), inline: true },
        { name: "User ID", value: discordFieldValue(event.userId) },
      ];
      break;
    case "honeytoken.created":
      fields = [
        { name: "Decoy", value: discordFieldValue(event.name), inline: true },
        { name: "Organization ID", value: discordFieldValue(event.organizationId) },
        { name: "Decoy ID", value: discordFieldValue(event.honeytokenId) },
        { name: "Created by", value: discordFieldValue(event.actorUserId) },
      ];
      break;
    case "credential.provisioned":
      fields = [
        { name: "Credential type", value: discordFieldValue(event.credentialType), inline: true },
        { name: "Organization ID", value: discordFieldValue(event.organizationId) },
        { name: "Decoy ID", value: discordFieldValue(event.honeytokenId) },
        { name: "Credential ID", value: discordFieldValue(event.credentialId) },
        { name: "Created by", value: discordFieldValue(event.actorUserId) },
      ];
      break;
    case "honeytoken.triggered":
      fields = [
        { name: "Decoy", value: discordFieldValue(event.honeytokenName), inline: true },
        { name: "Organization ID", value: discordFieldValue(event.organizationId) },
        { name: "Decoy ID", value: discordFieldValue(event.honeytokenId) },
        { name: "Credential ID", value: discordFieldValue(event.credentialId) },
        {
          name: "Action",
          value: discordFieldValue(
            event.operation
              ? `${event.operation}${event.service ? ` · ${event.service}` : ""}`
              : "Unknown action",
          ),
        },
        { name: "Result", value: discordFieldValue(event.outcome ?? "unknown"), inline: true },
        { name: "Source IP", value: discordFieldValue(event.sourceIp ?? "—"), inline: true },
        { name: "Region", value: discordFieldValue(event.region ?? "—"), inline: true },
        ...(event.errorCode
          ? [{ name: "Error", value: discordFieldValue(event.errorCode), inline: true }]
          : []),
        { name: "Event ID", value: discordFieldValue(event.eventId) },
      ];
      break;
    case "billing.webhook_failed":
      fields = [
        { name: "Reason", value: discordFieldValue(event.reason), inline: true },
        { name: "Event type", value: discordFieldValue(event.eventType), inline: true },
        { name: "Event ID", value: discordFieldValue(event.eventId) },
      ];
      break;
  }

  return {
    // Never allow user-controlled text (names/emails) to ping @everyone or roles.
    allowed_mentions: { parse: [] },
    // SUPPRESS_NOTIFICATIONS: keep operational updates out of noisy push alerts.
    flags: 1 << 12,
    embeds: [
      {
        title: titleByType[event.type],
        color: event.type === "billing.webhook_failed" ? 0xb3261e : 0xffb81c,
        timestamp: event.occurredAt,
        fields,
        footer: { text: "Honingbee platform" },
      },
    ],
  };
}

export interface DiscordWebhookPlatformEventSinkOptions {
  webhookUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxQueueSize?: number;
  minIntervalMs?: number;
  maxRetries?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function cancelResponseBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // Ignore body cancellation errors.
  }
}

export class DiscordWebhookPlatformEventSink implements PlatformEventSink {
  private readonly webhookUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxQueueSize: number;
  private readonly minIntervalMs: number;
  private readonly maxRetries: number;
  private readonly queue: PlatformEvent[] = [];
  private draining = false;
  private lastAttemptAt = 0;

  constructor(options: DiscordWebhookPlatformEventSinkOptions) {
    this.webhookUrl = options.webhookUrl;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 5_000;
    this.maxQueueSize = options.maxQueueSize ?? 100;
    // Default to at most ~4 requests/second to stay under Discord's webhook limits.
    this.minIntervalMs = options.minIntervalMs ?? 250;
    this.maxRetries = options.maxRetries ?? 2;
  }

  emit(event: PlatformEvent): void {
    if (this.queue.length >= this.maxQueueSize) {
      console.error(
        JSON.stringify({
          level: "error",
          message: "platform event queue full; dropping event",
          eventType: event.type,
        }),
      );
      return;
    }
    this.queue.push(event);
    void this.drain().catch((error) => {
      console.error(
        JSON.stringify({
          level: "error",
          message: "platform event sink drain failed",
          eventType: event.type,
          error: errorIdentifier(error),
        }),
      );
    });
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.queue.length > 0) {
        const event = this.queue.shift();
        if (event) await this.deliver(event);
      }
    } finally {
      this.draining = false;
    }
  }

  private async deliver(event: PlatformEvent): Promise<void> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const waitMs = Math.max(0, this.lastAttemptAt + this.minIntervalMs - Date.now());
      if (waitMs > 0) await sleep(waitMs);
      this.lastAttemptAt = Date.now();

      let response: Response;
      try {
        response = await this.fetchImpl(this.webhookUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(formatDiscordPlatformEventPayload(event)),
          signal: AbortSignal.timeout(this.timeoutMs),
          redirect: "manual",
        });
      } catch (error) {
        console.error(
          JSON.stringify({
            level: "error",
            message: "platform event webhook failed",
            eventType: event.type,
            error: errorIdentifier(error),
          }),
        );
        return;
      }

      if (response.status === 429 && attempt < this.maxRetries) {
        await cancelResponseBody(response);
        await sleep(this.retryAfterMs(response));
        continue;
      }

      await cancelResponseBody(response);
      if (response.status >= 300 && response.status < 400) {
        console.error(
          JSON.stringify({
            level: "error",
            message: "platform event webhook redirect rejected",
            eventType: event.type,
            status: response.status,
          }),
        );
        return;
      }
      if (!response.ok) {
        console.error(
          JSON.stringify({
            level: "error",
            message: "platform event webhook failed",
            eventType: event.type,
            status: response.status,
          }),
        );
      }
      return;
    }
  }

  private retryAfterMs(response: Response): number {
    const header = response.headers.get("retry-after");
    if (header) {
      const seconds = Number(header);
      if (Number.isFinite(seconds)) {
        return Math.min(Math.max(seconds * 1000, 0), 5_000);
      }
      const date = Date.parse(header);
      if (!Number.isNaN(date)) {
        return Math.min(Math.max(date - Date.now(), 0), 5_000);
      }
    }
    return 1_000;
  }
}
