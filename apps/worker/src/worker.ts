import { createHash, randomUUID } from "node:crypto";
import { GetObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import {
  DiscordWebhookPlatformEventSink,
  EventIngestionService,
  NotificationDeliveryService,
  ProviderRegistry,
  ValidationError,
  cleanupExpiredData,
  createDefaultNotificationProviderRegistry,
  loadCredentialKeyringFromEnv,
  noopPlatformEventSink,
} from "@honingbee/core";
import { createDatabase } from "@honingbee/database";
import { AwsDetectionProvider } from "@honingbee/providers-aws";
import {
  MAX_COMPRESSED_LOG_BYTES,
  parseCloudTrailLog,
} from "./cloudtrail";
import { loadWorkerConfig } from "./config";

type DetectionJob = { type: "process-cloudtrail-object"; key: string };

function loadWorkerConfigOrExit() {
  try {
    return loadWorkerConfig();
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "invalid worker configuration",
        error: errorIdentifier(error),
      }),
    );
    process.exit(1);
  }
}

const config = loadWorkerConfigOrExit();
const { db } = createDatabase(config.DATABASE_URL);
const providerRegistry = new ProviderRegistry();
providerRegistry.registerDetectionProvider(new AwsDetectionProvider());
const platformEventSink = config.PLATFORM_ADMIN_DISCORD_WEBHOOK_URL
  ? new DiscordWebhookPlatformEventSink({
      webhookUrl: config.PLATFORM_ADMIN_DISCORD_WEBHOOK_URL,
    })
  : noopPlatformEventSink;
const ingestion = new EventIngestionService(db, providerRegistry, platformEventSink);
const credentialKeyring = loadCredentialKeyringFromEnv();
const notificationProviderRegistry = createDefaultNotificationProviderRegistry(
  config.RESEND_API_KEY && config.RESEND_FROM_EMAIL
    ? { email: { apiKey: config.RESEND_API_KEY, from: config.RESEND_FROM_EMAIL } }
    : undefined,
);
const notificationDelivery = new NotificationDeliveryService(
  db,
  notificationProviderRegistry,
  credentialKeyring,
);
const s3 = new S3Client({ region: config.AWS_REGION });
const redis = new IORedis(config.REDIS_URL, { maxRetriesPerRequest: null });
const commandRedis = new IORedis(config.REDIS_URL);

const QUEUE_NAME = "honeybee-detection";
const OBJECT_MARKER_TTL_SECONDS = 30 * 24 * 60 * 60;
const SHUTDOWN_GRACE_MS = 10_000;

const queue = new Queue<DetectionJob>(QUEUE_NAME, { connection: redis });

let running = true;
let pollInFlight = false;
let notificationPollInFlight = false;
let retentionInFlight = false;
let retentionPromise: Promise<void> | null = null;
let shutdownTimer: NodeJS.Timeout | undefined;

function requestShutdown(signal: string): void {
  running = false;
  if (!shutdownTimer) {
    shutdownTimer = setTimeout(() => {
      console.error(
        JSON.stringify({
          level: "error",
          message: "worker shutdown timed out; forcing exit",
        }),
      );
      process.exit(1);
    }, SHUTDOWN_GRACE_MS);
    shutdownTimer.unref();
  }
  console.log(JSON.stringify({ level: "info", message: "worker shutdown requested", signal }));
}

process.on("SIGINT", () => requestShutdown("SIGINT"));
process.on("SIGTERM", () => requestShutdown("SIGTERM"));

