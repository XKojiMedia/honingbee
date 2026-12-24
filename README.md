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
