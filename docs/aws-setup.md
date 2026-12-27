# AWS setup checklist

The application code handles provisioning, encryption, rotation, revocation, capacity tracking and audit logging. This document covers the **AWS-side work you need to do** before live provisioning can run.

> **Active setup mode (ADR 0002):** We are using a **multi-account AWS Organization**: the global management account (`111111111111`) owns the Organization and creates honeytoken member accounts; the separate **Honingbee platform account** (`222222222222`) hosts only the `honingbee-platform` IAM user and its `sts:AssumeRole` policy; dedicated honeytoken member accounts host the provisioning roles and honeytoken IAM users. The interim single-account mode (ADR 0001) is superseded; see [`docs/adr/0002-multi-account-aws-organization-setup.md`](adr/0002-multi-account-aws-organization-setup.md) and [`docs/adr/0001-single-account-same-account-role.md`](adr/0001-single-account-same-account-role.md).

> **Automated Terraform sequence:** instead of running each stack manually, copy `infra/terraform/setup.example.json` → `infra/terraform/setup.local.json`, fill in the profiles/account details (including each account's random `externalId`), review the planned changes, and run `pnpm aws:setup -- --yes`. It reuses existing Terraform state, discovers/imports already-created Organization accounts by email, applies the stacks in order with per-account workspaces, and prints the manual access-key/provider-registration next steps. The manual walkthrough below remains as reference.

## 1. Create dedicated honeytoken AWS accounts

Use AWS accounts dedicated to honeytokens, separate from Honingbee's production/SaaS infrastructure.

- AWS's default quota is 5,000 IAM users per account and cannot be raised.
- The design target of 15,000 active honeytokens needs at least four accounts with headroom; a starting pool of four accounts is recommended.
- Suggested `capacityLimit` per account: `3750`. The allocator also applies `ACCOUNT_ALLOCATION_MAX_UTILIZATION` (default `0.9`) as an extra safety margin.
- If you use AWS Organizations, [`infra/terraform/stacks/organization-accounts`](../infra/terraform/stacks/organization-accounts) can create the member accounts via `aws_organizations_account`. Otherwise create them with your account factory (Control Tower/AFT) or console process; the per-account stack below configures each honeytoken account.

## 2. Create a provisioning role in each honeytoken account

Use the Terraform module in [`infra/terraform/modules/aws-honeytoken-account`](../infra/terraform/modules/aws-honeytoken-account) via the per-account stack in [`infra/terraform/stacks/honeytoken-account`](../infra/terraform/stacks/honeytoken-account). See [`infra/terraform/README.md`](../infra/terraform/README.md) for commands, state guidance and role outputs.

The module creates an IAM role (`HoningbeeProvisioningRole` by default) that Honingbee can assume, together with the trust and permissions policies shown below. Keep the JSON below as reference for what Terraform applies; do not create the role manually if you use the stack. Replace `<honeytoken-account-id>` and `<platform-principal-arn>`.

**Trust policy** (allow Honingbee's platform identity to assume the role):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "<platform-principal-arn>" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": { "sts:ExternalId": "<per-account-external-id>" }
      }
    }
  ]
}
```

**Permissions policy** (only the IAM operations the adapter uses, scoped to `ht-*` users):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "iam:CreateUser",
        "iam:DeleteUser",
        "iam:GetUser",
        "iam:ListAccessKeys",
        "iam:CreateAccessKey",
        "iam:DeleteAccessKey"
      ],
      "Resource": "arn:aws:iam::<honeytoken-account-id>:user/ht-*"
    }
  ]
}
```

Notes:
- `iam:CreateUser` creates users named `ht-<credentialId>` with no policies attached; they have no useful permissions.
- `iam:CreateAccessKey` and `iam:ListAccessKeys` operate on the `ht-*` user resource; if IAM reports an access-key resource requirement in your account, also include `arn:aws:iam::<honeytoken-account-id>:user/ht-*` as the base resource used by the adapter's calls.
- If you prefer to keep the platform principal as an IAM user/role in a central AWS account, set that ARN as `<platform-principal-arn>`.

