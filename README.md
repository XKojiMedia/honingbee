# Honingbee

Honeytoken management platform — provider-agnostic core, AWS-first. Product direction and roadmap (including the SME security baseline checklist and endpoint security guidebook) are in [`docs/product-direction.md`](docs/product-direction.md).

Implemented:

- pnpm/TypeScript monorepo with a modular monolith and Fastify API entry point.
- PostgreSQL schema managed by Kysely migrations (SQL schema as source of truth).
- Better Auth with the organization plugin, custom application roles and permissions, and invitation flow.
- Tenant authorization enforced in the service layer, scoped by Better Auth organization ID.
- Honeytoken CRUD metadata and placement information.
- Provider interfaces, provider registry, and an AWS IAM access-key credential adapter with mock-based tests.
- Platform-admin registry for AWS provider accounts and capacity.
- Phase 2 credential provisioning: AES-256-GCM encryption with versioned keys and record-bound AAD, transactional account capacity allocation/distribution, credential create/list/reveal/revoke/rotate, failure cleanup/capacity release, and audit logging. AWS IAM clients are resolved per provider account (optional role assumption via provider account metadata).
- Browser UI (`apps/web`, React + Vite + Tailwind/shadcn + Better Auth UI): Better Auth UI auth screens (sign in/up, account/security settings, organization switcher, members/invitations), plus custom honeytokens with placement metadata, realistic placement/name suggestions and one-time copyable placement snippets, credential provisioning/reveal/rotate/revoke with confirmation dialogs, filterable/auto-refreshing paginated detection events with a safe event detail dialog, and platform-admin provider account management. Deployed as a separate frontend app; the API enables CORS/trusted origins for configured `WEB_ORIGINS`.
- Phase 3 detection pipeline: Terraform-managed per-honeytoken-account multi-region CloudTrail trails delivering logs to a central platform-account S3 bucket; `apps/worker` uses **BullMQ + Redis** (self-hosted) to run a scheduled CloudTrail S3 poller, downloads new `.json.gz` logs, normalizes/redacts events, and persists them with idempotent `(provider_account_id, provider_event_id)` deduplication and credential/detection-identifier resolution. A hybrid EventBridge API destination fast path (rule/API destination in `us-east-1` per honeytoken account → authenticated `POST /api/ingest/aws/cloudtrail`) gives seconds-level delivery for global/`us-east-1` calls while the S3 poller remains the all-region fallback and audit path (see [`docs/adr/0009-hybrid-eventbridge-ingestion.md`](docs/adr/0009-hybrid-eventbridge-ingestion.md)).
- Security checklist: organization-scoped, self-assessed baseline checklist (10 sections, 49 items) with statuses, notes/evidence, owner/admin management, read-only member access, audit logging, English/Dutch UI, and print stylesheet. An optional organization profile (sector, size, tools, IT support, concerns, Cbw status) drives deterministic suggested-focus priorities without hiding items. The static template and per-item NCSC/Cbw/CIS Controls v8.1 references live in `packages/core/src/checklist/template.ts`, profile rules in `packages/core/src/checklist/profile.ts`; responses live in `security_checklist_items` and `organization_security_profiles`. Validation and limitations are documented in [`docs/checklist-validation.md`](docs/checklist-validation.md).
- Plans and limits foundation: static Free/Essential catalog in `packages/core/src/billing/plans.ts` (Free has 3 decoys, 1 chat notification channel, 7-day activity history and no CSV export, email alerts, or investigations; Essential has 10 decoys, 3 channels including email alerts, 90-day history, CSV activity export, and investigations), `organization_plans` table with billing-provider fields for later, tenant `GET /api/plan`, platform-admin organization/plan endpoints and admin panel, audit-logged plan assignment, and enforced decoy/channel/feature limits. Feature checks are enforced server-side on the current plan; no special downgrade migration or cleanup is applied yet, and hidden investigation cases remain subject to the effective plan's retention window. The worker runs scheduled retention cleanup (hourly by default): `events` and `notifications` are deleted using each organization's effective plan retention (Free 7 days, Essential 90 days), `investigations` follow the same plan retention, `audit_logs` after 365 days (including platform-level audit history), and `billing_webhook_events` after 30 days (all configurable via worker env). Deleting expired events also removes linked investigation-event rows via cascade and nulls notification event links.
- Investigations: decoy-key activity auto-groups per credential into organization-scoped cases (`investigations`/`investigation_events`) with deterministic severity/confidence, linked event timeline, status workflow, classification/notes, owner/admin updates, member read-only access, audit logging, notification `investigation_id` linking, and retention cleanup. Investigations are an Essential feature (`plan.features.investigations`); Free organizations see an upgrade gate and cannot create or read cases. Event ingestion locks the credential row and a partial unique index prevents duplicate active cases; see [`docs/adr/0007-investigations-phase.md`](docs/adr/0007-investigations-phase.md).
- Stripe billing foundation (`STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`, optional): paid prices are resolved dynamically from Stripe by lookup keys (`honingbee_essential_monthly` / `honingbee_essential_yearly`) and validated against product/price metadata (`honingbee_plan_code=essential`). Owner/admin endpoints `POST /api/billing/checkout` (monthly/yearly Checkout Session), `POST /api/billing/portal` (Billing Portal Session) and signed, idempotent `POST /api/billing/webhook` (subscription lifecycle → `organization_plans`, audit `organization_plan.updated`), with Stripe test/live products/prices/webhook managed by Terraform in `infra/terraform/stacks/stripe-billing`. The workspace **Plan** tab shows current plan/usage, upgrade to Essential or manage billing, and the Activity view supports CSV export on Essential (`GET /api/events/export`, formula-safe CSV); platform admin plan assignment remains available.
- Platform admin operational event sink: optional Discord webhook notifications when a user signs up, a decoy is created, an AWS key is generated, a decoy key is used, or a Stripe billing webhook event cannot be applied (best-effort, non-blocking; see [`docs/adr/0008-platform-admin-event-sink.md`](docs/adr/0008-platform-admin-event-sink.md)).
- Agent-friendly public content (Phase 4A): public `/agents` page linked from the footer, `/llms.txt` (also linked as a markdown alternate in `index.html`), `/llms-full.txt`, clean markdown guides under `/guides/` (product overview, security checklist EN/NL, endpoint security guidebook, incident guidance), prompt pack `/prompts.md`, and versioned Agent Skills under `/skills/` (`honingbee-setup`, `sme-security-baseline`, `endpoint-security-guidebook`, `incident-helper`). Generated public files are gitignored and built by `pnpm agent:content:generate` before `dev:web`/`build:web`, e2e and the web image; tests check links, skill versions and disclosure. In-app Checklist and Activity tabs include **Copy AI prompt** handoff actions. See [`docs/agent-content.md`](docs/agent-content.md).

