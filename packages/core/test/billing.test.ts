import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN_CODE, PLAN_CATALOG, isPlanCode } from "../src";

describe("plan catalog", () => {
  it("defines Free and Essential limits", () => {
    expect(DEFAULT_PLAN_CODE).toBe("free");
    expect(isPlanCode("free")).toBe(true);
    expect(isPlanCode("essential")).toBe(true);
    expect(isPlanCode("business")).toBe(false);
    expect(PLAN_CATALOG.free.limits).toEqual({
      decoys: 3,
      notificationChannels: 1,
      activityRetentionDays: 7,
    });
    expect(PLAN_CATALOG.essential.limits).toEqual({
      decoys: 10,
      notificationChannels: 3,
      activityRetentionDays: 90,
    });
    expect(PLAN_CATALOG.free.features).toEqual({
      activityExport: false,
      emailAlerts: false,
      investigations: false,
    });
    expect(PLAN_CATALOG.essential.features).toEqual({
      activityExport: true,
      emailAlerts: true,
      investigations: true,
    });
    expect(PLAN_CATALOG.essential.currency).toBe("eur");
  });
});
