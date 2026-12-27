# Creates the provisioning role the Honingbee platform assumes inside one
# honeytoken account. The role can only manage IAM users named `ht-*`, where
# the platform stores generated decoy access keys.

# Identifies the current (honeytoken) account and its AWS partition for ARNs.
data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

locals {
  # Account ID of the honeytoken account receiving this module.
  account_id = data.aws_caller_identity.current.account_id
  # Partition such as `aws` or `aws-cn`, used when building IAM ARNs.
  partition = data.aws_partition.current.partition
}

# Trust policy for the provisioning role: only the configured Honingbee
# platform principal may assume it, and only with the matching external ID.
data "aws_iam_policy_document" "assume_role" {
  statement {
    # Stable statement ID for auditing/review diffs.
    sid    = "AllowHoningbeePlatformAssumeRole"
    effect = "Allow"
    # The platform exchanges its own credentials for a short-lived role session.
    actions = ["sts:AssumeRole"]

    principals {
      type = "AWS"
      # The platform IAM user/role ARN from the platform-identity stack.
      identifiers = [var.platform_principal_arn]
    }

    condition {
      # Confused-deputy protection: callers must know the per-account external ID.
      test     = "StringEquals"
      variable = "sts:ExternalId"
      values   = [var.external_id]
    }
  }
}

# IAM role assumed by the API/worker before provisioning or deleting decoy keys.
resource "aws_iam_role" "provisioning" {
  # Configurable role name; must match platform-identity's provisioning_role_name.
  name        = var.role_name
  description = "Allows the Honingbee platform to provision honeytoken IAM credentials in this account."
  # Maximum lifetime of an assumed-role session; bounded by the variable validation.
  max_session_duration = var.max_session_duration
  # Trust policy that grants sts:AssumeRole to the platform principal.
  assume_role_policy = data.aws_iam_policy_document.assume_role.json
  tags               = var.tags
}

# Least-privilege permissions for the decoy credential lifecycle. DeleteUser and
# DeleteAccessKey are included because revoke/cleanup remove entire IAM users.
data "aws_iam_policy_document" "provisioning" {
  statement {
    sid    = "ManageHoneytokenIamUsers"
    effect = "Allow"

    actions = [
      # Provision a new decoy IAM user.
      "iam:CreateUser",
      # Remove an IAM user during revoke, rotation cleanup, or orphan cleanup.
      "iam:DeleteUser",
      # Check whether a revoked/cleaned IAM user still exists.
      "iam:GetUser",
      # Enumerate keys before deleting a user or checking key status.
      "iam:ListAccessKeys",
      # Create the decoy access key returned to the customer.
      "iam:CreateAccessKey",
      # Remove a single key during revocation/rotation.
      "iam:DeleteAccessKey",
    ]

    resources = [
      # Scope every action to app-generated `ht-<credential-id>` IAM users only.
      "arn:${local.partition}:iam::${local.account_id}:user/ht-*",
    ]
  }
}

# Attaches the scoped permissions document to the provisioning role.
resource "aws_iam_role_policy" "provisioning" {
  name   = "${var.role_name}-permissions"
  role   = aws_iam_role.provisioning.id
  policy = data.aws_iam_policy_document.provisioning.json
}