Not yet implemented: manually opening an investigation from Activity. Localization (English + Dutch, [`docs/adr/0005-localization-and-dutch-translation.md`](docs/adr/0005-localization-and-dutch-translation.md)), Slack, Discord and Resend-backed email notification providers, Resend-backed organization invitation emails ([`docs/adr/0006-notification-providers.md`](docs/adr/0006-notification-providers.md)), and the investigations workflow ([`docs/adr/0007-investigations-phase.md`](docs/adr/0007-investigations-phase.md)) are implemented. Free organizations can have at most 3 decoys, one chat notification channel, and no CSV export, email alerts, or investigations; Essential allows 10 decoys, 3 channels including email alerts, CSV export, and investigations. The UI improvement phase and Better Auth UI adoption are recorded in [`docs/adr/0003-ui-improvement-better-auth-ui.md`](docs/adr/0003-ui-improvement-better-auth-ui.md). The S3-polling vs EventBridge API-destination decision and revisit triggers are in [`docs/adr/0004-detection-delivery-s3-polling.md`](docs/adr/0004-detection-delivery-s3-polling.md). Security disclosure rules for UI/API responses are in [`docs/security-guidelines.md`](docs/security-guidelines.md), and the IAM/security best-practice checklist agents and contributors evaluate changes against is in [`docs/security-best-practices.md`](docs/security-best-practices.md).

## Domain model and provider flow

