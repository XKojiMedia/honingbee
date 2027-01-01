import { sql, type Kysely, type Migration } from "kysely";

const UP_SQL = `
CREATE TABLE security_checklist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'todo'
        CHECK (status IN ('todo', 'in_progress', 'done', 'not_applicable')),
    note TEXT,
    updated_by_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (organization_id, item_id),
    CHECK (length(trim(item_id)) > 0),
    CHECK (note IS NULL OR length(note) <= 2000)
);
`;

const DOWN_SQL = `
DROP TABLE IF EXISTS security_checklist_items;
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
