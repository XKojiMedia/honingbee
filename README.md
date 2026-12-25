# Honingbee

Honeytoken management platform — Phase 1 foundation (provider-agnostic core, AWS-first).

Implemented in this phase:

- pnpm/TypeScript monorepo with a modular monolith and Fastify API entry point.
- PostgreSQL schema managed by Kysely migrations (SQL schema as source of truth).
- Better Auth with the organization plugin, custom application roles and permissions, and invitation flow.
- Tenant authorization enforced in the service layer, scoped by Better Auth organization ID.
- Honeytoken CRUD metadata (no provider credentials yet).
- Provider interfaces, provider registry, and an AWS IAM access-key credential adapter with mock-based tests.
- Platform-admin registry for AWS provider deployments and capacity.

Not in this phase: credential encryption/storage, credential provisioning workflow, detection pipeline/worker, dashboard UI, notifications and investigations.

## Domain model and provider flow

| Concept | Meaning | Stored as |
|---|---|---|
| **Honeytoken** | Customer-facing deceptive asset. It has a name, placement metadata and tags, and belongs to one organization. It is independent of any provider. | `honeytokens` |
| **Credential** | One provider-backed credential generation for a honeytoken. Rotation creates a new generation while older generations remain linked to historical events. | `credentials` |
| **Credential component** | Secret material issued by a provider, such as an AWS secret access key. Only encrypted values are stored; access keys IDs and other public lookup values do not belong here. | `credential_components` (`ciphertext`, `nonce`, `key_version`, AAD context) |
| **Detection identifier** | Non-secret value used to recognize credential usage, such as an AWS access key ID. Scoped to the provider deployment and credential so incoming provider events can be resolved unambiguously. | `detection_identifiers` (`provider_deployment_id`, `identifier_type`, `identifier_value`) |
| **Provider** | Adapter/implementation for a provider code, such as `aws`. A `CredentialProvider` manages credential lifecycles; a `DetectionProvider` normalizes events and resolves identifiers; a `ProviderAccountAllocator` selects a deployment with capacity. Capabilities are declared explicitly per adapter. | `providers` |
| **Provider deployment** | Provider-specific environment owned by the platform, such as an AWS account. It hosts credentials and carries a capacity limit and allocation count. Customers do not supply their own deployments. | `provider_deployments` |
| **Security event** | Normalized activity associated with a honeytoken credential, with source IP, operation, outcome, region, useful context and optional short-lived raw payload. | `events` |

**Provisioning flow (Phase 2):** customer creates a honeytoken → platform allocates capacity in a provider deployment and creates a credential record → `CredentialProvider.create()` issues provider resources → returned **secrets** are encrypted into `credential_components` and returned **detection identifiers** go into `detection_identifiers` → credential becomes `active`.

**Detection flow (Phase 3):** provider event reaches the ingestion queue → `DetectionProvider.normalizeEvent()` produces normalized events → deployment is identified (for AWS, the account ID) and the access key ID detection identifier resolves the credential and honeytoken → event is stored against the organization → deterministic rules may open an investigation and trigger notifications.

Provider-facing data shapes live in `packages/core/src/providers/types.ts` as Zod schemas with inferred TypeScript types, so the same definitions can validate adapter outputs and future worker/event boundaries. Behavioral contracts such as `CredentialProvider` remain TypeScript interfaces.

## Local setup

Requirements: Node.js >= 22.9, pnpm 11, PostgreSQL (Docker Compose is provided).

```bash
cp .env.example .env
# Fill BETTER_AUTH_SECRET with: openssl rand -base64 32
docker compose up -d postgres
pnpm install

# Better Auth owns its own tables; apply them before application migrations.
pnpm db:auth:migrate
pnpm db:migrate

pnpm dev
```

The API starts on `http://localhost:3000`. Health check: `GET /health`.

## Authentication and organizations

Auth routes are served under `/api/auth/*` by Better Auth:

- Sign up: `POST /api/auth/sign-up/email` with `{ "name", "email", "password" }`.
- Sign in: `POST /api/auth/sign-in/email` with `{ "email", "password" }`.
- Create organization: `POST /api/auth/organization/create` with `{ "name", "slug" }`.
- Invite member: `POST /api/auth/organization/invite-member` with `{ "organizationId", "email", "role" }`.
- Accept invitation: `POST /api/auth/organization/accept-invitation` with `{ "invitationId" }`.
- Select active organization: `POST /api/auth/organization/set-active` with `{ "organizationId" }`.

