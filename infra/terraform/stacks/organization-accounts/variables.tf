# Inputs for creating honeytoken member accounts in AWS Organizations.

variable "region" {
  description = "AWS region used by the Organizations API endpoint."
  type        = string
  default     = "us-east-1"
}

variable "honeytoken_accounts" {
  description = "Map of logical key to honeytoken AWS account details. Each email must be unique and not already used by an AWS account."
  type = map(object({
    # Display name for the member account.
    name = string
    # Globally unique root email; cannot already belong to another AWS account.
    email = string
    # Optional target OU ID; defaults to the organization root.
    parent_id = optional(string)
  }))

  validation {
    # The setup script and downstream stacks expect at least one member account.
    condition     = length(var.honeytoken_accounts) > 0
    error_message = "Define at least one honeytoken account."
  }
}

variable "bootstrap_role_name" {
  description = "IAM role created in each new account that the management account can assume to bootstrap further IAM configuration."
  type        = string
  default     = "OrganizationAccountAccessRole"
}

variable "iam_user_access_to_billing" {
  description = "Whether the management account has IAM user access to billing in the new accounts."
  type        = string
  default     = "DENY"

  validation {
    # AWS Organizations accepts only these two values.
    condition     = contains(["ALLOW", "DENY"], var.iam_user_access_to_billing)
    error_message = "iam_user_access_to_billing must be ALLOW or DENY."
  }
}

variable "tags" {
  description = "Tags applied to created account resources."
  type        = map(string)
  default = {
    # Default governance tags merged into every created account.
    Project   = "Honingbee"
    ManagedBy = "terraform"
  }
}
