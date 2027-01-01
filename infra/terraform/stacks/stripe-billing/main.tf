# Root stack for Honingbee's paid Stripe plan.
# Creates the Essential product, monthly/yearly prices with lookup keys + metadata,
# and (optionally) the billing webhook endpoint.
#
# Use STRIPE_API_KEY in the environment (restricted test or live key).
# Run test and live in separate Terraform workspaces/state.

provider "stripe" {}

locals {
  monthly_lookup_key = "honingbee_${var.plan_code}_monthly"
  yearly_lookup_key  = "honingbee_${var.plan_code}_yearly"
  common_metadata = {
    honingbee_plan_code  = var.plan_code
    honingbee_managed_by = "terraform"
  }
}

resource "stripe_product" "plan" {
  name        = var.product_name
  description = var.product_description
  type        = "service"
  active      = true
  metadata    = local.common_metadata
}

resource "stripe_price" "monthly" {
  product        = stripe_product.plan.id
  currency       = var.currency
  unit_amount    = var.monthly_amount_cents
  billing_scheme = "per_unit"
  active         = true
  lookup_key     = local.monthly_lookup_key
  nickname       = "${var.product_name} monthly"
  tax_behavior   = var.tax_behavior

  recurring {
    interval       = "month"
    interval_count = 1
    usage_type     = "licensed"
  }

  metadata = merge(local.common_metadata, {
    honingbee_interval = "month"
  })
}

resource "stripe_price" "yearly" {
  product        = stripe_product.plan.id
  currency       = var.currency
  unit_amount    = var.yearly_amount_cents
  billing_scheme = "per_unit"
  active         = true
  lookup_key     = local.yearly_lookup_key
  nickname       = "${var.product_name} yearly"
  tax_behavior   = var.tax_behavior

  recurring {
    interval       = "year"
    interval_count = 1
    usage_type     = "licensed"
  }

  metadata = merge(local.common_metadata, {
    honingbee_interval = "year"
  })
}

resource "stripe_webhook_endpoint" "billing" {
  count = var.manage_webhook_endpoint ? 1 : 0

  url            = var.webhook_url
  enabled_events = var.webhook_events
  description    = var.webhook_description
  metadata       = local.common_metadata
}
