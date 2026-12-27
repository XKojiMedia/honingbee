# Inputs for the per-honeytoken-account provisioning role module.

variable "platform_principal_arn" {
  description = "ARN of the Honingbee platform IAM role or user allowed to assume the provisioning role."
  type        = string

  validation {
    # Only a concrete IAM user/role ARN is allowed; account root ARNs are too broad.
    condition     = can(regex("^arn:[^:]+:iam::[0-9]{12}:(role/.+|user/.+)$", var.platform_principal_arn))
    error_message = "platform_principal_arn must be a dedicated IAM role or user ARN (account root ARNs are not allowed)."
  }
}

variable "external_id" {
  description = "Secret external ID that the platform must supply when assuming the provisioning role."
  type        = string
  sensitive   = true

  validation {
    # Keep the external ID non-trivial and free of whitespace for exact matching.
    condition     = length(trimspace(var.external_id)) >= 8 && !can(regex("\\s", var.external_id))
    error_message = "external_id must be at least 8 characters and contain no spaces."
  }
}

variable "role_name" {
  description = "Name of the IAM role created in the honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"

  validation {
    # IAM role names are limited to 1-64 characters from the documented charset.
    condition     = can(regex("^[\\w+=,.@-]{1,64}$", var.role_name))
    error_message = "role_name must be a valid IAM role name (1-64 allowed characters)."
  }
}

variable "max_session_duration" {
  description = "Maximum session duration (seconds) for the provisioning role."
  type        = number
  default     = 3600

  validation {
    # AWS allows 1 hour (3600s) through 12 hours (43200s) for role sessions.
    condition     = var.max_session_duration >= 3600 && var.max_session_duration <= 43200
    error_message = "max_session_duration must be between 3600 and 43200 seconds."
  }
}

variable "tags" {
  description = "Tags applied to the provisioning role."
  type        = map(string)
  default     = {}
}
