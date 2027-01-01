import type { Kysely } from "kysely";
import type { Database } from "@honingbee/database";
import { recordAudit } from "../audit";
import type { OrganizationAuthorizer, TenantActor } from "../authorization";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors";
import {
  SECURITY_CHECKLIST_SECTIONS,
  isSecurityChecklistItemId,
  isSecurityChecklistStatus,
  type SecurityChecklistStatus,
} from "./template";

const MAX_NOTE_LENGTH = 2000;

export interface SecurityChecklistItemView {
  item_id: string;
  status: SecurityChecklistStatus;
  note: string | null;
  updated_at: Date | null;
}

export interface SecurityChecklistSectionView {
  id: string;
  items: SecurityChecklistItemView[];
}

export interface SecurityChecklistView {
  canManage: boolean;
  sections: SecurityChecklistSectionView[];
}

export interface UpdateSecurityChecklistItemInput {
  status?: SecurityChecklistStatus;
  note?: string | null;
}

function normalizeNote(note: string | null | undefined): string | null {
  if (note == null) return null;
  const trimmed = note.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_NOTE_LENGTH) {
    throw new ValidationError(`Note must be at most ${MAX_NOTE_LENGTH} characters`);
  }
  return trimmed;
}

export class SecurityChecklistService {
  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
  ) {}

  async get(actor: TenantActor): Promise<SecurityChecklistView> {
    await this.authorizer.assertChecklistPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "read",
    });
    let canManage = true;
    try {
      await this.authorizer.assertChecklistPermission({
        userId: actor.userId,
        organizationId: actor.organizationId,
        action: "manage",
      });
    } catch (error) {
      if (error instanceof ForbiddenError) {
        canManage = false;
      } else {
        throw error;
      }
    }

    const rows = await this.db
      .selectFrom("security_checklist_items")
      .select(["item_id", "status", "note", "updated_at"])
      .where("organization_id", "=", actor.organizationId)
      .execute();
    const byItem = new Map(rows.map((row) => [row.item_id, row]));

    return {
      canManage,
      sections: SECURITY_CHECKLIST_SECTIONS.map((section) => ({
        id: section.id,
        items: section.itemIds.map((itemId) => {
          const row = byItem.get(itemId);
          return {
            item_id: itemId,
            status: row?.status ?? "todo",
            note: row?.note ?? null,
            updated_at: row?.updated_at ?? null,
          };
        }),
      })),
    };
  }

  async update(
    actor: TenantActor,
    itemId: string,
    input: UpdateSecurityChecklistItemInput,
  ): Promise<SecurityChecklistItemView> {
    await this.authorizer.assertChecklistPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "manage",
    });
    if (!isSecurityChecklistItemId(itemId)) {
      throw new NotFoundError("Checklist item not found");
    }
    if (input.status !== undefined && !isSecurityChecklistStatus(input.status)) {
      throw new ValidationError(`Invalid checklist status: ${String(input.status)}`);
    }
    if (input.status === undefined && input.note === undefined) {
      throw new ValidationError("At least one field is required");
    }
    const note = input.note !== undefined ? normalizeNote(input.note) : undefined;
    const now = new Date();

    const row = await this.db.transaction().execute(async (trx) => {
      const updateSet: {
        status?: SecurityChecklistStatus;
        note?: string | null;
        updated_by_user_id: string;
        updated_at: Date;
      } = {
        updated_by_user_id: actor.userId,
        updated_at: now,
      };
      if (input.status !== undefined) updateSet.status = input.status;
      if (note !== undefined) updateSet.note = note;

      const saved = await trx
        .insertInto("security_checklist_items")
        .values({
          organization_id: actor.organizationId,
          item_id: itemId,
          status: input.status ?? "todo",
          note: note ?? null,
          updated_by_user_id: actor.userId,
          updated_at: now,
        })
        .onConflict((oc) =>
          oc.columns(["organization_id", "item_id"]).doUpdateSet(updateSet),
        )
        .returning(["item_id", "status", "note", "updated_at"])
        .executeTakeFirstOrThrow();

      await recordAudit(trx, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        action: "security_checklist.updated",
        resourceType: "security_checklist_item",
        resourceId: itemId,
        sourceIp: actor.sourceIp,
        userAgent: actor.userAgent,
        metadata: {
          status: saved.status,
          noteChanged: input.note !== undefined,
        },
      });
      return saved;
    });

    return row;
  }
}
