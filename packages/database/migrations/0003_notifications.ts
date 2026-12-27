import { sql, type Kysely, type Migration } from "kysely";

// Adds organization notification channels with encrypted webhook secrets and
// extends the notifications delivery table for asynchronous worker delivery.
const UP_SQL = `
CREATE TABLE notification_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id),
    name TEXT NOT NULL,
    provider_code TEXT NOT NULL CHECK (provider_code IN ('slack', 'discord')),
    destination TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT true,
    created_by_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (length(trim(name)) > 0)
);

CREATE INDEX idx_notification_channels_org ON notification_channels(organization_id);
CREATE UNIQUE INDEX idx_notification_channels_org_name
    ON notification_channels(organization_id, lower(name));

CREATE TABLE notification_channel_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID NOT NULL REFERENCES notification_channels(id) ON DELETE CASCADE,
    component_type TEXT NOT NULL,
    ciphertext BYTEA NOT NULL,
    nonce BYTEA NOT NULL,
    encryption_algorithm TEXT NOT NULL DEFAULT 'AES-256-GCM',
    key_version INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (channel_id, component_type),
    CHECK (key_version > 0)
);

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_channel_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_channel_check
    CHECK (channel IN ('email', 'slack', 'discord', 'webhook'));

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_status_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_status_check
    CHECK (status IN ('pending', 'sending', 'sent', 'failed'));

ALTER TABLE notifications
    ADD COLUMN notification_channel_id UUID REFERENCES notification_channels(id) ON DELETE SET NULL,
    ADD COLUMN next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN last_attempt_at TIMESTAMPTZ;

CREATE INDEX idx_notifications_due
    ON notifications(status, next_attempt_at, created_at)
    WHERE status = 'pending';

CREATE UNIQUE INDEX idx_notifications_event_channel
    ON notifications(event_id, notification_channel_id)
    WHERE event_id IS NOT NULL AND notification_channel_id IS NOT NULL;
`;

const DOWN_SQL = `
DROP INDEX IF EXISTS idx_notifications_event_channel;
DROP INDEX IF EXISTS idx_notifications_due;
ALTER TABLE notifications
    DROP COLUMN IF EXISTS last_attempt_at,
    DROP COLUMN IF EXISTS next_attempt_at,
    DROP COLUMN IF EXISTS notification_channel_id;
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_status_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_status_check
    CHECK (status IN ('pending', 'sent', 'failed'));
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_channel_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_channel_check
    CHECK (channel IN ('email', 'slack', 'webhook'));
DROP TABLE IF EXISTS notification_channel_components;
DROP TABLE IF EXISTS notification_channels;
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
