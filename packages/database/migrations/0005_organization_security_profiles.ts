import { sql, type Kysely, type Migration } from "kysely";

const UP_SQL = `
CREATE TABLE organization_security_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL UNIQUE REFERENCES organization(id) ON DELETE CASCADE,
    sector TEXT CHECK (sector IS NULL OR sector IN (
        'technology', 'professional_services', 'retail_ecommerce', 'healthcare',
        'manufacturing', 'construction', 'hospitality', 'education',
        'financial', 'transport_logistics', 'other', 'unsure'
    )),
    employee_band TEXT CHECK (employee_band IS NULL OR employee_band IN (
        '1-9', '10-49', '50-249', '250+', 'unsure'
    )),
    tools TEXT[] NOT NULL DEFAULT '{}'
        CHECK (tools <@ ARRAY['microsoft_365', 'google_workspace', 'aws', 'website_or_shop', 'remote_work_byod']::text[])
        CHECK (cardinality(tools) <= 5)
        CHECK (array_position(tools, NULL) IS NULL),
    it_support TEXT CHECK (it_support IS NULL OR it_support IN (
        'in_house', 'it_supplier', 'none', 'unsure'
    )),
    concerns TEXT[] NOT NULL DEFAULT '{}'
        CHECK (concerns <@ ARRAY['phishing', 'stolen_credentials', 'ransomware_backups', 'website_takeover', 'lost_devices']::text[])
        CHECK (cardinality(concerns) <= 5)
        CHECK (array_position(concerns, NULL) IS NULL),
    cbw_status TEXT CHECK (cbw_status IS NULL OR cbw_status IN (
        'in_scope', 'not_in_scope', 'unsure'
    )),
    crown_jewels TEXT,
    updated_by_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (crown_jewels IS NULL OR length(crown_jewels) <= 1000)
);
`;

const DOWN_SQL = `
DROP TABLE IF EXISTS organization_security_profiles;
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
