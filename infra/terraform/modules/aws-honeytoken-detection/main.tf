# Detection resources applied per honeytoken account:
# - a multi-region CloudTrail trail delivering management events to the central
#   platform-account S3 bucket (the all-region fallback/audit path);
# - optional EventBridge + API destination resources for low-latency delivery to
#   the platform ingest API (enabled when eventbridge_ingest_url is set).

# Current account/partition/region used in ARNs, policy conditions, and preconditions.
data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}
data "aws_region" "current" {}

locals {
  # Honeytoken account owning the trail and EventBridge resources.
  account_id = data.aws_caller_identity.current.account_id
  # AWS partition (`aws`, `aws-cn`, etc.) for ARN construction.
  partition = data.aws_partition.current.partition
  # Region where this module is applied; EventBridge fast path currently requires us-east-1.
  region = data.aws_region.current.region
  # EventBridge resources are created only when an ingest URL is configured.
  ingest_enabled = var.eventbridge_ingest_url != null
}

# Multi-region trail that captures management events for decoy credentials.
resource "aws_cloudtrail" "main" {
  # Trail name must match the name expected by the central bucket policy.
  name = var.trail_name
  # Platform-account bucket from the cloudtrail-logs stack.
  s3_bucket_name = var.cloudtrail_bucket_name
  # Include all AWS regions, not just the stack region.
  is_multi_region_trail = true
  # Capture IAM/global service events as well as regional management events.
  include_global_service_events = true
  # Start logging as soon as the trail is created.
  enable_logging = true
  # Validate log integrity with digest files.
  enable_log_file_validation = true
  tags                       = var.tags

  event_selector {
    # Log both read and write API calls.
    read_write_type = "All"
    # Only management events are needed for decoy credential detection.
    include_management_events = true
  }
}

# Hybrid low-latency delivery: CloudTrail management API calls in this region
# are forwarded through EventBridge to the authenticated platform ingest API.
# The S3 trail + poller remains the fallback/audit path for all regions.
resource "aws_cloudwatch_event_connection" "ingest" {
  # Optional: created only when hybrid ingest is enabled.
  count = local.ingest_enabled ? 1 : 0

  # Connection name shown in EventBridge and used by the API destination.
  name        = "honingbee-detection-ingest"
  description = "Honingbee detection ingest API key"
  # Authenticate API destination requests with a static API key header.
  authorization_type = "API_KEY"

  auth_parameters {
    api_key {
      # Header expected by the platform ingest endpoint.
      key = "X-Honeybee-Ingest-Key"
      # Shared key generated/kept by the setup script; marked sensitive in variables.
      value = var.eventbridge_ingest_api_key
    }
  }
}

# HTTP destination representing the platform's CloudTrail ingest endpoint.
resource "aws_cloudwatch_event_api_destination" "ingest" {
  count = local.ingest_enabled ? 1 : 0

  # Destination name shown in EventBridge.
  name        = "honingbee-detection-ingest"
  description = "Honingbee CloudTrail detection ingest endpoint"
  # Full HTTPS URL of the platform ingest API, validated by the variable.
  invocation_endpoint = var.eventbridge_ingest_url
  # Ingest endpoint only accepts POSTed CloudTrail envelopes.
  http_method = "POST"
  # Connection supplying the shared API key header.
  connection_arn = aws_cloudwatch_event_connection.ingest[0].arn
  # Bound delivery rate to protect the API from bursts of AWS API activity.
  invocation_rate_limit_per_second = 10
}

# Trust policy for EventBridge to assume the invoke role, restricted to this
# account and this specific rule to prevent confused-deputy use.
data "aws_iam_policy_document" "eventbridge_assume" {
  count = local.ingest_enabled ? 1 : 0

  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["events.amazonaws.com"]
    }

    condition {
      # Only EventBridge rules in the same honeytoken account may assume the role.
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }

    condition {
      # Only this specific ingest rule may assume the role.
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_cloudwatch_event_rule.cloudtrail_ingest[0].arn]
    }
  }
}

