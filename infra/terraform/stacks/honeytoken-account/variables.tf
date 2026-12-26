variable "region" {
  description = "AWS region used by the provider for this stack."
  type        = string
  default     = "us-east-1"
}

variable "assume_role_arn" {
  description = "Optional role ARN to assume before configuring the honeytoken account (for example OrganizationAccountAccessRole in a newly created member account)."
  type        = string
  default     = null

  validation {
    condition     = var.assume_role_arn == null || can(regex("^arn:[^:]+:iam::[0-9]{12}:role/.+$", var.assume_role_arn))
    error_message = "assume_role_arn must be null or an IAM role ARN."
  }
}

variable "platform_principal_arn" {
  description = "ARN of the Honingbee platform IAM role or user allowed to assume the provisioning role."
  type        = string
}

variable "external_id" {
  description = "Secret external ID required in sts:AssumeRole for this honeytoken account."
  type        = string
}

variable "role_name" {
  description = "Name of the IAM role created in the honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"
}

variable "cloudtrail_bucket_name" {
  description = "Optional central platform-account S3 bucket name for CloudTrail delivery. When null, detection resources are not created."
  type        = string
  default     = null

  validation {
    condition     = var.cloudtrail_bucket_name == null || can(regex("^honingbee-cloudtrail-[0-9]{12}-[a-z0-9-]+$", var.cloudtrail_bucket_name))
    error_message = "cloudtrail_bucket_name must be null or match honingbee-cloudtrail-<platform-account-id>-<region>."
  }
}

variable "tags" {
  description = "Tags applied to created resources."
  type        = map(string)
  default = {
    Project   = "Honingbee"
    ManagedBy = "terraform"
  }
}
