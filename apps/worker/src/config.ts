import { z } from "zod";
import { discordWebhookUrlSchema, isValidResendFromAddress } from "@honingbee/core";

const redisUrlSchema = z
  .url()
  .refine(
    (value) => {
      const url = new URL(value);
      if (url.protocol === "rediss:") return true;
      if (url.protocol !== "redis:") return false;
      const loopback = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
      return loopback || url.password.length > 0;
    },
    "REDIS_URL must use rediss:// for non-local hosts, or include a password for non-loopback redis://",
  );

const workerConfigSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: redisUrlSchema,
  CLOUDTRAIL_BUCKET: z.string().min(1),
  CLOUDTRAIL_PREFIX: z.string().default("AWSLogs/"),
  AWS_REGION: z.string().min(1).default("us-east-1"),
  PROVIDER_CODE: z.string().min(1).default("aws"),
  WORKER_POLL_INTERVAL_SECONDS: z.coerce.number().int().min(10).max(3600).default(60),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(2),
  NOTIFICATION_POLL_INTERVAL_SECONDS: z.coerce.number().int().min(1).max(300).default(10),
  RETENTION_CLEANUP_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  RETENTION_CLEANUP_INTERVAL_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(86400)
    .default(3600),
  AUDIT_LOG_RETENTION_DAYS: z.coerce.number().int().min(30).max(3650).default(365),
  BILLING_WEBHOOK_EVENT_RETENTION_DAYS: z.coerce
    .number()
    .int()
    .min(7)
    .max(365)
    .default(30),
  PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: discordWebhookUrlSchema,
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
});

export type WorkerConfig = z.infer<typeof workerConfigSchema>;

export function loadWorkerConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  const parsed = workerConfigSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid worker environment configuration: ${details}`);
  }
  if (Boolean(parsed.data.RESEND_API_KEY) !== Boolean(parsed.data.RESEND_FROM_EMAIL)) {
    throw new Error(
      "Invalid worker environment configuration: RESEND_API_KEY and RESEND_FROM_EMAIL must be set together",
    );
  }
  return parsed.data;
}
