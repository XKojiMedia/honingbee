export type HoneytokenAction = "create" | "read" | "update";
export type CredentialAction = "create" | "read" | "reveal" | "revoke" | "rotate";

export interface TenantActor {
  userId: string;
  organizationId: string;
  sourceIp?: string | null;
  userAgent?: string | null;
}

export interface PlatformActor {
  userId: string;
  sourceIp?: string | null;
  userAgent?: string | null;
}

export interface OrganizationAuthorizer {
  assertHoneytokenPermission(input: {
    userId: string;
    organizationId: string;
    action: HoneytokenAction;
  }): Promise<void>;
  assertCredentialPermission(input: {
    userId: string;
    organizationId: string;
    action: CredentialAction;
  }): Promise<void>;
}

export interface PlatformAdminAuthorizer {
  assertPlatformAdmin(userId: string): Promise<void>;
}
