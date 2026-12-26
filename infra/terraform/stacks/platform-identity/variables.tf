variable "region" {
  description = "AWS region used by the provider for this stack."
  type        = string
  default     = "us-east-1"
}

variable "user_name" {
  description = "IAM user in the platform account used by the Honingbee API and worker running on the VPS."
  type        = string
  default     = "honingbee-platform"

  validation {
    condition     = can(regex("^[\\w+=,.@-]{1,64}$", var.user_name))
    error_message = "user_name must be a valid IAM user name (1-64 allowed characters)."
  }
}

variable "honeytoken_account_ids" {
  description = "AWS account IDs of the honeytoken accounts whose provisioning roles this platform user may assume."
  type        = list(string)

  validation {
    condition     = length(var.honeytoken_account_ids) > 0 && alltrue([for id in var.honeytoken_account_ids : can(regex("^[0-9]{12}$", id))])
    error_message = "honeytoken_account_ids must be a non-empty list of 12-digit AWS account IDs."
  }
}

variable "provisioning_role_name" {
  description = "Name of the provisioning role created in each honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"

  validation {
    condition     = can(regex("^[\\w+=,.@-]{1,64}$", var.provisioning_role_name))
    error_message = "provisioning_role_name must be a valid IAM role name (1-64 allowed characters)."
  }
}

variable "cloudtrail_bucket_arn" {
  description = "Optional central CloudTrail S3 bucket ARN that the platform user may read (used by the detection worker)."
  type        = string
  default     = null

  validation {
    condition     = var.cloudtrail_bucket_arn == null || can(regex("^arn:[^:]+:s3:::.+$", var.cloudtrail_bucket_arn))
    error_message = "cloudtrail_bucket_arn must be null or an S3 bucket ARN."
  }
}

variable "tags" {
  description = "Tags applied to the platform IAM user."
  type        = map(string)
  default = {
    Project   = "Honingbee"
    ManagedBy = "terraform"
  }
}
