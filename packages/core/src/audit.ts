import type { Kysely } from "kysely";
import type { Database } from "@honingbee/database";

export interface AuditEntry {
  organizationId?: string | null;
  actorUserId?: string | null;
  actorType?: "user" | "system" | "administrator";
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  sourceIp?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordAudit(db: Kysely<Database>, entry: AuditEntry): Promise<void> {
  await db
    .insertInto("audit_logs")
    .values({
      organization_id: entry.organizationId ?? null,
      actor_user_id: entry.actorUserId ?? null,
      actor_type: entry.actorType ?? "user",
      action: entry.action,
      resource_type: entry.resourceType ?? null,
      resource_id: entry.resourceId ?? null,
      source_ip: entry.sourceIp ?? null,
      user_agent: entry.userAgent ?? null,
      metadata: entry.metadata ?? {},
    })
    .execute();
}
