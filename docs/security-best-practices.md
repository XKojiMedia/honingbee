# Security best practices and change checklist

This document is the security checklist agents and contributors evaluate changes against. It is based on the AWS IAM role security principles summarized in Wiz's [AWS IAM Roles: A Security Review](https://www.wiz.io/academy/cloud-security/aws-iam-roles) (accessed 2026-12-27), adapted to Honingbee's AWS account/role setup and application security rules. Read it alongside [`docs/security-guidelines.md`](security-guidelines.md).

This is a review aid, not a substitute for AWS security tooling or expert review. If a change touches IAM, trust policies, credentials, auth, tenant boundaries, or outbound network integrations, complete the checklist before merging and request the Security check bot review when available.

## IAM fundamentals to keep in mind

- **IAM user** = long-lived identity with permanent credentials (password/access keys).
- **IAM role** = assumable identity with no long-term credentials; STS issues temporary credentials when a trusted principal assumes it.
- **IAM policy** = permission document, not an identity. A role needs both a **trust policy** (who can assume it) and a **permissions policy** (what it can do).

## Key risks to check for

1. **Overly permissive roles/policies** — wildcard actions/resources (`*`), broad admin policies, or access beyond the task's need. If compromised, these increase blast radius.
2. **Misconfigured trust policies** — wildcard principals, trusting an entire AWS account without conditions, or public/untrusted service principals.
3. **Privilege escalation paths** — identities that can create/modify IAM users, roles, or policies, attach permissions, or `sts:AssumeRole` into more-privileged identities.
4. **Stale/unused roles and credentials** — forgotten roles, unused users, or unrotated long-term keys remain attack targets.

## IAM security checklist

### Least privilege

- [ ] Every action is explicitly scoped to what the use case requires — no wildcard actions (`iam:*`, `s3:*`, `*`) and no broad `Resource: "*"` unless the AWS action requires it (document why).
- [ ] Resources are limited to exact ARNs/prefixes needed (for example a single S3 bucket and `AWSLogs/<account-id>/*`, or IAM user names matching `ht-*`).
- [ ] Changes to existing policies/pass-roles do not silently expand permissions; describe the new capability and who needs it.
- [ ] Separate duties where practical: detection/log-reading access is not needlessly combined with credential-provisioning access. Document accepted trade-offs (Honingbee currently shares the `honingbee-platform` IAM user across API and worker by explicit decision; keep that blast radius in mind when adding permissions).

### Conditions in policies and trust policies

- [ ] Trust policies name exact principals/accounts/roles — never wildcard principals or broad public access.
- [ ] Cross-account role assumption uses `sts:ExternalId` (already required by the honeytoken provisioning role trust) and does not remove that condition.
- [ ] Service-principal policies include `aws:SourceArn` and `aws:SourceAccount` where applicable (CloudTrail S3 bucket policy does this).
- [ ] Sensitive S3/data policies deny insecure transport (`aws:SecureTransport: false`) and restrict paths/ACLs as needed (existing bucket policy does this).
- [ ] Use additional conditions (MFA, source IP/VPC/network, time, tags, permission boundaries) where the risk justifies it; if not feasible, note the residual risk.
- [ ] No trust policy change makes a role assumable by a broader set of principals without explicit review.

### Privilege escalation paths

- [ ] New/changed IAM permissions do not allow creating or modifying IAM users, roles, policies, trust relationships, access keys, or inline policies beyond the intended provisioning scope.
- [ ] Watch for dangerous combinations such as `iam:PassRole` + compute creation, `iam:Attach*`/`Put*` on broad resources, or `sts:AssumeRole` to wildcard/account-admin roles.
- [ ] Provisioning roles stay limited to their intended resource namespace (currently `ht-*` IAM users) and their permissions are not broadened to manage arbitrary IAM resources.
- [ ] Error paths and rollback/cleanup do not leave orphaned roles, policies, access keys, or trust relationships.

### Roles vs users and credential hygiene

