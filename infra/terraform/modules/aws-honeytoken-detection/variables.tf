# Inputs for per-honeytoken-account CloudTrail and optional EventBridge detection.

variable "cloudtrail_bucket_name" {
  description = "Name of the central platform-account S3 bucket receiving CloudTrail logs from this honeytoken account."
  type        = string
}

variable "trail_name" {
  description = "Name of the multi-region CloudTrail trail in this honeytoken account."
  type        = string
  default     = "honingbee-cloudtrail"
}

variable "eventbridge_ingest_url" {
  description = "Optional HTTPS ingest endpoint for hybrid low-latency EventBridge delivery. When null, EventBridge resources are not created."
  type        = string
  default     = null

  validation {
    # Restrict to the exact ingest path with HTTPS and no credentials/query/fragment.
    condition     = var.eventbridge_ingest_url == null || can(regex("^https://[A-Za-z0-9.-]+/api/ingest/aws/cloudtrail$", var.eventbridge_ingest_url))
    error_message = "eventbridge_ingest_url must be null or an https://<host>/api/ingest/aws/cloudtrail URL without credentials, port, query, or fragment."
  }
}

variable "eventbridge_ingest_api_key" {
  description = "Shared API key sent by the EventBridge API destination in the X-Honeybee-Ingest-Key header."
  type        = string
  default     = null
  # Sensitive keeps the key out of normal plan/apply stdout; it is still stored in state.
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
  description = "Tags applied to detection resources."
  type        = map(string)
  default     = {}
}
