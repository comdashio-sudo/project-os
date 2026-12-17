import { describe, expect, it } from "vitest";
import { buildImportGrid, countGrid, warnedRows, warningNumbers } from "./importGrid";

// Q-66 (adviser's I68 (3), orange): a totals line of the file whose value is not what the rows read add up to is a warning on its row — said, never fixed,
// and it does not stop the import or move the row out of its tab. Synthetic data only.
const fields = ["csi", "activityName", "weight"];
const preview = [
  { row: 4, class: "data" as const, cells: { csi: "Q01", activityName: "Blockwork", weight: "60" } },
  { row: 5, class: "data" as const, cells: { csi: "Q01", activityName: "Plaster", weight: "30" } },
  { row: 6, class: "total" as const, cells: { csi: "", activityName: "Total", weight: "100" } },
  { row: 9, class: "total" as const, cells: { csi: "", activityName: "Grand total", weight: "90" } },
];

describe("Q-66 (I68 (3)): the orange warning in the review grid", () => {
  it("POSITIVE: a totals line that differs carries the warning on its weight cell, with the file's value, the sum read and the model", () => {
    const rows = buildImportGrid({ preview, fields, errors: [], totalChecks: [{ row: 6, fileValue: 100, readSum: 90, status: "differs", model: "A" }, { row: 9, fileValue: 90, readSum: 90, status: "matches" }] });
    const byRow = Object.fromEntries(rows.map(row => [row.row, row]));
    expect(byRow[6].cells.weight.warning).toEqual({ code: "IMPORT_TOTAL_DIFFERS", fileValue: 100, readSum: 90, model: "A" });
    expect(byRow[6].status).toBe("ignored"); // still not read: the warning says it, it does not read the line
    expect(warnedRows(rows).map(row => row.row)).toEqual([6]);
    expect(countGrid(rows)).toMatchObject({ all: 4, ready: 2, ignored: 2, errors: 0 }); // a warning moves no row between tabs
  });

  it("NEGATIVE: a totals line that matches, one that cannot be compared, and a data row on the same row number carry no warning", () => {
    const rows = buildImportGrid({ preview, fields, errors: [], totalChecks: [{ row: 6, fileValue: 90, readSum: 90, status: "matches" }, { row: 9, fileValue: null, readSum: 90, status: "not_comparable" }, { row: 4, fileValue: 1, readSum: 2, status: "differs" }] });
    expect(warnedRows(rows)).toEqual([]);
    expect(rows.every(row => Object.values(row.cells).every(cell => cell.warning === undefined))).toBe(true);
    expect(warnedRows(buildImportGrid({ preview, fields, errors: [] }))).toEqual([]); // no checks: nothing to say
  });

  it("a file without a weight column puts the warning on its first column", () => {
    const rows = buildImportGrid({ preview: [{ row: 3, class: "total", cells: { modelCode: "Total", count: "12" } }], fields: ["modelCode", "count"], errors: [], totalChecks: [{ row: 3, fileValue: 12, readSum: 11, status: "differs" }] });
    expect(rows[0].cells.modelCode.warning).toMatchObject({ fileValue: 12, readSum: 11 });
    expect(rows[0].cells.count.warning).toBeUndefined();
  });

  it("a file of fractions (the grid shows its weights as percents) gives both numbers as percents: 0.9 written, 1 read → 90% and 100%", () => {
    const rows = buildImportGrid({ preview: [{ row: 4, class: "data", cells: { weight: "1" } }, { row: 5, class: "total", cells: { weight: "0.9" } }], fields: ["weight"], errors: [], scaledFromFractions: true, totalChecks: [{ row: 5, fileValue: 0.9, readSum: 1, status: "differs" }] });
    const warning = rows[1].cells.weight.warning!;
    expect(warning).toMatchObject({ fileValue: 90, readSum: 100, percent: true });
    expect(warningNumbers(warning)).toEqual(["90%", "100%"]);
    expect(rows[1].cells.weight.value).toBe("0.9"); // the line is not read: its cell keeps what the file wrote
    expect(warningNumbers({ code: "IMPORT_TOTAL_DIFFERS", fileValue: null, readSum: 12 })).toEqual(["—", "12"]);
  });
});
