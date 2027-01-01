import { Migrator, type Kysely, type Migration, type MigrationProvider } from "kysely";
import type { Database } from "./schema";
import * as migration0001 from "../migrations/0001_initial";
import * as migration0002 from "../migrations/0002_one_live_credential";
import * as migration0003 from "../migrations/0003_notifications";
import * as migration0004 from "../migrations/0004_security_checklist";
import * as migration0005 from "../migrations/0005_organization_security_profiles";
import * as migration0006 from "../migrations/0006_organization_plans";
import * as migration0007 from "../migrations/0007_billing_webhook_events";
import * as migration0008 from "../migrations/0008_retention_indexes";
import * as migration0009 from "../migrations/0009_email_notification_provider";
import * as migration0010 from "../migrations/0010_investigations";

const migrations: Record<string, Migration> = {
  "0001_initial": migration0001,
  "0002_one_live_credential": migration0002,
  "0003_notifications": migration0003,
  "0004_security_checklist": migration0004,
  "0005_organization_security_profiles": migration0005,
  "0006_organization_plans": migration0006,
  "0007_billing_webhook_events": migration0007,
  "0008_retention_indexes": migration0008,
  "0009_email_notification_provider": migration0009,
  "0010_investigations": migration0010,
};

const provider: MigrationProvider = {
  async getMigrations() {
    return migrations;
  },
};

export async function migrateToLatest(db: Kysely<Database>) {
  const migrator = new Migrator({ db, provider });
  const { error, results } = await migrator.migrateToLatest();
  if (error) throw error;
  if (!results?.length) {
    console.log("No pending application migrations.");
  }
  for (const result of results ?? []) {
    console.log(`${result.status === "Success" ? "Applied" : "Failed"}: ${result.migrationName}`);
  }
  return results ?? [];
}

export async function rollbackLast(db: Kysely<Database>) {
  const migrator = new Migrator({ db, provider });
  const { error, results } = await migrator.migrateDown();
  if (error) throw error;
  return results ?? [];
}
