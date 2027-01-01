# Honingbee product direction

**Status:** Working draft
**Date:** 2027-01-01

## Vision

Honingbee helps small and medium businesses in the Netherlands — and eventually beyond — defend against stolen credentials and common security failures without needing a security team.

The decoy service is the first step: it detects when a planted AWS credential is used and tells the organization what happened. The longer-term goal is a focused SME security platform built around three questions:

1. **Is someone using our credentials or access?** — deception and detection (today: AWS decoy keys).
2. **Are we covering the basics?** — a plain-language security baseline checklist with guidance, not a compliance certification.
3. **What do we do when something happens?** — an incident case with evidence, guidance, and a report the SME can hand to its insurer, accountant, IT partner, or supervisor.

Honingbee is not aiming to become a full enterprise SIEM, MSSP SOC platform, or compliance-audit product. It should stay usable by an owner, office manager, or small IT generalist with no security background.

And increasingly: **SMEs will not click through every screen themselves — they will ask an agent to do the work.** An owner or small IT generalist will tell an AI assistant or agent to set up decoys, connect alerts, review activity, prepare an incident summary, or explain what to fix next on the checklist. Honingbee should be easy for those agents to understand and use safely — starting with agent-readable content such as `llms.txt`, prompts and skills, and later adding scoped agent access — while keeping the organization's permissions, approvals, and audit trail intact.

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
- **Agent-friendly and human-accountable.** Publish Honingbee knowledge in formats agents already consume — `llms.txt`, clear markdown/Markdown-friendly pages, versioned prompts and skills — and make every product surface usable through a clear API/MCP contract as well as the UI. Agents get scoped access, never bypass roles or tenant boundaries, and leave an audit trail. High-risk or irreversible actions require human approval, and the organization remains accountable.

## Current foundation

Already built:

- Multi-tenant organizations with roles, invitations, and audit logging.
- English/Dutch UI with a locale switcher.
- Provider-agnostic credential and detection abstractions, AWS-first.
- AWS decoy key provisioning, rotation/revocation, and capacity management.
- Hybrid detection: EventBridge fast path plus S3/BullMQ fallback.
- Slack, Discord and Resend-backed email customer notifications, Resend-backed organization invitation emails, plus platform-admin operational notifications.
- Decoy limit (3 per organization) and Activity view.
- Security baseline checklist (10 sections, 49 items) with EN/NL copy, per-item NCSC/Cbw/CIS framework references, notes/evidence, roles, audit logging and print/export styles.
- Investigations workflow (ADR 0007): deterministic grouping on decoy-key ingestion with one active case per credential, deterministic severity/confidence, status/classification/notes updates, linked event timeline, member read-only access, audit logging, notification linking and retention cleanup.

## Phased roadmap

### Phase 1 — Finish the incident loop

Goal: make the decoy service complete for an SME that has just been alerted.

- Investigations v1 is implemented per [ADR 0007](adr/0007-investigations-phase.md): deterministic grouping, case lifecycle, linked event timeline. Manual open from Activity remains deferred.
- Activity event detail and pagination (implemented).
- Email notifications for invitations (implemented via Resend when configured) and alerts (Resend-backed email channels on Essential when configured).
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
- Stable item IDs, structured content, and public-framework references exposed in the API so agents can read the checklist, explain items, and draft updates safely.
- Optional organization profile (sector, employee band, tools, IT support model, main concerns, Cbw/NIS2 scope guess, crown-jewels note) edited in a dialog and deterministic matching that highlights every applicable checklist item (not a fixed top-5 list) with explainable reasons. The checklist shows one category at a time with per-category progress and focus counts. The profile is self-declared, stored organization-scoped, audit-logged, editable by owners/admins and readable by members. All checklist items stay visible; profile answers never auto-mark items done or make compliance claims.

Initial baseline sections (validated against NCSC, Cbw and CIS Controls v8.1; see [`docs/checklist-validation.md`](checklist-validation.md)):

