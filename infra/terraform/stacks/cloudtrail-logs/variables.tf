# Inputs for the central CloudTrail log bucket stack.

variable "region" {
  description = "AWS region for the central CloudTrail S3 log bucket."
  type        = string
  default     = "us-east-1"
}

variable "honeytoken_account_ids" {
  description = "AWS account IDs of the honeytoken accounts whose CloudTrail trails deliver logs to the central bucket."
  type        = list(string)

  validation {
    # Each entry must be a 12-digit account ID; at least one account is required.
    condition     = length(var.honeytoken_account_ids) > 0 && alltrue([for id in var.honeytoken_account_ids : can(regex("^[0-9]{12}$", id))])
    error_message = "honeytoken_account_ids must be a non-empty list of 12-digit AWS account IDs."
  }
}

variable "trail_name" {
  description = "Name of the CloudTrail trail created in each honeytoken account (must match the per-account module)."
  type        = string
  default     = "honingbee-cloudtrail"
}

variable "tags" {
  description = "Tags applied to the central log bucket."
  type        = map(string)
  default     = {}
}
