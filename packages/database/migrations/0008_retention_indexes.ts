import { sql, type Kysely, type Migration } from "kysely";

const UP_SQL = `
CREATE INDEX idx_events_occurred_at ON events(occurred_at);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_billing_webhook_events_received_at ON billing_webhook_events(received_at);
`;

const DOWN_SQL = `
DROP INDEX IF EXISTS idx_billing_webhook_events_received_at;
DROP INDEX IF EXISTS idx_audit_logs_created_at;
DROP INDEX IF EXISTS idx_notifications_created_at;
DROP INDEX IF EXISTS idx_events_occurred_at;
`;

const migration: Migration = {
  async up(db: Kysely<unknown>) {
    await sql.raw(UP_SQL).execute(db);
  },
  async down(db: Kysely<unknown>) {
    await sql.raw(DOWN_SQL).execute(db);
  },
};

export const up = migration.up;
export const down = migration.down;
