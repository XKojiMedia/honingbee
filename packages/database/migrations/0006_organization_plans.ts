import { sql, type Kysely, type Migration } from "kysely";

const UP_SQL = `
CREATE TABLE organization_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL UNIQUE REFERENCES organization(id) ON DELETE CASCADE,
    plan_code TEXT NOT NULL DEFAULT 'free'
        CHECK (plan_code IN ('free', 'essential')),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'trialing', 'past_due', 'canceled')),
    source TEXT NOT NULL DEFAULT 'default'
        CHECK (source IN ('default', 'admin', 'billing')),
    provider TEXT CHECK (provider IS NULL OR provider IN ('stripe', 'mollie')),
    provider_customer_id TEXT,
    provider_subscription_id TEXT,
    current_period_end TIMESTAMPTZ,
    assigned_by_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

const DOWN_SQL = `
DROP TABLE IF EXISTS organization_plans;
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
