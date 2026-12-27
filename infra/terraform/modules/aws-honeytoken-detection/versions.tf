# Terraform and provider version constraints for this module.

terraform {
  # Matches the version required by the root stacks.
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source = "hashicorp/aws"
      # Keep provider compatibility within the 6.x major line.
      version = "~> 6.0"
    }
  }
}