function errorIdentifier(error: unknown): string {
  if (error && typeof error === "object") {
    const name =
      "name" in error && typeof error.name === "string" && error.name ? error.name : "Error";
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

function objectMarkerKey(key: string): string {
  const digest = createHash("sha256").update(key).digest("hex");
  return `honeybee:cloudtrail-object:v2:${digest}`;
}

function isValidCloudTrailKey(key: string): boolean {
  return (
    key.startsWith(config.CLOUDTRAIL_PREFIX) &&
    key.endsWith(".json.gz") &&
    !key.includes("/CloudTrail-Digest/")
  );
}

async function processCloudTrailObject(key: string): Promise<{
  records: number;
  malformed: number;
  statuses: string[];
}> {
  const response = await s3.send(
    new GetObjectCommand({ Bucket: config.CLOUDTRAIL_BUCKET, Key: key }),
  );
  if (!response.Body) {
    throw new Error("CloudTrail object has no body");
  }
  if (response.ContentLength && response.ContentLength > MAX_COMPRESSED_LOG_BYTES) {
    throw new Error("CloudTrail object exceeds max compressed size");
  }
  const records = parseCloudTrailLog(await response.Body.transformToByteArray());
  const statuses: string[] = [];
  let malformed = 0;

  for (const record of records) {
    try {
      const results = await ingestion.ingestRaw(config.PROVIDER_CODE, record);
      statuses.push(...results.map((result) => result.status));
    } catch (error) {
      if (error instanceof ValidationError) {
        malformed += 1;
        console.error(
          JSON.stringify({
            level: "error",
            message: "skipped malformed CloudTrail record",
            error: errorIdentifier(error),
          }),
        );
        continue;
      }
      // Transient/database errors fail the job so BullMQ retries the object.
      throw error;
    }
  }
  return { records: records.length, malformed, statuses };
}

async function pollCloudTrailBucket(): Promise<void> {
  if (pollInFlight || !running) return;
  pollInFlight = true;
  try {
    let continuationToken: string | undefined;
    let enqueued = 0;
    do {
      const listed = await s3.send(
        new ListObjectsV2Command({
          Bucket: config.CLOUDTRAIL_BUCKET,
          Prefix: config.CLOUDTRAIL_PREFIX,
          MaxKeys: 1000,
          ContinuationToken: continuationToken,
        }),
      );
      for (const object of listed.Contents ?? []) {
        if (!object.Key || !isValidCloudTrailKey(object.Key)) continue;
        const markerKey = objectMarkerKey(object.Key);
        const claimed = await commandRedis.set(
          markerKey,
          "queued",
          "EX",
          OBJECT_MARKER_TTL_SECONDS,
          "NX",
        );
        if (claimed !== "OK") continue;

        try {
          await queue.add(
            "process-cloudtrail-object",
            { type: "process-cloudtrail-object", key: object.Key },
            {
              jobId: randomUUID(),
              attempts: 5,
              backoff: { type: "exponential", delay: 5000 },
              removeOnComplete: { age: 3600, count: 1000 },
              removeOnFail: { age: 7 * 24 * 60 * 60, count: 5000 },
            },
          );
          enqueued += 1;
        } catch (error) {
          await commandRedis.del(markerKey);
          throw error;
        }
      }
      continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined;
    } while (continuationToken && running);
    if (enqueued > 0) {
      console.log(
        JSON.stringify({
          level: "info",
          message: "queued CloudTrail objects",
          count: enqueued,
        }),
      );
    }
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "failed to poll CloudTrail bucket",
        error: errorIdentifier(error),
      }),
    );
  } finally {
    pollInFlight = false;
  }
}

async function pollPendingNotifications(): Promise<void> {
  if (notificationPollInFlight || !running) return;
  notificationPollInFlight = true;
  try {
    const result = await notificationDelivery.deliverPending();
    if (result.delivered > 0 || result.failed > 0 || result.retried > 0) {
      console.log(
        JSON.stringify({
          level: "info",
          message: "processed pending notifications",
          ...result,
        }),
      );
    }
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "failed to process pending notifications",
        error: errorIdentifier(error),
      }),
    );
  } finally {
    notificationPollInFlight = false;
  }
}

function runRetentionCleanup(): Promise<void> {
  if (retentionInFlight || !running) return Promise.resolve();
  retentionInFlight = true;
  const promise = (async () => {
    try {
      const result = await cleanupExpiredData(db, {
        auditLogRetentionDays: config.AUDIT_LOG_RETENTION_DAYS,
        billingWebhookEventRetentionDays: config.BILLING_WEBHOOK_EVENT_RETENTION_DAYS,
      });
      if (
        result.events > 0 ||
        result.notifications > 0 ||
        result.investigations > 0 ||
        result.auditLogs > 0 ||
        result.billingWebhookEvents > 0
      ) {
        console.log(
          JSON.stringify({
            level: "info",
            message: "retention cleanup completed",
            ...result,
          }),
        );
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: "error",
          message: "retention cleanup failed",
          error: errorIdentifier(error),
        }),
      );
    }
  })().finally(() => {
    retentionInFlight = false;
    retentionPromise = null;
  });
  retentionPromise = promise;
  return promise;
}