# Role that EventBridge assumes when invoking the API destination.
resource "aws_iam_role" "eventbridge_ingest" {
  count = local.ingest_enabled ? 1 : 0

  name = "HoningbeeDetectionIngestRole"
  # Trust policy restricting assume-role to the ingest rule above.
  assume_role_policy = data.aws_iam_policy_document.eventbridge_assume[0].json
  tags               = var.tags
}

# Permission for the EventBridge role to invoke only this API destination.
data "aws_iam_policy_document" "eventbridge_invoke" {
  count = local.ingest_enabled ? 1 : 0

  statement {
    actions   = ["events:InvokeApiDestination"]
    resources = [aws_cloudwatch_event_api_destination.ingest[0].arn]
  }
}

# Attaches the destination-invoke policy to the EventBridge role.
resource "aws_iam_role_policy" "eventbridge_invoke" {
  count = local.ingest_enabled ? 1 : 0

  name   = "honingbee-detection-ingest-invoke"
  role   = aws_iam_role.eventbridge_ingest[0].id
  policy = data.aws_iam_policy_document.eventbridge_invoke[0].json
}

# Rule matching CloudTrail management API calls made by IAM users in this account.
resource "aws_cloudwatch_event_rule" "cloudtrail_ingest" {
  count = local.ingest_enabled ? 1 : 0

  # Rule name referenced by the target and IAM trust policy.
  name        = "honingbee-cloudtrail-ingest"
  description = "Forward CloudTrail management API calls to Honingbee for low-latency detection"
  # Default ENABLED rules only match write management events; this state also
  # forwards read-only calls such as List*, Get*, and Describe*.
  state = "ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS"

  # Match CloudTrail API activity for IAM users (the event shape emitted by CloudTrail).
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
    # API destination auth requires a non-trivial shared ingest key.
    precondition {
      condition     = var.eventbridge_ingest_api_key != null && length(trimspace(var.eventbridge_ingest_api_key)) >= 32
      error_message = "eventbridge_ingest_api_key must be at least 32 non-whitespace characters when eventbridge_ingest_url is set."
    }
    # Fast path is intentionally limited to the us-east-1 rule region for now.
    precondition {
      condition     = local.region == "us-east-1"
      error_message = "Hybrid EventBridge ingestion currently supports only the us-east-1 rule region."
    }
  }
}

# Sends matching CloudTrail events to the platform ingest API destination.
resource "aws_cloudwatch_event_target" "ingest" {
  count = local.ingest_enabled ? 1 : 0

  # Rule that triggers this target.
  rule = aws_cloudwatch_event_rule.cloudtrail_ingest[0].name
  # Stable target ID used by EventBridge for retries/metrics.
  target_id = "honingbee-detection-ingest"
  # HTTP API destination receiving the event.
  arn = aws_cloudwatch_event_api_destination.ingest[0].arn
  # Role EventBridge assumes to invoke the destination.
  role_arn = aws_iam_role.eventbridge_ingest[0].arn

  retry_policy {
    # Retry transient ingest failures up to 10 times within one hour.
    maximum_retry_attempts       = 10
    maximum_event_age_in_seconds = 3600
  }
}

# SNS topic receiving CloudWatch alarm notifications for this account's ingest
# rule. Subscribe manually or set alarmEmail in setup.local.json.
resource "aws_sns_topic" "ingest_alarms" {
  count = local.ingest_enabled ? 1 : 0

  name = "honingbee-detection-ingest-alarms"
  tags = var.tags
}

# Optional email subscription for alarm notifications; AWS sends a confirmation
# email that must be accepted before notifications are delivered.
resource "aws_sns_topic_subscription" "ingest_alarm_email" {
  count = local.ingest_enabled && var.alarm_email != null ? 1 : 0

  topic_arn = aws_sns_topic.ingest_alarms[0].arn
  protocol  = "email"
  endpoint  = var.alarm_email
}

