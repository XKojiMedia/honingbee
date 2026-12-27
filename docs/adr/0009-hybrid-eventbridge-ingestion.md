# ADR 0009: Hybrid EventBridge fast path with S3 polling fallback

**Status:** Accepted / Implemented
**Date:** 2026-12-27

## Context

ADR 0004 selected CloudTrail → central S3 bucket → BullMQ poller because it had near-zero AWS cost, but accepted CloudTrail-to-S3 delivery latency of roughly 5–15 minutes. That latency is too slow for viable detection alerts. Revisiting EventBridge API destinations:

- CloudTrail management events delivered to the default EventBridge bus are not separately charged; API destination invocations are ~$0.20/million events, and each API destination connection stores its secret in AWS Secrets Manager (~$0.40/secret/month).
- EventBridge is regional: a rule in `us-east-1` catches global-service events (IAM, STS, S3 global) and `us-east-1` regional API calls, but calls made in other regions go to that region's EventBridge bus and still need the S3 fallback unless rules are deployed per region.
- The existing `AwsDetectionProvider` already understands the EventBridge CloudTrail envelope (`detail-type: AWS API Call via CloudTrail`), and Postgres `(provider_account_id, provider_event_id)` deduplication makes dual delivery safe.

A per-honeytoken-account API destination/connection/secret (`~$1.60/month` for four accounts in `us-east-1`) is the simplest low-cost hybrid start and avoids cross-account event-bus IAM complexity.

## Decision

Run a **hybrid delivery path**:

1. In each honeytoken account, keep the multi-region CloudTrail trail and S3 delivery to the central bucket (audit retention + all-region fallback).
2. Add an EventBridge rule in the honeytoken account's provider region (`us-east-1`) matching `AWS API Call via CloudTrail` management events, targeting an EventBridge API destination that POSTs to the authenticated platform ingest endpoint `https://<api-host>/api/ingest/aws/cloudtrail` with an `X-Honeybee-Ingest-Key` header.
3. The API ingests the EventBridge envelope through the same `AwsDetectionProvider` + `EventIngestionService` used by the S3 worker; unknown accounts/keys are ignored and duplicates are no-ops.
4. Keep the S3 polling worker running as the all-region/backup path. Events arriving first via EventBridge are deduplicated when the S3 object is later processed.

## Implementation

- **API:** `POST /api/ingest/aws/cloudtrail`
  - Enabled only when a shared `DETECTION_INGEST_API_KEY` (at least 32 non-whitespace chars, trimmed before validation) is configured; otherwise returns generic `404`.
  - Authentication runs in `onRequest` (before JSON body parsing): per-IP rate limit (120/min in-memory), `X-Honeybee-Ingest-Key` header rejected if duplicated/array, and SHA-256 digest comparison with `timingSafeEqual` to avoid length timing leaks. Wrong/missing key returns generic `401`; over-limit `429`.
  - Body limit 64 KiB; requires an EventBridge envelope (`detail-type: AWS API Call via CloudTrail`, object `detail`), a 12-digit `recipientAccountId` matching any top-level `account`, and an `eventTime` within 2 hours past / 5 minutes future. Malformed events return generic `400 validation_error`; successful/duplicate/unknown-account events return `200 { "ok": true }`. Events are attributed only if the provider account/decoy identifier matches an existing platform account (unknown accounts/credentials are ignored).
  - No raw event payload/key is logged; global 4xx errors return generic `Invalid request` rather than parser internals.
