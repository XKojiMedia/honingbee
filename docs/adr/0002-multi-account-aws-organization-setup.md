# ADR 0002: Multi-account AWS Organization setup

**Status:** Accepted
**Date:** 2026-12-25
**Supersedes:** ADR 0001 (interim single-account same-account-role setup)

## Context

AWS Organizations is now available, so we can move from the interim single-account setup to dedicated honeytoken accounts. AWS's 5,000 IAM users per account quota cannot be raised, and the 15,000 active honeytoken target needs at least three accounts (four recommended with headroom).

Dokploy runs on a VPS, so the runtime continues to use a platform IAM user with access keys rather than an EC2 instance role. The AWS Organization management account is a separate global account and is not the Honingbee platform account.

## Decision

- The **AWS Organizations management account** is `111111111111`, a separate global account used only for Organization administration, account creation and global controls. It does not host the `honingbee-platform` IAM user, the provisioning role, or honeytoken IAM users.
- The **Honingbee platform account** is `222222222222`, a separate AWS account dedicated to Honingbee. It hosts the Terraform operator identity and the `honingbee-platform` IAM user only. It does not host honeytoken IAM users or the provisioning role.
- Dedicated **honeytoken member accounts** are created in the AWS Organization via `stacks/organization-accounts` using management-account credentials (one account per entry with a unique root email; suggested four accounts, `capacityLimit` 3750 each) or an equivalent account factory.
- `stacks/platform-identity` is applied in the **Honingbee platform account** using platform-account admin credentials. It creates `honingbee-platform` with an inline `sts:AssumeRole` policy scoped to the provisioning role ARN in each honeytoken account. Use the honeytoken account IDs from the management-account `organization-accounts` output.
- `stacks/honeytoken-account` is applied once per honeytoken account using management-account credentials and `assume_role_arn` = each account's `OrganizationAccountAccessRole` (or per-account admin credentials), with `platform_principal_arn` = the `honingbee-platform` user ARN from the platform account. It creates `HoneytokenProvisioningRole` and its scoped IAM policy (`user/ht-*`).
- Each honeytoken account is registered via `POST /api/admin/provider-accounts` with `externalId` = account ID, `capacityLimit`, and `metadata: { roleArn, externalId, region }`. The provisioning role trust policy requires the per-account `sts:ExternalId` condition; account root ARNs are not allowed as the platform principal.
- The runtime IAM user's access key is created manually in the platform account (console/CLI) and stored only in Dokploy secrets; Terraform state never contains it.

## Consequences

- Honeytoken IAM users and provisioning roles are isolated from both the management account and the Honingbee platform account, matching the design's account-isolation goal and giving four accounts' worth of capacity (with 3750 capacity and 0.9 utilization, roughly 3,375 active credentials per account).
- Account creation is automated via AWS Organizations; each member account has its own root email/credentials and billing under the Organization.
- Separate Terraform state is required per honeytoken account stack (separate workspace or S3 backend key).
- Both the management account and the platform account remain sensitive; restrict root/operator access (MFA, no root keys) and keep runtime credentials least-privilege. Do not put honeytoken workloads in either.
- The Honingbee platform account (`222222222222`) can be standalone or a member of the Organization (useful for consolidated billing/SCPs). Cross-account role assumption works either way because the honeytoken roles trust the platform IAM user ARN directly.
- Any interim single-account resources from ADR 0001 — including a `platform-identity` or `honeytoken-account` stack applied in the management account (`111111111111`) — should be destroyed; `platform-identity` must be applied only in the Honingbee platform account (`222222222222`). No credential data migration is required.
