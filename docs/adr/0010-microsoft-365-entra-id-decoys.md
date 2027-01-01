# ADR 0010: Microsoft 365 / Entra ID decoy keys

**Status:** Proposed (planning; not implemented)
**Date:** 2027-01-01

## Context

Most Dutch SMEs are Microsoft shops, so AWS decoy keys only cover part of the tools they use. The next non-AWS provider should reuse the existing provider, ingestion, notification, investigation, retention, and audit primitives instead of adding a parallel detection system.

The AWS design works because decoy IAM users live in dedicated platform-owned AWS accounts outside customer environments. They have no permissions, so observed activity is suspicious precisely because the credential should not be used. A Microsoft provider should preserve that isolation rather than asking every customer for tenant-wide admin access upfront.

There are three plausible Microsoft decoy surfaces:

| Option | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **Platform-owned Entra ID tenant with decoy app registrations (recommended v1)** | Honingbee creates app registrations with client secrets in a dedicated platform Entra tenant. Customers plant the tenant ID, client ID, and client secret in config, CI, or `.env` files. | Matches AWS account isolation; no customer tenant consent; app has no permissions or data; easy rotation; same lifecycle as AWS keys. | Detection depends on Entra sign-in/token-attempt logs being available for the platform tenant; requires Entra licensing/API access and a log poller or export. |
| **Customer-tenant integration** | Customer consents to a Honingbee app; Honingbee creates decoy users/apps inside the customer tenant and reads customer audit/sign-in logs. | More realistic placement inside company tenant; can later cover SharePoint/OneDrive canaries. | Admin consent and Graph permissions; per-customer tenant onboarding; log export/subscription setup; higher support and security review burden; should be Business/Partner scope. |
| **Microsoft 365 document/file canaries** | Plant canary files or links in SharePoint/OneDrive and detect access through Unified Audit Log. | Catches document access rather than credential use. | Needs Microsoft 365 licensing, audit log access, and customer tenant integration; different data model and trigger semantics; later phase. |

## Decision

Build the first Microsoft provider as a **platform-owned Microsoft Entra ID tenant with decoy app registration client secrets**, using the same "platform-owned provider account + decoy credential" model as AWS.

- Provider code: `entra` (display name `Microsoft Entra ID`).
- Credential type: `entra_client_secret`.
- Detection identifier: `entra_app_id` (the app registration client/app ID; verify in the technical spike whether logs also expose a credential key ID worth indexing).
- Secret component: `entra_client_secret`.
- Non-secret fields shown to the customer alongside the secret: tenant ID and client ID. The client secret is encrypted in `credential_components` and revealed only through the existing explicit create/rotate/reveal paths.
- The platform Entra tenant is isolated from Honingbee's corporate tenant and contains no customer mailboxes, files, or permissions. Decoy app registrations request **no** API permissions and have no redirect URIs.

Do not start with customer-tenant consent, SharePoint/OneDrive canaries, or customer mailboxes. Revisit those after the platform-tenant provider is validated with design partners.

## Provider and credential lifecycle

- **Provider account:** `provider_accounts.external_id` is the platform tenant ID. Admins register one platform Entra tenant with a capacity limit; the existing account allocator handles capacity exactly like AWS.
- **Provisioning identity:** a dedicated platform Entra app registration with app-only Graph permission to create/manage app registrations (prefer the narrowest possible permission, e.g. `Application.ReadWrite.OwnedBy`; use `Application.ReadWrite.All` only if required). Credentials live only in server env secrets, similar to AWS platform credentials.
- **One app registration per credential generation:** create a dedicated app registration and client secret for each credential. Rotating creates a new app registration/secret and deletes the old one after the new credential is persisted. This keeps `appId -> credential` one-to-one even if sign-in logs do not include a secret/key ID, and mirrors AWS replacing the access key ID.
- **Names:** use realistic innocuous app names (for example `reporting-sync-…` or `invoice-helper-…`) rather than `decoy`/`honeypot` labels; record placement in Honingbee. Keep a deterministic internal object ID in `provider_resource_id`.
- **Capabilities:** create, revoke (remove client secret), rotate (new app + secret), delete (delete app registration/service principal), get status. Secret lifetime should be bounded (Entra limits client secrets to at most two years); add expiry visibility and rotation reminders later.
- **Provisioning package:** new `packages/providers/entra` with a Graph client resolver and fake client for tests, mirroring `packages/providers/aws`. Resolve the Graph client per provider account so tests can inject a fake and production can use platform secrets or workload identity.

