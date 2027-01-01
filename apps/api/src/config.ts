import { z } from "zod";
import { discordWebhookUrlSchema, isValidResendFromAddress } from "@honingbee/core";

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

const nodeEnvSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string" || value.trim() === "") return "production";
    return value.trim().toLowerCase();
  },
  z.enum(["production", "development", "test"]),
);

const configSchema = z.object({
  NODE_ENV: nodeEnvSchema,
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
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  STRIPE_SECRET_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  RESEND_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  RESEND_FROM_EMAIL: z
    .string()
    .trim()
    .max(320)
    .optional()
    .transform((value) => value || undefined)
    .refine(
      (value) => !value || isValidResendFromAddress(value),
      "must be a valid email address or 'Name <email@domain>'",
    ),
  AUTH_EMAIL_PASSWORD_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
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
  if (parsed.data.NODE_ENV === "production") {
    if (parsed.data.AUTH_EMAIL_PASSWORD_ENABLED) {
      throw new Error(
        "Invalid environment configuration: AUTH_EMAIL_PASSWORD_ENABLED must be false in production",
      );
    }
    if (!parsed.data.GOOGLE_CLIENT_ID || !parsed.data.GOOGLE_CLIENT_SECRET) {
      throw new Error(
        "Invalid environment configuration: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required in production",
      );
    }
  }
  if (Boolean(parsed.data.STRIPE_SECRET_KEY) !== Boolean(parsed.data.STRIPE_WEBHOOK_SECRET)) {
    throw new Error(
      "Invalid environment configuration: STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET must be set together",
    );
  }
  if (Boolean(parsed.data.RESEND_API_KEY) !== Boolean(parsed.data.RESEND_FROM_EMAIL)) {
    throw new Error(
      "Invalid environment configuration: RESEND_API_KEY and RESEND_FROM_EMAIL must be set together",
    );
  }
  if (parsed.data.WEB_ORIGINS.length === 0) {
    throw new Error("Invalid environment configuration: WEB_ORIGINS must include at least one origin");
  }
  for (const origin of parsed.data.WEB_ORIGINS) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(`Invalid environment configuration: WEB_ORIGINS contains an invalid origin`);
    }
    const httpsRequired = parsed.data.NODE_ENV === "production";
    if (
      (url.protocol !== "https:" && (httpsRequired || url.protocol !== "http:")) ||
      url.username !== "" ||
      url.password !== "" ||
      url.search !== "" ||
      url.hash !== "" ||
      (url.pathname !== "/" && url.pathname !== "")
    ) {
      throw new Error(
        `Invalid environment configuration: WEB_ORIGINS must contain ${httpsRequired ? "https://" : "http(s)://"} origins without credentials, path, query, or fragment`,
      );
    }
  }
  return parsed.data;
}
