import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { billingFileName, buildBilling, buildBillingWorkbook } from "./nahedhBilling";
import type { WeightsReportInput } from "./weightsReport";

// Owner's order 2026-12-22: the billing by item, villa and period from two Nahedh reports. SYNTHETIC items, villas and amounts.
const WEIGHTS = [0.5, 0.3, 0.2];
const report = (cells: number[][], over: Partial<{ weights: number[]; codes: string[]; numbers: number[] }> = {}): Pick<WeightsReportInput, "items" | "divisions" | "units"> => {
  const weights = over.weights ?? WEIGHTS; const codes = over.codes ?? ["WIR.1.1.1", "WIR.1.1.2", "WIR.2.1.3"];
  return {
    divisions: ["Site", "Concrete"], items: codes.map((code, i) => ({ code, name: `Item ${i + 1}`, groupName: "G", divisionName: i < 2 ? "Site" : "Concrete", wir: code, weight: weights[i] })),
    units: cells.map((values, u) => ({ number: u + 1, externalCode: null, villaLabel: String(over.numbers?.[u] ?? u + 1), phase: null, zone: "1", block: "2", model: "R1", unitWeight: 1, values, weights })),
  };
};
const NOW = [[1, 1, 0], [1, 0, 1], [0, 0, 0], [1, 1, 1]]; const BEFORE = [[1, 0, 0], [1, 1, 0], [0, 0, 0], [1, 0, 1]];

describe("the billing of a Nahedh report", () => {
  it("the owner's rule: contract value × weight × approved ÷ villas; items, villas, divisions and period moves all add up to the same figure", () => {
    const billing = buildBilling(report(NOW), report(BEFORE));
    // to date: 3/4·0.5 + 2/4·0.3 + 2/4·0.2 = 0.625; before: 3/4·0.5 + 1/4·0.3 + 1/4·0.2 = 0.5
    expect(billing.toDate).toBeCloseTo(0.625, 12); expect(billing.before).toBeCloseTo(0.5, 12);
    expect(billing.villas.reduce((sum, villa) => sum + villa.share, 0) / 4).toBeCloseTo(0.625, 12);
    expect(billing.divisions.reduce((sum, division) => sum + division.toDate, 0)).toBeCloseTo(0.625, 12);
    expect(billing.moves.reduce((sum, move) => sum + (move.kind === "added" ? 1 : -1) * WEIGHTS[move.item], 0) / 4).toBeCloseTo(0.125, 12);
    expect(billing.items[1]).toMatchObject({ approved: 2, before: 1, added: 2, withdrawn: 1 }); // an approval taken back is not hidden by a new one
  });
  it("a weight changed since the earlier report is not billed as work; the earlier report's item or villa this one lacks is reported", () => {
    expect(buildBilling(report(NOW), report(NOW, { weights: [0.2, 0.3, 0.5] })).before).toBeCloseTo(0.625, 12);
    const lost = buildBilling(report(NOW), report(BEFORE, { codes: ["WIR.1.1.1", "WIR.9.9.9", "WIR.2.1.3"], numbers: [1, 2, 3, 77] }));
    expect(lost.missing).toEqual({ units: 1, items: ["WIR.9.9.9 Item 2"] });
  });
  it("the first report has no earlier one: no period columns, nothing invented", () => {
    const billing = buildBilling(report(NOW), null);
    expect(billing.before).toBeNull(); expect(billing.moves).toEqual([]); expect(billing.items[0].before).toBeNull(); expect(billing.villas[0].before).toBeNull();
  });
  it("the workbook: every amount is a formula over the one contract-value cell, with the claim's backup; an amount typed as billed before replaces the computed one", async () => {
    const input = { projectName: "Synthetic", contractValue: 1000, currency: "SAR", asOf: "2026-12-21", previousAsOf: "2026-11-30", billedBefore: null, language: "en" as const };
    const open = async (over = {}) => { const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(await buildBillingWorkbook(buildBilling(report(NOW), report(BEFORE)), { ...input, ...over })) as never); return book; };
    const book = await open(); const s = book.worksheets[0]; const value = (cell: string) => (s.getCell(cell).value as { result?: number; formula?: string });
    expect(book.worksheets.map(sheet => sheet.name)).toEqual(["Billing summary", "Billing by item", "Billing by villa", "Period approvals"]);
    expect(s.getCell("B5").value).toBe(1000); expect(value("B6").result).toBeCloseTo(625, 9); expect(value("B8").result).toBeCloseTo(500, 9); expect(value("B9").result).toBeCloseTo(125, 9);
    expect((book.worksheets[1].getCell("F2").value as { formula: string }).formula).toBe("'Billing summary'!$B$5*E2");
    expect(book.worksheets[3].rowCount).toBe(1 + 4); expect(book.worksheets[3].getColumn(7).values).toContain("Approval withdrawn");
    expect(String(s.getCell("B11").value)).toContain("VAT");
    const typed = (await open({ billedBefore: 400 })).worksheets[0]; expect(typed.getCell("B8").value).toBe(400); expect((typed.getCell("B9").value as { result: number }).result).toBeCloseTo(225, 9); expect(typed.getCell("C8").value).toBe("typed in");
    expect(billingFileName("a/b", "2026-12-21", "ar")).toBe("فوترة ناهض a-b 2026-12-21.xlsx");
  });
});
