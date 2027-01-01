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

AWS decoys remain the universal baseline even for organizations that do not use AWS: attackers harvesting credentials from repos, CI, `.env` files, and laptops generally extract AWS keys regardless of the victim's primary cloud, and a planted key does not depend on the customer having an AWS account. The Microsoft provider is an additional coverage/realism surface for Microsoft-heavy targets (especially against a targeted attacker who recognizes a Microsoft-only profile and skips `.aws` files), not a replacement for AWS decoys. Placement realism still matters for both: prefer project-appropriate `.env`/CI/secret contexts over an isolated `.aws` profile in an obviously non-AWS company.

## Provider and credential lifecycle

- **Provider account:** `provider_accounts.external_id` is the platform tenant ID. Admins register one platform Entra tenant with a capacity limit; the existing account allocator handles capacity exactly like AWS.
- **Provisioning/log-reader identity:** dedicated platform Entra app registrations with app-only Graph permissions (provisioning: prefer the narrowest possible permission, e.g. `Application.ReadWrite.OwnedBy`, use `Application.ReadWrite.All` only if required; log reader: `AuditLog.Read.All`). Prefer **certificate credentials** (self-signed or internal CA, public certificate uploaded to the app registration, private key in deployment secrets/secret store) or workload identity federation where supported over long-lived client secrets. Keep separate provisioning and log-reading identities so a log-reader compromise cannot create apps and vice versa; add certificate expiry monitoring and rotation. Certificates themselves have no extra Entra license cost.
- **One decoy app registration per credential generation:** create a dedicated app registration and **client secret** for each decoy credential. Rotating creates a new app registration/secret and deletes the old one after the new credential is persisted. This keeps `appId -> credential` one-to-one even if sign-in logs do not include a secret/key ID, and mirrors AWS replacing the access key ID. Certificate-based decoy credentials (`.pfx`/`.pem` placed by customers) are a possible later credential type but are less common in `.env`/CI secrets, require more placement complexity, and should wait until the client-secret path is validated.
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

### Terraform / infrastructure as code

The existing `infra/terraform` directory covers AWS and Stripe only; there is no Azure/Entra stack yet. When implementing, add an `entra-platform` stack (and include its README/setup notes) using the `azuread` and `azurerm` providers for the static platform resources:

- provisioning and log-reader app registrations with least-privilege Graph application permissions and admin consent (verify provider support/consent flow in the spike); upload only public certificate credentials via `azuread_application_certificate`/equivalent and keep private keys out of tfvars/state, or use federated credentials/OIDC where supported;
- Azure Storage account/container/lifecycle policy for diagnostic log archive (or Event Hub namespace/authorization rules if the streaming path is chosen);
- Entra diagnostic settings export for the required sign-in categories (verify Terraform provider coverage; if unsupported, document the portal/CLI prerequisite);
- RBAC assignment for the log-reader worker identity to read the archive/storage or Event Hub;
- outputs for tenant ID, client IDs, storage/Event Hub identifiers, and registration metadata for `provider_accounts`.

Do **not** manage per-decoy app registrations or their client secrets in Terraform — those are dynamic runtime resources owned by the Entra credential service, just as honeytoken IAM users/access keys are not Terraform-managed. Keep platform client secrets out of tfvars/committed files and prefer manual/secret-store injection (as with the AWS platform access key and Stripe runtime key); if a Terraform-managed secret is unavoidable, accept and document that it is stored in Terraform state.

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

## Costs, licensing, and quotas (to validate in the spike)

### Licensing and platform cost

- **Dedicated platform Entra tenant:** creating a new workforce tenant requires a paid Azure subscription/pay-as-you-go account (free/trial accounts cannot create additional tenants). The tenant itself has no base fee; the Free tier is included with Azure/Microsoft 365.
- **Two viable ingestion paths with different licensing costs:**
  - **Graph API path:** Free tenants show sign-in logs in the admin center (7-day retention), but Microsoft Graph reporting APIs to download sign-in logs require an Entra ID P1 or P2 license in the tenant (documented `Needs premium license` error). P1 gives 30-day sign-in log retention and lists around US$6/user/month; budget at least one P1 seat and confirm in the spike whether one seat satisfies app-only Graph reads. P2/Identity Protection is not needed for v1. If the Honingbee operator already has Microsoft 365 Business Premium/E3 seats, P1 is included, but the decoy tenant should remain separate from the corporate tenant.
  - **Diagnostic settings archive/stream path:** Entra diagnostic settings can archive sign-in logs to an Azure Storage account (or stream to Event Hub/Log Analytics); Microsoft documents sign-in logs as available on Entra ID Free and the diagnostic-settings prerequisites do not list P1/P2. This may allow a near-free setup (Free tenant + Azure Storage archive + existing worker polling blobs, with storage/lifecycle costs of roughly cents/GB/month). The spike must verify that service-principal sign-in logs (including failed client-secret attempts) can be configured/exported on a Free tenant; Event Hub adds a namespace/throughput-unit charge (roughly US$20/month+ for one Standard TU before event charges), while Log Analytics/Sentinel is materially more expensive.
