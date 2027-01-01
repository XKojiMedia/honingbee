import type { Kysely } from "kysely";
import type { Database } from "@honingbee/database";
import {
  ForbiddenError,
  NotFoundError,
  type BillingAction,
  type ChecklistAction,
  type CredentialAction,
  type HoneytokenAction,
  type InvestigationAction,
  type NotificationAction,
  type OrganizationAuthorizer,
  type PlatformAdminAuthorizer,
} from "@honingbee/core";
import { appRoles } from "./auth";

type AppRole = (typeof appRoles)[keyof typeof appRoles];

export class BetterAuthOrganizationAuthorizer implements OrganizationAuthorizer {
  constructor(private readonly db: Kysely<Database>) {}

  async assertHoneytokenPermission(input: {
    userId: string;
    organizationId: string;
    action: HoneytokenAction;
  }): Promise<void> {
    await this.assertPermission(
      input.userId,
      input.organizationId,
      "honeytoken",
      input.action,
    );
  }

  async assertCredentialPermission(input: {
    userId: string;
    organizationId: string;
    action: CredentialAction;
  }): Promise<void> {
    await this.assertPermission(
      input.userId,
      input.organizationId,
      "credential",
      input.action,
    );
  }

  async assertNotificationPermission(input: {
    userId: string;
    organizationId: string;
    action: NotificationAction;
  }): Promise<void> {
    await this.assertPermission(
      input.userId,
      input.organizationId,
      "notification",
      input.action,
    );
  }

  async assertChecklistPermission(input: {
    userId: string;
    organizationId: string;
    action: ChecklistAction;
  }): Promise<void> {
    await this.assertPermission(
      input.userId,
      input.organizationId,
      "checklist",
      input.action,
    );
  }

  async assertInvestigationPermission(input: {
    userId: string;
    organizationId: string;
    action: InvestigationAction;
  }): Promise<void> {
    await this.assertPermission(
      input.userId,
      input.organizationId,
      "investigation",
      input.action,
    );
  }

  async assertBillingPermission(input: {
    userId: string;
    organizationId: string;
    action: BillingAction;
  }): Promise<void> {
    await this.assertPermission(
      input.userId,
      input.organizationId,
      "billing",
      input.action,
    );
  }

  private async assertPermission(
    userId: string,
    organizationId: string,
    resource:
      | "honeytoken"
      | "credential"
      | "notification"
      | "checklist"
      | "investigation"
      | "billing",
    action: string,
  ): Promise<void> {
    const member = await this.db
      .selectFrom("member")
      .select(["role"])
      .where("organizationId", "=", organizationId)
      .where("userId", "=", userId)
      .executeTakeFirst();

    if (!member) {
      throw new ForbiddenError("You are not a member of this organization", "not_organization_member");
    }

    const roleNames = member.role
      .split(",")
      .map((role) => role.trim())
      .filter(Boolean);

    const allowed = roleNames.some((roleName) => {
      const role = appRoles[roleName as keyof typeof appRoles] as AppRole | undefined;
      if (!role) return false;
      if (resource === "honeytoken") {
        return role.authorize({ honeytoken: [action as HoneytokenAction] }).success === true;
      }
      if (resource === "credential") {
        return role.authorize({ credential: [action as CredentialAction] }).success === true;
      }
      if (resource === "notification") {
        return role.authorize({ notification: [action as NotificationAction] }).success === true;
      }
      if (resource === "checklist") {
        return role.authorize({ checklist: [action as ChecklistAction] }).success === true;
      }
      if (resource === "investigation") {
        return role.authorize({ investigation: [action as InvestigationAction] }).success === true;
      }
      return role.authorize({ billing: [action as BillingAction] }).success === true;
    });

    if (!allowed) {
      throw new ForbiddenError("Permission denied", "permission_denied");
    }
  }
}

export function createPlatformAdminAuthorizer(identifiers: Iterable<string>): PlatformAdminAuthorizer {
  const adminIds = new Set<string>();
  const adminEmails = new Set<string>();
  for (const raw of identifiers) {
    const value = raw.trim();
    if (!value) continue;
    if (value.includes("@")) {
      adminEmails.add(value.toLowerCase());
    } else {
      adminIds.add(value);
    }
  }
  const isPlatformAdmin = (identity: {
    userId: string;
    email?: string | null;
    emailVerified?: boolean;
  }): boolean => {
    const emailAllowed =
      identity.emailVerified === true &&
      identity.email !== undefined &&
      identity.email !== null &&
      adminEmails.has(identity.email.trim().toLowerCase());
    return adminIds.has(identity.userId) || emailAllowed;
  };

  return {
    isPlatformAdmin,
    async assertPlatformAdmin(identity): Promise<void> {
      if (!isPlatformAdmin(identity)) {
        // Return the same response as an unknown route so the admin surface is not disclosed.
        throw new NotFoundError("Resource not found", "not_found");
      }
    },
  };
}
