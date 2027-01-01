import { describe, expect, it } from "vitest";
import type { SecurityChecklist, SecurityEvent } from "../src/api";
import { buildActivityPrompt, buildChecklistPrompt } from "../src/lib/agentPrompts";

const checklist: SecurityChecklist = {
  canManage: true,
  profile: null,
  suggested_focus: [
    { item_id: "accounts-mfa", reason_codes: ["concern_stolen_credentials"] },
  ],
  sections: [
    {
      id: "accounts",
      items: [
        {
          item_id: "accounts-mfa",
          status: "done",
          note: "Authenticator app enabled",
          updated_at: null,
          references: ["NCSC basisprincipe 4", "CIS 6.3, 6.4, 6.5"],
        },
        {
          item_id: "accounts-admin",
          status: "todo",
          note: null,
          updated_at: null,
          references: ["NCSC basisprincipe 4", "CIS 5.4, 6.5"],
        },
      ],
    },
  ],
};

const events: SecurityEvent[] = [
  {
    id: "evt-1",
    occurred_at: "2026-12-27T01:00:00.000Z",
    received_at: "2026-12-27T01:05:00.000Z",
    service: "iam.amazonaws.com",
    operation: "ListUsers",
    outcome: "failure",
    source_ip: "203.0.113.10",
    region: "us-east-1",
    access_key_id: "AKIATESTONE",
    error_code: "AccessDenied",
    credential_id: "cred-1",
    honeytoken_name: "Docs token",
  },
];

describe("agent prompts", () => {
  it("builds an English checklist prompt with progress, focus, notes and references", () => {
    const prompt = buildChecklistPrompt("en", checklist, {});
    expect(prompt).toContain("Help me review my Honingbee security checklist");
    expect(prompt).toContain("Progress: 1 of 2 handled (0 not applicable).");
    expect(prompt).toContain("Stolen credentials are a concern for you");
    expect(prompt).toContain("- [Done] Turn on MFA for email and admin accounts (`accounts-mfa`)");
    expect(prompt).toContain("Note: Authenticator app enabled");
    expect(prompt).toContain("References: NCSC basisprincipe 4 · CIS 6.3, 6.4, 6.5");
    expect(prompt).toContain("https://honingbee.com/guides/security-checklist.md");
    expect(prompt).toContain("not a certification or audit result");
  });

  it("uses note drafts and Dutch copy when the locale is Dutch", () => {
    const prompt = buildChecklistPrompt("nl", checklist, {
      "accounts-admin": "Nog niemand toegewezen",
    });
    expect(prompt).toContain("Voortgang: 1 van 2 afgehandeld");
    expect(prompt).toContain("Notitie: Nog niemand toegewezen");
    expect(prompt).toContain("Zet MFA aan voor e-mail en beheeraccounts");
    expect(prompt).toContain("geen certificering of auditresultaat");
  });

  it("builds a sanitized activity prompt without access key IDs or source IPs", () => {
    const prompt = buildActivityPrompt("en", events);
    expect(prompt).toContain("ListUsers");
    expect(prompt).toContain("AccessDenied");
    expect(prompt).toContain("Docs token");
    expect(prompt).toContain("AWS CloudTrail management API calls");
    expect(prompt).toContain("https://honingbee.com/guides/incident-guidance.md");
    expect(prompt).not.toContain("203.0.113.10");
    expect(prompt).not.toContain("AKIATESTONE");
  });

  it("bounds activity context to 50 events and notes truncation", () => {
    const many = Array.from({ length: 55 }, (_, index) => ({
      ...events[0]!,
      id: `evt-${index}`,
      operation: `Op${index}`,
    }));
    const prompt = buildActivityPrompt("en", many);
    expect(prompt).toContain("Activity (50 shown):");
    expect(prompt).toContain("Showing the latest 50 of 55 events.");
    expect(prompt).not.toContain("Op54");
  });
});
