# Terraform and provider version constraints for this module.

terraform {
  # Requires optional() object attributes and the module input syntax in use.
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source = "hashicorp/aws"
      # Pin the AWS provider major version to avoid surprise schema changes.
      version = "~> 6.0"
    }
  }
}