1. **Assets and risks** — device/software/system inventory, crown jewels, annual risk and supplier review, data retention.
2. **Accounts and sign-in** — MFA on email and Microsoft/Google accounts, unique admin accounts, no shared passwords, password manager, remove ex-employees promptly.
3. **Devices** — supported OS/software versions, automatic updates, disk encryption, screen lock, separate local admin account, endpoint protection, default settings, firewall/remote access, developer release-age/checksum practices and laptop/GitHub decoys (see endpoint security guidebook below).
4. **Backups** — automated backups, tested restore, offline/immutable copy or versioning, backup for email/cloud data.
5. **Email and phishing** — SPF/DKIM/DMARC in place, phishing reporting habit, careful invoice/payment-change process.
6. **People** — simple security awareness and data/device agreements.
7. **Access and vendors** — current list of who has access, least privilege, review external IT supplier and software access, disable unused accounts.
8. **Credentials and API keys** — no secrets in shared documents/chat, use a password manager/secrets vault, review cloud admin roles, remove or rotate unused API keys, use scoped/short-lived credentials for people, CI and AI agents, set spend limits, decoy keys.
9. **Incident readiness** — short incident response plan, know who to call, save Honingbee/Slack/Discord alerts, know how to isolate a device and revoke access, keep an incident log.
10. **Websites and domains** — domain registrar locking, HTTPS, patching CMS/plugins, limit admin access.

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
2. **Updates and release age** — automatic OS/browser/security updates, supported versions, end-of-life plan, browser extensions, release-age/cooldown policy for developer tools and dependencies, disabling auto-upgrades where they bypass the policy, checksums/signatures, emergency security-update exception. See [`endpoint-security-guidebook.md`](endpoint-security-guidebook.md).
3. **Encryption** — full-disk encryption enabled and recovery key stored safely (FileVault/BitLocker), encrypted backups, encrypted USB drives.
4. **Unlock and accounts** — strong device passcode, screen lock timeout, no day-to-day work in local admin accounts, separate admin account for Windows, credential manager.
5. **Malware and endpoint protection** — built-in or modern EDR/antivirus enabled and managed, scan status checked, risky apps removed/restricted.
6. **Network and remote work** — home Wi-Fi password hygiene, WPA2/WPA3, guest network for visitors, company VPN or zero-trust access where needed, risky public Wi-Fi guidance.
7. **Remote support and access** — who can remotely support a device, remove remote tools after support, approval process.
8. **Lost or stolen device** — remote wipe/lock available, disk encryption recovery, procedure to revoke email/cloud sessions, report to insurer/police where applicable.
9. **Backups** — device data backed up to company storage, cleared from personal accounts, phone backup policy.
10. **Honeypots and decoys** — decoy AWS profiles and config files on laptops, decoy GitHub Environments/repos with protected access, rotation and clear detection limits.
11. **Employee habits and offboarding** — phishing and payment-fraud awareness, removable media policy, clean handover of devices and accounts at offboarding.

The guidebook uses the same checklist item/status/note model as the baseline checklist; no separate checker binary is planned for this phase.

Suggested structure for each item:

- What to do.
- Why it matters in one or two sentences.
- How to check it (concrete steps for Windows/macOS/iOS/Android where useful).
- Status (`todo`, `in_progress`, `done`, `not_applicable`) and optional note.

Implementation options for the endpoint guidebook:

- **Start as static localized content** inside the app (guide page plus a checklist template) before building per-device tracking. This keeps the first version cheap and useful.
- **Later, per-device records or checklist runs** if SMEs or IT resellers ask for it: organization-scoped endpoint checklist instances with responses, notes, and export.
- Reuse the same checklist item/status model as the baseline checklist so there is one simple model, not two overlapping systems.

### Phase 4 — Agent-friendly content, prompts and access

Goal: let an SME ask an AI assistant or agent to understand and do routine Honingbee work while keeping the organization in control.

Why this matters:

- Many SME owners will not learn a dashboard; they will ask an assistant to do the work or tell them what to do next.
- Most assistants can already use public `llms.txt`, markdown docs, prompts and lightweight skills; they do not need a full integration before Honingbee becomes useful to them.
- Agent usability is a product surface: agent-readable content first, then scoped authenticated access, with safe authentication, structured content, and human approval boundaries.
- The agent should handle repetitive work (explaining, drafting, setup, reports, next steps) without becoming an unchecked backdoor into customer accounts.

#### 4A — Agent-readable content, prompts and skills (start early)

