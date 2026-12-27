# Security disclosure guidelines

Anything rendered in the browser UI or returned by the API must be treated as public to the authenticated caller. Do not expose sensitive operational or tenant information in responses, errors, or UI copy.

See [`docs/security-best-practices.md`](security-best-practices.md) for the broader IAM/cloud security checklist to evaluate changes against.

Rules going forward:

- **Separate admin surface:** all platform-admin API endpoints live under the encapsulated `/api/admin` prefix with one preHandler guard; unauthenticated/non-admin callers get the same generic `404 not_found` as unknown routes. Platform-admin UI lives at `/admin` (provider accounts only) and is separate from the tenant organization workspace at `/`; admin navigation only appears for users whose `/api/me` reports `isPlatformAdmin: true`.
- **No existence disclosure for privileged surfaces:** non-platform-admin callers must not learn that platform-admin endpoints or UI sections exist. Admin API routes return the same generic `404 not_found` response as unknown routes; the UI hides admin navigation and never mentions internal env vars or gate details.
- **No internal configuration or role names in user-facing messages:** do not mention environment variables (e.g. `PLATFORM_ADMIN_USER_IDS`), IAM role names, provider account IDs, or authorization internals in UI text, error bodies, or logs returned to customers.
- **Tenant scoping:** all customer-owned reads/writes must filter by the authenticated organization in the service layer; cross-tenant lookups return generic `404`. Tenant UI routes (`/`, `/settings/*`, `/organization/*`) require an authenticated session; `/admin` remains the only platform-admin surface.
- **Secret handling:** plaintext secrets only appear in explicit create/rotate/reveal responses (`Cache-Control: no-store`) to authorized owner/admin users; never log secrets or include them in audit metadata. Operational webhooks (e.g. `PLATFORM_ADMIN_DISCORD_WEBHOOK_URL`) and the EventBridge ingest API key (`DETECTION_INGEST_API_KEY`) are secrets too: never expose them to the browser, API responses, or logs/payload diagnostics.
- **Credential/provider errors:** store/return sanitized error identifiers, not raw provider error strings; avoid exposing cloud account metadata to non-platform-admin users.
- **Platform admin identifiers:** `PLATFORM_ADMIN_USER_IDS` accepts Better Auth user IDs or verified email addresses. Email matching requires `emailVerified: true`; prefer user IDs until email verification is configured.
- **UI least disclosure:** hide features the current user cannot use rather than showing permission-denied explanations; keep error messages generic.
