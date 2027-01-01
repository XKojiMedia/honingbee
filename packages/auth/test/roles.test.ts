import { describe, expect, it } from "vitest";
import { appRoles } from "../src/index";

describe("application roles", () => {
  it("grants owner and admin full honeytoken management and member read-only", () => {
    for (const role of ["owner", "admin"] as const) {
      expect(appRoles[role].authorize({ honeytoken: ["create"] }).success).toBe(true);
      expect(appRoles[role].authorize({ honeytoken: ["read"] }).success).toBe(true);
      expect(appRoles[role].authorize({ honeytoken: ["update"] }).success).toBe(true);
      expect(appRoles[role].authorize({ credential: ["create"] }).success).toBe(true);
      expect(appRoles[role].authorize({ credential: ["reveal"] }).success).toBe(true);
      expect(appRoles[role].authorize({ credential: ["revoke"] }).success).toBe(true);
      expect(appRoles[role].authorize({ credential: ["rotate"] }).success).toBe(true);
      expect(appRoles[role].authorize({ checklist: ["read"] }).success).toBe(true);
      expect(appRoles[role].authorize({ checklist: ["manage"] }).success).toBe(true);
      expect(appRoles[role].authorize({ investigation: ["read"] }).success).toBe(true);
      expect(appRoles[role].authorize({ investigation: ["manage"] }).success).toBe(true);
      expect(appRoles[role].authorize({ billing: ["read"] }).success).toBe(true);
      expect(appRoles[role].authorize({ billing: ["manage"] }).success).toBe(true);
    }

    expect(appRoles.member.authorize({ honeytoken: ["read"] }).success).toBe(true);
    expect(appRoles.member.authorize({ honeytoken: ["create"] }).success).toBe(false);
    expect(appRoles.member.authorize({ honeytoken: ["update"] }).success).toBe(false);
    expect(appRoles.member.authorize({ credential: ["read"] }).success).toBe(true);
    expect(appRoles.member.authorize({ credential: ["create"] }).success).toBe(false);
    expect(appRoles.member.authorize({ credential: ["reveal"] }).success).toBe(false);
    expect(appRoles.member.authorize({ credential: ["revoke"] }).success).toBe(false);
    expect(appRoles.member.authorize({ credential: ["rotate"] }).success).toBe(false);
    expect(appRoles.member.authorize({ checklist: ["read"] }).success).toBe(true);
    expect(appRoles.member.authorize({ checklist: ["manage"] }).success).toBe(false);
    expect(appRoles.member.authorize({ investigation: ["read"] }).success).toBe(true);
    expect(appRoles.member.authorize({ investigation: ["manage"] }).success).toBe(false);
    expect(appRoles.member.authorize({ billing: ["read"] }).success).toBe(true);
    expect(appRoles.member.authorize({ billing: ["manage"] }).success).toBe(false);
  });

  it("preserves Better Auth organization permissions for custom roles", () => {
    expect(appRoles.owner.authorize({ organization: ["delete"] }).success).toBe(true);
    expect(appRoles.admin.authorize({ member: ["create"] }).success).toBe(true);
    expect(appRoles.member.authorize({ organization: ["update"] }).success).toBe(false);
  });
});