## Detection and log ingestion

### Source of truth

Detection needs sign-in/token attempts made with the decoy app's client secret. The technical spike must confirm:

1. Which Entra log stream records a client-credential token attempt for an app registration (interactive/non-interactive sign-in logs, service-principal sign-in logs, or diagnostic log categories).
2. Required Entra ID licensing for API access (Entra ID P1/P2 may be required for sign-in logs/Graph endpoints) and data retention/latency.
3. Which fields are present on a failed attempt: `appId`, `servicePrincipalId`, error code/failure reason, client credential type/key ID, IP, user agent, correlation/request ID.

If the platform tenant cannot expose the required log stream at acceptable cost, fall back to the next spike option (for example diagnostic settings to an Event Hub/Log Analytics workspace) before building customer-tenant integration.

### Recommended v1 ingestion

- **Worker poller:** add a scheduled Microsoft Graph poller alongside the existing CloudTrail worker. It uses an app-only token for the platform tenant, fetches new sign-in logs for managed app IDs since a durable cursor, and feeds normalized events through `EventIngestionService.ingestRaw("entra", ...)`.
- **Cursor/checkpoint:** store the poll watermark in Postgres (new small table or a dedicated sync-state table, keyed by provider account) so restarts do not duplicate or skip logs. `(provider_account_id, provider_event_id)` already deduplicates redelivery.
- **Optional fast path later:** diagnostic settings → Azure Event Hub with a worker consumer for lower latency. Keep the poller as the fallback, similar to EventBridge + S3 for AWS; avoid a public unauthenticated ingest endpoint.
- **Normalization:**
  - `providerCode: "entra"`, `providerAccountExternalId: <tenant id>`.
  - `providerEventId`: Entra log record ID.
  - `eventType: "entra_sign_in"` (or the specific service-principal sign-in type confirmed by the spike).
  - `service: "entra"` (add a proper UI label mapping; do not expose internal IDs).
  - `operation`: plain action label such as `client_credential_sign_in` / `sign_in`.
  - `sourceIp`: Entra IP address; `userAgent`; `region`: coarse country/region if present, else null.
  - `occurredAt`: Entra `createdDateTime`; reject/ignore malformed or stale records outside a bounded ingestion window.
  - `outcome`: `status.errorCode === 0 ? "success" : "failure"`. Failed attempts (for example invalid client secret) are still detections; outcome is display context only and must not change investigation severity/confidence.
  - `eventData` allowlist only: app ID, client credential type, resource display name, sanitized error code/failure reason, conditional-access status, correlation/request ID. Never store tokens, authorization headers, user principal names/emails, full raw payloads, or unnecessary geo/PII fields. Follow the existing redaction pattern and keep `rawEvent` null.
- **Credential resolution:** `resolveCredential` extracts the app ID (and key ID if validated) and returns the `entra_app_id` detection identifier.

## Product, UI, and plan gating

- **Credential UI:** generalize the AWS-specific credential creation/reveal dialogs:
  - Provider/credential selection on provisioning (default AWS when it is the only configured provider; explicit selection once multiple providers exist).
  - Render secret components dynamically: AWS shows access key ID + secret access key; Entra shows tenant ID, client ID, and client secret with appropriate labels/copy.
  - Add placement snippets for common Entra placements (`appsettings.json`, `.env`, GitHub Actions/CI secret, local dev config) using realistic variable names and a warning not to label files as decoys.
  - Update `activity`, `decoys`, `investigations`, and agent-prompt copy so "AWS key" is not hardcoded for all providers.
