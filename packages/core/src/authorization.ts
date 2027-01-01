export type HoneytokenAction = "create" | "read" | "update";
export type CredentialAction = "create" | "read" | "reveal" | "revoke" | "rotate";
export type NotificationAction = "read" | "manage";
export type ChecklistAction = "read" | "manage";
export type InvestigationAction = "read" | "manage";
export type BillingAction = "read" | "manage";

export interface TenantActor {
  userId: string;
  organizationId: string;
  sourceIp?: string | null;
  userAgent?: string | null;
}

export interface PlatformAdminIdentity {
  userId: string;
  email?: string | null;
  emailVerified?: boolean;
}

export interface PlatformActor extends PlatformAdminIdentity {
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
  assertNotificationPermission(input: {
    userId: string;
    organizationId: string;
    action: NotificationAction;
  }): Promise<void>;
  assertChecklistPermission(input: {
    userId: string;
    organizationId: string;
    action: ChecklistAction;
  }): Promise<void>;
  assertInvestigationPermission(input: {
    userId: string;
    organizationId: string;
    action: InvestigationAction;
  }): Promise<void>;
  assertBillingPermission(input: {
    userId: string;
    organizationId: string;
    action: BillingAction;
  }): Promise<void>;
}

export interface PlatformAdminAuthorizer {
  isPlatformAdmin(identity: PlatformAdminIdentity): boolean;
  assertPlatformAdmin(identity: PlatformAdminIdentity): Promise<void>;
}
