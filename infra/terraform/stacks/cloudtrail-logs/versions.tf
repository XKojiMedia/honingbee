# Terraform and provider version constraints for this stack.

terraform {
  # Requires Terraform 1.6+ for the configuration syntax used here.
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source = "hashicorp/aws"
      # Stay on AWS provider major version 6.
      version = "~> 6.0"
    }
  }
}
