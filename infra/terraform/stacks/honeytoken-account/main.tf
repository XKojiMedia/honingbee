# Root stack applied once per honeytoken AWS account (separate workspace/state).
# Uses the management profile (or another account admin) and optionally assumes
# the account's bootstrap role (OrganizationAccountAccessRole) before creating
# the provisioning role and optional CloudTrail/EventBridge detection resources.

provider "aws" {
  # Region for IAM resources and the CloudTrail trail.
  region = var.region

  # Optionally assume a role in the target honeytoken account. setup.local.json
  # drives this with each account's bootstrap role ARN when run from management.
  dynamic "assume_role" {
    for_each = var.assume_role_arn == null ? [] : [var.assume_role_arn]
    content {
      role_arn = assume_role.value
    }
  }
}

# Creates the cross-account provisioning role trusted by the platform principal.
module "honeytoken_account" {
  source = "../../modules/aws-honeytoken-account"
  # Platform IAM user ARN allowed to assume this account's provisioning role.
  platform_principal_arn = var.platform_principal_arn
  # Per-account secret external ID checked by the role trust policy.
  external_id = var.external_id
  # Name must match platform-identity's provisioning_role_name.
  role_name = var.role_name
  tags      = var.tags
}

# Optional detection stack, enabled when a central CloudTrail bucket is given.
module "honeytoken_detection" {
  # Create detection resources only when cloudtrail_bucket_name is configured.
  count  = var.cloudtrail_bucket_name == null ? 0 : 1
  source = "../../modules/aws-honeytoken-detection"
  # Central platform-account S3 bucket receiving this account's CloudTrail logs.
  cloudtrail_bucket_name = var.cloudtrail_bucket_name
  # Optional EventBridge fast-path ingest URL and shared API key.
  eventbridge_ingest_url     = var.eventbridge_ingest_url
  eventbridge_ingest_api_key = var.eventbridge_ingest_api_key
  # Optional email subscribed to ingest failure/retry/throttling alarms.
  alarm_email = var.alarm_email
  tags        = var.tags
}

# Outputs consumed by setup script, provider-account registration, and docs.
output "account_id" {
  description = "Honeytoken AWS account ID."
  value       = module.honeytoken_account.account_id
}

output "role_arn" {
  description = "Provisioning role ARN for provider_account metadata.roleArn."
  value       = module.honeytoken_account.role_arn
}

output "role_name" {
  description = "Name of the provisioning role."
  value       = module.honeytoken_account.role_name
}

output "detection_enabled" {
  description = "Whether CloudTrail/EventBridge detection resources were created."
  value       = var.cloudtrail_bucket_name != null
}

output "cloudtrail_trail_arn" {
  description = "CloudTrail trail ARN when detection is enabled, otherwise null."
  value       = try(module.honeytoken_detection[0].trail_arn, null)
}
