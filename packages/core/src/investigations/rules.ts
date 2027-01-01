import type { Confidence, InvestigationStatus, Severity } from "@honingbee/database";
import { stripControlCharacters, truncateText } from "../text-formatting";

export const INVESTIGATION_STATUSES = [
  "open",
  "investigating",
  "resolved",
  "dismissed",
] as const satisfies readonly InvestigationStatus[];

export const INVESTIGATION_CLASSIFICATIONS = [
  "credential_exposure",
  "test",
  "false_positive",
  "other",
] as const;

export type InvestigationClassification = (typeof INVESTIGATION_CLASSIFICATIONS)[number];

export interface InvestigationEventSignal {
  service: string | null;
  operation: string | null;
  sourceIp: string | null;
  region: string | null;
  credentialStatus?: string | null;
}

export function isInvestigationStatus(value: string): value is InvestigationStatus {
  return (INVESTIGATION_STATUSES as readonly string[]).includes(value);
}

export function isInvestigationClassification(
  value: string,
): value is InvestigationClassification {
  return (INVESTIGATION_CLASSIFICATIONS as readonly string[]).includes(value);
}

function safeText(value: string | null | undefined, maxLength: number): string {
  return truncateText(
    stripControlCharacters(value ?? "")
      .replace(/\s+/g, " ")
      .trim(),
    maxLength,
  );
}

export function buildInvestigationTitle(honeytokenName: string | null): string {
  const name = safeText(honeytokenName, 160) || "Unknown decoy";
  return `Decoy key used: ${name}`;
}

/**
 * Deterministic case prioritization from observed behavior. Outcome is
 * intentionally ignored: decoy keys have no permissions, so success/failure is
 * response context rather than an escalation signal.
 */
export interface InvestigationSignalCounts {
  eventCount: number;
  serviceCount: number;
  operationCount: number;
  sourceIpCount: number;
  regionCount: number;
  inactivatedCredential: boolean;
}

export function computeInvestigationSignalsFromCounts(
  counts: InvestigationSignalCounts,
): {
  severity: Severity;
  confidence: Confidence;
} {
  const { eventCount, serviceCount, operationCount, sourceIpCount, regionCount } = counts;
  const inactivatedCredential = counts.inactivatedCredential;

  let severity: Severity = "medium";
  if (
    eventCount >= 10 ||
    sourceIpCount >= 3 ||
    regionCount >= 3 ||
    serviceCount >= 3
  ) {
    severity = "critical";
  } else if (
    eventCount >= 3 ||
    serviceCount >= 2 ||
    sourceIpCount >= 2 ||
    regionCount >= 2 ||
    operationCount >= 3 ||
    inactivatedCredential
  ) {
    severity = "high";
  }

  let confidence: Confidence = "low";
  if (
    inactivatedCredential ||
    (eventCount >= 3 &&
      (serviceCount >= 2 || sourceIpCount >= 2 || regionCount >= 2))
  ) {
    confidence = "high";
  } else if (
    eventCount >= 2 ||
    serviceCount >= 2 ||
    sourceIpCount >= 2 ||
    regionCount >= 2 ||
    operationCount >= 2
  ) {
    confidence = "medium";
  }

  return { severity, confidence };
}

export function computeInvestigationSignals(events: InvestigationEventSignal[]): {
  severity: Severity;
  confidence: Confidence;
} {
  const services = new Set(events.map((event) => event.service).filter(Boolean));
  const operations = new Set(events.map((event) => event.operation).filter(Boolean));
  const sourceIps = new Set(events.map((event) => event.sourceIp).filter(Boolean));
  const regions = new Set(events.map((event) => event.region).filter(Boolean));
  const inactivatedCredential = events.some(
    (event) =>
      event.credentialStatus !== undefined &&
      event.credentialStatus !== null &&
      ["revoking", "revoked", "deleted", "failed"].includes(event.credentialStatus),
  );
  return computeInvestigationSignalsFromCounts({
    eventCount: events.length,
    serviceCount: services.size,
    operationCount: operations.size,
    sourceIpCount: sourceIps.size,
    regionCount: regions.size,
    inactivatedCredential,
  });
}
