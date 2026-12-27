data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}
data "aws_region" "current" {}

locals {
  account_id     = data.aws_caller_identity.current.account_id
  partition      = data.aws_partition.current.partition
  region         = data.aws_region.current.region
  ingest_enabled = var.eventbridge_ingest_url != null
}

resource "aws_cloudtrail" "main" {
  name                          = var.trail_name
  s3_bucket_name                = var.cloudtrail_bucket_name
  is_multi_region_trail         = true
  include_global_service_events = true
  enable_logging                = true
  enable_log_file_validation    = true
  tags                          = var.tags

  event_selector {
    read_write_type           = "All"
    include_management_events = true
  }
}

# Hybrid low-latency delivery: CloudTrail management API calls in this region
# are forwarded through EventBridge to the authenticated platform ingest API.
# The S3 trail + poller remains the fallback/audit path for all regions.
resource "aws_cloudwatch_event_connection" "ingest" {
  count = local.ingest_enabled ? 1 : 0

  name               = "honingbee-detection-ingest"
  description        = "Honingbee detection ingest API key"
  authorization_type = "API_KEY"

  auth_parameters {
    api_key {
      key   = "X-Honeybee-Ingest-Key"
      value = var.eventbridge_ingest_api_key
    }
  }
}

resource "aws_cloudwatch_event_api_destination" "ingest" {
  count = local.ingest_enabled ? 1 : 0

  name                             = "honingbee-detection-ingest"
  description                      = "Honingbee CloudTrail detection ingest endpoint"
  invocation_endpoint              = var.eventbridge_ingest_url
  http_method                      = "POST"
  connection_arn                   = aws_cloudwatch_event_connection.ingest[0].arn
  invocation_rate_limit_per_second = 10
}

data "aws_iam_policy_document" "eventbridge_assume" {
  count = local.ingest_enabled ? 1 : 0

  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["events.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_cloudwatch_event_rule.cloudtrail_ingest[0].arn]
    }
  }
}

resource "aws_iam_role" "eventbridge_ingest" {
  count = local.ingest_enabled ? 1 : 0

  name               = "HoningbeeDetectionIngestRole"
  assume_role_policy = data.aws_iam_policy_document.eventbridge_assume[0].json
  tags               = var.tags
}

data "aws_iam_policy_document" "eventbridge_invoke" {
  count = local.ingest_enabled ? 1 : 0

  statement {
    actions   = ["events:InvokeApiDestination"]
    resources = [aws_cloudwatch_event_api_destination.ingest[0].arn]
  }
}

resource "aws_iam_role_policy" "eventbridge_invoke" {
  count = local.ingest_enabled ? 1 : 0

  name   = "honingbee-detection-ingest-invoke"
  role   = aws_iam_role.eventbridge_ingest[0].id
  policy = data.aws_iam_policy_document.eventbridge_invoke[0].json
}

resource "aws_cloudwatch_event_rule" "cloudtrail_ingest" {
  count = local.ingest_enabled ? 1 : 0

  name        = "honingbee-cloudtrail-ingest"
  description = "Forward CloudTrail management API calls to Honingbee for low-latency detection"

  event_pattern = jsonencode({
    "detail-type" = ["AWS API Call via CloudTrail"]
    "account"     = [local.account_id]
    "detail" = {
      "userIdentity" = {
        "type" = ["IAMUser"]
      }
    }
  })

  tags = var.tags

  lifecycle {
    precondition {
      condition     = var.eventbridge_ingest_api_key != null && length(trimspace(var.eventbridge_ingest_api_key)) >= 32
      error_message = "eventbridge_ingest_api_key must be at least 32 non-whitespace characters when eventbridge_ingest_url is set."
    }
    precondition {
      condition     = local.region == "us-east-1"
      error_message = "Hybrid EventBridge ingestion currently supports only the us-east-1 rule region."
    }
  }
}

resource "aws_cloudwatch_event_target" "ingest" {
  count = local.ingest_enabled ? 1 : 0

  rule      = aws_cloudwatch_event_rule.cloudtrail_ingest[0].name
  target_id = "honingbee-detection-ingest"
  arn       = aws_cloudwatch_event_api_destination.ingest[0].arn
  role_arn  = aws_iam_role.eventbridge_ingest[0].arn

  retry_policy {
    maximum_retry_attempts       = 10
    maximum_event_age_in_seconds = 3600
  }
}