Status: shipped — public `/llms.txt`, `/llms-full.txt`, markdown guides under `/guides/`, `/prompts.md`, versioned skills under `/skills/`, and in-app **Copy AI prompt** actions. See [`agent-content.md`](agent-content.md).

This is the cheapest and highest-leverage layer; it can ship as soon as the checklist and guidebook content exists.

- **`llms.txt` on the public site:** a concise, stable map of Honingbee for agents at `https://honingbee.com/llms.txt` (plus an optional `llms-full.txt` with expanded markdown). It should explain what Honingbee is, who it is for, links to public guides/checklists, key terminology (decoy, honeypot, activity, investigation), safety/disclaimer boundaries, and where agents can find current product docs. No customer data, secrets, or internal admin details.
- **Markdown-friendly documentation:** public product, checklist, endpoint guidebook and incident guidance pages should have clean markdown or `.md` equivalents (or be fetchable in markdown) so agents can read and quote them accurately. Keep one source of truth with the in-app content.
- **Versioned skills:** publish a small Honingbee skill package in the Agent Skills style (`SKILL.md` plus reference files and optional scripts), for example:
  - **Honingbee setup helper** — explains decoys, helps draft a decoy placement plan, walks through Slack/Discord alert setup, and tells the user what it cannot do without an authenticated connection.
  - **SME security baseline** — uses the validated checklist structure to explain items, tailor them to the SME's context, and cite NCSC/Cbw/CIS references.
  - **Endpoint security guidebook** — practical device checklist and guidance for Windows/macOS/iOS/Android.
  - **Incident helper** — helps an SME interpret a decoy alert, draft an incident log and prepare a summary for its insurer, accountant or IT partner.
  - Include a plain prompt fallback for clients that do not support skills; skills should be versioned and include the self-assessment/not-certified disclaimer and clear limits.
- **Prompt pack:** ready-to-copy prompts for common SME asks, e.g. "Help me set up my first decoy and where to plant it", "Review my checklist and tell me the next three things to fix", "Help me understand this decoy activity and what to do now", "Prepare an incident summary from this timeline". Prompts should work without access to Honingbee, ask for missing facts instead of inventing them, and point to Honingbee sign-in when the user needs actual setup.
- **Safety and citation rules:** all published content should tell agents what they may infer, what is self-assessed, what requires a human (MFA, payments, identity verification, physical device checks), and never present Honingbee content as a certification or guarantee. Content should be safe to feed to an untrusted model: no hidden prompt instructions, no secrets, no customer examples that leak data.
- **In-product handoff:** after shipping the public content, add "Ask an AI assistant" / "Copy prompt" / "Copy checklist context" actions in the checklist and incident views so users can bring Honingbee content into their preferred agent. These copy prompts or structured context only; they never expose credentials unless the user explicitly reveals a key.
- **Keep content in sync:** checklist items/IDs, framework references and guidebook sections should be generated from or checked against the in-app source so `llms.txt`, skills and prompts do not drift from the product.

#### 4B — Authenticated agent access (later)

Once the content layer is useful, add safe ways for agents to read and act inside a customer organization:

- **API-first contract:** publish an OpenAPI spec with stable resource IDs, consistent JSON, structured error codes, cursor pagination/filtering, and idempotency keys for creates. Agents use the same authenticated API and authorization rules as the UI; no hidden agent-only backend path.
- **MCP server:** a remote MCP server (streamable HTTP) exposing:
  - **Read tools:** list decoys and credential metadata, list activity/events, get checklist progress and framework references, read investigations/cases, list notification channels/deliveries, read organization/roles.
  - **Safe-write tools:** create/update decoy metadata, update checklist status or draft notes with confirmation, create/update Slack/Discord channels, add investigation notes, generate an incident summary. Owner/admin permissions remain enforced server-side.
  - **Resources/prompts:** checklist items, endpoint guidebook and incident playbooks as structured content with stable IDs and EN/NL text, plus framework references the agent can cite.
