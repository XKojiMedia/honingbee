import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import type { Database } from "./schema";

export interface DatabaseConnection {
  db: Kysely<Database>;
  pool: Pool;
}

export function createDatabase(databaseUrl: string, options: { max?: number } = {}): DatabaseConnection {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: options.max ?? 10,
  });
  const db = new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  });
  return { db, pool };
}
