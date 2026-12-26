variable "cloudtrail_bucket_name" {
  description = "Name of the central platform-account S3 bucket receiving CloudTrail logs from this honeytoken account."
  type        = string
}

variable "trail_name" {
  description = "Name of the multi-region CloudTrail trail in this honeytoken account."
  type        = string
  default     = "honingbee-cloudtrail"
}

variable "tags" {
  description = "Tags applied to detection resources."
  type        = map(string)
  default     = {}
}
