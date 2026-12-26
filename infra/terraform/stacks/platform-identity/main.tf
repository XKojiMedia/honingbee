provider "aws" {
  region = var.region
}

data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

data "aws_iam_policy_document" "assume_provisioning_roles" {
  statement {
    sid    = "AssumeHoneytokenProvisioningRoles"
    effect = "Allow"

    actions = ["sts:AssumeRole"]

    resources = [
      for account_id in var.honeytoken_account_ids :
      "arn:${data.aws_partition.current.partition}:iam::${account_id}:role/${var.provisioning_role_name}"
    ]
  }
}

resource "aws_iam_user" "platform" {
  name = var.user_name
  path = "/honingbee/"
  tags = var.tags
}

resource "aws_iam_user_policy" "assume_provisioning_roles" {
  name   = "${var.user_name}-assume-provisioning-roles"
  user   = aws_iam_user.platform.name
  policy = data.aws_iam_policy_document.assume_provisioning_roles.json
}

data "aws_iam_policy_document" "cloudtrail_logs" {
  count = var.cloudtrail_bucket_arn == null ? 0 : 1

  statement {
    sid       = "ListCloudTrailBucket"
    effect    = "Allow"
    actions   = ["s3:ListBucket"]
    resources = [var.cloudtrail_bucket_arn]
  }

  statement {
    sid       = "ReadCloudTrailObjects"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["${var.cloudtrail_bucket_arn}/AWSLogs/*"]
  }
}

resource "aws_iam_user_policy" "cloudtrail_logs" {
  count  = var.cloudtrail_bucket_arn == null ? 0 : 1
  name   = "${var.user_name}-cloudtrail-logs"
  user   = aws_iam_user.platform.name
  policy = data.aws_iam_policy_document.cloudtrail_logs[0].json
}

output "platform_account_id" {
  description = "AWS account ID hosting the platform IAM user."
  value       = data.aws_caller_identity.current.account_id
}

output "platform_principal_arn" {
  description = "Put this ARN in platform_principal_arn when applying each honeytoken-account stack."
  value       = aws_iam_user.platform.arn
}

output "user_name" {
  description = "Platform IAM user name for creating programmatic access keys (used by API and worker)."
  value       = aws_iam_user.platform.name
}