- **Agent authentication:** keep Google-only auth for humans. Agents use organization-scoped OAuth consent (OAuth 2.1 / MCP auth) or revocable app credentials with least-privilege scopes such as `read`, `checklist:write`, `decoys:write`, `notifications:manage`. Tokens must expire, be revocable, be rate-limited, and never reuse an employee's browser session.
- **Audit and actor context:** audit logs distinguish human, `agent`, and system actors, including which user authorized the agent/token, which client it was, and what action was taken. The authorizing organization member remains accountable.
- **Secrets handling:** creating a decoy key returns the secret once. Agents must not log, persist, or send secrets to third parties. Prefer an explicit one-time reveal/copy handoff over automatically placing keys into external repos until scoped, least-privilege integrations exist.
- **Human-in-the-loop boundaries:** read-only by default. Destructive or high-risk actions (delete/revoke a key, disable a notification channel, resolve/dismiss an investigation, make compliance claims) require explicit confirmation or approval. Agents may draft checklist notes/status, but must not mark self-assessed items as verified or done without user confirmation and evidence. No autonomous remediation of customer cloud/identity systems.
- **Prompt-injection and tenant boundaries:** treat decoy names, notes, event fields, and other tenant content as untrusted data, not instructions. Agents must not be able to escape organization scope or role permissions through tool input, and tool responses should keep data structured and minimal.
- **Structured knowledge and reports:** reports should be available both human-readable and as structured markdown/JSON.
- **Automation triggers (later):** start with agent polling and the existing notification channels. Add an organization webhook/event feed for agents (new decoy activity, checklist change, investigation change) once authorization, replay protection, and rate limiting are in place.

What to avoid in Phase 4:

- Publishing customer data, secrets, internal platform-admin details, or unvetted claims in `llms.txt`, skills or prompts.
- Letting an agent behave as if it is connected to Honingbee when it only has public content; prompts must say when the user needs to sign in or do something manually.
- Shared employee accounts or a single write-all token for agents.
- Returning raw secrets to an agent by default or letting agents place decoy keys into repositories without explicit user action.
- Letting an agent bypass tenant isolation, roles, audit logging, or the platform-admin boundary.
- Claiming an agent can complete physical, identity-verification, or approval steps that genuinely require a human.

### Phase 5 — Expand beyond AWS decoys

Goal: cover the tools Dutch SMEs actually use, using the same detection/notification/investigation pipeline.

Priority order, subject to customer discovery:

1. **Microsoft 365 / Entra ID** — most Dutch SMEs are Microsoft shops. Decoys and detections for sign-ins, tokens, or planted documents; reuse the case workflow and notifications. Planning details and spikes are in [ADR 0010](adr/0010-microsoft-365-entra-id-decoys.md).
2. **Google Workspace** — same pattern for Google-first SMEs.
3. **DNS, domains, and documents/canary traps** — low-cost traps that fit the same "if this is touched, alert us" model.
4. **Email and phishing reports** — a simple "report suspicious email" intake tied to cases, if it fits the workflow without turning Honingbee into an email gateway.

Stay narrow: one provider integrated well with the existing pipeline is better than several shallow integrations.

### Phase 6 — Partner and distribution readiness

Goal: let the Dutch channel sell and operate Honingbee, without building a full MSSP platform early.

- A partner/MSP view to manage multiple client organizations and generate client reports.
- White-label or co-branded reports/checklists for accountants and IT resellers.
- Shared checklist templates or recommendations from partners.
- Only build this when demand is validated; keep organization boundaries and roles clean now so it can be added later.

### Additional candidate features

Surfaced during product review; not yet assigned to a phase. Each should reuse existing primitives (auth, organizations, audit logs, notifications, localized content) rather than create parallel systems.

