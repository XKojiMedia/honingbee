# ADR 0006: Pluggable notification providers phase

**Status:** Implemented (Slack, Discord and Resend-backed email adapters)
**Date:** 2026-12-27

## Context

Decoy activity is ingested into the `events` table and shown in the Activity view, but customers only learn about stolen keys if they happen to check the UI. The product needs to notify the right people when activity occurs, and different teams use different channels — email, generic webhooks, chat tools (Slack/Microsoft Teams), and on-call tools (PagerDuty/Opsgenie) are all realistic targets.

Notifications were called out as deferred work in the Phase 3 planning; this ADR scopes them as a separate phase rather than a one-off email integration. Notification providers have their own configuration, secrets, failure/retry behavior, and tenant-facing settings, similar to how `CredentialProvider` and `DetectionProvider` keep AWS-specific logic behind provider contracts.

## Decision

Treat notification providers as a dedicated phase with a provider-agnostic abstraction, not a hardcoded email/Slack implementation. Defer implementation until this phase is scheduled.

## Planned scope

- **Provider contract:** define a `NotificationProvider` interface (provider code/name, capability metadata, config validation schema, `send`, optional `verify`/`test` method) and registry entry analogous to the existing credential/detection provider registries. Initial adapter candidates can include SMTP/email, generic webhook, Slack webhook, Microsoft Teams webhook, and SMS/voice delivery (e.g. Twilio-style API) — SMS delivery itself is just another provider adapter; escalation behavior on top of it is separate.
- **Tenant configuration:** organization-level notification channels with provider selection, destination config, encrypted secrets, enable/disable state, and a "send test notification" action. Reuse the existing versioned AES-256-GCM credential keyring approach (with a separate key purpose/AAD namespace) for provider secrets; never return secrets after creation.
- **Triggering and routing:** start with an explicit organization rule for new decoy activity (optionally filtered by outcome or decoy). Keep the rule model extensible for digests/severity later; do not implement investigations here.
- **Delivery pipeline:** store notification intents/deliveries in Postgres and process asynchronously through the existing BullMQ/Redis worker (or a dedicated queue), with retries/backoff, bounded failed-job retention, deduplication per event/channel, delivery status/attempt history, and admin/tenant-visible delivery logs (without leaking secrets).
- **Templates and copy:** plain, provider-appropriate message templates using the app voice/tone, including decoy name, action/service, outcome, source IP, region, occurred time (without raw payloads or provider secrets).
- **Security:** validate outbound webhook URLs (HTTPS, allow public destinations only / block link-local and private IP ranges to prevent SSRF, bounded response/timeouts), keep provider secrets encrypted at rest, redact secrets and headers in logs/errors, rate-limit sends, and record audit entries for channel changes and test sends.
- **UI:** notification channels/settings screen in the tenant workspace (and platform-level configuration only where needed), with loading/error/empty states matching the shadcn UI.
- **Testing:** provider contract tests with mock adapters, delivery/retry/idempotency integration tests, API tenant-isolation tests, and Playwright coverage for configuring a channel and sending a test notification.

## Implementation notes

- Initial adapters are Slack/Discord incoming webhooks and Resend-backed email (`email`) channels. Email recipient addresses are stored as the channel destination; Resend API credentials and sender address are platform env config (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`) and are shared by the API test-send path and worker delivery path. Email notifications are enabled only when that platform config is present. Email channels are an Essential feature (`plan.features.emailAlerts`): Free organizations cannot create, re-enable, or test them, delivery re-checks the plan on the worker, and ingestion skips email channels while unentitled. No special downgrade cleanup is applied yet.
- Organization invitation emails use the same `RESEND_API_KEY`/`RESEND_FROM_EMAIL` config in the API server via `createResendInvitationEmailSender` (bilingual EN/NL email linking to `/auth/accept-invitation?invitationId=...`). Signed-out invitees are sent through sign-in first with a return URL; email send failures are logged (sanitized) and do not roll back invitation creation.
- Webhook URLs are encrypted at rest with the shared versioned AES-256-GCM keyring using the `notification_channel` AAD namespace. Accepted residual risk: one keyring compromise affects both AWS decoy secrets and webhook URLs, and rotating `CREDENTIAL_ENCRYPTION_KEY_CURRENT` requires retaining old key versions (or adding a re-encryption job) to decrypt existing channels.
- Synchronous test sends are limited to 5 per organization per minute with one in-flight send per channel; the limiter is per API process (use a shared Redis limiter if scaling API replicas is needed). Delivery is asynchronous through the worker with exponential backoff, 5 attempts, and a 5-minute stale-sending lease.

## Out of scope for this phase

- Investigations/incident workflow (planned separately in [ADR 0007](0007-investigations-phase.md)), notification digests, and **escalation policies** (acknowledgements, on-call schedules, multi-step routing such as "notify Slack, then text/call the next person if unacknowledged"). SMS/voice delivery adapters are in scope as providers; the ack/on-call escalation workflow built on top is not.
- Email verification/password-reset delivery (separate concern); an email notification provider may share infrastructure later, but that is not part of the initial notification phase.

## Consequences

- Until this phase, users rely on the Activity view and have no outbound alerts; the existing `notifications` table and deferred-notification notes remain placeholders.
- Adding a new notification destination later should only require an adapter, config schema, and UI form rather than changes to event ingestion or the delivery queue.
