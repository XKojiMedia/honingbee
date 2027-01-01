# AWS infrastructure (Terraform)

This directory contains the Terraform configuration for the AWS-side honeytoken setup described in [`docs/aws-setup.md`](../../docs/aws-setup.md).

## Automated setup script (recommended)

`pnpm aws:setup -- --yes` runs the stacks in order (`organization-accounts` → `cloudtrail-logs` → `platform-identity` → `honeytoken-account`) with the right profiles and reuses existing Terraform state. It also discovers honeytoken accounts already in AWS Organizations by root email and imports them into Terraform state instead of trying to create them again, and wires the central CloudTrail S3 bucket, platform user S3 permissions, and per-account CloudTrail trails automatically. Without `--yes` it refuses to apply/import; review `setup.local.json` (including per-account `externalId` values) before confirming. It writes outputs/registration payloads (including externalIds) to gitignored `setup.local.outputs.json` with mode `0600` and redacts externalIds from stdout.

1. Copy `setup.example.json` → `setup.local.json` (gitignored) and fill in profiles, account IDs, region, and the honeytoken accounts (existing account emails and per-account random `externalId` values included).
2. Ensure AWS CLI profiles are configured for the operator admin users in:
   - management account (`111111111111`): profile in `managementProfile`
   - Honingbee platform account (`222222222222`): profile in `platformProfile`
3. Run:
   ```bash
   pnpm aws:setup -- --yes
   # or: pnpm aws:setup -- --yes --config path/to/setup.local.json
   ```
4. For each account, the script uses a per-account Terraform workspace (`ht-<account-id>`) and the member account's `OrganizationAccountAccessRole` to apply `honeytoken-account` (provisioning role + CloudTrail trail delivering to the central S3 bucket).
5. It prints the platform user ARN, role ARNs, central CloudTrail S3 bucket name, and ready-to-use `POST /api/admin/provider-accounts` payloads. It does **not** create access keys, write Dokploy env, or register provider accounts in the app — those remain manual.

Before running `aws:setup`, clean up any interim ADR 0001 resources if you applied `platform-identity` in the management account; the platform identity must live in the platform account.

## What is managed here

`stacks/organization-accounts` (AWS Organizations management account) can create dedicated honeytoken member accounts with `aws_organizations_account`. It uses the management account credentials and outputs each account ID plus its bootstrap `OrganizationAccountAccessRole` ARN.