| Concept | Meaning | Stored as |
|---|---|---|
| **Honeytoken** | Customer-facing deceptive asset. It has a name, placement metadata and tags, and belongs to one organization. It is independent of any provider. | `honeytokens` |
| **Credential** | One provider-backed credential generation for a honeytoken. A honeytoken has at most one active credential generation at a time; rotation creates a new generation and revokes the previous one while older generations remain linked to historical events. | `credentials` |
| **Credential component** | Secret material issued by a provider, such as an AWS secret access key. Only encrypted values are stored; access keys IDs and other public lookup values do not belong here. | `credential_components` (`ciphertext`, `nonce`, `key_version`, AAD context) |
| **Detection identifier** | Non-secret value used to recognize credential usage, such as an AWS access key ID. Scoped to the provider account and credential so incoming provider events can be resolved unambiguously. | `detection_identifiers` (`provider_account_id`, `identifier_type`, `identifier_value`) |
| **Provider** | Adapter/implementation for a provider code, such as `aws`. A `CredentialProvider` manages credential lifecycles; a `DetectionProvider` normalizes events and resolves identifiers; a `ProviderAccountAllocator` selects a provider account with capacity. Capabilities are declared explicitly per adapter. | `providers` |
| **Provider account** | Provider-specific environment owned by the platform, such as an AWS account. It hosts credentials and carries a capacity limit and allocation count. Customers do not supply their own provider accounts. | `provider_accounts` |
| **Security event** | Normalized activity associated with a honeytoken credential, with source IP, operation, outcome, region, useful context and optional short-lived raw payload. | `events` |

**Terminology note:** "provider account" (`provider_accounts`) means the platform-owned provider environment that hosts the credential — for AWS, a honeytoken AWS account. Where the customer manually plants a honeytoken (Git repo, CI/CD environment, config file, etc.) is separate **placement metadata** stored on the honeytoken (`honeytokens.placement_type`, `placement_description`); the platform never injects or tracks the planted copy.

**Provisioning flow:** customer creates a honeytoken → platform allocates capacity in a provider account and creates a credential record → `CredentialProvider.create()` issues provider resources → returned **secrets** are encrypted into `credential_components` and returned **detection identifiers** go into `detection_identifiers` → credential becomes `active`. On failure, the provider adapter cleans up IAM resources, the credential is marked `failed`, and capacity is released. Revoking/deleting a credential deletes its access key and IAM user and releases the capacity slot; rotation creates a new credential generation on the same IAM user and revokes the previous generation while keeping its detection identifiers for historical event resolution.

**Detection flow (Phase 3):** provider event reaches the ingestion queue → `DetectionProvider.normalizeEvent()` produces normalized events → the provider account is identified (for AWS, the account ID) and the access key ID detection identifier resolves the credential and honeytoken → event is stored against the organization → deterministic rules may open an investigation and trigger notifications.

Provider-facing data shapes live in `packages/core/src/providers/types.ts` as Zod schemas with inferred TypeScript types, so the same definitions can validate adapter outputs and future worker/event boundaries. Behavioral contracts such as `CredentialProvider` remain TypeScript interfaces.

## Local setup

Requirements: Node.js >= 22.9, pnpm 12, PostgreSQL (Docker Compose is provided).

```bash
cp .env.example .env
# Fill BETTER_AUTH_SECRET and CREDENTIAL_ENCRYPTION_KEY_V1 with independent:
#   openssl rand -base64 32
docker compose up -d postgres
pnpm install

# Better Auth owns its own tables; apply them before application migrations.
pnpm db:auth:migrate
pnpm db:migrate

# API on http://localhost:3000
pnpm dev
# Web UI on http://localhost:5173 (proxies/calls VITE_API_URL, default http://localhost:3000)
cp apps/web/.env.example apps/web/.env
pnpm dev:web
```

The API starts on `http://localhost:3000`. Health check: `GET /health`. For local browser auth, `.env` defaults `WEB_ORIGINS=http://localhost:5173`, which also feeds Better Auth `trustedOrigins`.

## Authentication and organizations

Auth routes are served under `/api/auth/*` by Better Auth:

