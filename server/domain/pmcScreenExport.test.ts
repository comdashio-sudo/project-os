import { describe, expect, it } from "vitest";
import { screenTable } from "./pmcScreenExport";

const inspections = { byStage: [{ stage: "S1", count: 3, percent: 50 }] } as never;

describe("PMC screen export headings (G-109, #173)", () => {
  it("Urdu gets Urdu headings; Arabic and English are unchanged", () => {
    expect(screenTable("inspections", inspections, "ur").headers).toEqual(["مرحلہ", "تعداد", "فیصد"]);
    expect(screenTable("inspections", inspections, "en").headers).toEqual(["Stage", "Count", "Percent"]);
    expect(screenTable("inspections", inspections, "ar").headers).toEqual(["الموقف", "العدد", "النسبة"]);
  });
  it("NEGATIVE: the rows do not change with the language", () => {
    expect(screenTable("inspections", inspections, "ur").rows).toEqual(screenTable("inspections", inspections, "en").rows);
  });
});