`stacks/cloudtrail-logs` (platform AWS account) creates the central encrypted/private S3 bucket that receives CloudTrail logs from every honeytoken account (bucket policy scoped to each account's trail ARN and `AWSLogs/<account>/*` path), and outputs `cloudtrail_bucket_name` and `cloudtrail_bucket_arn`.

`stacks/platform-identity` (platform AWS account) creates the platform IAM user (`honingbee-platform`) with `sts:AssumeRole` on each honeytoken account's provisioning role and `s3:ListBucket`/`s3:GetObject` on the central CloudTrail bucket (shared by the API and worker). It does **not** create access keys (so secrets never enter Terraform state); create an access key manually for that user and put it in the Dokploy env for both the API and worker services.

`modules/aws-honeytoken-detection` (applied through `stacks/honeytoken-account` per member account when `cloudtrail_bucket_name` is set) creates a multi-region CloudTrail trail delivering management events to the central S3 bucket. When `eventbridge_ingest_url`/`eventbridge_ingest_api_key` are provided, it also creates an EventBridge rule (state `ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS` to include read-only management events) + API destination + API-key connection (Secrets Manager) in the stack region (`us-east-1` hybrid fast path) targeting the platform ingest API, plus CloudWatch alarms on `FailedInvocations`, `RetryInvocationAttempts`, and `ThrottledRules` publishing to a per-account SNS topic (`honingbee-detection-ingest-alarms`; optional `alarmEmail` in setup config subscribes an email address); the VPS worker still polls S3 via BullMQ/Redis as the all-region fallback and audit path.

`modules/aws-honeytoken-account` creates, in one honeytoken AWS account:

- an IAM role (`HoningbeeProvisioningRole` by default),
- a trust policy allowing the Honingbee platform principal to assume that role,
- a least-privilege inline policy granting only the IAM user/access-key operations performed by the AWS adapter, scoped to `user/ht-*`.

`stacks/honeytoken-account` is the root stack you apply once per honeytoken AWS account using credentials that can manage IAM in that account.

## Stripe billing (Terraform)

`stacks/stripe-billing` manages the paid Stripe plan catalog using the official `stripe/stripe` Terraform provider:

- one Stripe Product for the Essential plan with metadata `honingbee_plan_code = essential` and `honingbee_managed_by = terraform`
- monthly and yearly EUR recurring Prices with metadata (`honingbee_plan_code`, `honingbee_interval`, `honingbee_managed_by`) and stable lookup keys (`honingbee_essential_monthly`, `honingbee_essential_yearly`)
- an optional Stripe webhook endpoint for the billing events, with outputs for the price IDs, lookup keys, endpoint ID and sensitive signing secret

Use separate Terraform workspaces (or separate state keys) for Stripe **test** and **live** mode, and provide separate restricted API keys via the `STRIPE_API_KEY` process environment variable (never in tfvars or committed files):

```bash
cd infra/terraform/stacks/stripe-billing
cp backend.tf.example backend.tf   # optional remote state; use one state per Stripe mode
cp terraform.tfvars.example terraform.tfvars
terraform init

# Test mode
terraform workspace new test
STRIPE_API_KEY=rk_test_... terraform plan -var-file=terraform.tfvars
STRIPE_API_KEY=rk_test_... terraform apply -var-file=terraform.tfvars
terraform output

# Live mode
terraform workspace new live
STRIPE_API_KEY=rk_live_... terraform plan -var-file=terraform.tfvars
STRIPE_API_KEY=rk_live_... terraform apply -var-file=terraform.tfvars
terraform output
```

Restricted keys need permissions for Products, Prices and Webhook endpoints (and Billing portal only if added later). The runtime API key for Checkout/Customers/Subscriptions is separate from the Terraform provisioning key.

The API resolves prices dynamically from Stripe by lookup key and validates product/price metadata, so no price-ID environment variables are required. Terraform outputs for the price IDs and lookup keys are available for debugging/scripts. Copy the other outputs into deployment secrets/env:

- `STRIPE_WEBHOOK_SECRET` ← `terraform output -raw webhook_signing_secret` (sensitive; keep in deployment secrets)
- `STRIPE_SECRET_KEY` ← separate runtime restricted key (not created by Terraform)

The Stripe webhook signing secret is stored in Terraform state; if that is undesirable, set `manage_webhook_endpoint = false` and configure the endpoint in the Stripe Dashboard instead. The runtime uses the lookup keys (`honingbee_essential_monthly` / `honingbee_essential_yearly`) and validates the `honingbee_plan_code` metadata on both Product and Price. If you change the webhook URL/events in Terraform, run `terraform apply` in the relevant workspace to update the existing Stripe endpoint.

Not managed here (intentionally explicit):

- **Programmatic access keys for the platform IAM user** — create them via AWS Console or CLI (`aws iam create-access-key --user-name honingbee-platform`) and store them only in Dokploy env/secrets. Rotate them periodically.
- **Application provider-account registration** — after applying Terraform, register each account via `POST /api/admin/provider-accounts` using the output `role_arn`.
- **Detection pipeline infrastructure** — CloudTrail trails, the central S3 log bucket, and worker S3 permissions are managed here; the BullMQ/Redis worker and S3 poller run on the VPS.

## Superseded interim mode: single account, same-account role (ADR 0001)

> **Superseded by ADR 0002 (multi-account AWS Organization setup).** Use the recommended multiple-account setup below. This section is kept only as historical context for cleanup/reference.

We started with one dedicated AWS account as both platform and honeytoken account:

```bash
# 1) In the single AWS account, create the platform IAM user + AssumeRole policy.
cd infra/terraform/stacks/platform-identity
# Set honeytoken_account_ids = ["<same-account-id>"] in terraform.tfvars
terraform apply -var-file=terraform.tfvars
PLATFORM_ARN=$(terraform output -raw platform_principal_arn)

# 2) In the same account, create the provisioning role trusting that platform user.
cd ../honeytoken-account
# Set platform_principal_arn = "$PLATFORM_ARN" and region in terraform.tfvars
terraform apply -var-file=terraform.tfvars
terraform output -raw role_arn

# 3) Create an access key for honingbee-platform (console or CLI) and put it in Dokploy env.
# 4) Register the same account as a provider account with metadata.roleArn = the role_arn output.
```

This is a temporary "cyclic" same-account setup: the platform IAM user and the role it assumes are in the same account. It has no cross-account boundary and is limited to 5,000 IAM users (roughly 3,375–4,500 usable with `capacityLimit=3750` and 0.9 utilization). See [`docs/adr/0001-single-account-same-account-role.md`](../../docs/adr/0001-single-account-same-account-role.md) for context, consequences and the migration path to the proper multi-account setup below.

## Active: VPS / multiple-account setup (ADR 0002)

For Dokploy on a VPS with multiple honeytoken accounts. This setup assumes three account roles:

- **Organizations management account** (`111111111111`, separate global account): used only with `stacks/organization-accounts` to create member accounts.
- **Honingbee platform account** (`222222222222`, separate account): hosts the Terraform operator identity and the `honingbee-platform` IAM user plus its `sts:AssumeRole` policy; no honeytoken IAM users or provisioning role.
- **Honeytoken member accounts**: created under the Organization; host `HoneytokenProvisioningRole` and `ht-*` IAM users.

1. **Create honeytoken member accounts** using management-account credentials:
   ```bash
   AWS_PROFILE=<management-admin> terraform -chdir=infra/terraform/stacks/organization-accounts init
   AWS_PROFILE=<management-admin> terraform -chdir=infra/terraform/stacks/organization-accounts apply -var-file=infra/terraform/stacks/organization-accounts/terraform.tfvars
   ```
   Use the output account IDs below; the Honingbee platform account can be standalone or a member of the Organization, but it is never a honeytoken host account.
2. **Create the platform identity** in the **Honingbee platform account** (using platform-account admin credentials/profile):
   ```bash
   cd infra/terraform/stacks/platform-identity
   terraform init
   cp terraform.tfvars.example terraform.tfvars
   # Set honeytoken_account_ids to the member account IDs from step 1
   AWS_PROFILE=<honingbee-admin> terraform apply -var-file=terraform.tfvars
   terraform output -raw platform_principal_arn
   ```
   Then create an access key for the IAM user with platform-account admin credentials (console or `aws iam create-access-key --user-name honingbee-platform`) and set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_REGION` in Dokploy env/secrets. Do not commit or put the keys in Terraform state.
3. **Create the provisioning role in each honeytoken account** with `stacks/honeytoken-account`, passing the **platform user ARN** output from step 2 as `platform_principal_arn` and a per-account random `external_id`. Run from the management account with `AWS_PROFILE=<management-admin>` and `assume_role_arn` = each member account's `OrganizationAccountAccessRole` ARN from `organization-accounts` (or use per-account admin credentials). Record each `role_arn` output.
4. **Register each member account** as a provider account in Honingbee via `POST /api/admin/provider-accounts` (do not register the platform account as a provider account):
   ```json
   {
     "providerCode": "aws",
     "externalId": "<account-id>",
     "capacityLimit": 3750,
     "metadata": { "roleArn": "<role_arn>", "externalId": "<account-external-id>", "region": "us-east-1" }
   }
   ```
   Repeat for all four accounts. The allocator distributes credentials across them with `ACCOUNT_ALLOCATION_MAX_UTILIZATION` (default 0.9) headroom.

## Usage option A: create accounts via AWS Organizations

Requirements: AWS Organizations enabled in the management account and management-account credentials with permission to create accounts (`organizations:CreateAccount`, `organizations:DescribeAccount`, etc.). Each account needs a unique root email address that is not already attached to an AWS account.

```bash
cd infra/terraform/stacks/organization-accounts

# Optional: configure remote state (copy backend.tf.example -> backend.tf and edit values)
terraform init

cp terraform.tfvars.example terraform.tfvars
# Edit the account names and root emails

terraform plan -var-file=terraform.tfvars
terraform apply -var-file=terraform.tfvars
terraform output -json accounts
```

The output has each account's `account_id` and `bootstrap_role_arn`. Feed those account IDs into `stacks/platform-identity`, which must be applied in the separate **Honingbee platform account** using platform-account admin credentials (not the management account). AWS Organizations creates the bootstrap role in each new member account; the management account can assume it. Then run the per-account stack using management-account credentials with `assume_role_arn` set to that output and `platform_principal_arn` set to the platform user ARN (platform account), keeping separate state per account:

```bash
cd ../honeytoken-account
terraform init
cp terraform.tfvars.example terraform.tfvars
# Set region, platform_principal_arn, and:
# assume_role_arn = "arn:aws:iam::<account-id>:role/OrganizationAccountAccessRole"

terraform plan -var-file=terraform.tfvars
terraform apply -var-file=terraform.tfvars
terraform output -raw role_arn
```

Notes:
- `terraform destroy` removes an account from the AWS Organization but does **not** close the AWS account; use AWS `CloseAccount`/console for final closure.
- New accounts have a root user on the configured email; secure root credentials, enable MFA and apply Organizational SCPs/guardrails per your policy.
- If you use AWS Control Tower or Account Factory for Terraform (AFT), use its account vending workflow instead of `stacks/organization-accounts`; the per-account `stacks/honeytoken-account` still applies.

## Usage option B: existing honeytoken accounts

Requirements: Terraform >= 1.6 and AWS credentials with permission to create/update IAM roles and inline policies in the target honeytoken account.

```bash
cd infra/terraform/stacks/honeytoken-account

# Optional: configure remote state (copy backend.tf.example -> backend.tf and edit values)
terraform init

cp terraform.tfvars.example terraform.tfvars
# Set platform_principal_arn and region for your platform

AWS_PROFILE=<honeytoken-account-profile> terraform plan -var-file=terraform.tfvars
AWS_PROFILE=<honeytoken-account-profile> terraform apply -var-file=terraform.tfvars
```

Repeat with each account profile, keeping separate Terraform state per account (separate `key` in the S3 backend or separate workspace/state). Commit the generated `.terraform.lock.hcl` for provider version pinning; never commit `terraform.tfvars` or state files.

Apply outputs:

```bash
terraform output -raw account_id   # externalId for POST /api/admin/provider-accounts
terraform output -raw role_arn     # metadata.roleArn
```

Then register the provider account:

```bash
curl -X POST "$APP_URL/api/admin/provider-accounts" \
  -H "Cookie: <platform-admin-session>" \
  -H "Content-Type: application/json" \
  -d '{
    "providerCode": "aws",
    "externalId": "<account_id>",
    "name": "Honeytoken account 1",
    "capacityLimit": 3750,
    "metadata": {
      "roleArn": "<role_arn>",
      "region": "us-east-1"
    }
  }'
```

## Notes

- The trust policy requires `sts:AssumeRole` from `platform_principal_arn` with the per-account `external_id` condition (`sts:ExternalId`); root ARNs are rejected. The adapter sends `metadata.externalId` on `AssumeRoleCommand` and requires it whenever `metadata.roleArn` is set.
- The role has no policies attached to honeytoken IAM users; the adapter creates users named `ht-<credentialId>` with no permissions.
- Apply with a different AWS profile/account per honeytoken account; the stack uses the provider's default credential chain.
