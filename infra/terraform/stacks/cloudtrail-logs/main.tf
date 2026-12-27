# Root stack for the Honingbee platform account.
# Creates the central CloudTrail log bucket that every honeytoken account's
# multi-region trail writes to, plus the bucket policy scoped to those trails.

provider "aws" {
  # Region where the central log bucket lives.
  region = var.region
}

# Current platform account/partition for bucket naming and trail ARNs.
data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

locals {
  # Platform AWS account ID that owns the bucket.
  account_id = data.aws_caller_identity.current.account_id
  # AWS partition used to build CloudTrail ARNs.
  partition = data.aws_partition.current.partition
  # Region of the bucket and expected trail ARN prefix.
  region = var.region
  # Expected CloudTrail trail ARN per honeytoken account, keyed by account ID.
  # The bucket policy only accepts writes from these exact trail ARNs.
  trail_arns = {
    for id in var.honeytoken_account_ids :
    id => "arn:${local.partition}:cloudtrail:${local.region}:${id}:trail/${var.trail_name}"
  }
}

# Central S3 bucket receiving CloudTrail logs from all honeytoken accounts.
resource "aws_s3_bucket" "cloudtrail" {
  # Globally unique, account/region-scoped bucket name; validated by stack vars.
  bucket = "honingbee-cloudtrail-${local.account_id}-${local.region}"
  tags   = var.tags
}

# Block all public access paths; CloudTrail writes use service principals only.
resource "aws_s3_bucket_public_access_block" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id
  # Reject bucket/object ACLs that grant public access.
  block_public_acls = true
  # Reject bucket policies that grant public access.
  block_public_policy = true
  # Ignore any public ACLs that might already exist.
  ignore_public_acls = true
  # Restrict access to buckets owned by this account.
  restrict_public_buckets = true
}

# Keep object versions so deleted/overwritten logs can be recovered briefly.
resource "aws_s3_bucket_versioning" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id
  versioning_configuration {
    status = "Enabled"
  }
}

# Encrypt logs at rest with S3-managed keys (SSE-S3 / AES256).
resource "aws_s3_bucket_server_side_encryption_configuration" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Bound storage growth by expiring CloudTrail log objects and old versions.
resource "aws_s3_bucket_lifecycle_configuration" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id

  rule {
    # Stable rule ID visible in AWS S3 lifecycle reports.
    id     = "expire-cloudtrail-logs"
    status = "Enabled"

    # Only apply to CloudTrail's standard AWSLogs/ prefix.
    filter {
      prefix = "AWSLogs/"
    }

    # Delete current log objects after 30 days.
    expiration {
      days = 30
    }

    # Delete noncurrent versions after 30 days as well.
    noncurrent_version_expiration {
      noncurrent_days = 30
    }

    # Clean up abandoned multipart uploads after 7 days.
    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  # Lifecycle rules require versioning to be configured first.
  depends_on = [aws_s3_bucket_versioning.cloudtrail]
}

# Bucket policy allowing CloudTrail to check ACLs and write only each member
# account's own AWSLogs/<account-id>/* path, over TLS only.
data "aws_iam_policy_document" "cloudtrail_bucket" {
  statement {
    # CloudTrail checks bucket ownership/ACL before delivering logs.
    sid     = "AWSCloudTrailAclCheck"
    effect  = "Allow"
    actions = ["s3:GetBucketAcl"]

    principals {
      type        = "Service"
      identifiers = ["cloudtrail.amazonaws.com"]
    }

    resources = [aws_s3_bucket.cloudtrail.arn]

    condition {
      # Restrict to trails in our configured honeytoken accounts.
      test     = "StringEquals"
      variable = "aws:SourceArn"
      values   = values(local.trail_arns)
    }

    condition {
      # Also verify the caller's AWS account is one of ours.
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = var.honeytoken_account_ids
    }
  }

  # One write statement per honeytoken account, scoped to that account's prefix.
  dynamic "statement" {
    for_each = local.trail_arns

    content {
      # Unique statement ID containing the member account ID.
      sid     = "AWSCloudTrailWrite-${statement.key}"
      effect  = "Allow"
      actions = ["s3:PutObject"]

      principals {
        type        = "Service"
        identifiers = ["cloudtrail.amazonaws.com"]
      }

      # Only objects under AWSLogs/<account-id>/ from that account's trail.
      resources = ["${aws_s3_bucket.cloudtrail.arn}/AWSLogs/${statement.key}/*"]

      condition {
        # Standard CloudTrail bucket-owner-full-control requirement.
        test     = "StringEquals"
        variable = "s3:x-amz-acl"
        values   = ["bucket-owner-full-control"]
      }

      condition {
        # Match the exact trail ARN for this account.
        test     = "StringEquals"
        variable = "aws:SourceArn"
        values   = [statement.value]
      }

      condition {
        # Match the source account for this statement's log prefix.
        test     = "StringEquals"
        variable = "aws:SourceAccount"
        values   = [statement.key]
      }
    }
  }

  statement {
    # Deny any non-TLS access to the bucket or its objects.
    sid    = "DenyInsecureTransport"
    effect = "Deny"

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    actions = ["s3:*"]

    resources = [
      aws_s3_bucket.cloudtrail.arn,
      "${aws_s3_bucket.cloudtrail.arn}/*",
    ]

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

# Attaches the CloudTrail/security policy after public access is blocked.
resource "aws_s3_bucket_policy" "cloudtrail" {
  bucket = aws_s3_bucket.cloudtrail.id
  policy = data.aws_iam_policy_document.cloudtrail_bucket.json

  depends_on = [aws_s3_bucket_public_access_block.cloudtrail]
}

# Outputs consumed by downstream stacks and Dokploy/API env.
output "cloudtrail_bucket_name" {
  description = "Central S3 bucket name for CloudTrail logs; pass to each honeytoken-account stack and worker CLOUDTRAIL_BUCKET."
  value       = aws_s3_bucket.cloudtrail.bucket
}

output "cloudtrail_bucket_arn" {
  description = "Central S3 bucket ARN; pass to platform-identity for worker read permissions."
  value       = aws_s3_bucket.cloudtrail.arn
}
