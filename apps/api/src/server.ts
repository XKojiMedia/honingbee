import { createAuth } from "@honingbee/auth";
import { createDatabase } from "@honingbee/database";
import { buildApp } from "./app";
import { loadConfig } from "./config";

const config = loadConfig();
const { db, pool } = createDatabase(config.DATABASE_URL);
const auth = createAuth({
  database: pool,
  secret: config.BETTER_AUTH_SECRET,
  baseURL: config.BETTER_AUTH_URL,
});

const app = buildApp({
  db,
  auth,
  platformAdminUserIds: config.PLATFORM_ADMIN_USER_IDS,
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
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  app.log.error(error);
  await db.destroy();
  process.exit(1);
}