- **No per-decoy or per-customer license:** app registrations and client secrets are included in the Entra tenant; customers do not need Microsoft 365 licenses or admin consent for this platform-tenant design.
- **Runtime compute:** polling Graph or Azure Storage adds no new compute if it runs in the existing worker; costs are negligible network/compute on the current VPS. Graph API calls themselves have no per-call fee (subject to throttling).
- **Optional custom domain:** not required; default `<name>.onmicrosoft.com` is free. A custom domain for realism is ~€10/year plus DNS.

Expected v1 platform run-rate: roughly **€0–1/month** for the Free-tenant + Azure Storage archive path if the spike confirms it; roughly **€6–10/month** for one Entra P1 seat + Graph polling; add ~**€20–30/month+** only if Event Hub streaming is required.

### Entra tenant and API limits

- **Directory object quota:** new tenants have a temporary quota of **600 directory objects for the first 2 days**; after that the default is **50,000 objects without a verified domain** or **300,000 objects with a verified domain**. Users, groups, applications, service principals, and soft-deleted objects all count (deleted objects that are no longer restorable count at one-quarter for 30 days). A decoy app registration normally creates an application object plus a service principal, so budget ~2 objects per decoy plus headroom for provisioning/log-reader apps and deletions: the raw ceiling is roughly 25,000 decoys on a 50k tenant and 150,000 on a 300k verified-domain tenant, but set provider-account `capacityLimit` well below that (for example 5,000 per unverified tenant or 25,000–50,000 with a verified domain) and monitor directory object usage.
- **Non-admin user creation cap:** a non-admin user can create at most 250 Entra resources; Microsoft documents a custom role to remove the app-registration cap. Verify whether the app-only provisioning identity is subject to this cap; otherwise use the least-privilege application-management role/compatible permission and separate log-reader app.
- **Tenant/user quotas:** a user can belong to at most 500 tenants and create at most 200 tenants; a tenant can have at most 300 license-based subscriptions and 5,000 managed domains. These matter only if we shard across many platform tenants.
- **App/secret limits:** one app registration per credential generation; app owner max 100; client secret lifetime is capped by Entra (plan for ≤2 years and rotation). Deleted apps stay soft-deleted/restorable for 30 days and count toward quota.
- **Graph throttling for identity/access reports:** **5 requests per 10 seconds per app per tenant** (and 122 requests/10s per app across all tenants), with dynamic 429s possible under load; sign-in list pages max 1,000 records. A single platform tenant/polling app shares that 5-per-10s bucket, which is ample at 1–2 minute polling with filtered time windows, but high-volume cases may need backoff, multiple platform tenants, or the Event Hub/Storage route.
- **Log retention:** sign-in logs are available for **7 days on Free** and **30 days on P1/P2**; Graph only returns events still inside that window. The worker must poll continuously with a durable cursor/checkpoint and alert on lag; an outage longer than retention loses events unless archived.
- **Service-principal log availability:** Entra documents service-principal sign-ins (client-secret OAuth flows) as a sign-in log type, but the Graph v1.0 `signIn` resource documentation lists interactive/federated sign-ins while service-principal filtering is shown on the beta endpoint (`signInEventTypes/any(t: t eq 'servicePrincipal')`). The spike must confirm which endpoint/log category returns failed client-secret attempts and whether beta or diagnostic archive is required before committing to the poller design.

## Open questions

- Which Entra license and Graph API/log category gives reliable client-credential attempt logs for a platform-owned tenant, and at what cost/latency?
- Do logs expose credential key ID / secret ID so multiple secret generations could share one app registration, or should each generation stay a separate app registration?
- Which plan/tier gates Microsoft providers at launch, and do we implement the Business plan before or with this provider?
- Which placement snippets and realistic app names are most convincing without crossing into deceptive customer-owned artifacts?
- Is platform-tenant isolation enough for initial customer validation, or do design partners require customer-tenant sign-in logs from day one?
