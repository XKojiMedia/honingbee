import type { Kysely } from "kysely";
import type { Database } from "@honingbee/database";
import {
  ForbiddenError,
  type CredentialAction,
  type HoneytokenAction,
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

  private async assertPermission(
    userId: string,
    organizationId: string,
    resource: "honeytoken" | "credential",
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
      return resource === "honeytoken"
        ? role.authorize({ honeytoken: [action as HoneytokenAction] }).success === true
        : role.authorize({ credential: [action as CredentialAction] }).success === true;
    });

    if (!allowed) {
      throw new ForbiddenError(
        `Permission denied: ${resource}.${action}`,
        "permission_denied",
      );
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
  return {
    async assertPlatformAdmin(identity: {
      userId: string;
      email?: string | null;
      emailVerified?: boolean;
    }): Promise<void> {
      const emailAllowed =
        identity.emailVerified === true &&
        identity.email !== undefined &&
        identity.email !== null &&
        adminEmails.has(identity.email.trim().toLowerCase());
      if (!adminIds.has(identity.userId) && !emailAllowed) {
        throw new ForbiddenError("Platform administrator access required", "platform_admin_required");
      }
    },
  };
}
