# Honingbee product direction

**Status:** Working draft
**Date:** 2026-12-31

## Vision

Honingbee helps small and medium businesses in the Netherlands — and eventually beyond — defend against stolen credentials and common security failures without needing a security team.

The decoy service is the first step: it detects when a planted AWS credential is used and tells the organization what happened. The longer-term goal is a focused SME security platform built around three questions:

1. **Is someone using our credentials or access?** — deception and detection (today: AWS decoy keys).
2. **Are we covering the basics?** — a plain-language security baseline checklist with guidance, not a compliance certification.
3. **What do we do when something happens?** — an incident case with evidence, guidance, and a report the SME can hand to its insurer, accountant, IT partner, or supervisor.

Honingbee is not aiming to become a full enterprise SIEM, MSSP SOC platform, or compliance-audit product. It should stay usable by an owner, office manager, or small IT generalist with no security background.

## Positioning

For Dutch SMEs, the clearest story is:

> **Honingbee detects attackers who use stolen credentials and gives you a clear incident report and a practical security checklist.**

Why this wedge matters:

- Most Dutch SMEs do not run a security team or a SOC.
- Their realistic threats are stolen credentials, phishing, lost devices, weak backups, and unpatched software.
- They buy through accountants, IT resellers/MSPs, insurers, and branch associations; trust and plain Dutch language matter more than a large feature list.
- Existing enterprise tools are too expensive, too complex, and assume in-house security expertise.
- Evidence of detected misuse plus an actionable checklist is more useful to an SME than another dashboard.

## Product principles

- **Plain language, Dutch first.** UI copy and generated documents should be understandable to a non-technical owner. English and Dutch stay supported; Dutch is the primary market language.
- **Evidence over scores.** Show what actually happened, when, from where, and what to do next. Avoid vague risk scores without explanation.
- **Self-assessment is allowed, but labeled.** Checklist answers are the organization's own statements unless Honingbee actually verified them. Do not imply certification or compliance.
- **Tenant isolation and minimal disclosure.** Every case, checklist, and report belongs to one organization. Never expose secrets, access key IDs, or raw provider payloads in customer outputs.
- **Reuse the existing pipeline.** New security checks and product surfaces should reuse organizations, roles, audit logs, notifications, localization, and the provider/detection architecture rather than creating parallel systems.
- **No new third-party data sharing by default.** Self-assessment checklists and endpoint guides can run entirely inside the platform without sending customer data to external services.

## Current foundation

Already built:

- Multi-tenant organizations with roles, invitations, and audit logging.
- English/Dutch UI with a locale switcher.
- Provider-agnostic credential and detection abstractions, AWS-first.
- AWS decoy key provisioning, rotation/revocation, and capacity management.
- Hybrid detection: EventBridge fast path plus S3/BullMQ fallback.
- Slack and Discord customer notifications, plus platform-admin operational notifications.
- Decoy limit (3 per organization) and Activity view.
- Investigation tables and design direction in [ADR 0007](adr/0007-investigations-phase.md).

## Phased roadmap

### Phase 1 — Finish the incident loop

Goal: make the decoy service complete for an SME that has just been alerted.

- Implement investigations per [ADR 0007](adr/0007-investigations-phase.md): deterministic grouping, case lifecycle, linked event timeline, manual open from Activity.
- Activity event detail and pagination.
- Email notifications for invitations and — importantly — alerts, so organizations without Slack/Discord can still use Honingbee.
- Data retention cleanup for Postgres `events`, `notifications`, and `audit_logs` (S3 logs already expire after 30 days).
- A downloadable incident summary (PDF or print-friendly page) that an SME can hand to its insurer, accountant, IT partner, or supervisor. This is a concrete NL-specific differentiator and reuses existing event/audit data.

### Phase 2 — Security baseline checklist

Goal: turn Honingbee from "decoy alerts" into a lightweight security platform without becoming a scanner or compliance suite.

This is the easiest next product surface to integrate because it needs no new infrastructure: organizations, roles, localization, audit logs, and notifications already exist.

Scope:

- A guided checklist per organization covering practical SME security basics.
- Each item has a title, plain-language explanation, "why this matters", concrete steps, an optional link to a guide, and a status: `todo`, `in_progress`, `done`, `not_applicable`.
- Owners/admins can update status and add a short note or evidence reference (for example "BitLocker enabled via Intune" or a document link). Members can read progress.
- Organization-wide progress overview (not a numerical security score by default; a simple completed count per section is clearer and less misleading).
- Optional lightweight "verified by Honingbee" badges only for facts the platform can actually observe. For example, a future AWS connection check could verify CloudTrail is enabled or root MFA is active. Keep self-attested and verified items visibly distinct.
- Localized in English and Dutch from the start.
- Exportable/printable checklist for an organization's records.

Initial baseline sections (first draft, to refine with Dutch SME input):

1. **Accounts and sign-in** — MFA on email and Microsoft/Google accounts, unique admin accounts, no shared passwords, password manager, remove ex-employees promptly.
2. **Devices** — supported OS versions, automatic updates, disk encryption, screen lock, separate local admin account, endpoint protection (see endpoint security guidebook below).
3. **Backups** — automated backups, tested restore, offline/immutable copy or versioning, backup for email/cloud data.
4. **Email and phishing** — SPF/DKIM/DMARC in place, phishing reporting habit, awareness basics, careful invoice/payment-change process.
5. **Access and vendors** — current list of who has access, least privilege, review external IT supplier and software access, disable unused accounts.
6. **Cloud and secrets** — no secrets in shared documents/chat, use a password manager, review cloud admin roles, remove unused API keys.
7. **Incident readiness** — know who to call, save Honingbee/Slack/Discord alerts, keep a simple incident contact list, know how to isolate a device and revoke access.
8. **Websites and domains** — domain registrar locking, HTTPS, patching CMS/plugins, backups, limit admin access.

