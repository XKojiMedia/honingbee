import { sql, type Kysely, type Migration } from "kysely";

// Enforce the product invariant that a honeytoken has at most one live
// (active or provisioning) credential at a time. If legacy data contains
// multiple live rows, keep the active/highest-generation row and retire the
// rest so the unique index can be created safely.
const UP_SQL = `
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY honeytoken_id
      ORDER BY
        CASE WHEN status = 'active' THEN 0 ELSE 1 END,
        generation DESC,
        created_at DESC
    ) AS rn
  FROM credentials
  WHERE status IN ('active', 'provisioning')
)
UPDATE credentials
SET
  status = CASE WHEN status = 'provisioning' THEN 'failed' ELSE 'revoked' END,
  revoked_at = CASE
    WHEN status = 'provisioning' THEN revoked_at
    ELSE COALESCE(revoked_at, now())
  END,
  failure_reason = CASE
    WHEN status = 'provisioning'
      THEN COALESCE(failure_reason, 'superseded during single-active migration')
    ELSE failure_reason
  END,
  updated_at = now()
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS credentials_one_live_per_honeytoken
  ON credentials (honeytoken_id)
  WHERE status IN ('active', 'provisioning');
`;

const DOWN_SQL = `
DROP INDEX IF EXISTS credentials_one_live_per_honeytoken;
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