- **Microsoft OAuth sign-in:** add “Sign in with Microsoft” alongside Google via the existing auth stack. This reduces friction for Microsoft-heavy Dutch SMEs while keeping Google working. Document the redirect/callback URLs and app registration; decide whether first-time Microsoft sign-ins create users directly; keep it configurable/allowlisted until verified in production. Human auth only — agent auth stays separate (Phase 4B).
- **Guided onboarding:** a short setup wizard/checklist for new organizations: create the first decoy → copy the key once → plant it → verify detection with a safe AWS call (for example `aws sts get-caller-identity --profile work`) → connect Slack/Discord/email alerts. Use realistic innocuous profile/file/environment names for planted decoys rather than labeling them as decoys. Track activation steps, show success when the first activity arrives, and allow skipping/resuming. Reuse honeytokens, credentials, notifications and audit logs; never log or re-display secrets after the one-time reveal.
- **Copyable placement snippets:** localized EN/NL copyable instructions and snippets for common placements: a separate local AWS profile (`~/.aws/credentials` and `~/.aws/config`), a GitHub Actions/CI environment secret, a realistic private-repository `.env`, and a README/config placement. Use realistic innocuous names consistent with normal projects (not `decoy` or `honeypot`) and record placement in Honingbee rather than labeling the planted artifact. Include rotation guidance and the GitHub secret-scanning caveat; never auto-commit or inject keys. Derive copy from the endpoint guidebook content so it stays in sync.
- **Plain-language operation explanations:** in Activity/event detail, explain common AWS operations in plain EN/NL (for example `sts:GetCallerIdentity`, `iam:ListUsers`, `ec2:DescribeInstances`, `s3:ListBuckets`) and what to do next. Use a static curated mapping rather than AI/ML, clearly separate what the event proves from what is unknown, and keep detection wording consistent with the public guides.
- **Audit log viewer/export:** an owner/admin UI to view, filter and export organization-scoped audit logs (actor, action, target, time, metadata) with pagination. Keep it strictly tenant-scoped (no platform-admin data), respect audit retention, keep exports formula-safe, and audit the export itself. Member access is read-only or hidden per role.
- **GDPR data export/delete and DPA support:** a clear organization data export (organization settings, checklist responses/notes, decoy metadata without secrets, activity events, notifications, audit logs where appropriate) and a deletion/erasure workflow that first revokes/deletes active provider credentials, respects billing/retention obligations, records the deletion in audit history and preserves tenant isolation. Publish a DPA and subprocessor list (AWS, hosting, Stripe, email/chat providers) plus data-location, retention and breach-contact details after legal review. Validate scope and wording with qualified Dutch legal/privacy counsel before marketing these as compliance features.

## Monetization

Honingbee should feel easy and trustworthy to an SME owner before it asks for a credit card. The monetization model should match the product direction: low-friction self-service, clear limits, no per-seat complexity, and channel-friendly options for Dutch IT resellers, accountants and insurers.

### Monetization principles

- **Free basics build trust.** The security checklist and framework explanations should stay free. They are useful, demonstrate expertise, and feed the agent-friendly content/skills direction.
- **Charge for ongoing protection and proof.** Paid value comes from continuous decoy detection, provider coverage, alerts, retention/export, incident reports, and partner workflows.
- **Price per organization, not per employee seat.** SMEs dislike per-user pricing and it discourages sharing access with an IT supplier or accountant. Employee bands should not be inferred from the optional checklist profile for pricing, because that profile is described as being used only for checklist suggestions.
- **Keep plans few and easy to understand.** Two self-service plans plus a partner plan is easier to sell and explain than a matrix with many add-ons.
- **No per-alert usage pricing.** Decoy triggers can spike; anxiety about alert costs undermines the product. Bound cost through plan limits (decoys, providers, retention, channels) and rate-limit agent access instead.
- **Include agent usage.** `llms.txt`, skills and prompts are free marketing/distribution; authenticated agent/API/MCP access should be included in paid plans with fair-use rate limits, not billed per token in this phase.
- **Never monetize customer data.** No selling event data, no advertising, no broker-like commissions without explicit partner/legal review. Trust is the core asset.

### Packaging and tier contents (to validate, not final)

The tiers should be sold on **outcomes and limits**, not a long list of features. Four plans are enough: Free, Essential, Business and Partner/MSP. Everything security-critical that a user needs to understand a triggered decoy stays available; paid tiers add capacity, history, proof, providers and multi-client workflows.

