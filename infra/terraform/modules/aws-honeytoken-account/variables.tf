variable "platform_principal_arn" {
  description = "ARN of the Honingbee platform IAM role, user, or account root allowed to assume the provisioning role."
  type        = string

  validation {
    condition     = can(regex("^arn:[^:]+:iam::[0-9]{12}:(root|role/.+|user/.+)$", var.platform_principal_arn))
    error_message = "platform_principal_arn must be an IAM role, user, or account root ARN."
  }
}

variable "role_name" {
  description = "Name of the IAM role created in the honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"

  validation {
    condition     = can(regex("^[\\w+=,.@-]{1,64}$", var.role_name))
    error_message = "role_name must be a valid IAM role name (1-64 allowed characters)."
  }
}

variable "max_session_duration" {
  description = "Maximum session duration (seconds) for the provisioning role."
  type        = number
  default     = 3600

  validation {
    condition     = var.max_session_duration >= 3600 && var.max_session_duration <= 43200
    error_message = "max_session_duration must be between 3600 and 43200 seconds."
  }
}

variable "tags" {
  description = "Tags applied to the provisioning role."
  type        = map(string)
  default     = {}
}
