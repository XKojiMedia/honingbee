output "account_id" {
  description = "AWS account ID containing the honeytoken provisioning role."
  value       = local.account_id
}

output "role_arn" {
  description = "ARN of the provisioning role to put in provider_account metadata.roleArn."
  value       = aws_iam_role.provisioning.arn
}

output "role_name" {
  description = "Name of the provisioning role."
  value       = aws_iam_role.provisioning.name
}