# Alarm when EventBridge permanently fails to deliver a matched CloudTrail
# event to the platform ingest API (for example repeated HTTP failures/429s).
resource "aws_cloudwatch_metric_alarm" "ingest_failed_invocations" {
  count = local.ingest_enabled ? 1 : 0

  alarm_name        = "honingbee-cloudtrail-ingest-failures"
  alarm_description = "EventBridge permanently failed to deliver a CloudTrail event to the Honingbee ingest API."

  namespace   = "AWS/Events"
  metric_name = "FailedInvocations"
  dimensions = {
    RuleName = aws_cloudwatch_event_rule.cloudtrail_ingest[0].name
  }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"

  alarm_actions = [aws_sns_topic.ingest_alarms[0].arn]
  ok_actions    = [aws_sns_topic.ingest_alarms[0].arn]
  tags          = var.tags
}

# Alarm when EventBridge retries a target invocation (API destination rate
# limiting when it results in 429s/retries, or transient API failures). This
# fires well before FailedInvocations, which is only emitted after retries are
# exhausted. Recovery OK notifications are omitted to limit alert flapping.
resource "aws_cloudwatch_metric_alarm" "ingest_retry_attempts" {
  count = local.ingest_enabled ? 1 : 0

  alarm_name        = "honingbee-cloudtrail-ingest-retries"
  alarm_description = "EventBridge retried a CloudTrail ingest delivery to the Honingbee ingest API."

  namespace   = "AWS/Events"
  metric_name = "RetryInvocationAttempts"
  dimensions = {
    RuleName = aws_cloudwatch_event_rule.cloudtrail_ingest[0].name
  }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 2
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"

  alarm_actions = [aws_sns_topic.ingest_alarms[0].arn]
  tags          = var.tags
}

# Alarm for account-level EventBridge rule execution throttling (the
# Invocations service quota, not the lower per-API-destination rate limit).
resource "aws_cloudwatch_metric_alarm" "ingest_throttled_rule" {
  count = local.ingest_enabled ? 1 : 0

  alarm_name        = "honingbee-cloudtrail-ingest-throttled"
  alarm_description = "EventBridge throttled rule execution for the Honingbee CloudTrail ingest rule (account-level Invocations quota)."

  namespace   = "AWS/Events"
  metric_name = "ThrottledRules"
  dimensions = {
    RuleName = aws_cloudwatch_event_rule.cloudtrail_ingest[0].name
  }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"

  alarm_actions = [aws_sns_topic.ingest_alarms[0].arn]
  ok_actions    = [aws_sns_topic.ingest_alarms[0].arn]
  tags          = var.tags
}

# Allow only the three ingest alarms above to publish to the alarm topic.
data "aws_iam_policy_document" "ingest_alarm_topic" {
  count = local.ingest_enabled ? 1 : 0

  statement {
    sid     = "AllowCloudWatchIngestAlarmsPublish"
    effect  = "Allow"
    actions = ["sns:Publish"]

    principals {
      type        = "Service"
      identifiers = ["cloudwatch.amazonaws.com"]
    }

    resources = [aws_sns_topic.ingest_alarms[0].arn]

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values = [
        aws_cloudwatch_metric_alarm.ingest_failed_invocations[0].arn,
        aws_cloudwatch_metric_alarm.ingest_retry_attempts[0].arn,
        aws_cloudwatch_metric_alarm.ingest_throttled_rule[0].arn,
      ]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }
  }
}

# Attaches the CloudWatch publish policy to the alarm topic.
resource "aws_sns_topic_policy" "ingest_alarms" {
  count = local.ingest_enabled ? 1 : 0

  arn    = aws_sns_topic.ingest_alarms[0].arn
  policy = data.aws_iam_policy_document.ingest_alarm_topic[0].json
}