| | **Free** | **Essential** | **Business** | **Partner / MSP** |
| --- | --- | --- | --- | --- |
| **Best for** | Orientation, zzp, smallest SMEs trying the product | Small SME that wants ongoing decoy monitoring | SME with multiple cloud tools, longer retention or reporting needs | IT reseller, accountant or insurer managing multiple SMEs |
| **Indicative price** | €0 | ~€29–39 per organization/month (test €29/€39/€49); annual ~€290–390 | ~€59–99 per organization/month | Per-client wholesale or annual agreement; validated with 3–5 partners first |
| **Security checklist** | All 49 items, framework references, optional org profile, suggested focus, print | Everything in Free | Everything in Free | Everything in Free per client + shared templates/recommendations |
| **Agent-facing public content** | `llms.txt`, markdown guides, skills, prompts, copy-prompt actions | Everything in Free | Everything in Free | Everything in Free + partner/client context pack (later) |
| **Decoys** | Up to 3 decoys | Up to 10 decoys | Up to 25 decoys | Per-client allocation with volume tiers |
| **Providers** | AWS decoy keys | AWS decoy keys | AWS + Microsoft 365/Entra ID + Google Workspace (when built) | Same as Business per client |
| **Notification channels** | 1 channel (Slack or Discord) | Up to 3 channels (Slack, Discord or email alerts) | Up to 10 channels (Slack, Discord or email alerts) | Per client; client-specific channels |
| **Activity and history** | Recent activity (view cutoff 7 days or latest 50 events) | 90-day activity/incident view, event detail and pagination when built | 12-month view | 12-month view per client |
| **Investigations workflow** | — | Yes (grouping, case status, linked timeline) | Yes | Yes, across client organizations |
| **Incident summary and reports** | Basic activity view and checklist print | PDF/print incident summary for insurer, accountant or IT partner | Essential + co-branded/partner-branded reports and shareable read-only report links (when built) | Client-branded reports, consolidated client overview, shared checklist templates |
| **Authenticated agent/API/MCP access** | — (public content only) | Included with fair-use limits, when built | Included with expanded rate limits | Scoped multi-client access for the partner |
| **Members and roles** | Standard organization members and roles | Standard members and roles | Standard members and roles | Partner staff with access to assigned client organizations |
| **Support** | Self-service docs and community/help content | Email support, best effort | Priority email support | Partner onboarding, priority support and commercial terms |

**What drives upgrades**

- **Free → Essential:** need for more than 3 decoys (Essential allows 10), email alerts alongside Slack/Discord, more than one notification channel, longer than a week of activity, CSV activity export, investigation cases, an incident summary to share with an insurer/accountant/IT partner, or authenticated agent access.
- **Essential → Business:** Microsoft 365/Entra ID or Google Workspace coverage, more than 10 decoys, more notification channels, 12-month retention, co-branded or shareable reports, expanded agent/API limits.
- **Business → Partner:** need to manage multiple client organizations, co-brand reports, reuse checklist templates across clients, or buy wholesale per-client licenses.

**What should not be paywalled**

- The baseline security checklist, framework explanations and self-assessment disclaimer.
- Public `llms.txt`, skills, prompts and guidebook content — these are distribution and trust-building.
- Immediate awareness that a decoy was triggered and basic event details; never hold an active security warning hostage to an upgrade.
- Basic organization roles/members or the ability to export data before downgrade/cancellation.
- Any claim of compliance or certification at any tier — no tier should imply NIS2/CIS/ISO compliance.

**What should not be a separate add-on (keep pricing simple)**

- No per-seat charges for employees, accountants or IT suppliers viewing the organization.
- No per-alert or per-notification charges; keep plan limits instead.
- No separate "agent pack" for public content; authenticated agent usage is included in paid plans with fair-use rate limits.
- No confusing add-on matrix for extra channels or retention; use clean tier boundaries and allow annual/partner agreements for exceptions.

Early-stage alternative: launch with **Free checklist + single paid Essential plan around €29–39/month per organization** (with a 14-day trial) and skip Business/Partner packaging until customers ask for more providers, decoys or reporting. The tier contents above are the target model, not a reason to build every feature before launching.

### Initial pricing validation (public comparables, fetched 2027-01-01)

Public pricing pages were checked for adjacent SME security products. These are list prices or "starting at" prices, not street prices or Dutch partner quotes.

