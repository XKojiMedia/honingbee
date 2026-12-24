import { createDatabase } from "./client";
import { migrateToLatest } from "./migrate";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const { db } = createDatabase(databaseUrl);
try {
  await migrateToLatest(db);
} finally {
  await db.destroy();
}
