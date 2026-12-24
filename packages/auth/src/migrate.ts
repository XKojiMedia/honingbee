import { getMigrations } from "better-auth/db/migration";
import { createAuth, type CreateAuthOptions } from "./auth";

export async function migrateAuthTables(options: CreateAuthOptions): Promise<void> {
  const auth = createAuth(options);
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
}