- **Provider account admin:** extend the admin page to register/validate an Entra platform tenant (external ID, capacity, optional metadata) alongside AWS accounts. Keep these platform credentials server-side only.
- **Plan gating:** product-direction lists Microsoft 365 / Entra ID in the Business tier (and AWS-only on Free/Essential). Before shipping, either:
  - add a Business plan with the provider feature flag and billing/admin UI, or
  - explicitly approve a temporary Essential/Business flag while Business packaging is not built.
  Enforce provider entitlement server-side, not only in the UI.
- **Existing features:** investigation grouping, notifications, retention, audit logging, activity pagination/detail, and plan limits should work unchanged once normalized events are ingested. Update service label and provider display helpers.

## Security and isolation requirements

- Platform Entra tenant is dedicated to decoys and contains no customer data, users, mailboxes, or production workloads.
- Decoy app registrations have no API permissions, no redirect URIs, and no credentials beyond the planted client secret.
- Provisioning and log-reading identities use separate least-privilege app registrations where practical; secrets stay in deployment secrets, never in logs, API responses, audit metadata, or Terraform state.
- Validate Graph responses, bound retries/timeouts, and sanitize provider errors to identifiers (never raw Graph error bodies or tokens).
- Preserve tenant scoping, generic `404` for cross-tenant event lookups, member read-only / owner-admin manage permissions, and audit logging for credential lifecycle operations.
- Ensure tenant/log data in normalized events cannot expose customer PII; keep the allowlist narrow and review with Security check before implementation.

## Phased delivery plan

1. **Spike (1–2 days):** create a test Entra tenant and app registration; confirm licensing, Graph log endpoints/categories, failed client-secret fields, key/credential IDs, latency, rate limits, and cost; document the validated log source.
2. **Provider core:** migration for provider row and sync state; `packages/providers/entra` credential + detection adapters with fake Graph client; env config; unit tests for create/rotate/revoke/delete/status, normalization, redaction, and identifier resolution.
3. **Ingestion:** Graph poller with durable cursor, timeout/backoff, bounded window, deduplication, and test fixtures for successful/failed/unknown credentials. Add API ingestion tests covering investigations/notifications and tenant isolation.
4. **UX and gating:** credential provider selection/reveal/snippets, admin tenant registration, plan entitlement enforcement, EN/NL copy, activity service labels, agent guide updates, and Playwright smoke with mocked/seed data.
5. **Later:** Event Hub fast path if latency matters; customer-tenant integration and SharePoint/OneDrive document canaries as a separate Business/Partner design.

## Test plan

- Fake Graph client tests for credential lifecycle and failure cleanup (no orphaned app registrations).
- Detection provider tests with realistic Entra sign-in fixtures: failed wrong secret, wrong app ID, successful token with decoy app, redaction/allowlist checks, no tokens/UPNs/raw payload in stored events.
- Poller tests: cursor advances only after commit, duplicate log IDs are no-ops, transient Graph failures retry without skipping, bounded window ignores stale events.
- Ingestion/investigation tests: one active case per Entra credential, notifications link `investigation_id`, outcome does not affect severity/confidence, cross-tenant detail returns 404, retention cleanup applies.
- UI tests: provider-specific credential reveal/copy, plan upgrade gate, activity detail/pagination for Entra events.
- Security review before implementation; no live tenant credentials in tests or CI.

## Open questions

- Which Entra license and Graph API/log category gives reliable client-credential attempt logs for a platform-owned tenant, and at what cost/latency?
- Do logs expose credential key ID / secret ID so multiple secret generations could share one app registration, or should each generation stay a separate app registration?
- Which plan/tier gates Microsoft providers at launch, and do we implement the Business plan before or with this provider?
- Which placement snippets and realistic app names are most convincing without crossing into deceptive customer-owned artifacts?
- Is platform-tenant isolation enough for initial customer validation, or do design partners require customer-tenant sign-in logs from day one?
