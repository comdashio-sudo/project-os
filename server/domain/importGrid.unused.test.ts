import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildImportGrid, filterGrid } from "./importGrid";
import { parsePmcImportFile } from "./pmcImport";

// Q-66 (adviser's I68 (2)): the file's columns no field reads are shown in the review grid, faded, as «will not be imported» — with each row's value in
// them, so a person sees what was left aside and where. Reporting only: nothing about what is read changes. Synthetic data only.
async function weightsFile() {
  const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Weights");
  for (const row of [["بند CSI", "النشاط", "الوزن", "ملاحظات", "المسؤول"], ["03", "Columns", 60, "check on site", ""], ["03", "Slabs", 40, "", "Eng. X (synthetic)"]]) sheet.addRow(row);
  return new Uint8Array(await book.xlsx.writeBuffer());
}

describe("Q-66 (I68 (2)): unused columns in the review grid", () => {
  it("POSITIVE: the grid's reading carries each row's values in the unread columns; the report's (short) reading does not", async () => {
    const bytes = await weightsFile();
    const grid = await parsePmcImportFile({ kind: "weights", format: "xlsx", bytes, previewLimit: Number.MAX_SAFE_INTEGER });
    expect(grid.errors).toEqual([]);
    expect(grid.notes?.ignoredColumns?.map(column => column.header)).toEqual(["ملاحظات", "المسؤول"]);
    expect(grid.notes?.preview?.map(row => row.unused)).toEqual([{ "ملاحظات": "check on site" }, { "المسؤول": "Eng. X (synthetic)" }]);
    const report = await parsePmcImportFile({ kind: "weights", format: "xlsx", bytes });
    expect(report.notes?.preview?.every(row => row.unused === undefined)).toBe(true); // the stored report does not grow
    expect(report.rows).toEqual(grid.rows); // what is read is the same
  });

  it("the grid row keeps them apart from its cells: never a field, never a correction, and not what the search finds", () => {
    const rows = buildImportGrid({ preview: [{ row: 2, class: "data", cells: { weight: "60" }, unused: { Notes: "check on site" } }, { row: 3, class: "data", cells: { weight: "40" } }], fields: ["weight"], errors: [] });
    expect(rows[0]).toMatchObject({ status: "ready", unused: { Notes: "check on site" } });
    expect(Object.keys(rows[0].cells)).toEqual(["weight"]);
    expect(rows[1].unused).toBeUndefined();
    // NEGATIVE: a value only in a column that is not read does not make the row match a search
    expect(filterGrid(rows, "all", "check on site")).toEqual([]);
  });
});
