import { isIP } from "node:net";
import {
  ValidationError,
  normalizedSecurityEventSchema,
  type DetectionIdentifierValue,
  type DetectionProvider,
  type NormalizedSecurityEvent,
} from "@honingbee/core";
import {
  AWS_ACCESS_KEY_ID_IDENTIFIER,
  AWS_PROVIDER_CODE,
} from "./iam-credential-provider";

const MAX_STRING_LENGTH = 512;
const MAX_ARRAY_ITEMS = 25;
const MAX_OBJECT_KEYS = 50;
const MAX_TOTAL_STRING_CHARS = 4096;
const MAX_DEPTH = 4;
const SENSITIVE_KEY_PATTERN = /(password|passwd|passphrase|secret|token|authorization|credential|private.?key|session.?key|sessioncontext|email|user.?name|policy(doc(ument)?)?|tag(s|ging)?|user.?data|plaintext|template.?body|parameters?|commands?|message|content|body|value|arn|key|name|path|uri|url|host|script|code)/i;

/**
 * Normalizes CloudTrail management events delivered through EventBridge.
 * Request parameters and raw payloads are redacted/truncated before storage.
 */
export class AwsDetectionProvider implements DetectionProvider {
  readonly providerCode = AWS_PROVIDER_CODE;

  async normalizeEvent(event: unknown): Promise<NormalizedSecurityEvent[]> {
    if (!isRecord(event)) {
      throw new ValidationError("AWS event must be an object");
    }

    const envelope =
      isRecord(event.detail) && typeof event["detail-type"] === "string" ? event : null;
    const detail = envelope ? (envelope.detail as Record<string, unknown>) : event;
    if (envelope && envelope["detail-type"] !== "AWS API Call via CloudTrail") {
      return [];
    }

    const providerEventId = requiredString(detail.eventID, "detail.eventID");
    const eventSource = requiredString(detail.eventSource, "detail.eventSource");
    const operation = requiredString(detail.eventName, "detail.eventName");
    const providerAccountExternalId =
      optionalString(detail.recipientAccountId) ?? optionalString(envelope?.account);
    if (!providerAccountExternalId) {
      throw new ValidationError("AWS event is missing recipientAccountId");
    }

    const occurredAt = new Date(requiredString(detail.eventTime, "detail.eventTime"));
    if (Number.isNaN(occurredAt.getTime())) {
      throw new ValidationError("AWS event has invalid eventTime");
    }

    const userIdentity = isRecord(detail.userIdentity) ? detail.userIdentity : {};
    const accessKeyId = optionalString(userIdentity.accessKeyId);
    const sourceIpRaw = optionalString(detail.sourceIPAddress);
    const errorCode = optionalString(detail.errorCode);

    // Explicit allowlist of useful normalized context; raw payloads and
    // free-text/diagnostic fields that may echo PII are not stored.
    const eventData: Record<string, unknown> = {};
    if (accessKeyId) eventData.accessKeyId = accessKeyId;
    const principalArn = optionalString(userIdentity.arn);
    if (principalArn) eventData.principalArn = principalArn;
    const principalType = optionalString(userIdentity.type);
    if (principalType) eventData.principalType = principalType;
    // Only read requestID from the documented field; never touch
    // responseElements, which can contain temporary credentials or PII.
    const requestId = optionalString(detail.requestID);
    if (requestId) eventData.requestId = requestId;
    if (sourceIpRaw && !isIP(sourceIpRaw)) eventData.sourceIpAddress = sourceIpRaw;
    if (errorCode) eventData.errorCode = errorCode;
    if (detail.requestParameters !== undefined) {
      eventData.requestParameters = sanitizeValue(detail.requestParameters, 0, {
        remaining: MAX_TOTAL_STRING_CHARS,
      });
    }

    const parsed = normalizedSecurityEventSchema.safeParse({
      providerCode: AWS_PROVIDER_CODE,
      providerAccountExternalId,
      providerEventId,
      eventType: "aws_api_call",
      service: eventSource,
      operation,
      sourceIp: sourceIpRaw && isIP(sourceIpRaw) ? sourceIpRaw : null,
      userAgent:
        optionalString(detail.userAgent)?.slice(0, MAX_STRING_LENGTH).replace(
          /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
          "[redacted-key]",
        ) ?? null,
      region: optionalString(detail.awsRegion),
      occurredAt,
      outcome: errorCode ? "failure" : "success",
      eventData,
      rawEvent: null,
    });
    if (!parsed.success) {
      throw new ValidationError("AWS event failed normalization validation");
    }
    return [parsed.data];
  }

  async resolveCredential(event: NormalizedSecurityEvent): Promise<DetectionIdentifierValue[]> {
    const accessKeyId = event.eventData.accessKeyId;
    if (typeof accessKeyId !== "string" || accessKeyId.length === 0) return [];
    return [{ type: AWS_ACCESS_KEY_ID_IDENTIFIER, value: accessKeyId }];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function requiredString(value: unknown, field: string): string {
  const result = optionalString(value);
  if (!result) throw new ValidationError(`AWS event is missing ${field}`);
  return result;
}

interface SanitizeBudget {
  remaining: number;
}

function clipString(value: string, budget: SanitizeBudget): string {
  const limit = Math.min(MAX_STRING_LENGTH, Math.max(0, budget.remaining));
  if (limit <= 0) return "[truncated]";
  const clipped =
    value.length > limit ? `${value.slice(0, limit)}…[truncated]` : value;
  budget.remaining -= Math.min(value.length, limit);
  return clipped;
}

function sanitizeValue(value: unknown, depth: number, budget: SanitizeBudget): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return clipString(value, budget);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (depth >= MAX_DEPTH) return "[truncated]";
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, depth + 1, budget));
  }
  if (isRecord(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value).slice(0, MAX_OBJECT_KEYS)) {
      result[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? "[redacted]"
        : sanitizeValue(entry, depth + 1, budget);
    }
    return result;
  }
  return clipString(String(value), budget);
}
