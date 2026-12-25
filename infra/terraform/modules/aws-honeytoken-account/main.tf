data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  partition  = data.aws_partition.current.partition
}

data "aws_iam_policy_document" "assume_role" {
  statement {
    sid     = "AllowHoningbeePlatformAssumeRole"
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "AWS"
      identifiers = [var.platform_principal_arn]
    }

    condition {
      test     = "StringEquals"
      variable = "sts:ExternalId"
      values   = [var.external_id]
    }
  }
}

resource "aws_iam_role" "provisioning" {
  name                 = var.role_name
  description          = "Allows the Honingbee platform to provision honeytoken IAM credentials in this account."
  max_session_duration = var.max_session_duration
  assume_role_policy   = data.aws_iam_policy_document.assume_role.json
  tags                 = var.tags
}

data "aws_iam_policy_document" "provisioning" {
  statement {
    sid    = "ManageHoneytokenIamUsers"
    effect = "Allow"

    actions = [
      "iam:CreateUser",
      "iam:DeleteUser",
      "iam:GetUser",
      "iam:ListAccessKeys",
      "iam:CreateAccessKey",
      "iam:DeleteAccessKey",
    ]

    resources = [
      "arn:${local.partition}:iam::${local.account_id}:user/ht-*",
    ]
  }
}

resource "aws_iam_role_policy" "provisioning" {
  name   = "${var.role_name}-permissions"
  role   = aws_iam_role.provisioning.id
  policy = data.aws_iam_policy_document.provisioning.json
}
