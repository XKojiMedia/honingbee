import { z } from "zod";
import { discordWebhookUrlSchema } from "@honingbee/core";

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
  PLATFORM_ADMIN_DISCORD_WEBHOOK_URL: discordWebhookUrlSchema,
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
  return parsed.data;
}
