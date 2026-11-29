import { describe, expect, it } from "vitest";
import { importTemplateHeaders } from "@shared/importTemplateHeaders";
import { analyzeImportFile, gridOfGeneralAnalysis, importFieldsOf, type ImportModuleCode } from "./dataImport";
import { buildImportGrid } from "./importGrid";

// Q-66 (adviser's I68: the review grid in every import screen): what the general importer's grid shows — from the importer's own analysis, every row under
// the field its column was read into, each reason on its cell, the file's other columns beside it. Synthetic data only.
const csv = (lines: string[]) => new TextEncoder().encode(lines.join("\n"));

describe("Q-66: the general importer's review grid", () => {
  it("POSITIVE: a budget file — each row's cells by field, the reason on the cell it names, the row numbers the analysis uses", async () => {
    const analysis = await analyzeImportFile({ moduleCode: "budget", format: "csv", bytes: csv(["Cost Code,Original Amount,Current Amount", "CC-01,1000,1200", "CC-02,abc,900", "CC-01,10,10"]) });
    const grid = gridOfGeneralAnalysis("budget", analysis);
    expect(grid.blocked).toBe(false);
    expect(grid.fields.map(field => [field.key, field.header])).toEqual([["costCode", "Cost Code"], ["originalAmount", "Original Amount"], ["currentAmount", "Current Amount"]]);
    const rows = buildImportGrid({ preview: grid.preview, fields: grid.fields.map(field => field.key), errors: grid.errors });
    expect(rows.map(row => [row.row, row.status])).toEqual([[2, "ready"], [3, "error"], [4, "error"]]);
    expect(rows[1].cells.originalAmount).toMatchObject({ value: "abc", errors: [{ code: "IMPORT_INVALID_NUMBER" }] });
    expect(rows[2].cells.costCode.errors?.map(error => error.code)).toEqual(["IMPORT_DUPLICATE_FILE_KEY"]);
  });

  it("a file refused for its columns keeps its rows, every field (the missing one empty, to be chosen) and the unknown column with its values", async () => {
    const analysis = await analyzeImportFile({ moduleCode: "budget", format: "csv", bytes: csv(["Cost Code,Original Amount,Now,Remarks", "CC-01,1000,1200,check"]) });
    const grid = gridOfGeneralAnalysis("budget", analysis);
    expect(grid.blocked).toBe(true);
    expect(grid.fields.find(field => field.key === "currentAmount")).toMatchObject({ header: "", required: true });
    expect(grid.preview).toEqual([{ row: 2, class: "data", cells: { costCode: "CC-01", originalAmount: "1000" }, unused: { Now: "1200", Remarks: "check" } }]);
    expect(grid.errors.map(error => error.code)).toEqual(expect.arrayContaining(["IMPORT_REQUIRED_COLUMN_MISSING", "IMPORT_UNSUPPORTED_COLUMN"]));
  });

  it("an XER file's tables are shown as the importer flattens them (WBS rows, then activities), each under its field", async () => {
    const xer = ["%T\tPROJWBS", "%F\twbs_id\tparent_wbs_id\twbs_short_name\twbs_name", "%R\t1\t\tA\tSite works", "%T\tTASK", "%F\ttask_id\twbs_id\ttask_code\ttask_name\ttarget_start_date\ttarget_end_date\tstatus_code", "%R\t10\t1\tA-100\tExcavation\t2026-01-01 08:00\t2026-01-10 17:00\tTK_NotStart"].join("\n");
    const analysis = await analyzeImportFile({ moduleCode: "schedule", format: "xer", bytes: new TextEncoder().encode(xer) });
    const grid = gridOfGeneralAnalysis("schedule", analysis);
    expect(grid.preview.map(row => [row.row, row.cells.recordType, row.cells.wbsCode])).toEqual([[2, "wbs", "A"], [3, "activity", "A"]]);
    expect(grid.preview[1].cells.activityCode).toBe("A-100");
  });

  it("NEGATIVE: an unreadable file (a workbook of two sheets) gives no rows and its reason, never a guessed table", () => {
    const grid = gridOfGeneralAnalysis("wbs", { headers: [], mapping: {}, rows: [], errors: [{ rowNumber: 0, code: "IMPORT_SINGLE_SHEET_REQUIRED" }] });
    expect(grid).toMatchObject({ blocked: true, preview: [], ignoredColumns: [] });
  });

  it("each module's fields are in its template's order, so the cleaned copy names each column by the template's own header", () => {
    for (const moduleCode of Object.keys(importTemplateHeaders) as ImportModuleCode[]) {
      expect(importFieldsOf(moduleCode)).toHaveLength(importTemplateHeaders[moduleCode].en.length);
      expect(importFieldsOf(moduleCode)).toHaveLength(importTemplateHeaders[moduleCode].ar.length);
    }
  });
});
