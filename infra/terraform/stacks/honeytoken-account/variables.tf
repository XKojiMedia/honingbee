variable "region" {
  description = "AWS region used by the provider for this stack."
  type        = string
  default     = "us-east-1"
}

variable "platform_principal_arn" {
  description = "ARN of the Honingbee platform IAM role, user, or account root allowed to assume the provisioning role."
  type        = string
}

variable "role_name" {
  description = "Name of the IAM role created in the honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"
}

variable "tags" {
  description = "Tags applied to created resources."
  type        = map(string)
  default = {
    Project   = "Honingbee"
    ManagedBy = "terraform"
  }
}