- Sign in: Google OAuth via Better Auth (`socialProviders.google`); configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, with the Google OAuth redirect URI set to `<BETTER_AUTH_URL>/api/auth/callback/google`. Email/password is disabled by default (`AUTH_EMAIL_PASSWORD_ENABLED=false`); test/local environments may opt in to the legacy `POST /api/auth/sign-up/email` / `POST /api/auth/sign-in/email` endpoints.
- Create organization: `POST /api/auth/organization/create` with `{ "name", "slug" }`.
- Invite member: `POST /api/auth/organization/invite-member` with `{ "organizationId", "email", "role" }`.
- Accept invitation: `POST /api/auth/organization/accept-invitation` with `{ "invitationId" }`.
- Select active organization: `POST /api/auth/organization/set-active` with `{ "organizationId" }`.

Better Auth requires an `Origin` header matching `BETTER_AUTH_URL` or one of `WEB_ORIGINS` for browser-style POST endpoints such as organization creation and invitations. Set `WEB_ORIGINS` to the frontend origin(s) (comma-separated) so the separate web app can call auth/API endpoints with credentials. The web UI uses Better Auth UI routes (`/auth/sign-in`, `/auth/sign-up`, `/settings/account`, `/settings/security`, `/settings/organizations`, `/organization/settings`, `/organization/people`). The public marketing page is served at `/` without an auth check; the authenticated workspace/dashboard lives at `/dashboard`, and signed-out dashboard visits redirect to `/auth/sign-in?redirectTo=...`. Email delivery is not wired yet: invitees accept pending invitations in-app under **Settings → Organizations**, and the invite endpoint still returns the invitation ID.

## Roles and permissions

Roles are defined with Better Auth's organization access control:

| Role | Honeytokens | Credentials | Organization |
|---|---|---|---|
| Owner | create, read, update | create, read, reveal, revoke, rotate | full organization control |
| Admin | create, read, update | create, read, reveal, revoke, rotate | manage members and settings |
| Member | read | read | view |

Every customer resource request is scoped to an organization ID from the `x-organization-id` header or the session's active organization. The service layer verifies membership and role permissions; a client-supplied organization ID is never trusted on its own.

## API endpoints

Honeytokens (authenticated user + organization member):

- `GET /api/honeytokens` — list honeytokens for the organization.
- `POST /api/honeytokens` — create honeytoken metadata (`name`, optional `description`, `placementType`, `placementDescription`, `tags`).
- `GET /api/honeytokens/:id` — get one honeytoken in the organization.
- `PATCH /api/honeytokens/:id` — update metadata or set `status` (`active`, `disabled`, `archived`).

Credentials (authenticated organization member; owner/admin for lifecycle actions):

- `POST /api/honeytokens/:id/credentials` — provision a credential for an active honeytoken. Body is optional; defaults to `{ "providerCode": "aws", "credentialType": "aws_iam_access_key" }`. Returns credential metadata plus the secret and detection identifiers once.
- `GET /api/honeytokens/:id/credentials` — list credential metadata for a honeytoken (no secrets).
- `POST /api/credentials/:id/reveal` — retrieve stored secret material (owner/admin only; audited as `credential.revealed`, `Cache-Control: no-store`).
- `POST /api/credentials/:id/revoke` — delete the provider access key (idempotent; IAM user remains allocated).
- `POST /api/credentials/:id/rotate` — issue a new key/credential generation and revoke the previous generation.

Detection events (authenticated organization member):

- `GET /api/events` — list the 50 most recent detection events in the organization with safe summary fields (operation, service, outcome, source IP, region, access key ID, error code, honeytoken name).

Platform administration (authenticated user whose Better Auth user ID or **verified** email address is listed in `PLATFORM_ADMIN_USER_IDS`; emails match case-insensitively and require `emailVerified`, so prefer user IDs until email verification is configured). All `/api/admin/*` routes are guarded by one prefix-level preHandler that returns generic `404` to unauthenticated/non-admin callers:

