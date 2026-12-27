provider "aws" {
  region = var.region

  dynamic "assume_role" {
    for_each = var.assume_role_arn == null ? [] : [var.assume_role_arn]
    content {
      role_arn = assume_role.value
    }
  }
}

module "honeytoken_account" {
  source                 = "../../modules/aws-honeytoken-account"
  platform_principal_arn = var.platform_principal_arn
  external_id            = var.external_id
  role_name              = var.role_name
  tags                   = var.tags
}

module "honeytoken_detection" {
  count                      = var.cloudtrail_bucket_name == null ? 0 : 1
  source                     = "../../modules/aws-honeytoken-detection"
  cloudtrail_bucket_name     = var.cloudtrail_bucket_name
  eventbridge_ingest_url     = var.eventbridge_ingest_url
  eventbridge_ingest_api_key = var.eventbridge_ingest_api_key
  tags                       = var.tags
}

output "account_id" {
  value = module.honeytoken_account.account_id
}

output "role_arn" {
  value = module.honeytoken_account.role_arn
}

output "role_name" {
  value = module.honeytoken_account.role_name
}

output "detection_enabled" {
  value = var.cloudtrail_bucket_name != null
}

output "cloudtrail_trail_arn" {
  value = try(module.honeytoken_detection[0].trail_arn, null)
}
