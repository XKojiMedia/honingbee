import { sql, type Kysely, type Migration } from "kysely";

const UP_SQL = `
ALTER TABLE organization_plans
    ADD COLUMN last_provider_event_created_at TIMESTAMPTZ,
    ADD COLUMN pending_checkout_id TEXT,
    ADD COLUMN pending_checkout_expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX idx_organization_plans_provider_customer
    ON organization_plans(provider, provider_customer_id)
    WHERE provider IS NOT NULL AND provider_customer_id IS NOT NULL;
CREATE UNIQUE INDEX idx_organization_plans_provider_subscription
    ON organization_plans(provider, provider_subscription_id)
    WHERE provider IS NOT NULL AND provider_subscription_id IS NOT NULL;

CREATE TABLE billing_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL DEFAULT 'stripe'
        CHECK (provider IN ('stripe')),
    provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    event_created_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at TIMESTAMPTZ,
    UNIQUE (provider, provider_event_id)
);
`;

const DOWN_SQL = `
DROP TABLE IF EXISTS billing_webhook_events;
DROP INDEX IF EXISTS idx_organization_plans_provider_subscription;
DROP INDEX IF EXISTS idx_organization_plans_provider_customer;
ALTER TABLE organization_plans
    DROP COLUMN IF EXISTS pending_checkout_expires_at,
    DROP COLUMN IF EXISTS pending_checkout_id,
    DROP COLUMN IF EXISTS last_provider_event_created_at;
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