Better Auth requires an `Origin` header matching `BETTER_AUTH_URL` for browser-style POST endpoints such as organization creation and invitations. The invitation ID is returned by the invite endpoint; email delivery is not wired yet.

## Roles and permissions

Roles are defined with Better Auth's organization access control:

| Role | Honeytokens | Organization |
|---|---|---|
| Owner | create, read, update | full organization control |
| Admin | create, read, update | manage members and settings |
| Member | read | view |

Every customer resource request is scoped to an organization ID from the `x-organization-id` header or the session's active organization. The service layer verifies membership and role permissions; a client-supplied organization ID is never trusted on its own.

## API endpoints

Honeytokens (authenticated user + organization member):

- `GET /api/honeytokens` — list honeytokens for the organization.
- `POST /api/honeytokens` — create honeytoken metadata (`name`, optional `description`, `placementType`, `placementDescription`, `tags`).
- `GET /api/honeytokens/:id` — get one honeytoken in the organization.
- `PATCH /api/honeytokens/:id` — update metadata or set `status` (`active`, `disabled`, `archived`).

Platform administration (authenticated user whose Better Auth user ID is listed in `PLATFORM_ADMIN_USER_IDS`):

- `GET /api/admin/deployments` — list provider deployments.
- `POST /api/admin/deployments` — register a deployment (`providerCode`, `externalId`, optional `name`, `status`, `metadata`, `capacityLimit`).
- `PATCH /api/admin/deployments/:id` — update `name`, `capacityLimit`, `status` or `metadata`.

Errors use `{ "error": { "code": "...", "message": "..." } }`.

To bootstrap the first platform admin: sign up a user, read their `user.id` from `GET /api/auth/get-session`, add it to `PLATFORM_ADMIN_USER_IDS` (comma-separated), and restart the API.

## Testing

```bash
# With the Docker Compose Postgres running:
pnpm test
```

Tests use `TEST_DATABASE_URL` (default: `postgres://honingbee:honingbee@localhost:5432/honingbee_test`). The integration helper creates the test database if missing and applies both Better Auth and application migrations. AWS adapter tests use an in-memory fake IAM client and make no AWS calls.

## Database migrations

- Better Auth tables: `pnpm db:auth:migrate` (programmatic Better Auth migration plan; equivalent to the Better Auth CLI migrate).
- Application tables: `pnpm db:migrate` (Kysely migration runner).
- Seeded provider: `aws` (`Amazon Web Services`) from migration `0001_initial`.

## Dokploy deployment

The repository includes a `Dockerfile` that installs the workspace and runs the API with `pnpm start` (same image can host the worker later with a different command).

1. Create a PostgreSQL service in Dokploy (or use an external managed PostgreSQL) and set `DATABASE_URL`.
2. Create an application service from this repository using the `Dockerfile`, exposing port `3000`.
3. Set the environment variables from `.env.example` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PLATFORM_ADMIN_USER_IDS`, optional `HOST`/`PORT`/`LOG_LEVEL`).
4. Run migrations once before starting traffic (as a Dokploy pre-deploy/one-off command or a one-off container):
   `pnpm db:auth:migrate && pnpm db:migrate`.
5. Configure PostgreSQL backups independently from the encryption key backup. (`CREDENTIAL_ENCRYPTION_KEY_*` variables are reserved for Phase 2 and not yet used by the API.)

## AWS adapter notes

`@honingbee/providers-aws` implements the `CredentialProvider` interface with IAM:

- One IAM user per credential (`ht-<credentialId>`), one access key, no policies attached.
- `create` cleans up the IAM user if access-key creation fails.
- `revoke` deletes the access key; `rotate` creates a new key and deletes the old one (rolling back on failure); `delete` removes access keys and then the user; `getStatus` reports active/revoked/deleted.
- Capabilities are declared explicitly on the adapter. The AWS SDK client is injected, so live AWS provisioning is deferred to the Phase 2 workflow. `DetectionProvider` and `ProviderAccountAllocator` interfaces and registry slots exist; AWS implementations of those are Phase 3/2 work.
