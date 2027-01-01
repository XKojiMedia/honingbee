# Terraform and provider version constraints for the Stripe billing stack.

terraform {
  required_version = ">= 1.6.0"

  required_providers {
    stripe = {
      source  = "stripe/stripe"
      version = "~> 0.4"
    }
  }
}
