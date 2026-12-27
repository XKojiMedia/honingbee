import { z } from "zod";

/**
 * Explicit lifecycle operations supported by a credential provider.
 * Capabilities are declared per adapter so callers can check support (for
 * example, a provider may support revocation but not rotation) instead of
 * assuming every provider implements every operation.
 */
export const providerCapabilitiesSchema = z.object({
  create: z.boolean(),
  revoke: z.boolean(),
  rotate: z.boolean(),
  delete: z.boolean(),
  getStatus: z.boolean(),
});

export type ProviderCapabilities = z.infer<typeof providerCapabilitiesSchema>;

/**
 * Provider account context passed to credential adapters.
 * For AWS this identifies the platform-owned account; metadata may carry
 * account-specific configuration such as region and roleArn.
 */
export const providerAccountContextSchema = z.object({
  providerCode: z.string().min(1),
  externalId: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()),
});

export type ProviderAccountContext = z.infer<typeof providerAccountContextSchema>;

/**
 * Input for provisioning a new credential for a honeytoken.
 * The credential ID is supplied by the platform and can be used to derive a
 * deterministic provider resource name; organization and honeytoken IDs give
 * the provider workflow its ownership and grouping context, and account
 * tells the adapter which provider environment to provision into.
 */
export const createCredentialInputSchema = z.object({
  organizationId: z.string().min(1),
  honeytokenId: z.string().min(1),
  credentialId: z.string().min(1),
  credentialType: z.string().min(1),
  account: providerAccountContextSchema,
});

export type CreateCredentialInput = z.infer<typeof createCredentialInputSchema>;

/**
 * Secret material produced by a provider, such as an AWS secret access key.
 * These values belong in encrypted credential_components, never in plain-text
 * lookup tables or logs.
 */
export const credentialComponentValueSchema = z.object({
  type: z.string().min(1),
  value: z.string().min(1),
});

export type CredentialComponentValue = z.infer<typeof credentialComponentValueSchema>;

/**
 * Non-secret identifier used to recognize credential usage, such as an AWS
 * access key ID. Detection identifiers are stored in plain text and indexed by
 * provider account so incoming provider events can be resolved to a
 * credential.
 */
export const detectionIdentifierValueSchema = z.object({
  type: z.string().min(1),
  value: z.string().min(1),
});

export type DetectionIdentifierValue = z.infer<typeof detectionIdentifierValueSchema>;

/**
 * Provider-side reference to an existing credential, used for lifecycle
 * operations after provisioning. For AWS, providerResourceId is the IAM user
 * name and metadata carries the current access key ID.
 */
export const providerCredentialRefSchema = z.object({
  providerResourceId: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()),
  account: providerAccountContextSchema,
});

export type ProviderCredentialRef = z.infer<typeof providerCredentialRefSchema>;

/**
 * Result of creating or rotating a credential with a provider.
 * Secrets and detection identifiers are returned separately so the platform
 * encrypts only the secret material and indexes only the public identifiers.
 */
export const provisionedCredentialSchema = z.object({
  providerResourceId: z.string().min(1),
  secrets: z.array(credentialComponentValueSchema),
  detectionIdentifiers: z.array(detectionIdentifierValueSchema),
  metadata: z.record(z.string(), z.unknown()),
});

export type ProvisionedCredential = z.infer<typeof provisionedCredentialSchema>;

/**
 * Lifecycle state reported by a provider for a provider-side credential.
 */
export const providerCredentialStatusSchema = z.enum([
  "active",
  "revoked",
  "deleted",
  "missing",
  "unknown",
]);

export type ProviderCredentialStatus = z.infer<typeof providerCredentialStatusSchema>;

export interface ProviderOperationOptions {
  signal?: AbortSignal;
}

/**
 * Adapter responsible for creating and managing credentials with one provider
 * and credential type. Implementations must honour their declared capabilities
 * and return secrets separately from detection identifiers.
 */
export interface CredentialProvider {
  readonly providerCode: string;
  readonly credentialType: string;
  readonly capabilities: ProviderCapabilities;

  create(input: CreateCredentialInput): Promise<ProvisionedCredential>;
  revoke(ref: ProviderCredentialRef): Promise<void>;
  rotate(ref: ProviderCredentialRef): Promise<ProvisionedCredential>;
  delete(ref: ProviderCredentialRef, options?: ProviderOperationOptions): Promise<void>;
  getStatus(
    ref: ProviderCredentialRef,
    options?: ProviderOperationOptions,
  ): Promise<ProviderCredentialStatus>;
}

/**
 * Provider event normalized into the platform's common shape.
 * eventData carries useful provider context (for example request parameters
 * after redaction), while rawEvent optionally retains the original payload for
 * troubleshooting under a shorter retention policy.
 */
export const normalizedSecurityEventSchema = z.object({
  providerCode: z.string().min(1),
  providerAccountExternalId: z.string().min(1),
  providerEventId: z.string().min(1),
  eventType: z.string().min(1),
  service: z.string().nullable(),
  operation: z.string().nullable(),
  sourceIp: z.string().nullable(),
  userAgent: z.string().nullable(),
  region: z.string().nullable(),
  occurredAt: z.date(),
  outcome: z.enum(["success", "failure", "unknown"]).nullable(),
  eventData: z.record(z.string(), z.unknown()),
  rawEvent: z.unknown(),
});

export type NormalizedSecurityEvent = z.infer<typeof normalizedSecurityEventSchema>;

/**
 * Adapter responsible for turning raw provider events into normalized security
 * events and extracting the detection identifiers used to resolve them to a
 * credential.
 */
export interface DetectionProvider {
  readonly providerCode: string;

  normalizeEvent(event: unknown): Promise<NormalizedSecurityEvent[]>;
  resolveCredential(event: NormalizedSecurityEvent): Promise<DetectionIdentifierValue[]>;
}

/**
 * Request for a provider account (for example, an AWS account) to host a
 * new credential.
 */
export const allocationRequestSchema = z.object({
  providerCode: z.string().min(1),
});

export type AllocationRequest = z.infer<typeof allocationRequestSchema>;

/**
 * Reference to the platform-owned provider account selected for a
 * credential.
 */
export const providerAccountRefSchema = z.object({
  providerCode: z.string().min(1),
  accountId: z.string().min(1),
  externalId: z.string().min(1),
});

export type ProviderAccountRef = z.infer<typeof providerAccountRefSchema>;

/**
 * Adapter that selects a provider account with available capacity.
 * Provider accounts are platform-owned resources, not customer infrastructure.
 */
export interface ProviderAccountAllocator {
  readonly providerCode: string;
  allocate(input: AllocationRequest): Promise<ProviderAccountRef>;
  releaseReservation(accountId: string): Promise<void>;
}
