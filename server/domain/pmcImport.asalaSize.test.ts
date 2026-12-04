import { describe, expect, it } from "vitest";
import { parsePmcImportFile, PMC_IMPORT_LIMITS } from "./pmcImport";

// The asala import sweep (04-12): a status file with one row per villa and activity of the villa compound demo structure (491 villas × 136 activities =
// 66,776 rows) was refused whole («صفوف الجدول أكثر من الحد المسموح», 0 rows read) by a 60,000-row limit. Fabricated codes only.
const statusCsv = (rows: number) => {
  const lines = ["رقم الوحدة,رمز النشاط,الحالة,التاريخ"];
  for (let index = 0; index < rows; index++) lines.push(`${Math.floor(index / 136) + 1},S${Math.floor((index % 136) / 17) + 1}-A${String((index % 17) + 1).padStart(2, "0")},COMPLETE,2026-12-01`);
  return new TextEncoder().encode(`${lines.join("\n")}\n`);
};

describe("PMC import: a file the size of the villa compound", () => {
  it("POSITIVE: 491 villas × 136 activities (66,776 rows) and 1,230 × 136 (167,280) are read in full", async () => {
    for (const rows of [491 * 136, 1_230 * 136]) {
      const parsed = await parsePmcImportFile({ kind: "status", format: "csv", bytes: statusCsv(rows) });
      expect(parsed.errors.filter(error => error.code === "IMPORT_TOO_MANY_ROWS")).toEqual([]);
      expect(parsed.rows).toHaveLength(rows);
    }
  }, 120_000);

  it("NEGATIVE: past the limit the file is refused before any row is read, and the reason names the file's count and the limit", async () => {
    const parsed = await parsePmcImportFile({ kind: "status", format: "csv", bytes: statusCsv(PMC_IMPORT_LIMITS.maxRows + 1) });
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors).toEqual([{ rowNumber: 0, code: "IMPORT_TOO_MANY_ROWS", detail: `${PMC_IMPORT_LIMITS.maxRows + 1} > ${PMC_IMPORT_LIMITS.maxRows}` }]);
  }, 120_000);
});
