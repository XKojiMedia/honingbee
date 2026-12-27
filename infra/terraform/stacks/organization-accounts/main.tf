# Root stack for the AWS Organizations management account.
# Run with the management-account profile (managementProfile in setup.local.json).
# Creates honeytoken member accounts and outputs their bootstrap role ARNs.

provider "aws" {
  # Organizations API endpoint region; member accounts and trails live elsewhere.
  region = var.region
}

# One AWS Organizations member account per entry in `honeytoken_accounts`.
resource "aws_organizations_account" "honeytoken" {
  # `honeytoken_1`, `honeytoken_2`, ... keys come from terraform.tfvars.
  for_each = var.honeytoken_accounts

  # Friendly account name; emails must be globally unique root emails.
  name  = each.value.name
  email = each.value.email
  # Optional organizational unit ID; null places the account at the org root.
  parent_id = try(each.value.parent_id, null)
  # Bootstrap role created in the new account; management account can assume it.
  role_name = var.bootstrap_role_name
  # ALLOW/DENY controls management-account IAM user access to member billing.
  iam_user_access_to_billing = var.iam_user_access_to_billing
  tags                       = merge(var.tags, { Name = each.value.name })
}

# Useful account metadata for the setup script and operator.
output "accounts" {
  description = "Created honeytoken accounts keyed by logical name."
  value = {
    for key, account in aws_organizations_account.honeytoken : key => {
      # 12-digit AWS account ID (used by platform-identity and cloudtrail-logs).
      account_id = account.id
      name       = account.name
      email      = account.email
      # Assume-role ARN passed to each honeytoken-account Terraform workspace.
      bootstrap_role_arn = "arn:${data.aws_partition.current.partition}:iam::${account.id}:role/${var.bootstrap_role_name}"
    }
  }
}

# Determines `aws` vs `aws-cn`/`aws-us-gov` when forming the bootstrap ARN above.
data "aws_partition" "current" {}
