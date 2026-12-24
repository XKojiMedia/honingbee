import { Pool } from "pg";
import { migrateAuthTables } from "./migrate";

const databaseUrl = process.env.DATABASE_URL;
const secret = process.env.BETTER_AUTH_SECRET;
const baseURL = process.env.BETTER_AUTH_URL;

if (!databaseUrl || !secret || !baseURL) {
  console.error("DATABASE_URL, BETTER_AUTH_SECRET and BETTER_AUTH_URL are required");
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl });
try {
  await migrateAuthTables({ database: pool, secret, baseURL });
  console.log("Better Auth tables are up to date.");
} finally {
  await pool.end();
}
