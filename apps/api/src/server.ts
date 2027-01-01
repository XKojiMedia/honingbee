import { createAuth } from "@honingbee/auth";
import {
  DatabaseAccountAllocator,
  DiscordWebhookPlatformEventSink,
  ProviderRegistry,
  cleanupOrphanedCredentials,
  createDefaultNotificationProviderRegistry,
  createResendInvitationEmailSender,
  emitPlatformEvent,
  errorIdentifier,
  loadCredentialKeyringFromEnv,
  noopPlatformEventSink,
} from "@honingbee/core";
import { createDatabase } from "@honingbee/database";
import {
  AWS_PROVIDER_CODE,
  AwsDetectionProvider,
  AwsIamCredentialProvider,
  createAwsIamClientResolver,
} from "@honingbee/providers-aws";
import { buildApp } from "./app";
import { loadConfig } from "./config";

const config = loadConfig();
if (
  !config.AUTH_EMAIL_PASSWORD_ENABLED &&
  (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET)
) {
  console.error(
    "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required when email/password auth is disabled",
  );
  process.exit(1);
}
const { db, pool } = createDatabase(config.DATABASE_URL);
const webOrigin = (config.WEB_ORIGINS[0] ?? "http://localhost:5173").replace(/\/+$/, "");
const resendEmailConfig =
  config.RESEND_API_KEY && config.RESEND_FROM_EMAIL
    ? { apiKey: config.RESEND_API_KEY, from: config.RESEND_FROM_EMAIL }
    : undefined;
const invitationEmailSender = resendEmailConfig
  ? createResendInvitationEmailSender({
      resend: resendEmailConfig,
      webOrigin,
      onError: (error) => {
        console.error(
          JSON.stringify({
            level: "error",
            message: "failed to send invitation email",
            error: errorIdentifier(error),
          }),
        );
      },
    })
  : undefined;
if (config.NODE_ENV === "production" && !resendEmailConfig) {
  console.warn(
    JSON.stringify({
      level: "warn",
      message: "Resend email configuration is not set; email notifications and invitation emails are disabled",
    }),
  );
}
const platformEventSink = config.PLATFORM_ADMIN_DISCORD_WEBHOOK_URL
  ? new DiscordWebhookPlatformEventSink({
      webhookUrl: config.PLATFORM_ADMIN_DISCORD_WEBHOOK_URL,
    })
  : noopPlatformEventSink;
const auth = createAuth({
  database: pool,
  secret: config.BETTER_AUTH_SECRET,
  baseURL: config.BETTER_AUTH_URL,
  trustedOrigins: config.WEB_ORIGINS,
  googleClientId: config.GOOGLE_CLIENT_ID,
  googleClientSecret: config.GOOGLE_CLIENT_SECRET,
  emailPasswordEnabled: config.AUTH_EMAIL_PASSWORD_ENABLED,
  sendInvitationEmail: invitationEmailSender,
  onUserCreated: (user) => {
    emitPlatformEvent(platformEventSink, {
      type: "user.signed_up",
      occurredAt: new Date().toISOString(),
      userId: user.id,
      email: user.email,
      name: user.name,
    });
  },
});

const providerRegistry = new ProviderRegistry();
providerRegistry.registerCredentialProvider(
  new AwsIamCredentialProvider(createAwsIamClientResolver()),
);
providerRegistry.registerDetectionProvider(new AwsDetectionProvider());
providerRegistry.registerAccountAllocator(
  new DatabaseAccountAllocator(db, AWS_PROVIDER_CODE, {
    maxUtilization: config.ACCOUNT_ALLOCATION_MAX_UTILIZATION,
  }),
);

let credentialKeyring;
try {
  credentialKeyring = loadCredentialKeyringFromEnv();
} catch (error) {
  console.error(
    `Invalid credential encryption configuration: ${error instanceof Error ? error.message : String(error)}`,
  );
  await db.destroy();
  process.exit(1);
}

const app = buildApp({
  db,
  auth,
  platformAdminUserIds: config.PLATFORM_ADMIN_USER_IDS,
  providerRegistry,
  notificationProviderRegistry: createDefaultNotificationProviderRegistry(
    resendEmailConfig ? { email: resendEmailConfig } : undefined,
  ),
  credentialKeyring,
  platformEventSink,
  detectionIngestApiKey: config.DETECTION_INGEST_API_KEY,
  stripeBilling:
    config.STRIPE_SECRET_KEY && config.STRIPE_WEBHOOK_SECRET
      ? {
          secretKey: config.STRIPE_SECRET_KEY,
          webhookSecret: config.STRIPE_WEBHOOK_SECRET,
          successUrl: `${webOrigin}/?billing=success`,
          cancelUrl: `${webOrigin}/?billing=cancelled`,
          portalReturnUrl: `${webOrigin}/?billing=portal`,
        }
      : undefined,
  webOrigins: config.WEB_ORIGINS,
  logger: true,
});

const cleanupAbort = new AbortController();
let cleanupPromise: Promise<void> | null = null;

async function shutdown(signal: string) {
  app.log.info({ signal }, "Shutting down");
  await app.close();
  cleanupAbort.abort();
  if (cleanupPromise) {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        app.log.warn("orphaned credential cleanup did not stop before shutdown timeout");
        resolve();
      }, config.STARTUP_CLEANUP_SHUTDOWN_TIMEOUT_MS);
      timer.unref?.();
    });
    await Promise.race([cleanupPromise, timeout]);
    if (timer) clearTimeout(timer);
  }
  await db.destroy();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  app.log.info(`Starting server at ttp://${config.HOST}:${config.PORT}`);
  await app.listen({ host: config.HOST, port: config.PORT });
  // Best-effort startup cleanup for revoked/failed credentials whose IAM
  // users/access keys were left behind (runs in the background).
  if (config.STARTUP_CLEANUP_ENABLED) {
    const timeout = setTimeout(
      () => cleanupAbort.abort(),
      config.STARTUP_CLEANUP_TIMEOUT_MS,
    );
    timeout.unref?.();
    cleanupPromise = cleanupOrphanedCredentials(db, providerRegistry, {
      apply: true,
      signal: cleanupAbort.signal,
      log: (entry) => {
        if (Number(entry.scanned ?? 0) > 0) {
          app.log.info(entry, "orphaned credential cleanup");
        }
      },
    })
      .then(() => undefined)
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError" && cleanupAbort.signal.aborted) {
          app.log.info("orphaned credential cleanup aborted");
          return;
        }
        app.log.error(
          { error: errorIdentifier(error) },
          "orphaned credential cleanup failed",
        );
      })
      .finally(() => clearTimeout(timeout));
  }
} catch (error) {
  app.log.error(error);
  await db.destroy();
  process.exit(1);
}
