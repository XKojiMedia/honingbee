import { describe, expect, it } from "vitest";
import {
  SECURITY_CHECKLIST_ITEM_IDS,
  SECURITY_CHECKLIST_SECTIONS,
  SECURITY_CHECKLIST_STATUSES,
  isSecurityChecklistItemId,
  isSecurityChecklistStatus,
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

  it("recognizes only supported statuses", () => {
    for (const status of SECURITY_CHECKLIST_STATUSES) {
      expect(isSecurityChecklistStatus(status)).toBe(true);
    }
    expect(isSecurityChecklistStatus("maybe")).toBe(false);
  });
});
