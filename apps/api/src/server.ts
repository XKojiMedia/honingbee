import { createAuth } from "@honingbee/auth";
import {
  DatabaseAccountAllocator,
  DiscordWebhookPlatformEventSink,
  ProviderRegistry,
  emitPlatformEvent,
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
const { db, pool } = createDatabase(config.DATABASE_URL);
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
  credentialKeyring,
  platformEventSink,
  detectionIngestApiKey: config.DETECTION_INGEST_API_KEY,
  webOrigins: config.WEB_ORIGINS,
  logger: true,
});

async function shutdown(signal: string) {
  app.log.info({ signal }, "Shutting down");
  await app.close();
  await db.destroy();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  app.log.info(`Starting server at ttp://${config.HOST}:${config.PORT}`);
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  app.log.error(error);
  await db.destroy();
  process.exit(1);
}
