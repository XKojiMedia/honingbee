provider "aws" {
  region = var.region
}

resource "aws_organizations_account" "honeytoken" {
  for_each = var.honeytoken_accounts

  name                       = each.value.name
  email                      = each.value.email
  parent_id                  = try(each.value.parent_id, null)
  role_name                  = var.bootstrap_role_name
  iam_user_access_to_billing = var.iam_user_access_to_billing
  tags                       = merge(var.tags, { Name = each.value.name })
}

output "accounts" {
  description = "Created honeytoken accounts keyed by logical name."
  value = {
    for key, account in aws_organizations_account.honeytoken : key => {
      account_id         = account.id
      name               = account.name
      email              = account.email
      bootstrap_role_arn = "arn:${data.aws_partition.current.partition}:iam::${account.id}:role/${var.bootstrap_role_name}"
    }
  }
}

data "aws_partition" "current" {}
