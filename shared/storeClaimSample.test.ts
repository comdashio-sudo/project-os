import ExcelJS from "exceljs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CLAIM_ITEMS, CLAIM_LINES, claimTotals } from "./storeClaimSample";

const file = (tongue: string) => path.resolve(__dirname, `../client/public/store/samples/delivery/claim-review-${tongue}.xlsx`);

describe("the contractor-bill sample the page draws", () => {
  for (const tongue of ["ar", "en"]) it(`has the same twelve items as the ${tongue} file, and the file's own formulas`, async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(file(tongue));
    const sheet = book.worksheets[0], rows: unknown[][] = [];
    sheet.eachRow(row => { const code = row.getCell(1).value; if (typeof code === "string" && /^\d\.\d$/.test(code)) rows.push([code, ...[4, 5, 7, 8, 9].map(at => row.getCell(at).value)]); });
    expect(rows).toEqual(CLAIM_ITEMS.map(item => [item.code, item.boq, item.rate, item.claimed, item.approved, item.claimedRate]));
    if (tongue === "en") sheet.eachRow(row => { const code = row.getCell(1).value, item = CLAIM_ITEMS.find(one => one.code === code); if (item) expect(row.getCell(2).value).toBe(item.name.en); });
    const formulas = (at: number) => { const value = sheet.getRow(at).getCell(10).value as { formula?: string }, right = sheet.getRow(at).getCell(11).value as { formula?: string }; return [value.formula, right.formula]; };
    const first = rows.length ? Array.from({ length: sheet.rowCount }, (_, i) => i + 1).find(at => sheet.getRow(at).getCell(1).value === "2.1")! : 0;
    expect(formulas(first)).toEqual([`G${first}*I${first}`, `MIN(G${first},H${first},D${first})*E${first}`]);
  });
  it("adds up to the figures the page states, with the gap on four items", () => {
    expect(claimTotals()).toEqual({ claimed: 537956, right: 515100, gap: 22856, cut: 4 });
    expect(CLAIM_LINES.filter(line => line.cut).map(line => [line.code, line.gap])).toEqual([["3.3", 7440], ["3.5", 6760], ["4.1", 1456], ["4.3", 7200]]);
    expect(CLAIM_LINES.find(line => line.code === "3.5")!.cut).toEqual({ rate: true, overBoq: false, uninspected: false });
    expect(CLAIM_LINES.find(line => line.code === "4.1")!.cut).toEqual({ rate: false, overBoq: true, uninspected: false });
  });
});
