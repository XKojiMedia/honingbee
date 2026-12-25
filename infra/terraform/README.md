# AWS infrastructure (Terraform)

This directory contains the Terraform configuration for the AWS-side honeytoken setup described in [`docs/aws-setup.md`](../../docs/aws-setup.md).

## What is managed here

`stacks/organization-accounts` (AWS Organizations management account) can create dedicated honeytoken member accounts with `aws_organizations_account`. It uses the management account credentials and outputs each account ID plus its bootstrap `OrganizationAccountAccessRole` ARN.

`stacks/platform-identity` (platform AWS account) creates the IAM user the Honingbee API/worker running on the VPS uses, plus an inline policy allowing `sts:AssumeRole` on each honeytoken account's provisioning role. It does **not** create access keys (so secrets never enter Terraform state); create them manually for that user and put them in Dokploy env.

`modules/aws-honeytoken-account` creates, in one honeytoken AWS account:

- an IAM role (`HoningbeeProvisioningRole` by default),
- a trust policy allowing the Honingbee platform principal to assume that role,
- a least-privilege inline policy granting only the IAM user/access-key operations performed by the AWS adapter, scoped to `user/ht-*`.

`stacks/honeytoken-account` is the root stack you apply once per honeytoken AWS account using credentials that can manage IAM in that account.

Not managed here (intentionally explicit):

- **Programmatic access keys for the platform IAM user** — create them via AWS Console or CLI (`aws iam create-access-key --user-name honingbee-platform`) and store them only in Dokploy env/secrets. Rotate them periodically.
- **Application provider-account registration** — after applying Terraform, register each account via `POST /api/admin/provider-accounts` using the output `role_arn`.
- **Phase 3 detection infrastructure** — CloudTrail trails, EventBridge rules and S3/SQS forwarding will be added to Terraform when the detection pipeline is built.

## Recommended VPS / multiple-account setup

For Dokploy on a VPS with multiple honeytoken accounts:

1. **Create the platform AWS account and honeytoken AWS accounts.** The platform account can be an existing AWS account; the honeytoken accounts can be created with `stacks/organization-accounts` (if you use AWS Organizations) or manually.
2. **Create the platform identity** in the platform account:
   ```bash
   cd infra/terraform/stacks/platform-identity
   terraform init
   cp terraform.tfvars.example terraform.tfvars
   # Set honeytoken_account_ids to the 4 account IDs
   terraform apply -var-file=terraform.tfvars
   terraform output -raw platform_principal_arn
   ```
   Then create an access key for the IAM user (console or `aws iam create-access-key --user-name honingbee-platform`) and set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_REGION` in Dokploy env/secrets. Do not commit or put the keys in Terraform state.
3. **Create the provisioning role in each honeytoken account** with `stacks/honeytoken-account`, passing the **platform user ARN** output from step 2 as `platform_principal_arn`. Use AWS admin credentials/profile for each account, or `assume_role_arn` with the OrganizationAccountAccessRole ARN from `organization-accounts` if you created accounts via Organizations. Record each `role_arn` output.
4. **Register each account** as a provider account in Honingbee via `POST /api/admin/provider-accounts`:
   ```json
   {
     "providerCode": "aws",
     "externalId": "<account-id>",
     "capacityLimit": 3750,
     "metadata": { "roleArn": "<role_arn>", "region": "us-east-1" }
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

The output has each account's `account_id` and `bootstrap_role_arn`. Feed those account IDs into `stacks/platform-identity` to create the VPS platform IAM user and its `sts:AssumeRole` policy (see the recommended multiple-account setup above). AWS Organizations creates the bootstrap role in each new account; the management account can assume it. Then run the per-account stack from the management account with `assume_role_arn` set to that output and `platform_principal_arn` set to the platform user ARN, keeping separate state per account:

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

- The trust policy currently allows `sts:AssumeRole` from `platform_principal_arn` directly. If you want an `sts:ExternalId` condition, add it to the module in the same change as the adapter's `AssumeRoleCommand` input.
- The role has no policies attached to honeytoken IAM users; the adapter creates users named `ht-<credentialId>` with no permissions.
- Apply with a different AWS profile/account per honeytoken account; the stack uses the provider's default credential chain.
