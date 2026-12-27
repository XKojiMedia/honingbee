# Inputs for one honeytoken AWS account's stack.

variable "region" {
  description = "AWS region used by the provider for this stack."
  type        = string
  default     = "us-east-1"
}

variable "assume_role_arn" {
  description = "Optional role ARN to assume before configuring the honeytoken account (for example OrganizationAccountAccessRole in a newly created member account)."
  type        = string
  default     = null

  validation {
    # Must be null (use caller credentials directly) or a valid IAM role ARN.
    condition     = var.assume_role_arn == null || can(regex("^arn:[^:]+:iam::[0-9]{12}:role/.+$", var.assume_role_arn))
    error_message = "assume_role_arn must be null or an IAM role ARN."
  }
}

variable "platform_principal_arn" {
  description = "ARN of the Honingbee platform IAM role or user allowed to assume the provisioning role."
  type        = string
}

variable "external_id" {
  description = "Secret external ID required in sts:AssumeRole for this honeytoken account."
  type        = string
  sensitive   = true
}

variable "role_name" {
  description = "Name of the IAM role created in the honeytoken account."
  type        = string
  default     = "HoningbeeProvisioningRole"
}

variable "cloudtrail_bucket_name" {
  description = "Optional central platform-account S3 bucket name for CloudTrail delivery. When null, detection resources are not created."
  type        = string
  default     = null

  validation {
    # Must match the bucket naming convention created by cloudtrail-logs.
    condition     = var.cloudtrail_bucket_name == null || can(regex("^honingbee-cloudtrail-[0-9]{12}-[a-z0-9-]+$", var.cloudtrail_bucket_name))
    error_message = "cloudtrail_bucket_name must be null or match honingbee-cloudtrail-<platform-account-id>-<region>."
  }
}

variable "eventbridge_ingest_url" {
  description = "Optional HTTPS ingest endpoint for hybrid low-latency EventBridge delivery (us-east-1 rule; global/regional us-east-1 CloudTrail management events)."
  type        = string
  default     = null

  validation {
    # Restrict to the platform ingest path; EventBridge rule also requires us-east-1.
    condition     = var.eventbridge_ingest_url == null || can(regex("^https://[A-Za-z0-9.-]+/api/ingest/aws/cloudtrail$", var.eventbridge_ingest_url))
    error_message = "eventbridge_ingest_url must be null or an https://<host>/api/ingest/aws/cloudtrail URL without credentials, port, query, or fragment."
  }
}

variable "eventbridge_ingest_api_key" {
  description = "Shared API key sent by the EventBridge API destination in the X-Honeybee-Ingest-Key header."
  type        = string
  default     = null
  # Keep the key out of normal plan/apply output; it is still present in state.
  sensitive = true

  validation {
    # Must match the API's DETECTION_INGEST_API_KEY minimum length.
    condition     = var.eventbridge_ingest_api_key == null || length(trimspace(var.eventbridge_ingest_api_key)) >= 32
    error_message = "eventbridge_ingest_api_key must be null or at least 32 non-whitespace characters."
  }
}

variable "alarm_email" {
  description = "Optional email address subscribed to EventBridge ingest failure/retry/throttling alarms."
  type        = string
  default     = null

  validation {
    condition = var.alarm_email == null || (
      length(var.alarm_email) <= 254 &&
      can(regex("^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)+$", var.alarm_email))
    )
    error_message = "alarm_email must be null or a valid email address (max 254 characters)."
  }
}

variable "tags" {
  description = "Tags applied to created resources."
  type        = map(string)
  default = {
    # Default governance tags merged into all account resources.
    Project   = "Honingbee"
    ManagedBy = "terraform"
  }
}