## 3. Give the platform its base AWS identity

Dokploy runs on a VPS, not EC2, so use a dedicated IAM user in the **Honingbee platform account (`222222222222`)** — separate from the Organizations management account (`111111111111`) — as the base identity. Run this with platform-account admin credentials/profile. Create the user and its least-privilege `sts:AssumeRole` policy with Terraform:

```bash
cd infra/terraform/stacks/platform-identity
terraform init
cp terraform.tfvars.example terraform.tfvars
# Set honeytoken_account_ids to the member account IDs created in step 1
AWS_PROFILE=<honingbee-platform-admin> terraform apply -var-file=terraform.tfvars
terraform output -raw platform_principal_arn
```

If `platform-identity` was previously applied in the interim single-account setup (e.g. in `111111111111`), destroy that stack there, apply it in the platform account (`222222222222`), and update `honeytoken_account_ids` to the member account IDs only.

Create programmatic access keys for that IAM user via the AWS Console or `aws iam create-access-key --user-name honingbee-platform`, then configure the API service in Dokploy:

```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

Use the `platform_principal_arn` output as `platform_principal_arn` when applying each honeytoken account stack in step 2. Keep the access keys only in Dokploy secrets, rotate them periodically, and restrict Dokploy admin access. The platform does **not** store these base credentials in PostgreSQL; they are used only to assume each provider account's role (or directly, if a provider account has no `roleArn`).

Set these encryption variables as well:

```env
CREDENTIAL_ENCRYPTION_KEY_V1=<output of: openssl rand -base64 32>
CREDENTIAL_ENCRYPTION_KEY_CURRENT=1
```

Generate the encryption key independently from `BETTER_AUTH_SECRET`, keep a secure backup outside the database backup, and never log it. If the key is lost, stored secrets cannot be decrypted.

## 4. Deploy and migrate

```bash
pnpm db:auth:migrate
pnpm db:migrate
```

The Docker image runs these automatically at container start via `pnpm start:deploy` (Better Auth migrations → Kysely migrations → API). The commands above remain for local/manual runs. Restart/redeploy the API with the new environment variables; if a migration fails the container exits non-zero before the API starts. Dokploy marks the build/deploy successful once the image is built, so configure the app's Swarm health check (`/health`, start period 60s) and Update config failure action rollback to catch runtime/migration failures; inspect the app's Logs tab for migration output. No new application migration is needed for Phase 2 beyond the existing schema.

## 5. Register each AWS account as a provider account

As a platform admin (Better Auth user ID or email address in `PLATFORM_ADMIN_USER_IDS`):

```http
POST /api/admin/provider-accounts
Content-Type: application/json