- **Terraform (`modules/aws-honeytoken-detection`):** when `eventbridge_ingest_url` is set, creates an EventBridge rule in `us-east-1` (precondition-enforced; event pattern filters `detail.userIdentity.type = IAMUser`; rule state `ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS` so read-only management calls are matched), API destination, shared-key connection (Secrets Manager secret per honeytoken account), IAM role limited to `events:InvokeApiDestination`, target with bounded retries (`maximum_event_age_in_seconds = 3600`, `maximum_retry_attempts = 10`), and CloudWatch alarms for `FailedInvocations`/`RetryInvocationAttempts`/`ThrottledRules` publishing to a per-account SNS topic. The EventBridge role trust requires `aws:SourceAccount` and `aws:SourceArn` (exact rule ARN). Preconditions require a non-whitespace >=32-char key when enabled. The S3 trail continues unchanged.
- **Setup orchestrator (`scripts/aws-setup.ts`):** optional `detectionIngestUrl` in setup config enables EventBridge (requires `region = us-east-1`; URL must be HTTPS, exact ingest path, no credentials/port/query/fragment). One shared 32-byte random key is generated/reused and written only to gitignored `infra/terraform/setup.local.outputs.json` (`detectionIngestApiKey`; file chmod 0600 on every write, key never printed) and passed to each honeytoken-account workspace. API deployment env must set the matching `DETECTION_INGEST_API_KEY`.
- **Fallback:** S3 lifecycle, central bucket policy, CloudTrail log validation, and worker polling remain in place. EventBridge failures/dropped deliveries are eventually recovered by the S3 poller once the log object arrives.

## Costs

At current scale: ~$0.40/secret/month × 4 honeytoken accounts = ~$1.60/month for Secrets Manager, plus ~$0.20/million API destination invocations and negligible EventBridge/S3 usage. AWS startup credits can cover this if eligible.

## Revisit / next steps

- If non-`us-east-1` regional calls need seconds-level latency too, extend EventBridge resources per additional region (or move to a central-bus-per-region design with one secret per region instead of four) and possibly retire the S3 poller after validating reliability.
- If EventBridge event volume grows, add a DLQ/metrics or move ingestion to a queue-backed worker before direct DB ingestion becomes a bottleneck.

## Security review and follow-ups

This change adds a public authenticated ingest endpoint, new Terraform IAM/Secrets Manager resources, and a shared API secret. Reviewed via the Security check bot; the following mitigations were applied: role trust `SourceAccount`/`SourceArn` conditions, `.dockerignore` exclusion for `setup.local.outputs.json`, event-age/envelope/account-format validation, pre-auth rate limiting/body rejection, URL credential/port/query restrictions, trimmed key length validation, generic 4xx errors, exact rule trust, and output file `chmod 0600`.

Residual risks (shared-key design accepted by owner): EventBridge API destinations send unsigned HTTP with one static shared API key replicated to four Secrets Manager secrets; a leaked key (or captured event) can forge/replay events for any configured provider account within the 2-hour freshness window. The shared key and Terraform state contain plaintext secrets; Secrets Manager uses the AWS-managed `aws/secretsmanager` key by default; S3 fallback eventually covers dropped fast-path events. To rotate the shared key: remove `detectionIngestApiKey` from `setup.local.outputs.json`, rerun `pnpm aws:setup -- --yes` (generates/pushes a new key to every account), update `DETECTION_INGEST_API_KEY` on the API service, and redeploy. Signed transport (e.g. Lambda/IAM or HMAC over raw body with nonce) remains future hardening if detection integrity requirements increase.

Alarm/SNS follow-ups: per-account alarms publish to `honingbee-detection-ingest-alarms` whose topic policy is scoped to exact alarm `aws:SourceArn`s and `aws:SourceAccount`; the topic uses AWS-owned-key SSE (alarm payloads contain no customer or secret data). Email subscriptions rely on SNS's unauthenticated emailed confirmation/unsubscribe flow, so use a dedicated access-controlled ops mailbox and confirm all subscriptions after changes; the configured address appears in Terraform state/plan output. `RetryInvocationAttempts` alarms on early delivery retries (finish after two 5-minute periods; API destination rate limiting when it results in 429s/retries), `FailedInvocations` alarms after retries are exhausted, and `ThrottledRules` covers only the account-level rule invocation quota; pure API-destination queueing/delay without retries is not alarmed and relies on the S3 poller fallback. No DLQ is configured while the S3 poller remains the fallback; recovery OK emails are omitted for the retry alarm to limit flapping. Enabling read-only management events raises fast-path volume and API-destination invocation cost.
