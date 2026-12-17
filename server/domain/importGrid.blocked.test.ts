import { describe, expect, it } from "vitest";
import { buildImportGrid } from "./importGrid";
import { parsePmcImportFile } from "./pmcImport";

// Q-66 (review of #590, B's note 2): a column-level problem (a required column missing or two columns naming one field) no longer shows an empty grid — the
// grid's reading carries the file's rows as written, the found columns in their fields and every other column beside them, so the person can see which
// column to choose. Nothing is read from them: the file is still refused. Synthetic data only.
const csv = (text: string) => new TextEncoder().encode(text);
const missingType = csv("Villa No,Kind of villa,Remarks\n101,A,check\n102,B,\n");

describe("Q-66: the grid of a file refused for its columns", () => {
  it("POSITIVE: with previewLimit, a missing column gives the reasons AND the rows — the found field in its cell, the other columns with their values", async () => {
    const read = await parsePmcImportFile({ kind: "locations", format: "csv", bytes: missingType, previewLimit: 200 });
    expect(read.rows).toEqual([]); // nothing is read
    expect(read.errors.map(error => error.code)).toContain("IMPORT_REQUIRED_COLUMN_MISSING");
    const preview = read.notes?.preview ?? [];
    expect(preview).toHaveLength(2);
    expect(preview[0].cells.unitNumber).toBe("101");
    expect(preview[0].unused).toMatchObject({ "Kind of villa": "A", Remarks: "check" });
    expect(preview[1].unused).toEqual({ "Kind of villa": "B" }); // an empty cell is not shown as a value
    const rows = buildImportGrid({ preview, fields: ["unitNumber", "modelCode"], errors: [] });
    expect(rows.map(row => row.row)).toEqual([preview[0].row, preview[1].row]);
  });

  it("NEGATIVE: without previewLimit (the stored report) a refused file carries no rows at all — the report does not grow", async () => {
    const read = await parsePmcImportFile({ kind: "locations", format: "csv", bytes: missingType });
    expect(read.rows).toEqual([]);
    expect(read.notes?.preview).toBeUndefined();
    expect(read.errors.map(error => error.code)).toContain("IMPORT_REQUIRED_COLUMN_MISSING");
  });

  it("an ambiguous column gives its rows too, and neither of the two columns is read into the field", async () => {
    const read = await parsePmcImportFile({ kind: "locations", format: "csv", bytes: csv("Villa No,Unit Number,Type\n101,101,A\n"), previewLimit: 200 });
    expect(read.rows).toEqual([]);
    expect(read.errors.map(error => error.code)).toContain("IMPORT_COLUMN_AMBIGUOUS");
    expect(read.notes?.preview?.[0].cells.unitNumber).toBeUndefined();
    expect(read.notes?.preview?.[0].unused).toMatchObject({ "Villa No": "101", "Unit Number": "101" });
  });
});
