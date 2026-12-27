import { z } from "zod";

const discordWebhookUrlSchema = z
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

const detectionIngestApiKeySchema = z
  .string()
  .optional()
  .transform((value, ctx) => {
    const trimmed = value?.trim();
    if (!trimmed) return undefined;
    if (trimmed.length < 32) {
      ctx.addIssue({
        code: "custom",
        message: "must be at least 32 non-whitespace characters",
      });
      return z.NEVER;
    }
    return trimmed;
  });

const configSchema = z.object({
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  WEB_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  PLATFORM_ADMIN_USER_IDS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.string().default("info"),
  ACCOUNT_ALLOCATION_MAX_UTILIZATION: z.coerce.number().positive().max(1).default(0.9),
  PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: discordWebhookUrlSchema,
  DETECTION_INGEST_API_KEY: detectionIngestApiKeySchema,
  STARTUP_CLEANUP_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  STARTUP_CLEANUP_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  STARTUP_CLEANUP_SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
