# Inputs for the Honingbee Stripe billing stack (Essential product, prices and webhook).

variable "plan_code" {
  description = "Honingbee plan code stored in Stripe metadata and used to derive lookup keys."
  type        = string
  default     = "essential"

  validation {
    condition     = can(regex("^[a-z0-9_]+$", var.plan_code))
    error_message = "plan_code must contain only lowercase letters, digits and underscores."
  }
}

variable "product_name" {
  description = "Stripe product name shown to customers."
  type        = string
  default     = "Honingbee Essential"
}

variable "product_description" {
  description = "Stripe product description shown to customers and on invoices."
  type        = string
  default     = "Honingbee Essential plan: decoy keys, alerts, checklist, and 90-day activity history."
}

variable "currency" {
  description = "Three-letter lowercase ISO currency code for Stripe prices."
  type        = string
  default     = "eur"

  validation {
    condition     = can(regex("^[a-z]{3}$", var.currency))
    error_message = "currency must be a three-letter lowercase ISO currency code (for example eur)."
  }
}

variable "monthly_amount_cents" {
  description = "Monthly price amount in minor units (cents), excluding VAT unless tax_behavior says otherwise."
  type        = number
  default     = 3900

  validation {
    condition     = var.monthly_amount_cents > 0 && floor(var.monthly_amount_cents) == var.monthly_amount_cents
    error_message = "monthly_amount_cents must be a positive integer amount in cents."
  }
}

variable "yearly_amount_cents" {
  description = "Yearly price amount in minor units (cents), excluding VAT unless tax_behavior says otherwise."
  type        = number
  default     = 39000

  validation {
    condition     = var.yearly_amount_cents > 0 && floor(var.yearly_amount_cents) == var.yearly_amount_cents
    error_message = "yearly_amount_cents must be a positive integer amount in cents."
  }
}

variable "tax_behavior" {
  description = "Stripe price tax behavior: exclusive, inclusive or unspecified."
  type        = string
  default     = "exclusive"

  validation {
    condition     = contains(["exclusive", "inclusive", "unspecified"], var.tax_behavior)
    error_message = "tax_behavior must be exclusive, inclusive or unspecified."
  }
}

variable "manage_webhook_endpoint" {
  description = "Whether Terraform should create the Stripe webhook endpoint and store its signing secret in state."
  type        = bool
  default     = true
}

variable "webhook_url" {
  description = "Public HTTPS URL that receives Stripe billing webhook events."
  type        = string
  default     = "https://api.honingbee.com/api/billing/webhook"

  validation {
    condition     = can(regex("^https://[^/]+/.+", var.webhook_url))
    error_message = "webhook_url must be a public HTTPS URL."
  }
}

variable "webhook_events" {
  description = "Stripe events sent to the billing webhook endpoint."
  type        = list(string)
  default = [
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ]

  validation {
    condition     = length(var.webhook_events) > 0
    error_message = "webhook_events must contain at least one Stripe event name."
  }
}

variable "webhook_description" {
  description = "Description shown for the Stripe webhook endpoint in the Stripe Dashboard."
  type        = string
  default     = "Honingbee billing webhook"
}
