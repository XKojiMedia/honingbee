import { sql, type Kysely } from "kysely";
import type { Database } from "@honingbee/database";
import { ENTITLED_PLAN_STATUSES, PLAN_CATALOG } from "./billing/plans";

const FREE_RETENTION_DAYS = PLAN_CATALOG.free.limits.activityRetentionDays;
const ESSENTIAL_RETENTION_DAYS = PLAN_CATALOG.essential.limits.activityRetentionDays;
const ENTITLED_STATUSES_SQL = sql.join(
  ENTITLED_PLAN_STATUSES.map((status) => sql`${status}`),
  sql`, `,
);

export interface RetentionCleanupOptions {
  now?: Date;
  batchSize?: number;
  maxBatchesPerTable?: number;
  auditLogRetentionDays?: number;
  billingWebhookEventRetentionDays?: number;
}

export interface RetentionCleanupResult {
  events: number;
  notifications: number;
  investigations: number;
  auditLogs: number;
  billingWebhookEvents: number;
}

async function deleteInBatches(
  runBatch: () => Promise<number>,
  batchSize: number,
  maxBatches: number,
): Promise<number> {
  let total = 0;
  for (let batch = 0; batch < maxBatches; batch += 1) {
    const deleted = await runBatch();
    total += deleted;
    if (deleted < batchSize) break;
  }
  return total;
}

/**
 * Deletes expired tenant data in bounded batches. Events and notifications
 * follow the organization's effective plan retention; audit logs and billing
 * webhook idempotency records use fixed operational windows.
 */
export async function cleanupExpiredData(
  db: Kysely<Database>,
  options: RetentionCleanupOptions = {},
): Promise<RetentionCleanupResult> {
  const now = options.now ?? new Date();
  const batchSize = Math.max(1, options.batchSize ?? 1000);
  const maxBatches = Math.max(1, options.maxBatchesPerTable ?? 20);
  const auditLogRetentionDays = Math.max(1, options.auditLogRetentionDays ?? 365);
  const billingWebhookEventRetentionDays = Math.max(
    1,
    options.billingWebhookEventRetentionDays ?? 30,
  );

  const events = await deleteInBatches(async () => {
    const result = await sql<{ id: string }>`
      DELETE FROM events
      WHERE id IN (
        SELECT e.id
        FROM events e
        LEFT JOIN organization_plans p ON p.organization_id = e.organization_id
        WHERE e.occurred_at < ${now}::timestamptz - make_interval(
          days => CASE
            WHEN p.plan_code = ${PLAN_CATALOG.essential.code}
              AND p.status IN (${ENTITLED_STATUSES_SQL})
            THEN CAST(${ESSENTIAL_RETENTION_DAYS} AS integer)
            ELSE CAST(${FREE_RETENTION_DAYS} AS integer)
          END
        )
        ORDER BY e.occurred_at ASC
        LIMIT ${batchSize}
      )
      RETURNING id
    `.execute(db);
    return result.rows.length;
  }, batchSize, maxBatches);

  const notifications = await deleteInBatches(async () => {
    const result = await sql<{ id: string }>`
      DELETE FROM notifications
      WHERE id IN (
        SELECT n.id
        FROM notifications n
        LEFT JOIN organization_plans p ON p.organization_id = n.organization_id
        WHERE n.created_at < ${now}::timestamptz - make_interval(
          days => CASE
            WHEN p.plan_code = ${PLAN_CATALOG.essential.code}
              AND p.status IN (${ENTITLED_STATUSES_SQL})
            THEN CAST(${ESSENTIAL_RETENTION_DAYS} AS integer)
            ELSE CAST(${FREE_RETENTION_DAYS} AS integer)
          END
        )
        ORDER BY n.created_at ASC
        LIMIT ${batchSize}
      )
      RETURNING id
    `.execute(db);
    return result.rows.length;
  }, batchSize, maxBatches);

  const investigations = await deleteInBatches(async () => {
    // Anchor on the latest linked event or opened_at so note updates cannot
    // extend retention past the plan's activity window.
    const result = await sql<{ id: string }>`
      DELETE FROM investigations
      WHERE id IN (
        SELECT i.id
        FROM investigations i
        LEFT JOIN organization_plans p ON p.organization_id = i.organization_id
        CROSS JOIN LATERAL (
          SELECT GREATEST(
            i.opened_at,
            COALESCE(MAX(e.occurred_at), i.opened_at)
          ) AS anchor_at
          FROM investigation_events ie
          JOIN events e ON e.id = ie.event_id
          WHERE ie.investigation_id = i.id
        ) anchor
        WHERE anchor.anchor_at < ${now}::timestamptz - make_interval(
          days => CASE
            WHEN p.plan_code = ${PLAN_CATALOG.essential.code}
              AND p.status IN (${ENTITLED_STATUSES_SQL})
            THEN CAST(${ESSENTIAL_RETENTION_DAYS} AS integer)
            ELSE CAST(${FREE_RETENTION_DAYS} AS integer)
          END
        )
        ORDER BY anchor.anchor_at ASC
        LIMIT ${batchSize}
      )
      RETURNING id
    `.execute(db);
    return result.rows.length;
  }, batchSize, maxBatches);

  const auditLogs = await deleteInBatches(async () => {
    const result = await sql<{ id: string }>`
      DELETE FROM audit_logs
      WHERE id IN (
        SELECT id
        FROM audit_logs
        WHERE created_at < ${now}::timestamptz - make_interval(
          days => CAST(${auditLogRetentionDays} AS integer)
        )
        ORDER BY created_at ASC
        LIMIT ${batchSize}
      )
      RETURNING id
    `.execute(db);
    return result.rows.length;
  }, batchSize, maxBatches);

  const billingWebhookEvents = await deleteInBatches(async () => {
    const result = await sql<{ id: string }>`
      DELETE FROM billing_webhook_events
      WHERE id IN (
        SELECT id
        FROM billing_webhook_events
        WHERE received_at < ${now}::timestamptz - make_interval(
          days => CAST(${billingWebhookEventRetentionDays} AS integer)
        )
        ORDER BY received_at ASC
        LIMIT ${batchSize}
      )
      RETURNING id
    `.execute(db);
    return result.rows.length;
  }, batchSize, maxBatches);

  return { events, notifications, investigations, auditLogs, billingWebhookEvents };
}
