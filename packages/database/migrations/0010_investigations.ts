import { sql, type Kysely, type Migration } from "kysely";

// Adds credential grouping/lookup indexes for the investigations workflow.
// Run this migration before deploying code that writes investigations.credential_id.
const UP_SQL = `
ALTER TABLE investigations
    ADD COLUMN credential_id UUID REFERENCES credentials(id) ON DELETE SET NULL;

CREATE INDEX idx_investigations_credential
    ON investigations(credential_id);

CREATE UNIQUE INDEX idx_investigations_active_credential
    ON investigations(organization_id, credential_id)
    WHERE credential_id IS NOT NULL AND status IN ('open', 'investigating');

CREATE INDEX idx_investigations_org_updated
    ON investigations(organization_id, updated_at DESC);

CREATE INDEX idx_investigations_updated_at
    ON investigations(updated_at);

CREATE INDEX idx_investigation_events_event
    ON investigation_events(event_id);
`;

const DOWN_SQL = `
DROP INDEX IF EXISTS idx_investigation_events_event;
DROP INDEX IF EXISTS idx_investigations_updated_at;
DROP INDEX IF EXISTS idx_investigations_org_updated;
DROP INDEX IF EXISTS idx_investigations_active_credential;
DROP INDEX IF EXISTS idx_investigations_credential;
ALTER TABLE investigations
    DROP COLUMN IF EXISTS credential_id;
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
