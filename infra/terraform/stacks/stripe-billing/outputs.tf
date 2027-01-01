# Outputs used to wire Stripe billing into the API/worker environment.

output "product_id" {
  description = "Stripe product ID for the plan."
  value       = stripe_product.plan.id
}

output "monthly_price_id" {
  description = "Stripe monthly price ID (map to the monthly price env var)."
  value       = stripe_price.monthly.id
}

output "yearly_price_id" {
  description = "Stripe yearly price ID (map to the yearly price env var)."
  value       = stripe_price.yearly.id
}

output "monthly_lookup_key" {
  description = "Stable Stripe lookup key for the monthly price."
  value       = local.monthly_lookup_key
}

output "yearly_lookup_key" {
  description = "Stable Stripe lookup key for the yearly price."
  value       = local.yearly_lookup_key
}

output "webhook_endpoint_id" {
  description = "Stripe webhook endpoint ID, or null when webhook management is disabled."
  value       = try(stripe_webhook_endpoint.billing[0].id, null)
}

output "webhook_signing_secret" {
  description = "Stripe webhook signing secret. Sensitive; copy into deployment secrets, never commit."
  value       = try(stripe_webhook_endpoint.billing[0].secret, null)
  sensitive   = true
}
