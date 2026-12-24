export interface ProviderCapabilities {
  create: boolean;
  revoke: boolean;
  rotate: boolean;
  delete: boolean;
  getStatus: boolean;
}

export interface CreateCredentialInput {
  organizationId: string;
  honeytokenId: string;
  credentialId: string;
  credentialType: string;
}

export interface CredentialComponentValue {
  type: string;
  value: string;
}

export interface DetectionIdentifierValue {
  type: string;
  value: string;
}

export interface ProviderCredentialRef {
  providerResourceId: string;
  metadata: Record<string, unknown>;
}

export interface ProvisionedCredential {
  providerResourceId: string;
  secrets: CredentialComponentValue[];
  detectionIdentifiers: DetectionIdentifierValue[];
  metadata: Record<string, unknown>;
}

export type ProviderCredentialStatus = "active" | "revoked" | "deleted" | "missing" | "unknown";

export interface CredentialProvider {
  readonly providerCode: string;
  readonly credentialType: string;
  readonly capabilities: ProviderCapabilities;

  create(input: CreateCredentialInput): Promise<ProvisionedCredential>;
  revoke(ref: ProviderCredentialRef): Promise<void>;
  rotate(ref: ProviderCredentialRef): Promise<ProvisionedCredential>;
  delete(ref: ProviderCredentialRef): Promise<void>;
  getStatus(ref: ProviderCredentialRef): Promise<ProviderCredentialStatus>;
}

export interface NormalizedSecurityEvent {
  providerCode: string;
  providerDeploymentExternalId: string;
  providerEventId: string;
  eventType: string;
  service: string | null;
  operation: string | null;
  sourceIp: string | null;
  userAgent: string | null;
  region: string | null;
  occurredAt: Date;
  outcome: "success" | "failure" | "unknown" | null;
  eventData: Record<string, unknown>;
  rawEvent: unknown;
}

export interface DetectionProvider {
  readonly providerCode: string;

  normalizeEvent(event: unknown): Promise<NormalizedSecurityEvent[]>;
  resolveCredential(event: NormalizedSecurityEvent): Promise<DetectionIdentifierValue[]>;
}

export interface AllocationRequest {
  providerCode: string;
}

export interface ProviderDeploymentRef {
  providerCode: string;
  deploymentId: string;
  externalId: string;
}

export interface ProviderAccountAllocator {
  readonly providerCode: string;
  allocate(input: AllocationRequest): Promise<ProviderDeploymentRef>;
}
