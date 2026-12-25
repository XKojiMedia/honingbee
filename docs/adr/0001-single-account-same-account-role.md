# ADR 0001: Interim single AWS account with same-account role assumption

**Status:** Superseded by [ADR 0002](0002-multi-account-aws-organization-setup.md)
**Date:** 2026-12-25

## Context

The design document targets 15,000 active honeytokens platform-wide and recommends four dedicated AWS honeytoken accounts (AWS's 5,000 IAM users per account quota is fixed).

At this stage:

- AWS Organizations is not enabled because the account's plan requires an upgrade.
- Dokploy runs on a single VPS with no EC2 instance role, so the runtime uses an IAM user with access keys.
- We want a working end-to-end AWS provisioning path now without manual per-account role complexity.

## Decision

Use a single dedicated AWS account for both the platform identity and honeytoken IAM users for now (originally `672405541018`, later designated the Organizations management account):

- `stacks/platform-identity` creates the `honingbee-platform` IAM user in this account with `sts:AssumeRole` permission for the provisioning role in the same account.
- `stacks/honeytoken-account` creates `HoningbeeProvisioningRole` in the same account, trusting the `honingbee-platform` user ARN.
- The app on the VPS assumes that same-account role and uses it to provision IAM users named `ht-<credentialId>` and their access keys.
- The account is registered as one provider account with `externalId` = the account ID, `capacityLimit` = 3750 (default allocator headroom included), and `metadata.roleArn` = the provisioning role ARN.

This is a same-account "cyclic" role-assumption setup: the platform user exists in the same account as the role it assumes. It has no cross-account boundary, but keeps the runtime credentials least-privilege (only `sts:AssumeRole`; all IAM provisioning permissions live on the role).

## Consequences

- Works immediately with no AWS Organizations or additional accounts.
- Hard limit: 5,000 IAM users in this account; with default `ACCOUNT_ALLOCATION_MAX_UTILIZATION=0.9` and `capacityLimit=3750`, the allocator allows about 3,375 active credentials. Not sufficient for the 15,000-token target.
- Blast radius: platform identity and honeytoken users share one AWS account. Keep this account dedicated to Honingbee, never mix it with production/SaaS workloads.
- Abuse/account-restriction events affect both platform and all honeytokens; the design's account-isolation/emergency-control goals are only partially met.
- This setup is temporary and should be migrated to multiple dedicated honeytoken accounts before scaling past a few thousand active credentials or onboarding production customers.

## Migration path to the proper multi-account setup

No data migration or credential re-creation is required:

1. Create additional dedicated honeytoken AWS accounts (manually, or via `stacks/organization-accounts` if AWS Organizations becomes available).
2. Apply `stacks/honeytoken-account` in each new account with `platform_principal_arn` = the existing `honingbee-platform` user ARN. Record each `role_arn`.
3. Update `stacks/platform-identity` `honeytoken_account_ids` to include all new account IDs and apply it, extending the user's `sts:AssumeRole` policy to the new roles.
4. Register each new account via `POST /api/admin/provider-accounts` with its account ID, `capacityLimit`, and `metadata: { roleArn, region }`.
5. The allocator automatically distributes new credentials across all active provider accounts. Existing credentials remain in the first account and can be rotated into the new pool if desired.
6. Optionally demote the original account to a single role in the pool, or stop provisioning there once its credentials are revoked/cleaned up.

See `infra/terraform/README.md` and `docs/aws-setup.md` for commands.
