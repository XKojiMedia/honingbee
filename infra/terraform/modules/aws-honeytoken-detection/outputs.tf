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
