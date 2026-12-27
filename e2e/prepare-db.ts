import { Client } from "pg";
import { migrateAuthTables } from "../packages/auth/src";
import { createDatabase, migrateToLatest } from "../packages/database/src";
import {
  E2E_API_URL,
  E2E_AUTH_SECRET,
  E2E_DATABASE_URL,
  E2E_WEB_URL,
} from "./config";

async function main(): Promise<void> {
  const url = new URL(E2E_DATABASE_URL);
  const databaseName = url.pathname.replace(/^\//, "");
  if (!databaseName) {
    throw new Error("E2E_DATABASE_URL must include a database name");
  }

  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = "/postgres";
  const admin = new Client({ connectionString: maintenanceUrl.toString() });
  await admin.connect();
  try {
    const quoted = `"${databaseName.replaceAll('"', '""')}"`;
    await admin.query(`DROP DATABASE IF EXISTS ${quoted} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${quoted}`);
  } finally {
    await admin.end();
  }

  const { db, pool } = createDatabase(E2E_DATABASE_URL);
  try {
    await migrateAuthTables({
      database: pool,
      secret: E2E_AUTH_SECRET,
      baseURL: E2E_API_URL,
      trustedOrigins: [E2E_WEB_URL],
    });
    await migrateToLatest(db);
  } finally {
    await db.destroy();
  }
  console.log(`Prepared and migrated E2E database: ${databaseName}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