- `GET /api/admin/provider-accounts` — list provider accounts.
- `POST /api/admin/provider-accounts` — register a provider account (`providerCode`, `externalId`, optional `name`, `status`, `metadata`, `capacityLimit`). For AWS, `metadata` accepts `{ "roleArn", "externalId", "region" }` (`metadata.externalId` is required when `roleArn` is set).
- `PATCH /api/admin/provider-accounts/:id` — update `name`, `capacityLimit`, `status` or `metadata`.

Errors use `{ "error": { "code": "...", "message": "..." } }`.

To bootstrap the first platform admin: sign in with Google, read your `user.id` from `GET /api/auth/get-session`, add it to `PLATFORM_ADMIN_USER_IDS` (comma-separated), and restart the API. Email entries only match after that account's email is verified (`emailVerified`); prefer user IDs for now.

## Testing

```bash
# With the Docker Compose Postgres running:
pnpm test
```

Tests use `TEST_DATABASE_URL` (default: `postgres://honingbee:honingbee@localhost:5432/honingbee_test`). The integration helper creates the test database if missing and applies both Better Auth and application migrations. AWS adapter and credential lifecycle tests use an in-memory fake IAM client and make no AWS calls; they cover encryption, capacity allocation/failure release, rotation/revocation, tenant/role isolation and audit logging. Frontend tests under `apps/web/test` use Vitest + jsdom + Testing Library and cover auth routing, workspace tabs/events, honeytoken/credential flows, and provider-account management.

### Browser E2E smoke tests

```bash
# Requires local PostgreSQL reachable via E2E_DATABASE_URL
# (default: postgres://honingbee:honingbee@localhost:5432/honingbee_e2e)
# and Chrome installed (or set PLAYWRIGHT_CHANNEL=chromium after
# `pnpm exec playwright install chromium`, or PLAYWRIGHT_EXECUTABLE_PATH).
pnpm test:e2e
```

`pnpm test:e2e` runs `e2e/prepare-db.ts` first, which drops/recreates and migrates a dedicated `honingbee_e2e` database so every run starts clean. Playwright then boots the API on `:4200` and the web app on `:4173` with deterministic auth/encryption secrets, signs up the fixed E2E owner through the UI, creates the organization and honeytoken through the UI, and uses `e2e/seed.ts` to insert a provider account, credential, detection identifier, and failure/success events for that tenant. The spec asserts auth, workspace/events/filtering, settings/organization pages, admin non-disclosure, mobile organization-menu bounds, and zero browser console errors. Artifacts (`test-results/`, `playwright-report/`) are gitignored.

## Database migrations

