import { describe, expect, it } from "vitest";
import {
  SECURITY_CHECKLIST_ITEM_IDS,
  SECURITY_CHECKLIST_REFERENCES,
  SECURITY_CHECKLIST_SECTIONS,
  SECURITY_CHECKLIST_STATUSES,
  isSecurityChecklistItemId,
  isSecurityChecklistStatus,
  suggestChecklistFocus,
  type OrganizationSecurityProfileView,
} from "../src";

describe("security checklist template", () => {
  it("has unique non-empty sections and item IDs", () => {
    const sectionIds = SECURITY_CHECKLIST_SECTIONS.map((section) => section.id);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    expect(new Set(SECURITY_CHECKLIST_ITEM_IDS).size).toBe(SECURITY_CHECKLIST_ITEM_IDS.length);
    for (const section of SECURITY_CHECKLIST_SECTIONS) {
      expect(section.itemIds.length).toBeGreaterThan(0);
    }
    expect(isSecurityChecklistItemId("accounts-mfa")).toBe(true);
    expect(isSecurityChecklistItemId("missing")).toBe(false);
  });

  it("maps every item to public framework references", () => {
    for (const itemId of SECURITY_CHECKLIST_ITEM_IDS) {
      expect(SECURITY_CHECKLIST_REFERENCES[itemId]?.length).toBeGreaterThan(0);
    }
    expect(Object.keys(SECURITY_CHECKLIST_REFERENCES).sort()).toEqual(
      [...SECURITY_CHECKLIST_ITEM_IDS].sort(),
    );
  });

  it("recognizes only supported statuses", () => {
    for (const status of SECURITY_CHECKLIST_STATUSES) {
      expect(isSecurityChecklistStatus(status)).toBe(true);
    }
    expect(isSecurityChecklistStatus("maybe")).toBe(false);
  });

  it("suggests deterministic focus based on profile and excludes completed items", () => {
    const profile: OrganizationSecurityProfileView = {
      sector: "technology",
      employee_band: "10-49",
      tools: ["microsoft_365", "aws"],
      it_support: "none",
      concerns: ["stolen_credentials"],
      cbw_status: "unsure",
      crown_jewels: null,
      updated_at: null,
    };
    const suggestions = suggestChecklistFocus(profile, new Set(["accounts-mfa"]));
    expect(suggestions.length).toBeGreaterThan(5);
    expect(suggestions.map((entry) => entry.item_id)).not.toContain("accounts-mfa");
    expect(suggestions[0]).toEqual({
      item_id: "accounts-admin",
      reason_codes: ["uses_microsoft_365", "concern_stolen_credentials"],
    });
    expect(suggestChecklistFocus(null, new Set())).toEqual([]);
    expect(suggestChecklistFocus(profile, new Set(), 2)).toHaveLength(2);
    expect(suggestChecklistFocus(profile, new Set(), -1)).toEqual([]);
  });

  it("highlights script, CI and spend-limit items for developer and AI agent profiles", () => {
    const profile: OrganizationSecurityProfileView = {
      sector: "technology",
      employee_band: "10-49",
      tools: ["developer_ci", "ai_coding_agents"],
      it_support: "in_house",
      concerns: [],
      cbw_status: "not_in_scope",
      crown_jewels: null,
      updated_at: null,
    };
    const suggestions = suggestChecklistFocus(profile, new Set());
    expect(suggestions).toContainEqual({
      item_id: "devices-auto-run-scripts",
      reason_codes: ["uses_developer_ci", "uses_ai_coding_agents"],
    });
    expect(suggestions).toContainEqual({
      item_id: "devices-ci-hardening",
      reason_codes: ["uses_developer_ci"],
    });
    expect(suggestions).toContainEqual({
      item_id: "cloud-spend-limits",
      reason_codes: ["uses_ai_coding_agents"],
    });
    expect(suggestions).toContainEqual({
      item_id: "access-least-privilege",
      reason_codes: ["uses_ai_coding_agents"],
    });
  });

  it("includes the new script, CI and spend-limit checklist items with references", () => {
    for (const itemId of [
      "devices-auto-run-scripts",
      "devices-ci-hardening",
      "cloud-spend-limits",
    ]) {
      expect(SECURITY_CHECKLIST_ITEM_IDS).toContain(itemId);
      expect(SECURITY_CHECKLIST_REFERENCES[itemId]?.length).toBeGreaterThan(0);
    }
  });
});