| Vendor | Public pricing | What it suggests for Honingbee |
| --- | --- | --- |
| **KnowBe4** (security awareness training) | EU list price (monthly per seat, 3-year term): €2.28–€3.56 for 25–50 seats, dropping to €2.02–€3.23 for 51–100 seats. At 25 seats that is roughly €57–€89/month before tax; 50 seats is roughly €114–€178/month. | Even a single-purpose awareness training product starts above our Essential hypothesis once an SME has 25+ staff. €25–39/month for an organization-wide checklist + decoy monitoring is not obviously too expensive, especially with no per-seat pricing. |
| **Phished** (Belgian/Dutch security awareness + human risk platform) | Public NL page: "vanaf €165/maand", quote-based, price depends on plan and number of people. | The market is used to quote-based sales and four-figure annual budgets for people-focused security platforms. A self-service €29–39/month entry plan is a clear low-friction alternative, not a premium price. |
| **Huntress** (managed EDR/ITDR/SAT/SIEM, 24/7 SOC) | Public MSRP in USD/month: Managed EDR $8.99/endpoint, Managed ITDR $4.80/identity, Managed SAT $2.08/learner, Managed SIEM $4.00/source. Direct purchases require a 50-seat minimum per product; MSP purchases have no minimum and are channel-first. | For a 10-person SME, EDR ($89.90) + ITDR ($48.00) + SAT ($20.80) is about $159/month before partner margin. Honingbee's Essential/Business prices sit comfortably below managed detection, which fits a narrower product with no 24/7 SOC promise. Do not imply managed detection/SOC coverage at these prices. |
| **Guardey** (Dutch/EU security awareness platform) | Quote-based per employee per month, volume discounts, 14-day free trial, 500+ organizations. | Confirms that Dutch SMEs and their partners accept quote/trial motions and per-employee pricing in this category, leaving room for a simpler per-organization alternative. |
| **Canarytokens / basic honeytokens** | Free basic canary-token tooling exists. | Pure token generation has low willingness to pay. The paid value must be the managed workflow: AWS provisioning, detection, alerts, incident evidence, checklist, retention, reporting and agent/API access — not access to a token itself. |

Initial conclusions:

- **Essential at €29–39/month per organization is credible and likely conservative**, not overpriced. Test €29 vs €39 vs €49 rather than starting below €25; below that may signal "toy" and leave too little room for support and channel margin. Annual pricing around €290–390 (roughly two months free) is reasonable.
- **Business at €59–99/month is plausible** for SMEs that need Microsoft 365/Entra ID or Google Workspace coverage, more decoys/channels, longer retention and co-branded reports. Keep it feature-led; do not promise managed SOC or incident response at this price.
- **Free tier needs discipline.** Since basic canary tokens are free, a free decoy allowance is a marketing cost, not a moat. Keep Free to checklist + agent content + 3 decoys with 1 notification channel and 7-day history; be ready to tighten limits if AWS/abuse costs or conversion do not justify it.
- **Partner pricing should be wholesale, not public.** Comparable vendors are channel-first and quote-based. Start with a per-client partner price roughly 25–40% below self-service, annual commitment and volume thresholds, and validate with 3–5 Dutch MSPs before publishing anything.
- **Charge per organization with explicit limits.** The comparables support the decision to avoid per-seat pricing for SMEs; €25–39 lands well below per-employee training platforms while remaining easy to approve. Keep no per-alert fees and include agent/API usage with fair-use limits.
- **Biggest pricing risk:** an SME may see only "a few decoy keys" and compare it to free Canarytokens. Packaging and messaging must sell the outcome: fast detection of stolen credentials, a guided checklist with framework references, incident evidence for insurer/accountant/IT partner, and agent-friendly guidance — all in plain Dutch.
- **Next validation step:** run 10–15 short interviews with Dutch SME owners and 3–5 MSPs/accountants, test a pricing page with €29/€39/€49 options, and offer a paid pilot/pre-sale. Ask what they already spend on IT support, awareness training and insurance, and whether annual invoicing or monthly iDEAL is preferred.

### Billing and commerce

- Dutch SMEs expect **iDEAL**, card, SEPA direct debit and annual invoicing; use a payment provider that supports these (Mollie or Stripe, depending on tax/accounting setup).
- Support **monthly and annual billing**, with annual discount and proper Dutch invoices including VAT/BTW details.
- Offer a **14-day trial** on paid features if a free decoy tier creates capacity cost; alternatively keep free tier tiny and limit retention.
- Keep cancellation/downgrade clean: no surprise lockout of incident data; define grace period and export before downgrade.

### Cost and margin guardrails

