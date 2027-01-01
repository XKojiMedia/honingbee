import type { ColumnType, Generated, Insertable, Selectable, Updateable } from "kysely";

export type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;
export type JsonObject = Record<string, unknown>;

export type ProviderAccountStatus = "active" | "disabled" | "maintenance" | "unavailable";
export type HoneytokenStatus = "active" | "disabled" | "archived";
export type CredentialStatus =
  | "provisioning"
  | "active"
  | "revoking"
  | "revoked"
  | "failed"
  | "deleted";
export type InvestigationStatus = "open" | "investigating" | "resolved" | "dismissed";
export type Severity = "low" | "medium" | "high" | "critical";
export type Confidence = "low" | "medium" | "high";
export type NotificationChannel = "email" | "slack" | "discord" | "webhook";
export type NotificationStatus = "pending" | "sending" | "sent" | "failed";
export type ActorType = "user" | "system" | "administrator";
export type EventOutcome = "success" | "failure" | "unknown";

export interface ProvidersTable {
  id: Generated<string>;
  code: string;
  name: string;
  created_at: Generated<Date>;
}

export interface ProviderAccountsTable {
  id: Generated<string>;
  provider_id: string;
  external_id: string;
  name: string | null;
  status: Generated<ProviderAccountStatus>;
  capacity_limit: number;
  allocated_count: Generated<number>;
  metadata: Generated<JsonObject>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface HoneytokensTable {
  id: Generated<string>;
  organization_id: string;
  name: string;
  description: string | null;
  status: Generated<HoneytokenStatus>;
  placement_type: string | null;
  placement_description: string | null;
  tags: Generated<string[]>;
  created_by_user_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  archived_at: Date | null;
}

export interface CredentialsTable {
  id: Generated<string>;
  organization_id: string;
  honeytoken_id: string;
  provider_account_id: string;
  credential_type: string;
  provider_resource_id: string | null;
  status: Generated<CredentialStatus>;
  generation: Generated<number>;
  provisioned_at: Date | null;
  revoked_at: Date | null;
  deleted_at: Date | null;
  failure_reason: string | null;
  metadata: Generated<JsonObject>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface CredentialComponentsTable {
  id: Generated<string>;
  credential_id: string;
  component_type: string;
  ciphertext: Buffer;
  nonce: Buffer;
  encryption_algorithm: Generated<string>;
  key_version: number;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface DetectionIdentifiersTable {
  id: Generated<string>;
  credential_id: string;
  provider_account_id: string;
  identifier_type: string;
  identifier_value: string;
  created_at: Generated<Date>;
}

export interface EventsTable {
  id: Generated<string>;
  organization_id: string;
  provider_account_id: string;
  credential_id: string | null;
  provider_event_id: string;
  event_type: string;
  service: string | null;
  operation: string | null;
  source_ip: string | null;
  user_agent: string | null;
  region: string | null;
  occurred_at: Date;
  received_at: Generated<Date>;
  outcome: EventOutcome | null;
  event_data: Generated<JsonObject>;
  raw_event: JsonObject | null;
  created_at: Generated<Date>;
}

export interface InvestigationsTable {
  id: Generated<string>;
  organization_id: string;
  credential_id: string | null;
  title: string;
  description: string | null;
  status: Generated<InvestigationStatus>;
  severity: Generated<Severity>;
  confidence: Generated<Confidence>;
  classification: string | null;
  opened_at: Generated<Date>;
  resolved_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface InvestigationEventsTable {
  investigation_id: string;
  event_id: string;
  relationship: string | null;
  created_at: Generated<Date>;
}

export interface NotificationChannelsTable {
  id: Generated<string>;
  organization_id: string;
  name: string;
  provider_code: "slack" | "discord" | "email";
  destination: string;
  enabled: Generated<boolean>;
  created_by_user_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface NotificationChannelComponentsTable {
  id: Generated<string>;
  channel_id: string;
  component_type: string;
  ciphertext: Buffer;
  nonce: Buffer;
  encryption_algorithm: Generated<string>;
  key_version: number;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface NotificationsTable {
  id: Generated<string>;
  organization_id: string;
  event_id: string | null;
  investigation_id: string | null;
  notification_channel_id: string | null;
  channel: NotificationChannel;
  destination: string;
  status: Generated<NotificationStatus>;
  attempts: Generated<number>;
  last_error: string | null;
  next_attempt_at: Generated<Date>;
  last_attempt_at: Date | null;
  sent_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface BillingWebhookEventsTable {
  id: Generated<string>;
  provider: Generated<"stripe">;
  provider_event_id: string;
  event_type: string;
  event_created_at: Date;
  received_at: Generated<Date>;
  processed_at: Date | null;
}

export interface OrganizationPlansTable {
  id: Generated<string>;
  organization_id: string;
  plan_code: Generated<"free" | "essential">;
  status: Generated<"active" | "trialing" | "past_due" | "canceled">;
  source: Generated<"default" | "admin" | "billing">;
  provider: string | null;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  current_period_end: Date | null;
  last_provider_event_created_at: Date | null;
  pending_checkout_id: string | null;
  pending_checkout_expires_at: Date | null;
  assigned_by_user_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export type OrganizationPlanRecord = Selectable<OrganizationPlansTable>;

export interface OrganizationSecurityProfilesTable {
  id: Generated<string>;
  organization_id: string;
  sector: string | null;
  employee_band: string | null;
  tools: Generated<string[]>;
  it_support: string | null;
  concerns: Generated<string[]>;
  cbw_status: string | null;
  crown_jewels: string | null;
  updated_by_user_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SecurityChecklistItemsTable {
  id: Generated<string>;
  organization_id: string;
  item_id: string;
  status: Generated<"todo" | "in_progress" | "done" | "not_applicable">;
  note: string | null;
  updated_by_user_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface AuditLogsTable {
  id: Generated<string>;
  organization_id: string | null;
  actor_user_id: string | null;
  actor_type: Generated<ActorType>;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  source_ip: string | null;
  user_agent: string | null;
  metadata: Generated<JsonObject>;
  created_at: Generated<Date>;
}

// Read-only surface of the Better Auth-managed tables the application queries.
export interface BetterAuthUserTable {
  id: string;
  name: string;
  email: string;
  emailVerified: Generated<boolean>;
  image: string | null;
  createdAt: Generated<Date>;
  updatedAt: Generated<Date>;
}

export interface BetterAuthOrganizationsTable {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  createdAt: Generated<Date>;
  metadata: string | null;
}

export interface BetterAuthMembersTable {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  createdAt: Generated<Date>;
}

export interface BetterAuthInvitationsTable {
  id: string;
  organizationId: string;
  email: string;
  role: string | null;
  status: string;
  expiresAt: Date;
  createdAt: Generated<Date>;
  inviterId: string;
}

export interface Database {
  providers: ProvidersTable;
  provider_accounts: ProviderAccountsTable;
  honeytokens: HoneytokensTable;
  credentials: CredentialsTable;
  credential_components: CredentialComponentsTable;
  detection_identifiers: DetectionIdentifiersTable;
  events: EventsTable;
  investigations: InvestigationsTable;
  investigation_events: InvestigationEventsTable;
  notification_channels: NotificationChannelsTable;
  notification_channel_components: NotificationChannelComponentsTable;
  notifications: NotificationsTable;
  security_checklist_items: SecurityChecklistItemsTable;
  organization_security_profiles: OrganizationSecurityProfilesTable;
  organization_plans: OrganizationPlansTable;
  billing_webhook_events: BillingWebhookEventsTable;
  audit_logs: AuditLogsTable;
  user: BetterAuthUserTable;
  organization: BetterAuthOrganizationsTable;
  member: BetterAuthMembersTable;
  invitation: BetterAuthInvitationsTable;
}

export type Honeytoken = Selectable<HoneytokensTable>;
export type NewHoneytoken = Insertable<HoneytokensTable>;
export type HoneytokenUpdate = Updateable<HoneytokensTable>;
export type Credential = Selectable<CredentialsTable>;
export type CredentialComponent = Selectable<CredentialComponentsTable>;
export type DetectionIdentifier = Selectable<DetectionIdentifiersTable>;
export type NotificationChannelRecord = Selectable<NotificationChannelsTable>;
export type Notification = Selectable<NotificationsTable>;
export type ProviderAccount = Selectable<ProviderAccountsTable>;
export type NewProviderAccount = Insertable<ProviderAccountsTable>;
export type ProviderAccountUpdate = Updateable<ProviderAccountsTable>;
export type Provider = Selectable<ProvidersTable>;
