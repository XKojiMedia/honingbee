# Root stack for the Honingbee platform account.
# Creates the shared platform IAM user used by API and worker to assume each
# honeytoken account's provisioning role and read the central CloudTrail bucket.
# Access keys are intentionally created manually outside Terraform.

provider "aws" {
  # Region for IAM and policy resources in the platform account.
  region = var.region
}

# Current platform account/partition for cross-account role ARNs.
data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

# Least-privilege AssumeRole policy: the platform user can only assume the
# named provisioning role in each configured honeytoken account.
data "aws_iam_policy_document" "assume_provisioning_roles" {
  statement {
    sid    = "AssumeHoneytokenProvisioningRoles"
    effect = "Allow"

    # Exchange platform user credentials for the per-account provisioning role.
    actions = ["sts:AssumeRole"]

    resources = [
      # One provisioning role ARN per configured honeytoken account.
      for account_id in var.honeytoken_account_ids :
      "arn:${data.aws_partition.current.partition}:iam::${account_id}:role/${var.provisioning_role_name}"
    ]
  }
}

# Shared platform IAM user for both the API server and background worker.
resource "aws_iam_user" "platform" {
  # Defaults to `honingbee-platform`; referenced by Dokploy env and setup docs.
  name = var.user_name
  # Dedicated IAM path to keep platform identities grouped.
  path = "/honingbee/"
  tags = var.tags
}

# Attaches the cross-account AssumeRole policy to the platform user.
resource "aws_iam_user_policy" "assume_provisioning_roles" {
  name   = "${var.user_name}-assume-provisioning-roles"
  user   = aws_iam_user.platform.name
  policy = data.aws_iam_policy_document.assume_provisioning_roles.json
}

# Optional S3 read policy for the detection worker polling the central
# CloudTrail bucket. Skipped when no bucket ARN is configured.
data "aws_iam_policy_document" "cloudtrail_logs" {
  count = var.cloudtrail_bucket_arn == null ? 0 : 1

  statement {
    # Allow listing the bucket so the worker can discover log objects.
    sid       = "ListCloudTrailBucket"
    effect    = "Allow"
    actions   = ["s3:ListBucket"]
    resources = [var.cloudtrail_bucket_arn]
  }

  statement {
    # Allow reading CloudTrail log objects only under the AWSLogs/ prefix.
    sid       = "ReadCloudTrailObjects"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["${var.cloudtrail_bucket_arn}/AWSLogs/*"]
  }
}

# Attaches the optional CloudTrail read policy to the platform user.
resource "aws_iam_user_policy" "cloudtrail_logs" {
  count  = var.cloudtrail_bucket_arn == null ? 0 : 1
  name   = "${var.user_name}-cloudtrail-logs"
  user   = aws_iam_user.platform.name
  policy = data.aws_iam_policy_document.cloudtrail_logs[0].json
}

# Outputs used to wire per-account stacks and API/worker configuration.
output "platform_account_id" {
  description = "AWS account ID hosting the platform IAM user."
  value       = data.aws_caller_identity.current.account_id
}

output "platform_principal_arn" {
  description = "Put this ARN in platform_principal_arn when applying each honeytoken-account stack."
  # This user ARN becomes the trusted principal in each provisioning role.
  value = aws_iam_user.platform.arn
}

output "user_name" {
  description = "Platform IAM user name for creating programmatic access keys (used by API and worker)."
  value       = aws_iam_user.platform.name
}