- Main variable costs: AWS honeytoken accounts (CloudTrail/S3/EventBridge), Postgres/Redis/VPS, notification delivery and email, support time, and future provider API costs.
- Current decoy limit (3 per organization) and 30-day S3 log retention bound infrastructure cost; add Postgres retention cleanup before offering long retention tiers.
- Monitor monthly AWS cost per active organization, decoy provisioning cost, notification volume and support time per plan. Keep gross margin healthy enough for a small self-hosted team; revisit limits before adding a free decoy tier or longer retention.
- Avoid unlimited plans early; cap decoys, channels, retention and agent rate limits explicitly.

### Channels and expansion

- **Self-service** is the default for SMEs: free checklist and agent prompts bring people in; decoy setup and a real alert convert to paid.
- **IT suppliers/MSPs and accountants** are the main distribution channel; a partner plan with multi-client management and co-branded reports can monetize both the SME and the partner.
- **Insurers** may value incident evidence/checklist summaries; explore referral/partner arrangements later, with legal and privacy review before exchanging any data.
- **Branch associations** can receive free checklists/guides as lead generation, with paid monitoring as the upsell.

### Monetization metrics and open questions

Track: free-to-paid conversion, activation (first decoy planted + alert channel connected), checklist completion, expansion to Business/partner, churn, annual vs monthly mix, partner-sourced revenue, infrastructure cost per active organization, and support cost per plan.

Open questions:

- Should the free tier include one live decoy, or should the decoy workflow be trial-only while the checklist stays free?
- What price point is acceptable to a Dutch SME owner for a single paid plan, and does annual invoicing beat monthly card payments?
- Will IT suppliers/accountants pay per client, take a margin, or prefer to resell a per-client license?
- Should incident summary/report exports be in Essential or Business?
- How much authenticated agent/API/MCP usage should be included before fair-use limits matter?
- Do insurers or accountants want a shareable read-only checklist/incident report, and who pays for that capability?

## Non-goals for now

- Full SIEM/log management or a 24/7 SOC.
- Automated response actions or endpoint agents; agents operate Honingbee with approval, not customer endpoints on their own.
- Generic vulnerability scanning and asset discovery.
- AI/ML scoring or autonomous remediation without human approval.
- Compliance certification or formal audit readiness claims.
- Threat-intelligence enrichment and cross-organization correlation.

## How to sequence the work

1. Finish investigations, activity detail, email alerts, retention cleanup, and the incident summary.
2. Ship the baseline security checklist as an organization-scoped, localized, self-attested workflow with export and stable API content for agents.
3. Ship the endpoint security guidebook as localized static content plus checklist template; only add per-device tracking if customer feedback justifies it.
4. Publish the affordable agent-friendly content layer: `llms.txt`, markdown docs, versioned skills, prompts and copy-prompt actions sourced from the same checklist/guidebook content.
5. Add authenticated agent access: OpenAPI contract, scoped OAuth/agent auth, audit actor types, and an MCP server with read tools and approved safe-write tools.
6. Add one non-AWS provider (Microsoft 365 / Entra ID) using the existing pipeline.
7. Validate partner/MSP demand and design that surface.

The first five items reuse the current platform primitives and compound: the checklist and guidebook give agents structured knowledge to work with, the public `llms.txt`/skills/prompts make that knowledge usable immediately, and authenticated agent access later lets agents act inside Honingbee with approval. A second provider integration is more valuable once the incident loop and agent surface are in place.

## Open questions

- Which Dutch baseline items must be there on day one for credibility with SMEs, insurers, accountants, and IT resellers?
- Should checklist progress be shareable via an expiring read-only link for an accountant/insurer, or is PDF/print export enough?
- What does a useful incident summary contain for a Dutch insurer or accountant, and in what format?
- Which Microsoft 365 / Entra ID decoy or detection surface is both technically feasible and valuable to an SME?
- Which agent clients should be first-class (Claude, ChatGPT, Microsoft Copilot, custom MCP clients), and which skill/prompt format gives the widest useful coverage?
- What should `llms.txt` expose publicly versus keep behind sign-in, and how do we version skills/prompts so they stay aligned with the product?
- Which Honingbee actions may an agent perform directly versus requiring explicit approval, and how should that approval be shown to the user?
- How should an agent receive a newly generated decoy key without leaking it into logs or model context?
- What Dutch copy and terminology need native review before launch?