- Better Auth tables: `pnpm db:auth:migrate` (programmatic Better Auth migration plan; equivalent to the Better Auth CLI migrate).
- Application tables: `pnpm db:migrate` (Kysely migration runner).
- Seeded provider: `aws` (`Amazon Web Services`) from migration `0001_initial`.
- Migration `0002_one_live_credential` enforces one live credential per decoy and retires legacy duplicates in Postgres only. On startup, the API runs a best-effort background orphaned-credential cleanup to delete IAM users/access keys for revoked/failed credentials not shared by a live credential and release one capacity slot each. It marks cleaned credentials so repeated starts are no-ops.
- Migration `0003_notifications` adds organization notification channels with encrypted webhook URLs (Slack and Discord) and extends the `notifications` delivery log for the worker. Migration `0009_email_notification_provider` allows the `email` provider; Resend API credentials are platform env configuration (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`) and recipient addresses are stored as the channel destination without an encrypted secret. Migration `0010_investigations` adds `investigations.credential_id`, active-case uniqueness and lookup indexes for grouping/timelines.

## Dokploy deployment

The repository includes a root `Dockerfile` for the API (runs `pnpm start:deploy`) and `apps/web/Dockerfile` for the frontend (Nginx static SPA).

**API application**

1. Create a PostgreSQL service in Dokploy (or use an external managed PostgreSQL) and set `DATABASE_URL`.
2. Create an application service from this repository using the root `Dockerfile`, exposing port `3000`.
3. Set the environment variables from `.env.example` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_ORIGINS=https://<frontend-domain>`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PLATFORM_ADMIN_USER_IDS`, `CREDENTIAL_ENCRYPTION_KEY_V1`, `CREDENTIAL_ENCRYPTION_KEY_CURRENT`, `AWS_REGION`, base AWS credentials/instance role, optional `HOST`/`PORT`/`LOG_LEVEL`, `ACCOUNT_ALLOCATION_MAX_UTILIZATION`, startup cleanup controls `STARTUP_CLEANUP_ENABLED`/`STARTUP_CLEANUP_TIMEOUT_MS`/`STARTUP_CLEANUP_SHUTDOWN_TIMEOUT_MS`, optional `PLATFORM_ADMIN_DISCORD_WEBHOOK_URL` for platform admin event notifications, optional `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to enable email notification channels and organization invitation emails, and optional `DETECTION_INGEST_API_KEY` matching the EventBridge ingest key generated by `pnpm aws:setup` when `detectionIngestUrl` is configured). Add `https://api.honingbee.com/api/auth/callback/google` as an authorized redirect URI for the Google OAuth client.
4. The container's `CMD` runs `pnpm start:deploy`, which applies pending Better Auth migrations, then Kysely application migrations, then starts the API. If a migration fails, the container exits non-zero before the API starts. **Dokploy's build success only means the image built — it does not wait for container health.** Configure the Dokploy Swarm settings for this app so runtime failures are visible/rolled back:
   - **Health check**: `CMD-SHELL` with `node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"`, Interval `10`, Timeout `5`, Start period `60` (large enough for migrations), Retries `20` with a `not_yet_healthy` failure message. The Dockerfile also defines this `HEALTHCHECK` by default.
   - **Update config**: set a `Monitor` window (e.g. `30s`) and **Failure action = Rollback** so a container that never becomes healthy fails/rolls back the deployment.
   - Check the app's **Logs** tab for the actual migration/runtime error; migration output is printed before the API starts.
   Manual `pnpm db:auth:migrate && pnpm db:migrate` remains available for local/out-of-band runs; avoid concurrent migration runners if you later scale the API to multiple replicas.
5. Configure PostgreSQL backups independently from the encryption key backup. If the encryption key is lost, stored credentials cannot be decrypted.

**Frontend application**

1. Create a second Dokploy application from this repository using Dockerfile path `apps/web/Dockerfile` (build context repo root), exposing port `80`. The tenant workspace is served at `/`; platform administration (provider accounts, platform admins only) is a separate view at `/admin`.
2. Set the build argument `VITE_API_URL=https://api.honingbee.com` (default in the web Dockerfile; override for other environments) and assign a frontend domain such as `https://honingbee.com`.
3. Set the API's `WEB_ORIGINS` to that frontend origin (`https://honingbee.com`) and redeploy the API so CORS and Better Auth trusted origins allow browser sign-up/sign-in. Prefer frontend and API on subdomains of the same registrable domain (e.g. `*.honingbee.com`) so session cookies work with `SameSite=Lax`; if they must be on different sites, adjust cookie/trusted-origin settings accordingly.
4. Local build check: `pnpm build:web` (outputs `apps/web/dist`).

**Detection worker application**

