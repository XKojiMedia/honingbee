export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  organizationId?: string;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.organizationId) headers["X-Organization-Id"] = options.organizationId;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      credentials: "include",
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Could not reach the API at ${API_BASE_URL}. Check that it is running and WEB_ORIGINS allows this origin.`,
      "network_error",
      0,
    );
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const payload = data as
      | { error?: { code?: string; message?: string }; code?: string; message?: string }
      | null;
    throw new ApiError(
      payload?.error?.message ?? payload?.message ?? `Request failed (${response.status})`,
      payload?.error?.code ?? payload?.code ?? "request_failed",
      response.status,
    );
  }

  return data as T;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
}

export interface AuthSession {
  session: {
    id: string;
    expiresAt: string;
    activeOrganizationId?: string | null;
  };
  user: AuthUser;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
}

export interface Honeytoken {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  status: "active" | "disabled" | "archived";
  placement_type: string | null;
  placement_description: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface Credential {
  id: string;
  organization_id: string;
  honeytoken_id: string;
  provider_account_id: string;
  credential_type: string;
  provider_resource_id: string | null;
  status: string;
  generation: number;
  provisioned_at: string | null;
  revoked_at: string | null;
  failure_reason?: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SecretValue {
  type: string;
  value: string;
}

export interface DetectionIdentifier {
  type: string;
  value: string;
}

export interface CredentialAccessResult {
  credential: Credential;
  secrets: SecretValue[];
  detectionIdentifiers: DetectionIdentifier[];
}

export type ProviderAccountStatus = "active" | "disabled" | "maintenance" | "unavailable";

export interface ProviderAccount {
  id: string;
  provider_code: string;
  provider_name: string;
  external_id: string;
  name: string | null;
  status: ProviderAccountStatus;
  capacity_limit: number;
  allocated_count: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SecurityEvent {
  id: string;
  occurred_at: string;
  received_at: string;
  service: string | null;
  operation: string | null;
  outcome: string | null;
  source_ip: string | null;
  region: string | null;
  access_key_id: string | null;
  error_code: string | null;
  credential_id: string | null;
  honeytoken_name: string | null;
}

export interface SecurityEventDetail extends SecurityEvent {
  user_agent: string | null;
  provider_event_id: string;
  principal_type: string | null;
  request_id: string | null;
}

export type InvestigationStatus = "open" | "investigating" | "resolved" | "dismissed";
export type InvestigationSeverity = "low" | "medium" | "high" | "critical";
export type InvestigationConfidence = "low" | "medium" | "high";
export type InvestigationClassification =
  | "credential_exposure"
  | "test"
  | "false_positive"
  | "other";

export interface InvestigationListItem {
  id: string;
  organization_id: string;
  credential_id: string | null;
  honeytoken_name: string | null;
  title: string;
  description: string | null;
  status: InvestigationStatus;
  severity: InvestigationSeverity;
  confidence: InvestigationConfidence;
  classification: InvestigationClassification | null;
  event_count: number;
  last_event_at: string | null;
  opened_at: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvestigationEvent {
  id: string;
  occurred_at: string;
  received_at: string;
  service: string | null;
  operation: string | null;
  outcome: string | null;
  source_ip: string | null;
  region: string | null;
  error_code: string | null;
  credential_id: string | null;
  honeytoken_name: string | null;
  relationship: string | null;
}

export interface InvestigationDetail extends InvestigationListItem {
  canManage: boolean;
  events_truncated: boolean;
  events: InvestigationEvent[];
}

export interface UpdateInvestigationInput {
  status?: InvestigationStatus;
  classification?: InvestigationClassification | null;
  description?: string | null;
}

export interface NotificationProviderInfo {
  providerCode: string;
  displayName: string;
  helpText: string;
}

export interface NotificationChannel {
  id: string;
  organization_id: string;
  name: string;
  provider_code: string;
  destination: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationDelivery {
  id: string;
  event_id: string | null;
  notification_channel_id: string | null;
  channel_name: string | null;
  channel: string;
  destination: string;
  status: string;
  attempts: number;
  last_error: string | null;
  next_attempt_at: string;
  last_attempt_at: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ChecklistStatus = "todo" | "in_progress" | "done" | "not_applicable";

export interface SecurityChecklistItem {
  item_id: string;
  status: ChecklistStatus;
  note: string | null;
  updated_at: string | null;
  references: string[];
}

export interface SecurityChecklistSection {
  id: string;
  items: SecurityChecklistItem[];
}

export interface OrganizationSecurityProfile {
  sector: string | null;
  employee_band: string | null;
  tools: string[];
  it_support: string | null;
  concerns: string[];
  cbw_status: string | null;
  crown_jewels: string | null;
  updated_at: string | null;
}

export interface SuggestedChecklistFocus {
  item_id: string;
  reason_codes: string[];
}

export interface SecurityChecklist {
  canManage: boolean;
  sections: SecurityChecklistSection[];
  profile: OrganizationSecurityProfile | null;
  suggested_focus: SuggestedChecklistFocus[];
}

export interface UpdateOrganizationSecurityProfileInput {
  sector?: string | null;
  employeeBand?: string | null;
  tools?: string[];
  itSupport?: string | null;
  concerns?: string[];
  cbwStatus?: string | null;
  crownJewels?: string | null;
}

export type PlanCode = "free" | "essential";

export interface PlanLimits {
  decoys: number;
  notificationChannels: number;
  activityRetentionDays: number;
}

export interface PlanUsage {
  decoys: number;
  notificationChannels: number;
}

export interface PlanFeatures {
  activityExport: boolean;
  emailAlerts: boolean;
  investigations: boolean;
}

export interface OrganizationPlan {
  planCode: PlanCode;
  planName: string;
  status: string;
  source: string;
  limits: PlanLimits;
  features: PlanFeatures;
  pricing: {
    currency: string;
    monthlyAmountCents: number;
    yearlyAmountCents: number;
  };
  usage: PlanUsage;
  currentPeriodEnd: string | null;
  updatedAt: string | null;
}

export interface TenantPlan extends OrganizationPlan {
  billingAvailable: boolean;
  canManageBilling: boolean;
}

export interface PlatformOrganizationPlan extends OrganizationPlan {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationCreatedAt: string;
}

export interface CreateHoneytokenInput {
  name: string;
  description?: string | null;
  placementType?: string | null;
  placementDescription?: string | null;
  tags?: string[];
}

export interface UpdateHoneytokenInput {
  name?: string;
  description?: string | null;
  placementType?: string | null;
  placementDescription?: string | null;
  tags?: string[];
  status?: Honeytoken["status"];
}

export interface RegisterProviderAccountInput {
  providerCode: string;
  externalId: string;
  name?: string | null;
  capacityLimit: number;
  metadata: {
    roleArn?: string;
    externalId?: string;
    region?: string;
  };
}

export const api = {
  getSession: () => request<AuthSession | null>("/api/auth/get-session"),
  getMe: () => request<{ isPlatformAdmin: boolean }>("/api/me"),
  signUp: (input: { name: string; email: string; password: string }) =>
    request<{ user: AuthUser }>("/api/auth/sign-up/email", { method: "POST", body: input }),
  signIn: (input: { email: string; password: string }) =>
    request<{ user: AuthUser }>("/api/auth/sign-in/email", { method: "POST", body: input }),
  signOut: () => request<{ success?: boolean }>("/api/auth/sign-out", { method: "POST", body: {} }),

  listOrganizations: () => request<Organization[]>("/api/auth/organization/list"),
  createOrganization: (input: { name: string; slug: string }) =>
    request<Organization>("/api/auth/organization/create", { method: "POST", body: input }),
  setActiveOrganization: (organizationId: string) =>
    request<Organization>("/api/auth/organization/set-active", {
      method: "POST",
      body: { organizationId },
    }),

  listHoneytokens: (organizationId: string) =>
    request<Honeytoken[]>("/api/honeytokens", { organizationId }),
  createHoneytoken: (organizationId: string, input: CreateHoneytokenInput) =>
    request<Honeytoken>("/api/honeytokens", {
      method: "POST",
      body: input,
      organizationId,
    }),
  updateHoneytoken: (organizationId: string, id: string, patch: UpdateHoneytokenInput) =>
    request<Honeytoken>(`/api/honeytokens/${id}`, {
      method: "PATCH",
      body: patch,
      organizationId,
    }),

  listCredentials: (organizationId: string, honeytokenId: string) =>
    request<Credential[]>(`/api/honeytokens/${honeytokenId}/credentials`, { organizationId }),
  createCredential: (organizationId: string, honeytokenId: string) =>
    request<CredentialAccessResult>(`/api/honeytokens/${honeytokenId}/credentials`, {
      method: "POST",
      body: {},
      organizationId,
    }),
  revealCredential: (organizationId: string, credentialId: string) =>
    request<CredentialAccessResult>(`/api/credentials/${credentialId}/reveal`, {
      method: "POST",
      organizationId,
    }),
  revokeCredential: (organizationId: string, credentialId: string) =>
    request<Credential>(`/api/credentials/${credentialId}/revoke`, {
      method: "POST",
      organizationId,
    }),
  rotateCredential: (organizationId: string, credentialId: string) =>
    request<CredentialAccessResult>(`/api/credentials/${credentialId}/rotate`, {
      method: "POST",
      organizationId,
    }),

  listEvents: (
    organizationId: string,
    options: { limit?: number; before?: string; beforeId?: string } = {},
  ) => {
    const params = new URLSearchParams();
    if (options.limit !== undefined) params.set("limit", String(options.limit));
    if (options.before) params.set("before", options.before);
    if (options.beforeId) params.set("beforeId", options.beforeId);
    const query = params.toString();
    return request<SecurityEvent[]>(`/api/events${query ? `?${query}` : ""}`, {
      organizationId,
    });
  },
  getEvent: (organizationId: string, eventId: string) =>
    request<SecurityEventDetail>(`/api/events/${encodeURIComponent(eventId)}`, {
      organizationId,
    }),

  listInvestigations: (organizationId: string, status?: InvestigationStatus) =>
    request<InvestigationListItem[]>(
      `/api/investigations${status ? `?status=${encodeURIComponent(status)}` : ""}`,
      { organizationId },
    ),
  getInvestigation: (organizationId: string, id: string) =>
    request<InvestigationDetail>(`/api/investigations/${encodeURIComponent(id)}`, {
      organizationId,
    }),
  updateInvestigation: (
    organizationId: string,
    id: string,
    patch: UpdateInvestigationInput,
  ) =>
    request<InvestigationDetail>(`/api/investigations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: patch,
      organizationId,
    }),

  getPlan: (organizationId: string) =>
    request<TenantPlan>("/api/plan", { organizationId }),

  createBillingCheckout: (organizationId: string, interval: "monthly" | "yearly") =>
    request<{ url: string }>("/api/billing/checkout", {
      method: "POST",
      body: { interval },
      organizationId,
    }),
  createBillingPortal: (organizationId: string) =>
    request<{ url: string }>("/api/billing/portal", {
      method: "POST",
      body: {},
      organizationId,
    }),

  exportEventsCsv: (organizationId: string) =>
    request<string>("/api/events/export", { organizationId }),

  getChecklist: (organizationId: string) =>
    request<SecurityChecklist>("/api/checklist", { organizationId }),
  updateChecklistProfile: (
    organizationId: string,
    input: UpdateOrganizationSecurityProfileInput,
  ) =>
    request<SecurityChecklist>("/api/checklist/profile", {
      method: "PATCH",
      body: input,
      organizationId,
    }),
  updateChecklistItem: (
    organizationId: string,
    itemId: string,
    patch: { status?: ChecklistStatus; note?: string | null },
  ) =>
    request<SecurityChecklistItem>(`/api/checklist/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      body: patch,
      organizationId,
    }),

  listNotificationProviders: (organizationId: string) =>
    request<NotificationProviderInfo[]>("/api/notifications/providers", { organizationId }),
  getNotificationAccess: (organizationId: string) =>
    request<{ canManage: boolean }>("/api/notifications/access", { organizationId }),
  listNotificationChannels: (organizationId: string) =>
    request<NotificationChannel[]>("/api/notifications/channels", { organizationId }),
  createNotificationChannel: (
    organizationId: string,
    input: { name: string; providerCode: string; webhookUrl?: string; email?: string },
  ) =>
    request<NotificationChannel>("/api/notifications/channels", {
      method: "POST",
      body: input,
      organizationId,
    }),
  updateNotificationChannel: (
    organizationId: string,
    id: string,
    patch: { name?: string; enabled?: boolean; webhookUrl?: string; email?: string },
  ) =>
    request<NotificationChannel>(`/api/notifications/channels/${id}`, {
      method: "PATCH",
      body: patch,
      organizationId,
    }),
  deleteNotificationChannel: (organizationId: string, id: string) =>
    request<void>(`/api/notifications/channels/${id}`, {
      method: "DELETE",
      organizationId,
    }),
  testNotificationChannel: (organizationId: string, id: string) =>
    request<{ ok: true }>(`/api/notifications/channels/${id}/test`, {
      method: "POST",
      organizationId,
    }),
  listNotificationDeliveries: (organizationId: string) =>
    request<NotificationDelivery[]>("/api/notifications/deliveries", { organizationId }),

  listProviderAccounts: () => request<ProviderAccount[]>("/api/admin/provider-accounts"),
  listAdminOrganizations: () =>
    request<PlatformOrganizationPlan[]>("/api/admin/organizations"),
  updateOrganizationPlan: (organizationId: string, planCode: PlanCode) =>
    request<PlatformOrganizationPlan>(
      `/api/admin/organizations/${encodeURIComponent(organizationId)}/plan`,
      { method: "PATCH", body: { planCode } },
    ),
  registerProviderAccount: (input: RegisterProviderAccountInput) =>
    request<ProviderAccount>("/api/admin/provider-accounts", { method: "POST", body: input }),
  updateProviderAccount: (
    id: string,
    patch: { name?: string | null; capacityLimit?: number; status?: ProviderAccountStatus },
  ) =>
    request<ProviderAccount>(`/api/admin/provider-accounts/${id}`, {
      method: "PATCH",
      body: patch,
    }),
};