{
  "providerCode": "aws",
  "externalId": "<honeytoken-account-id>",
  "name": "Honeytoken account 1",
  "capacityLimit": 3750,
  "metadata": {
    "roleArn": "arn:aws:iam::<honeytoken-account-id>:role/HoneytokenProvisioningRole",
    "externalId": "<per-account-external-id>",
    "region": "us-east-1"
  }
}
```

- `externalId` is the AWS account ID (also `terraform output -raw account_id`).
- `metadata.roleArn` tells the adapter which role to assume (also `terraform output -raw role_arn`); if omitted, the adapter uses the platform's default AWS credentials directly (useful for a single test account).
- `metadata.externalId` must match the account's Trust policy `sts:ExternalId` condition (from `setup.local.json` / `terraform output`); the adapter requires it whenever `roleArn` is set. Account root ARNs are rejected as `platform_principal_arn`; use a dedicated IAM role/user ARN.
- `metadata.region` overrides `AWS_REGION` for that provider account.

## Detection pipeline infrastructure (Phase 3)

`pnpm aws:setup -- --yes` also applies `stacks/cloudtrail-logs` in the platform account and adds CloudTrail trails to each honeytoken-account workspace. It creates:

- A central encrypted/private S3 bucket in the platform account with a bucket policy allowing each honeytoken account's CloudTrail trail (SourceArn + SourceAccount scoped) to deliver `AWSLogs/<account-id>/*`, TLS-only access, and 30-day lifecycle expiry for current/noncurrent versions.
- In each honeytoken account: a multi-region CloudTrail trail with log-file validation (management events) delivering logs to that central bucket.
- S3 list/get permissions on the central bucket for the platform IAM user (same user and access key used by the API and worker).
- Writes registration payloads and per-account externalIds to gitignored `infra/terraform/setup.local.outputs.json` (0600) instead of printing trust secrets.
- Optionally, when `detectionIngestUrl` is set in setup config (e.g. `https://honingbee-api.xkoji.dev/api/ingest/aws/cloudtrail`), creates a per-honeytoken-account EventBridge rule + API destination/connection/secret in `us-east-1` for hybrid low-latency CloudTrail ingestion, creates CloudWatch alarms (`honingbee-cloudtrail-ingest-failures`, `honingbee-cloudtrail-ingest-retries`, `honingbee-cloudtrail-ingest-throttled`) publishing to the per-account `honingbee-detection-ingest-alarms` SNS topic (set optional `alarmEmail` to subscribe an email address and confirm the AWS subscription email), and stores the generated shared `detectionIngestApiKey` in `setup.local.outputs.json`. Set the API service env `DETECTION_INGEST_API_KEY` to that value. Without `detectionIngestUrl`, EventBridge resources are not created and only S3 polling runs.

Deploy Redis on Dokploy (or another non-AWS Redis) with authentication/TLS (`rediss://` for non-local hosts), and deploy the worker from `apps/worker/Dockerfile` with `DATABASE_URL`, `REDIS_URL`, `CLOUDTRAIL_BUCKET` (printed/setup outputs), `CLOUDTRAIL_PREFIX=AWSLogs/`, `AWS_REGION`, and the same platform AWS credentials (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`) used by the API. BullMQ schedules S3 polls, downloads new `.json.gz` CloudTrail files with size-bounded decompression, normalizes/redacts events (no raw CloudTrail payload stored in Postgres), resolves the access key ID detection identifier, and stores deduplicated events. Malformed records are skipped individually; transient failures retry via BullMQ and failed objects are retried on later polls. CloudTrail S3 delivery typically lags ~5–15 minutes; management events are free (first copy), with tiny S3 storage/request costs.

## 6. Smoke test live provisioning

1. Create a honeytoken: `POST /api/honeytokens`.
2. Provision a credential: `POST /api/honeytokens/:id/credentials` with `{}` (defaults to AWS IAM access key).
3. Verify the response includes the access key ID (detection identifier) and secret access key (secret component) once; the secret is stored encrypted.
4. Call `POST /api/credentials/:id/reveal` to confirm retrieval works and is audited (`credential.revealed`).
5. Confirm the IAM user `ht-<credentialId>` exists with one access key and no policies.
6. Rotate with `POST /api/credentials/:id/rotate` and verify a new key is active while the old key is gone.
7. Revoke with `POST /api/credentials/:id/revoke` and verify the access key is deleted while the IAM user remains (capacity is not freed until the user is deleted).

## 7. Operational responsibilities

- Monitor AWS abuse/service notices for each honeytoken account.
- Disable a compromised provider account (`PATCH /api/admin/provider-accounts/:id` with `{ "status": "disabled" }`) so new provisioning shifts to healthy accounts; existing credentials can still be revoked.
- Keep encryption-key backups separate from PostgreSQL backups.
- Add a scheduled cleanup job later for credentials whose IAM users are revoked and can be deleted (schema already tracks `allocated_count` and credential statuses).
