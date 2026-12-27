# Outputs describing the detection trail in this honeytoken account.

output "account_id" {
  description = "Honeytoken AWS account ID."
  value       = local.account_id
}

output "trail_arn" {
  description = "ARN of the CloudTrail trail in this honeytoken account."
  # Used for diagnostics and correlation with the central bucket policy.
  value = aws_cloudtrail.main.arn
}

output "trail_name" {
  description = "Name of the CloudTrail trail."
  value       = aws_cloudtrail.main.name
}

output "ingest_failure_alarm_name" {
  description = "Name of the EventBridge ingest failure alarm when hybrid ingest is enabled, otherwise null."
  value       = try(aws_cloudwatch_metric_alarm.ingest_failed_invocations[0].alarm_name, null)
}

output "ingest_alarm_topic_arn" {
  description = "SNS topic ARN for EventBridge ingest alarms when hybrid ingest is enabled, otherwise null."
  value       = try(aws_sns_topic.ingest_alarms[0].arn, null)
}
