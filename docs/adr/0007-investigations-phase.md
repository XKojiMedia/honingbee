# ADR 0007: Investigations workflow phase

**Status:** Implemented (v1: deterministic grouping, case workflow, timeline, notes/classification, retention)
**Date:** 2026-12-27

## Context

The detection pipeline stores normalized `events` and the Activity view lists recent decoy-key usage, but there is no workflow for grouping related events into a reviewable case. The initial database schema already includes placeholder `investigations` and `investigation_events` tables:

- `investigations`: `title`, `description`, `status` (`open`, `investigating`, `resolved`, `dismissed`), `severity` (`low`, `medium`, `high`, `critical`), `confidence` (`low`, `medium`, `high`), `classification`, `opened_at`, `resolved_at`.
- `investigation_events`: links investigations and events with a `relationship` label.

A key product constraint shapes the rules: decoy IAM users have no permissions and live in dedicated honeytoken AWS accounts outside customer environments. Observed calls with decoy keys are therefore expected to fail (`AccessDenied`, or `InvalidClientTokenId` after key revocation/deletion) rather than access customer resources. Any observed use of a planted key is suspicious precisely because the key should remain unused; investigations must not assume a successful resource access as their primary signal.

Investigations are useful but not needed for immediate launch, so this ADR records the planned phase without implementing it now.

## Decision

Defer investigations as a later phase. When scheduled, implement deterministic grouping and a simple case workflow first, without AI/ML scoring or automated remediation.

## Planned scope

- **Grouping and triggers:** after an event is ingested successfully, apply deterministic rules. The first use of a decoy credential opens an investigation with the event linked as `triggered`. Later events for the same credential/key within a time window (and matching source context such as source IP or user agent) attach as `related` to the existing open investigation instead of creating duplicates. Grouping must be concurrency-safe and idempotent per event.
- **Severity and confidence:** deterministic signals such as first-ever use, repeated attempts, variety of services/operations attempted, distinct source IPs/regions, use of a rotated/revoked key, and recurrence over time. Success outcomes remain representable in the data model/UI for future providers, but failure/denied usage is the expected and primary signal for decoy keys.
- **Case lifecycle and UI:** investigations list/detail views with status, severity, confidence, classification, and linked-event timeline. Analysts can start investigating, resolve, or dismiss as a false positive, optionally add a classification/note, and manually open an investigation from Activity. Schema additions such as assignee, notes/comments, or resolution details can be added by migration when needed.
- **Notifications integration:** notify on investigation opened/updated through the notification provider phase ([ADR 0006](0006-notification-providers.md)); `notifications.investigation_id` already exists for linking. Do not build provider/escalation mechanics in this phase.
- **Security and tenant isolation:** every investigation and event link is scoped to the authenticated organization with generic `404` for cross-tenant lookups; status/classification changes are audit-logged; no raw payloads or provider secrets are exposed in investigation responses.
- **Testing:** rule/grouping unit tests, ingestion integration tests for duplicate/related events and concurrent ingestion, tenant-isolation tests, and Playwright coverage for opening/reviewing/resolving a case.

## Out of scope for this phase

- Automated response actions (for example automatically deleting or rotating keys from an investigation).
- ML/AI scoring, threat-intelligence enrichment, cross-organization correlation, and a custom rule builder.
- Notification digests/escalation policies (see ADR 0006) and authentication emails.

## Implementation notes (v1)

- `investigations.credential_id` was added by migration 0010 with a partial unique index for one active (`open`/`investigating`) case per organization + credential. The partial unique index uses status; ingestion also locks the credential row with `FOR UPDATE` so concurrent events serialize and attach as `related` instead of creating duplicate cases.
- Outcome is intentionally ignored by severity/confidence rules: decoy keys have no permissions, so AWS success/failure is response context only. Severity starts at medium and escalates deterministically on repeated events, multiple services/operations, multiple source IPs/regions, or use of an inactivated credential; confidence is low/medium/high from the same deterministic signals.
- The UI adds a workspace **Investigations** section with status-filtered list, case timeline, status/classification controls and notes. Owner/admin manage; members read-only (`investigation: read/manage`). Every status/classification/description change is audit-logged without storing note content in audit metadata.
- Activity notifications now set `notifications.investigation_id`; event ingestion opens/links the case inside the same transaction as event/notification insertion. Signal counts are aggregated in SQL rather than loading every linked event, and the detail timeline returns at most the latest 200 events (`events_truncated` flags the cut) while `event_count`/`last_event_at` cover the full window.
- Retention cleanup deletes investigations using the same plan activity window anchored on `latest linked event occurred_at` (or `opened_at` when no linked event remains), so note/status updates cannot extend retention by refreshing `updated_at`. Deleting expired events cascades to `investigation_events` and nulls `notifications.investigation_id`.
- Rollout: run migration 0010 (including `idx_investigations_updated_at`) before deploying new API/worker code because new code writes `investigations.credential_id`. Events ingested by old replicas during a rolling deploy are not retroactively grouped (no backfill in v1).
- Investigations are an Essential feature (`plan.features.investigations`): API list/detail/update return `403 plan_upgrade_required` on Free, ingestion does not create or link cases while the feature is off, and the UI shows an upgrade gate. Existing rows are not deleted or migrated when a plan changes; feature checks use the current plan. Hidden cases remain subject to the effective plan's retention cleanup (for example, Free's 7-day window can expire cases and events after a downgrade).
- Deferred from v1: manual open from Activity, assignee/comments tables, and notification aggregation/case-opened alerts.

## Consequences

- `investigations` and `investigation_events` are now populated; users get a case timeline alongside the Activity list and notifications.
- E2E seeding creates a linked investigation to exercise the UI; rule fixtures model denied/failed decoy calls primarily and ignore outcome for prioritization.
