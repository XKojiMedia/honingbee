import { describe, expect, it } from "vitest";
import { escapeCsvValue, formatCsvRow } from "../src";

describe("CSV formatting", () => {
  it("quotes values and neutralizes spreadsheet formulas", () => {
    expect(escapeCsvValue(null)).toBe("");
    expect(escapeCsvValue("plain")).toBe("plain");
    expect(escapeCsvValue('a,b "c"\nd')).toBe('"a,b ""c""\nd"');
    expect(escapeCsvValue("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvValue("+cmd")).toBe("'+cmd");
    expect(escapeCsvValue("-1")).toBe("'-1");
    expect(escapeCsvValue("@mention")).toBe("'@mention");
    expect(escapeCsvValue(" =1+1")).toBe("' =1+1");
    expect(escapeCsvValue("\t=cmd")).toBe("'\t=cmd");
    expect(escapeCsvValue("\n@x")).toBe("\"'\n@x\"");
    expect(formatCsvRow(["a", "b,c", null])).toBe('a,"b,c",');
  });
});