What to avoid in Phase 2:

- A full vulnerability scanner or asset discovery agent.
- Certification claims (NIS2, ISO 27001, CIS) unless backed by real evidence and legal review.
- A custom rule builder or a large framework import (ISO/NIS2 mappings can come later as optional references).
- Certifying self-attested items as verified.

### Phase 3 — Endpoint security guidebook and checklist

Goal: a practical, printable and in-app guide that helps Dutch SMEs secure the laptops and phones they actually use, with a checklist they can complete per device or across the organization.

Keep it framework-agnostic initially: "the basics any SME device should have" rather than a specific product or standard.

Proposed sections:

1. **Know what you have** — device inventory, owner, purpose, serial/asset tag, phone/tablet coverage.
2. **Updates** — automatic OS and application updates, supported versions, plan for end-of-life devices, browser extensions.
3. **Encryption** — full-disk encryption enabled and recovery key stored safely (FileVault/BitLocker), encrypted backups, encrypted USB drives.
4. **Unlock and accounts** — strong device passcode, screen lock timeout, no day-to-day work in local admin accounts, separate admin account for Windows, credential manager.
5. **Malware and endpoint protection** — built-in or modern EDR/antivirus enabled and managed, scan status checked, risky apps removed/restricted.
6. **Network and remote work** — home Wi-Fi password hygiene, WPA2/WPA3, guest network for visitors, company VPN or zero-trust access where needed, risky public Wi-Fi guidance.
7. **Remote support and access** — who can remotely support a device, remove remote tools after support, approval process.
8. **Lost or stolen device** — remote wipe/lock available, disk encryption recovery, procedure to revoke email/cloud sessions, report to insurer/police where applicable.
9. **Backups** — device data backed up to company storage, cleared from personal accounts, phone backup policy.
10. **Employee habits and offboarding** — phishing and payment-fraud awareness, removable media policy, clean handover of devices and accounts at offboarding.

Suggested structure for each item:

- What to do.
- Why it matters in one or two sentences.
- How to check it (concrete steps for Windows/macOS/iOS/Android where useful).
- Status (`todo`, `in_progress`, `done`, `not_applicable`) and optional note.

Implementation options for the endpoint guidebook:

- **Start as static localized content** inside the app (guide page plus a checklist template) before building per-device tracking. This keeps the first version cheap and useful.
- **Later, per-device records or checklist runs** if SMEs or IT resellers ask for it: organization-scoped endpoint checklist instances with responses, notes, and export.
- Reuse the same checklist item/status model as the baseline checklist so there is one simple model, not two overlapping systems.

### Phase 4 — Expand beyond AWS decoys

Goal: cover the tools Dutch SMEs actually use, using the same detection/notification/investigation pipeline.

Priority order, subject to customer discovery:

1. **Microsoft 365 / Entra ID** — most Dutch SMEs are Microsoft shops. Decoys and detections for sign-ins, tokens, or planted documents; reuse the case workflow and notifications.
2. **Google Workspace** — same pattern for Google-first SMEs.
3. **DNS, domains, and documents/canary traps** — low-cost traps that fit the same "if this is touched, alert us" model.
4. **Email and phishing reports** — a simple "report suspicious email" intake tied to cases, if it fits the workflow without turning Honingbee into an email gateway.

Stay narrow: one provider integrated well with the existing pipeline is better than several shallow integrations.

### Phase 5 — Partner and distribution readiness

Goal: let the Dutch channel sell and operate Honingbee, without building a full MSSP platform early.

- A partner/MSP view to manage multiple client organizations and generate client reports.
- White-label or co-branded reports/checklists for accountants and IT resellers.
- Shared checklist templates or recommendations from partners.
- Only build this when demand is validated; keep organization boundaries and roles clean now so it can be added later.

## Non-goals for now

- Full SIEM/log management or a 24/7 SOC.
- Automated response actions or endpoint agents.
- Generic vulnerability scanning and asset discovery.
- AI/ML scoring or autonomous remediation.
- Compliance certification or formal audit readiness claims.
- Threat-intelligence enrichment and cross-organization correlation.

## How to sequence the work

1. Finish investigations, activity detail, email alerts, retention cleanup, and the incident summary.
2. Ship the baseline security checklist as an organization-scoped, localized, self-attested workflow with export.
3. Ship the endpoint security guidebook as localized static content plus checklist template; only add per-device tracking if customer feedback justifies it.
4. Add one non-AWS provider (Microsoft 365 / Entra ID) using the existing pipeline.
5. Validate partner/MSP demand and design that surface.

The first three items all reuse the current platform primitives, which is why the checklist and guidebook are a pragmatic next step before a second provider integration.

## Open questions

- Which Dutch baseline items must be there on day one for credibility with SMEs, insurers, accountants, and IT resellers?
- Should checklist progress be shareable via an expiring read-only link for an accountant/insurer, or is PDF/print export enough?
- What does a useful incident summary contain for a Dutch insurer or accountant, and in what format?
- Which Microsoft 365 / Entra ID decoy or detection surface is both technically feasible and valuable to an SME?
- What Dutch copy and terminology need native review before launch?
