import { describe, expect, it } from "vitest";
import view from "../../../scripts/zde-xml-screen/view.json";
import { invoiceRows, sar } from "./zatcaMonthScreen";

describe("the e-invoice month screen's rows", () => {
  const rows = invoiceRows((view as { faults: Parameters<typeof invoiceRows>[0] }).faults);
  it("one row per invoice, largest riyals first, a halala or two at the end", () => {
    expect(rows.map(r => [r.invoice, sar(r.amount), sar(r.vat), r.rounding, r.causes.map(c => `${c.lead.code}+${c.follows.length}`)])).toEqual([
      ["AF-1182", "11,256.48", "1,468.23", false, ["LINES_SUM+7"]], ["INV-1184", "1.00", "1.00", false, ["VAT_AMOUNT+4"]], ["RY-1181", "1.00", "0.00", false, ["LINE_NET+6"]],
      ["MD-1181", "0.00", "0.00", false, ["CATEGORY_RATE+3"]], ["SW-1183", "0.01", "0.00", true, ["TOTAL_WITH_VAT+1"]],
    ]);
    const big = rows.filter(r => !r.rounding).map(r => r.amount);
    expect(big).toEqual([...big].sort((a, b) => b - a));
    expect(rows.findIndex(r => r.rounding)).toBeGreaterThanOrEqual(rows.filter(r => !r.rounding).length);
  });
  it("a line left out of the totals is one cause, the totals that follow from it folded under it", () => {
    const af = rows.find(r => r.invoice === "AF-1182")!;
    expect(af.causes).toHaveLength(1); expect(af.causes[0].lead.code).toBe("LINES_SUM"); expect(af.causes[0].follows.length).toBe(7);
    expect(af.message).toContain("AF-1182"); expect(af.message).toContain("49,465.44");
  });
  it("a rate written wrong while the money is right is no riyals", () => {
    const md = rows.find(r => r.invoice === "MD-1181")!;
    expect(md.amount).toBe(0); expect(md.causes[0].lead.code).toBe("CATEGORY_RATE"); expect(md.causes).toHaveLength(1);
  });
});