1. First run `pnpm aws:setup -- --yes` (after refreshing AWS profiles) to create/update the cloudtrail-logs stack (central S3 bucket with 30-day lifecycle/TLS policy), add S3 list/get permissions on the central bucket to the platform IAM user, and create per-account CloudTrail trails with log-file validation. It prints the central `CLOUDTRAIL_BUCKET` name and writes registration payloads/externalIds to gitignored `infra/terraform/setup.local.outputs.json` (mode 0600).
2. Deploy a Redis service on Dokploy (or any non-AWS Redis) with a password/ACL; use TLS (`rediss://`) for non-local deployments. Local compose includes password-protected `redis:7-alpine` bound to `127.0.0.1`.
3. Create a third Dokploy application from this repository using Dockerfile path `apps/worker/Dockerfile` (build context repo root); no public domain/port is needed.
4. Set env: `DATABASE_URL`, `REDIS_URL` (password/TLS enforced for non-loopback hosts), `CLOUDTRAIL_BUCKET`, `CLOUDTRAIL_PREFIX=AWSLogs/`, `AWS_REGION`, `PROVIDER_CODE=aws`, `WORKER_POLL_INTERVAL_SECONDS=60`, `WORKER_CONCURRENCY=2`, `NOTIFICATION_POLL_INTERVAL_SECONDS=10`, optional retention cleanup settings (`RETENTION_CLEANUP_ENABLED=true`, `RETENTION_CLEANUP_INTERVAL_SECONDS=3600`, `AUDIT_LOG_RETENTION_DAYS=365`, `BILLING_WEBHOOK_EVENT_RETENTION_DAYS=30`), plus the same platform AWS credentials (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`), credential encryption keyring (`CREDENTIAL_ENCRYPTION_KEY_V1`/`CREDENTIAL_ENCRYPTION_KEY_CURRENT`), optional `PLATFORM_ADMIN_DISCORD_WEBHOOK_URL`, and `RESEND_API_KEY`/`RESEND_FROM_EMAIL` used by the API for email notification channels. The worker needs the encryption keyring to decrypt notification webhook secrets; including the optional platform Discord webhook ensures decoy-key triggers detected on the S3 fallback path also notify platform admins. The platform IAM user now has `s3:ListBucket`/`s3:GetObject` on the CloudTrail bucket in addition to its AssumeRole permissions.
5. BullMQ schedules S3 polls; new `.json.gz` CloudTrail objects are enqueued as jobs (with attempt/backoff retries, bounded failed-job retention, and Redis markers only cleared on terminal failure so failed objects retry), processed via `AwsDetectionProvider.normalizeEvent()` + `EventIngestionService`, and deduplicated by CloudTrail `eventID` in Postgres. EventBridge API destinations in `us-east-1` can post CloudTrail events directly to the API ingest endpoint for seconds-level alerts; both paths converge on the same deduplicated ingestion service. Malformed records are skipped individually while transient/DB errors fail/retry the job. CloudTrail-to-S3 delivery typically lags ~5–15 minutes.
6. CloudTrail management events (first copy to S3) are free; only S3 storage/requests and tiny polling API calls apply. S3 log versions/buckets expire after 30 days; raw CloudTrail payloads are not stored in Postgres (`raw_event` null) and request parameters are redacted/truncated. Redis/BullMQ run on your VPS.

## AWS provisioning setup

See [`docs/aws-setup.md`](docs/aws-setup.md) for the AWS-side checklist: dedicated honeytoken accounts, provisioning IAM role/trust and permissions policies, platform base credentials, provider account registration metadata (`roleArn`, `region`), and a live smoke test. The active multi-account AWS Organization decision is recorded in [`docs/adr/0002-multi-account-aws-organization-setup.md`](docs/adr/0002-multi-account-aws-organization-setup.md); the superseded interim single-account decision is in [`docs/adr/0001-single-account-same-account-role.md`](docs/adr/0001-single-account-same-account-role.md). The per-account provisioning role and scoped policy, the VPS platform IAM user/`sts:AssumeRole` policy, and optionally AWS Organizations account creation are managed by Terraform in [`infra/terraform`](infra/terraform/README.md) — see its recommended VPS/multiple-account setup.

## AWS adapter notes

`@honingbee/providers-aws` implements the `CredentialProvider` interface with IAM:

- One IAM user per credential (`ht-<credentialId>`), one access key, no policies attached.
- IAM clients are resolved per provider account: if provider account metadata has `roleArn`, the platform's base AWS credentials assume that role with the required `metadata.externalId`; otherwise default AWS credentials are used directly. `metadata.region` overrides `AWS_REGION`.
- `create` cleans up the IAM user if access-key creation fails.
- `revoke` deletes the access key; `rotate` creates a new key and deletes the old one (rolling back on failure); `delete` removes access keys and then the user; `getStatus` reports active/revoked/deleted.
- Capabilities are declared explicitly on the adapter. `DatabaseAccountAllocator` reserves capacity transactionally with row locks and distributes by least-utilized active provider account.
- `AwsDetectionProvider` normalizes CloudTrail event records (raw CloudTrail JSON or EventBridge `AWS API Call via CloudTrail` envelopes) into `NormalizedSecurityEvent`, redacts/truncates request parameters, keeps non-IP source addresses out of the INET column, and resolves the `aws_access_key_id` detection identifier.
