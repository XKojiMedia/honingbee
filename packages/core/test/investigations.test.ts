import { describe, expect, it } from "vitest";
import {
  buildInvestigationTitle,
  computeInvestigationSignals,
} from "../src/investigations/rules";

describe("investigation rules", () => {
  it("treats a single event as suspicious medium/low regardless of outcome", () => {
    expect(
      computeInvestigationSignals([
        {
          service: "iam.amazonaws.com",
          operation: "ListUsers",
          sourceIp: "203.0.113.10",
          region: "us-east-1",
        },
      ]),
    ).toEqual({ severity: "medium", confidence: "low" });
  });

  it("escalates repeated and diverse activity deterministically", () => {
    expect(
      computeInvestigationSignals([
        {
          service: "iam.amazonaws.com",
          operation: "ListUsers",
          sourceIp: "203.0.113.10",
          region: "us-east-1",
        },
        {
          service: "iam.amazonaws.com",
          operation: "ListRoles",
          sourceIp: "203.0.113.10",
          region: "us-east-1",
        },
      ]),
    ).toEqual({ severity: "medium", confidence: "medium" });

    expect(
      computeInvestigationSignals([
        {
          service: "iam.amazonaws.com",
          operation: "ListUsers",
          sourceIp: "203.0.113.10",
          region: "us-east-1",
        },
        {
          service: "s3.amazonaws.com",
          operation: "ListBuckets",
          sourceIp: "198.51.100.7",
          region: "us-west-2",
        },
      ]),
    ).toEqual({ severity: "high", confidence: "medium" });

    const threeIps = Array.from({ length: 3 }, (_, index) => ({
      service: "iam.amazonaws.com",
      operation: "ListUsers",
      sourceIp: `203.0.113.${index + 10}`,
      region: "us-east-1",
    }));
    expect(computeInvestigationSignals(threeIps)).toEqual({
      severity: "critical",
      confidence: "high",
    });
  });

  it("escalates use of an inactivated credential and ignores outcome input", () => {
    expect(
      computeInvestigationSignals([
        {
          service: "iam.amazonaws.com",
          operation: "ListUsers",
          sourceIp: "203.0.113.10",
          region: "us-east-1",
          credentialStatus: "revoked",
        },
      ]),
    ).toEqual({ severity: "high", confidence: "high" });
  });

  it("builds a sanitized investigation title", () => {
    expect(buildInvestigationTitle(" Docs \u202E token ")).toBe("Decoy key used: Docs token");
    expect(buildInvestigationTitle(null)).toBe("Decoy key used: Unknown decoy");
  });
});
