# ADR 0008: Platform admin operational event sink

**Status:** Implemented
**Date:** 2026-12-27

## Context

While Honingbee is new, the platform admin wants realtime visibility into product usage and operational activity — for example a new user signing up, a customer creating a decoy, or generating an AWS key. These are platform-operational events, separate from customer-facing notification providers (ADR 0006).

Discord channel webhooks are a low-friction way to receive these updates in a private admin channel without adding a new service or exposing an admin UI surface.

## Decision

Add a small, provider-agnostic `PlatformEventSink` abstraction in `@honingbee/core` and ship a Discord webhook adapter as the first sink. Emit a fixed set of platform events from the API and worker processes as best-effort, non-blocking notifications.

## Implementation

- **Events emitted:**
  - `user.signed_up` — Better Auth `databaseHooks.user.create.after` (`userId`, `email`, `name`).
  - `honeytoken.created` — after the decoy insert and audit record succeed (`organizationId`, `honeytokenId`, `name`, `actorUserId`).
  - `credential.provisioned` — after credential activation and audit record succeed (`organizationId`, `honeytokenId`, `credentialId`, `credentialType`, `actorUserId`).
  - `honeytoken.triggered` — after a new decoy-key event is ingested (deduplicated), from both the API EventBridge path and the worker S3 fallback (`organizationId`, `honeytokenId`, `honeytokenName`, `credentialId`, `eventId`, `operation`, `service`, `outcome`, `sourceIp`, `region`, `errorCode`).
  - `billing.webhook_failed` — when a signed Stripe subscription webhook cannot be matched to an organization or configured plan (API process; `reason`, `eventType`, `eventId` only).
- **Sink contract:** `PlatformEventSink.emit(event)`; `emitPlatformEvent` awaits nothing and catches both synchronous throws and rejected promises so customer requests never fail because of a sink outage.
- **Discord adapter:** `DiscordWebhookPlatformEventSink` posts an embed to a Discord webhook URL with a 5-second timeout. Configured with `PLATFORM_ADMIN_DISCORD_WEBHOOK_URL` (must be an `https://discord.com/api/webhooks/...` / `discordapp.com` URL); if unset, a no-op sink is used.
- **Payload safety:** no secret material, access keys, tokens, or raw provider payloads are included. User-controlled values are rendered as inline code with control characters stripped/truncated; Discord `allowed_mentions` is set to `{ parse: [] }` and messages use the suppress-notifications flag. Logs record only event type, HTTP status, or sanitized error identifier — never the webhook URL or payload.
- **Delivery controls:** requests use `redirect: "manual"` (3xx rejected), a 5-second timeout, response-body cancellation, a bounded in-memory queue (100 events), sequential delivery paced to ~4 requests/second, and bounded `Retry-After` retries on 429.
- **Data disclosure:** signup notifications include user email/name/user ID; decoy/key notifications include decoy name, organization/decoy/credential/actor IDs, and credential type; triggered notifications include decoy name, organization/decoy/credential IDs, event ID, AWS operation/service, outcome, source IP, region, and error code; billing webhook failure notifications include only reason code, event type, and Stripe event ID. This metadata is sent to Discord (a third-party service), so the configured webhook must point to a private platform-admin channel and be treated as a secret. No credential secrets, access key IDs, tags, descriptions, or raw events are sent.
- **Tests:** unit tests for payload formatting, mention suppression, delivery failure handling, and synchronous sink failures; API integration tests for sign-up/decoy/key events and request resilience when the sink throws.

## Out of scope

- Durable delivery/outbox, retries, and alerting on webhook failure (best-effort for now; revisit if events are missed or volume grows).
- Multiple platform-admin sinks or per-admin subscriptions; the `PlatformEventSink` interface allows adding another adapter later.
- Customer-facing notifications (ADR 0006) and investigation workflows (ADR 0007).

## Consequences

- Setting `PLATFORM_ADMIN_DISCORD_WEBHOOK_URL` enables realtime admin updates with no database migration or extra worker service.
- Delivery is best-effort fire-and-forget; a process crash or Discord outage can lose an event. The webhook URL must be treated as a secret and kept only in deployment secrets.
- Decoy-trigger notifications are emitted per deduplicated event without coalescing; a stolen key used repeatedly can flood the private admin channel or fill the bounded sink queue (dropped events log `platform event queue full`). Monitor that log if trigger volume grows; per-credential aggregation can be added later.
