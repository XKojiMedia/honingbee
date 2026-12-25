# AWS infrastructure (Terraform)

This directory contains the Terraform configuration for the AWS-side honeytoken setup described in [`docs/aws-setup.md`](../../docs/aws-setup.md).

## What is managed here

`modules/aws-honeytoken-account` creates, in one honeytoken AWS account:

- an IAM role (`HoningbeeProvisioningRole` by default),
- a trust policy allowing the Honingbee platform principal to assume that role,
- a least-privilege inline policy granting only the IAM user/access-key operations performed by the AWS adapter, scoped to `user/ht-*`.

`stacks/honeytoken-account` is the root stack you apply once per honeytoken AWS account using credentials that can manage IAM in that account.

Not managed here (intentionally explicit):

- **AWS account creation** — create accounts with your chosen account factory/AWS Organizations or console process. The stack configures an existing account.
- **The platform's base AWS identity** — provide the ARN of the platform role/user as `platform_principal_arn`, and configure that identity's `sts:AssumeRole` permissions plus base credentials/instance role in Dokploy.
- **Application provider-account registration** — after applying Terraform, register each account via `POST /api/admin/provider-accounts` using the output `role_arn`.
- **Phase 3 detection infrastructure** — CloudTrail trails, EventBridge rules and S3/SQS forwarding will be added to Terraform when the detection pipeline is built.

## Usage (per honeytoken account)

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