async function processJob(job: Job<DetectionJob>): Promise<{
  records: number;
  malformed: number;
  statuses: string[];
}> {
  if (job.data.type !== "process-cloudtrail-object" || !isValidCloudTrailKey(job.data.key)) {
    throw new ValidationError("Unsupported or invalid CloudTrail job");
  }
  const result = await processCloudTrailObject(job.data.key);
  await commandRedis.set(
    objectMarkerKey(job.data.key),
    "done",
    "EX",
    OBJECT_MARKER_TTL_SECONDS,
  );
  return result;
}

async function run(): Promise<void> {
  console.log(
    JSON.stringify({
      level: "info",
      message: "worker started",
      bucket: config.CLOUDTRAIL_BUCKET,
      providerCode: config.PROVIDER_CODE,
    }),
  );

  const worker = new Worker<DetectionJob>(QUEUE_NAME, processJob, {
    connection: redis,
    concurrency: config.WORKER_CONCURRENCY,
  });

  worker.on("completed", (job) => {
    console.log(
      JSON.stringify({
        level: "info",
        message: "processed CloudTrail object",
        key: job.data.key,
        records: job.returnvalue?.records,
        malformed: job.returnvalue?.malformed,
        statuses: job.returnvalue?.statuses,
      }),
    );
  });

  worker.on("failed", (job, error) => {
    const attempts = job?.attemptsMade ?? 0;
    const maxAttempts = job?.opts.attempts ?? 1;
    const terminal = attempts >= maxAttempts;
    console.error(
      JSON.stringify({
        level: "error",
        message: terminal
          ? "CloudTrail object job failed terminally; will be retried on next poll"
          : "CloudTrail object job failed; BullMQ will retry",
        key: job?.data?.key,
        attemptsMade: attempts,
        error: errorIdentifier(error),
      }),
    );
    if (terminal && job?.data?.key) {
      void commandRedis.del(objectMarkerKey(job.data.key)).catch((cleanupError) => {
        console.error(
          JSON.stringify({
            level: "error",
            message: "failed to release CloudTrail object marker after terminal failure",
            error: errorIdentifier(cleanupError),
          }),
        );
      });
    }
  });

  await pollCloudTrailBucket();
  const pollTimer = setInterval(() => {
    void pollCloudTrailBucket();
  }, config.WORKER_POLL_INTERVAL_SECONDS * 1000);
  await pollPendingNotifications();
  const notificationPollTimer = setInterval(() => {
    void pollPendingNotifications();
  }, config.NOTIFICATION_POLL_INTERVAL_SECONDS * 1000);
  let retentionTimer: NodeJS.Timeout | undefined;
  if (config.RETENTION_CLEANUP_ENABLED) {
    void runRetentionCleanup();
    retentionTimer = setInterval(() => {
      void runRetentionCleanup();
    }, config.RETENTION_CLEANUP_INTERVAL_SECONDS * 1000);
  }

  await new Promise<void>((resolve) => {
    const check = () => {
      if (running) {
        setTimeout(check, 250);
      } else {
        resolve();
      }
    };
    check();
  });

  clearInterval(pollTimer);
  clearInterval(notificationPollTimer);
  if (retentionTimer) clearInterval(retentionTimer);
  if (retentionPromise) {
    await retentionPromise.catch(() => {});
  }
  if (shutdownTimer) clearTimeout(shutdownTimer);
  await worker.close();
  await queue.close();
  await redis.quit();
  await commandRedis.quit();
  await db.destroy();
  s3.destroy();
  console.log(JSON.stringify({ level: "info", message: "worker stopped" }));
}

run().catch(async (error) => {
  console.error(
    JSON.stringify({
      level: "error",
      message: "worker crashed",
      error: errorIdentifier(error),
    }),
  );
  try {
    await db.destroy();
  } catch {
    // Ignore cleanup errors while exiting.
  }
  process.exit(1);
});
