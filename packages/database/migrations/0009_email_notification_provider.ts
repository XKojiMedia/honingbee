import { sql, type Kysely, type Migration } from "kysely";

// Allows email notification channels in addition to Slack and Discord webhooks.
const UP_SQL = `
ALTER TABLE notification_channels
    DROP CONSTRAINT IF EXISTS notification_channels_provider_code_check;
ALTER TABLE notification_channels
    ADD CONSTRAINT notification_channels_provider_code_check
    CHECK (provider_code IN ('slack', 'discord', 'email'));
`;

const DOWN_SQL = `
-- Rollback after email channels exist requires removing/migrating those rows first.
ALTER TABLE notification_channels
    DROP CONSTRAINT IF EXISTS notification_channels_provider_code_check;
ALTER TABLE notification_channels
    ADD CONSTRAINT notification_channels_provider_code_check
    CHECK (provider_code IN ('slack', 'discord'));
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