- [ ] Prefer IAM roles/temporary credentials for AWS compute (EC2/ECS/Lambda) over long-lived access keys where available.
- [ ] Where long-lived keys are required (for example the self-hosted VPS platform IAM user), document why roles cannot be used, limit the number of keys, store them only in deployment secrets, and keep rotation possible.
- [ ] Never commit `.env`, Terraform state/tfvars, webhook URLs, API keys, or external IDs; ensure `.dockerignore`/`.gitignore` exclude them from build contexts and git.
- [ ] No long-lived credentials in logs, error messages, webhook payloads, browser code, API responses, or audit metadata; redact secrets and sanitize provider error identifiers.
- [ ] Secret-bearing config is validated at startup (for example webhook URL host/protocol checks) and treated as server-only.

### Audit, rotation, and monitoring

- [ ] Role/user/policy changes are managed in Terraform and reviewable; no manual drift unless documented.
- [ ] Stale/unused roles, users, keys, and policies are removed or disabled, and access keys are rotated on a schedule and immediately after suspected exposure.
- [ ] CloudTrail remains enabled with log-file validation and central delivery; keep S3 lifecycle/retention, bucket policy restrictions, and audit logging intact.
- [ ] CloudTrail/audit-log access itself is scoped and monitored; watch for follow-ups like log integrity verification and S3 access logging when threat model requires them.
- [ ] Use AWS IAM Access Analyzer, IAM policy simulator, IAM Identity Center/federation for humans, and CIEM tools where available to verify effective permissions before/after rollout.

## Change review checklist (agents and contributors)

Complete this for every change; mark items not applicable as N/A with a short reason.

1. **Scope and trust boundaries:** What AWS account/role/policy, secret, auth boundary, tenant data, or outbound integration does this touch? Does it widen blast radius or cross-account/tenant access?
2. **IAM diff (if any):** Check trust policy principals/conditions, permissions policy actions/resources, privilege-escalation paths, stale-resource cleanup, and Terraform tests/plan/validate.
3. **Secrets and data exposure:** Check logs, errors, payloads, webhook bodies, cache/queue jobs, audit metadata, frontend bundles, Docker build context, and git for secret/PII leakage; confirm redaction/truncation/mention suppression where relevant.
4. **Tenant isolation and auth:** Verify organization scoping in the service layer, cross-tenant generic `404`, admin surface isolation, role/permission checks, and no new unauthenticated capability.
5. **Failure and abuse behavior:** Check timeouts, bounded retries/size/timeouts, fail-closed vs fail-open intent, rate limits/SSRF protections, and that sink/notification failures do not break critical paths or leak internals.
6. **Supply chain and dependencies:** Prefer existing dependencies; review new packages, lockfile changes, install scripts, and whether generated/vendor code is needed.
7. **Verification:** Add/update tests covering security boundaries and failure cases; run typecheck/build/tests; for UI changes run the Playwright browser smoke; for server-side/infra/auth/IAM/secret changes send the diff to the Security check bot when available.
8. **Documentation:** Record deliberate security trade-offs/residual risks in an ADR or the relevant doc so the next reviewer sees them.

## Honingbee-specific reminders

- **Honeytoken account isolation:** decoy IAM users live in dedicated honeytoken accounts outside customer AWS environments and have no permissions; keeping them isolated and provisioned only through the scoped provisioning role is intentional.
- **Platform IAM user:** `honingbee-platform` currently has `sts:AssumeRole` to honeytoken provisioning roles and S3 read on the central CloudTrail bucket. Treat its keys as high-value; rotate if exposed and avoid adding permissions without review.
- **Central CloudTrail bucket:** keep public access blocked, SSE enabled, bucket policy scoped by trail `SourceArn`/`SourceAccount`, `aws:SecureTransport` deny, and lifecycle retention.
- **Operator webhooks:** platform-admin Discord/webhook URLs are secrets; validate host/protocol, never log URLs or payloads, suppress mentions, and keep channels private.
- **Admin surface:** `/api/admin` and `/admin` must stay isolated with generic not-found responses for non-admins; do not leak admin env names, role names, or internal details to tenants.
