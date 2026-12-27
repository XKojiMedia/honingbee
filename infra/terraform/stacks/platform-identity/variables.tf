# Inputs for the Honingbee platform IAM identity stack.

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
    # IAM user names are limited to 1-64 characters from the documented charset.
    condition     = can(regex("^[\\w+=,.@-]{1,64}$", var.user_name))
    error_message = "user_name must be a valid IAM user name (1-64 allowed characters)."
  }
}

variable "honeytoken_account_ids" {
  description = "AWS account IDs of the honeytoken accounts whose provisioning roles this platform user may assume."
  type        = list(string)

  validation {
    # Each entry must be a 12-digit account ID; at least one account is required.
    condition     = length(var.honeytoken_account_ids) > 0 && alltrue([for id in var.honeytoken_account_ids : can(regex("^[0-9]{12}$", id))])
    error_message = "honeytoken_account_ids must be a non-empty list of 12-digit AWS account IDs."
  }
}

variable "provisioning_role_name" {
  description = "Name of the provisioning role created in each honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"

  validation {
    # IAM role names are limited to 1-64 characters from the documented charset.
    condition     = can(regex("^[\\w+=,.@-]{1,64}$", var.provisioning_role_name))
    error_message = "provisioning_role_name must be a valid IAM role name (1-64 allowed characters)."
  }
}

variable "cloudtrail_bucket_arn" {
  description = "Optional central CloudTrail S3 bucket ARN that the platform user may read (used by the detection worker)."
  type        = string
  default     = null

  validation {
    # Only null or a well-formed S3 bucket ARN is accepted.
    condition     = var.cloudtrail_bucket_arn == null || can(regex("^arn:[^:]+:s3:::.+$", var.cloudtrail_bucket_arn))
    error_message = "cloudtrail_bucket_arn must be null or an S3 bucket ARN."
  }
}

variable "tags" {
  description = "Tags applied to the platform IAM user."
  type        = map(string)
  default = {
    # Default governance tags applied to the platform user.
    Project   = "Honingbee"
    ManagedBy = "terraform"
  }
}
