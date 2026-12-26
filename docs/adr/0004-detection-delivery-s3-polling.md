# ADR 0004: Detection event delivery via CloudTrail S3 polling + BullMQ/Redis

**Status:** Accepted
**Date:** 2026-12-27

## Context

The platform is self-hosted on a VPS/Dokploy. AWS is used only for honeytoken account/credential infrastructure (IAM, CloudTrail, S3 log delivery), not for platform queues/services. The original default design doc suggested SQS/EventBridge, but that adds platform AWS infrastructure and cross-account policies.

Options evaluated for delivering CloudTrail events to the detection worker:

1. **CloudTrail trails → central S3 bucket in the platform account → VPS worker polls S3** (current).
   - CloudTrail management events first copy to S3 is free; only S3 storage/requests and tiny List/Get polling API calls apply.
   - Detection latency is CloudTrail-to-S3 delivery (~5–15 minutes).
   - Worker queue: **BullMQ + self-hosted Redis** on the VPS (no SQS/EventBridge).
2. **EventBridge API destination → HTTPS ingestion endpoint** (deferred).
   - AWS management events into EventBridge are free; API destination invocations are $0.20/million events; API destination connection credentials are stored in AWS Secrets Manager (~$0.40/secret/month per account/connection, so ~$1–2/month for four accounts).
   - Near real-time delivery (seconds), but adds AWS EventBridge/API destination/connection resources per account, a public authenticated ingest endpoint, and Secrets Manager dependencies.
3. EventBridge → central event bus → SQS/DLQ (rejected for now: platform AWS queue infrastructure, cross-account bus, extra IAM).

## Decision

Start with **CloudTrail → central S3 bucket → BullMQ scheduled poller on the VPS**, using self-hosted Redis for the queue. Accept minute-level (5–15 min) detection latency for Phase 3 validation. Revisit EventBridge API destinations when traction/revenue or customer alert-latency requirements justify the small AWS cost and extra moving parts.

## Consequences

- Near-zero recurring AWS cost for event delivery (CloudTrail first management copy free; small S3 costs; Redis/BullMQ run on the VPS).
- Terraform only needs per-honeytoken-account CloudTrail trails + one central S3 bucket with bucket policy and platform-user S3 read permissions (`stacks/cloudtrail-logs`, `modules/aws-honeytoken-detection`, `platform-identity`).
- Worker uses BullMQ jobs for S3 object processing (retries/backoff, failed-job retention), Redis markers to avoid re-enqueueing objects, and Postgres unique `(provider_account_id, provider_event_id)` deduplication so overlapping/duplicate processing is safe.
- Detection latency and S3 bucket growth/polling should be monitored; S3 lifecycle retention policies and more selective listing can be added as volume grows.
- EventBridge API destination can be added later without changing the `EventIngestionService` contract: add an authenticated API ingest endpoint that enqueues into the same BullMQ queue (or same event-processing job), keep the existing event normalization/resolution/dedup code, and optionally retain S3 trails for audit logs. No database migration is required.

## Revisit triggers

- Customers/security team find 5–15 min alert latency unacceptable.
- Traction/revenue makes the ~$1–2/month EventBridge API destination + Secrets Manager cost negligible relative to value.
- S3 polling/list costs or log volume become significant at scale.
