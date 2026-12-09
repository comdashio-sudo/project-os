import { describe, expect, it } from "vitest";
import type { SheetGrid } from "./sheetReader";
import { readSiteWorkbook } from "./siteWorkbook";

// The site workbook's planned curve as the AppSheet copy writes it: «Cum» and «Cum%» instead of «Cumulative» and «Cumulative %».
// Before, every row was refused «field missing» and the project had no planned curve. Synthetic numbers only.
const grid = (header: unknown[], rows: unknown[][]): SheetGrid => ({ name: "PLanned P6", rows: [header, ...rows] as SheetGrid["rows"], mergedFilled: 0, mergeRanges: 0 });
const months = [[new Date(Date.UTC(2025, 0, 31)), 100, 100, 0.25, 0.25], [new Date(Date.UTC(2025, 1, 28)), 300, 400, 0.75, 1]];

describe("the site workbook's planned curve headers", () => {
  it("POSITIVE: «Month | Cost | Cum | % | Cum%» is read: each month's own share and the running total stay apart", () => {
    const book = readSiteWorkbook([grid(["Month", "Cost", "Cum", "%", "Cum%", "today"], months)], "2026-12-05");
    expect(book.plan.map(p => [p.month, p.percent, p.cumulativePercent])).toEqual([["2025-01-01", 0.25, 0.25], ["2025-02-01", 0.75, 1]]);
    expect(book.rejected.filter(r => r.sheet === "PLanned P6")).toEqual([]);
  });
  it("the original spelling «Cumulative %» still reads the same", () => {
    const book = readSiteWorkbook([grid(["Month", "Cost", "Cumulative", "%", "Cumulative %"], months)], "2026-12-05");
    expect(book.plan).toHaveLength(2);
  });
  it("NEGATIVE: a sheet with no running-total column is still refused row by row, never guessed", () => {
    const book = readSiteWorkbook([grid(["Month", "Cost", "%"], months.map(m => m.slice(0, 2).concat([m[3]])))], "2026-12-05");
    expect(book.plan).toHaveLength(0);
    expect(book.rejected.filter(r => r.sheet === "PLanned P6" && r.reason === "SITE_FIELD_MISSING")).toHaveLength(2);
  });
});
