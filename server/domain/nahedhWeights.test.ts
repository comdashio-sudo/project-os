import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { addNahedhSheets, buildNahedhReport, previewNahedh, ratiosAgree, tableFromMatrix, wirKey, type NahedhTable } from "./nahedhWeights";
import { buildNahedhExport, type NahedhFixtureColumn } from "./smartImport/nahedhFixture";
import { detectConsultantExport, nameAndPercent, type ConsultantModel } from "./smartImport/consultantExport";
import { readGrid } from "./smartImport/sheetReader";
import { buildWeightsReportWorkbook, weightsReportFileName, type WeightsReportInput } from "./weightsReport";

// Owner's order 2026-12-21: the «ناهض» export → the month's weights report. SYNTHETIC workbooks in the export's two layouts only (nothing from a real file).
const COLUMNS: NahedhFixtureColumn[] = Array.from({ length: 12 }, (_unused, i) => ({
  wir: `WIR.${2 + Math.floor(i / 6)}.${1 + (i % 3)}.${101 + i}`, name: `Synthetic item ${i + 1}`, division: i < 6 ? "DIVISION 02 : SITE" : "DIVISION 03 : CONCRETE", subgroup: `Group ${Math.floor(i / 3) + 1}`,
  weight: [0.05, 0.1, 0.05, 0.1, 0.05, 0.05, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1][i],
}));
const UNITS = Array.from({ length: 8 }, (_unused, u) => ({ zone: String(1 + Math.floor(u / 4)), block: String(1 + Math.floor(u / 2)), unit: String(u + 1) }));
const CELLS = UNITS.map((_unit, u) => COLUMNS.map((_column, c) => c <= u + 2));

async function modelOf(bytes: Uint8Array): Promise<ConsultantModel> {
  const grid = await readGrid(bytes, "xlsx"); if (!grid.ok) throw new Error("grid");
  const detected = detectConsultantExport(grid.sheets[0]); if (!detected.ok) throw new Error(detected.reason);
  return detected.model;
}
/** the platform's side: 12 items (two of them without a column in the file, one with a WIR the file does not have), 9 units (one not in the file) */
function platform(overrides: Partial<{ wirs: Array<string | null>; units: WeightsReportInput["units"] }> = {}): WeightsReportInput {
  const wirs = overrides.wirs ?? COLUMNS.map((column, i) => (i === 0 ? `${column.wir} ` /* trailing space as the weights file writes it */ : i === 1 ? `${column.wir} (0.00)` /* a suffix */ : column.wir.toLowerCase()));
  const items = wirs.map((wir, i) => ({ code: `IP-${String(i + 1).padStart(3, "0")}`, name: `Item ${i + 1}`, groupName: "G", divisionName: i < 6 ? "Site" : "Concrete", wir, weight: COLUMNS[i].weight }));
  const units = overrides.units ?? [...UNITS, { zone: "2", block: "4", unit: "99" }].map((unit, u) => ({
    number: Number(unit.unit), externalCode: null, villaLabel: unit.unit, phase: null, zone: `Z${unit.zone}`, block: `B0${unit.block}`, model: "R1", unitWeight: 1,
    values: items.map((_item, i) => (i < 4 ? 1 : 0)), weights: items.map(item => item.weight),
  }));
  return { projectName: "Synthetic", projectCode: "SYN", asOf: "2026-12-21", language: "en", items, divisions: ["Site", "Concrete"], units, factors: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 1 } };
}

describe("reading the Nahedh export", () => {
  it("the current layout: header row 3, WIR row 7 without «%», the date from the sheet's name, the project over its label, «Total Units» under Cluster is no unit", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    expect(model).toMatchObject({ layout: "current", headerRow: 3, wirRow: 7, exportDate: "2026-12-21", project: "Synthetic consultant project", unexpectedCount: 0 });
    expect(model.projectPercent).toBeGreaterThan(0);
    expect(model.units.map(unit => unit.unit)).toEqual(UNITS.map(unit => unit.unit)); // the unit count under Unit in the summary row is not a ninth unit
    expect(model.columns.map(column => column.wir)).toEqual(COLUMNS.map(column => column.wir)); // «WIR.2.1.101 (0.25)»: the achieved figure is not part of the WIR
    expect(model.columns[0].sectionWeight).not.toBeNull();
    // each item's own weight from the summary rows (the row consistent with the achieved figures)
    model.columns.forEach((column, c) => expect(column.fileWeight).toBeCloseTo(COLUMNS[c].weight, 6));
    expect(model.units[0].reportedPercent).toBeCloseTo(0.05 + 0.1 + 0.05, 6);
  });
  it("the older layout: headers from row 1, «ColumnNN» placeholders are empty, the second-name row before the WIR, units from row 7", async () => {
    const model = await modelOf(await buildNahedhExport({ layout: "older", columns: COLUMNS, units: UNITS, cells: CELLS }));
    expect(model).toMatchObject({ layout: "older", headerRow: 1, wirRow: 6, exportDate: "2026-06-24" });
    expect(model.columns.every(column => !/^Column\d+/.test(column.section))).toBe(true);
    expect(model.columns[1].section).toBe(model.columns[0].section);
    expect(model.columns[0].activityAlt).toBe("اسم 1");
    expect(model.units).toHaveLength(UNITS.length);
    expect(model.units[0].row).toBe(7);
  });
  it("a weight in brackets with or without «%»", () => {
    expect(nameAndPercent("WIR.7.3.512 (0.25)")).toEqual({ name: "WIR.7.3.512", percent: 0.0025 });
    expect(nameAndPercent("DIVISION 02 : SITE CONSTRUCTION(6.00)")).toEqual({ name: "DIVISION 02 : SITE CONSTRUCTION", percent: 0.06 });
    expect(nameAndPercent("Concrete (12.50%)")).toEqual({ name: "Concrete", percent: 0.125 });
    expect(wirKey(" wir.7.4.540 (0.00)")).toBe("WIR.7.4.540"); expect(wirKey("WIR.7.4.540 ")).toBe("WIR.7.4.540"); expect(wirKey("")).toBeNull();
  });
  it("NEGATIVE: a value other than «Ok» and «-» counts 0 and is listed", async () => {
    const cells = CELLS.map(row => row.slice()); cells[0][0] = "N/A"; cells[1][1] = "ok "; // «ok » in any case is approved, as the owner's LOWER(TRIM()) reads it
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells }));
    expect(model.unexpectedCount).toBe(1);
    expect(model.unexpectedCells[0]).toMatchObject({ row: 8, column: 9, value: "N/A" });
    expect(model.units[0].marks[0]).toBe("other"); expect(model.units[1].marks[1]).toBe("ok");
  });
});

/** the project's weights table: the file's twelve items under the names people use, in the opposite order */
const TABLE: NahedhTable = { fileName: "monthly.xlsx", units: [{ zone: "1", block: "1", unit: "1", oracleCode: "ERP-1", stage: "S1", model: "T9" }], items: COLUMNS.map((column, i) => ({ name: `بند ${i + 1}`, groupName: "مرحلة", divisionName: i < 6 ? "الموقع" : "الخرسانة", wir: column.wir, weight: column.weight })).reverse() };
const totals = (preview: ReturnType<typeof previewNahedh>) => ({ compared: preview.ratio.compared, equal: preview.ratio.equal, different: preview.ratio.different });

describe("the file decides the units, the items and the weights (owner 2026-12-22)", () => {
  it("the defect: a platform with fewer items, other weights and no WIR — the report still holds every item and every unit's ratio is Nahedh's", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const full = platform({ wirs: COLUMNS.map(() => null) });
    const old = { ...full, items: full.items.slice(0, 5), units: full.units.map(unit => ({ ...unit, values: unit.values.slice(0, 5), weights: [0.2, 0.2, 0.2, 0.2, 0.2] })) };
    for (const table of [TABLE, null]) {
      const report = buildNahedhReport(model, old, table); const preview = previewNahedh(model, old, report);
      expect(report.consultant.items).toHaveLength(12); expect(report.consultant.units).toHaveLength(8);
      expect(totals(preview)).toEqual({ compared: 8, equal: 8, different: 0 }); expect(ratiosAgree(preview)).toBe(true);
      expect(preview.weights.total).toBeCloseTo(1, 9);
      expect(preview.items).toMatchObject({ inFile: 12, inReport: 12, onPlatform: 0 }); expect(preview.items.platformItemsNotInFile).toHaveLength(5);
      expect(preview.consultantProgress).toBeCloseTo(model.projectPercent!, 3);
    }
    const none = { ...old, items: [], units: [], divisions: [] }; const alone = previewNahedh(model, none, buildNahedhReport(model, none, TABLE));
    expect(ratiosAgree(alone)).toBe(true); expect(alone.platformProgress).toBeNull();
  });
  it("the weights table gives the names, the divisions, the order and the exact weight; without it the platform's names, and only when every column has its item", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS })); const input = platform();
    const withTable = buildNahedhReport(model, input, TABLE);
    expect(withTable.consultant.items.map(item => item.name)).toEqual(TABLE.items.map(item => item.name)); expect(withTable.consultant.divisions).toEqual(["الخرسانة", "الموقع"]);
    expect(withTable.named).toEqual({ table: 12, platform: 0, file: 0 });
    expect(withTable.consultant.units[0].values).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1]); // unit 1 has the file's first three items «Ok», here the last three
    const bare = buildNahedhReport(model, input); expect(bare.named).toEqual({ table: 0, platform: 12, file: 0 }); expect(bare.consultant.items[0].name).toBe("Item 1");
    const partial = buildNahedhReport(model, platform({ wirs: COLUMNS.map((column, i) => (i === 11 ? null : column.wir)) })); expect(partial.named).toEqual({ table: 0, platform: 0, file: 12 }); expect(partial.consultant.items[0].name).toBe("Synthetic item 1");
  });
  it("a weight that differs uses the file's and is listed; one that only rounds to the same figure keeps the table's", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const table = { ...TABLE, items: TABLE.items.map(item => (item.wir === COLUMNS[2].wir ? { ...item, weight: 0.07 } : item.wir === COLUMNS[3].wir ? { ...item, weight: 0.10003 } : item)) };
    const report = buildNahedhReport(model, platform(), table); const preview = previewNahedh(model, platform(), report);
    expect(preview.weights.changed).toEqual([{ wir: COLUMNS[2].wir, name: "بند 3", table: 0.07, file: 0.05 }]);
    expect(report.consultant.items.find(item => item.wir === COLUMNS[3].wir)!.weight).toBe(0.10003);
    expect(ratiosAgree(preview)).toBe(true);
  });
  it("an item only the file has is added after the table's; an item only the table has stays with 0 and no weight; both are listed", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const table = { ...TABLE, items: [...TABLE.items.slice(1), { ...TABLE.items[0], wir: "WIR.9.9.999", name: "ليس في ناهض" }] };
    const report = buildNahedhReport(model, platform(), table); const preview = previewNahedh(model, platform(), report);
    expect(preview.items.addedToTable).toEqual([{ wir: COLUMNS[11].wir, name: "Synthetic item 12" }]); expect(preview.items.tableOnly).toEqual([{ wir: "WIR.9.9.999", name: "ليس في ناهض" }]);
    expect(report.consultant.items).toHaveLength(13); expect(report.consultant.items[11].weight).toBe(0); expect(ratiosAgree(preview)).toBe(true);
  });
  it("NEGATIVE: a ratio the file writes that its own cells do not give is never called equal; a file without ratios is not either", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS })); const input = platform();
    model.units[4].reportedPercent! += 0.01;
    const preview = previewNahedh(model, input, buildNahedhReport(model, input, TABLE));
    expect(totals(preview)).toEqual({ compared: 8, equal: 7, different: 1 }); expect(preview.ratio.examples[0].unit).toBe("5"); expect(ratiosAgree(preview)).toBe(false);
    model.units.forEach(unit => { unit.reportedPercent = null; });
    expect(ratiosAgree(previewNahedh(model, input, buildNahedhReport(model, input, TABLE)))).toBe(false);
  });
});

describe("the platform beside it (compared only)", () => {
  it("columns by the full WIR, the owner's link, the exact name (a floor is part of it), then the last number; an item is taken once", async () => {
    const columns = COLUMNS.map((column, i) => (i === 3 ? { ...column, wir: "WIR-0104" } : i === 8 ? { ...column, name: "Plaster - Ground floor" } : i === 9 ? { ...column, name: "Plaster - First floor" } : column));
    const model = await modelOf(await buildNahedhExport({ columns, units: UNITS, cells: CELLS }));
    const input = platform({ wirs: COLUMNS.map((column, i) => (i >= 8 ? null : column.wir)) }); input.items[8].name = "plaster  ground floor"; input.items[9].name = "Plaster";
    const report = buildNahedhReport(model, input, null, new Map([[model.columns[6].key, "IP-008"], [model.columns[7].key, "IP-007"]]));
    expect([report.method[0], report.method[3], report.method[6], report.method[8]]).toEqual(["code", "number", "owner", "name"]);
    expect([report.platformItem[3], report.platformItem[6], report.platformItem[7], report.platformItem[8], report.platformItem[9]]).toEqual([3, 7, 6, 8, -1]);
  });
  it("units by zone, block and number, else by a number only one unit has; the cross counts only what both sides have", async () => {
    const units = UNITS.map((unit, u) => (u === 0 ? { ...unit, unit: "501" } : u === 1 ? { ...unit, zone: "7" } : unit));
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units, cells: CELLS })); const input = platform();
    const preview = previewNahedh(model, input, buildNahedhReport(model, input));
    expect(preview.units).toMatchObject({ inFile: 8, onPlatform: 7, byNumberOnly: 1, notOnPlatform: [{ row: 8, zone: "1", block: "1", unit: "501" }] });
    expect(preview.units.platformUnitsNotInFile.map(unit => unit.unit)).toEqual(["1", "99"]);
    const { doneAndApproved, doneNotApproved, approvedNotDone, neither } = preview.comparison; expect(doneAndApproved + doneNotApproved + approvedNotDone + neither).toBe(7 * 12);
    expect(ratiosAgree(preview)).toBe(true); // a unit the platform does not have is still in the report
  });
  it("the workbook: the report's layout with the consultant's cells, its title and rule, then the four comparison sheets", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const input = platform(); const report = buildNahedhReport(model, input); const preview = previewNahedh(model, input, report);
    const { bytes, summary } = await buildWeightsReportWorkbook(report.consultant, { extend: book => addNahedhSheets(book, model, input, report, "en") });
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(bytes) as never);
    expect(book.worksheets.map(sheet => sheet.name)).toEqual(["Detailed progress", "Summary", "Units comparison", "Items comparison", "Differences", "Not matched"]);
    expect(String(book.worksheets[0].getCell("A1").value)).toContain("Nahedh");
    expect(book.worksheets[0].getCell(7, 13).value).toBe(1); // unit 1, item 1: Ok (two divisions: the items start at M)
    expect(book.worksheets[0].getCell(7, 16).value).toBe(0); // unit 1, item 4: «-»
    expect(summary.units).toBe(8);
    const units = book.getWorksheet("Units comparison")!;
    expect(units.getCell(2, 5).value).toBeCloseTo(0.2, 6); expect(units.getCell(2, 6).value).toBeCloseTo(0.2, 6); // the file's ratio of unit 1, and the report's
    expect(book.getWorksheet("Differences")!.rowCount - 1).toBe(preview.comparison.doneNotApproved + preview.comparison.approvedNotDone);
    expect(String(book.getWorksheet("Summary")!.getCell(6, 2).value)).toContain("«Ok» = 100%");
    expect(weightsReportFileName("Synthetic", "2026-12-21", "ar", "nahedh")).toBe("تقرير الأوزان من ناهض Synthetic 2026-12-21.xlsx");
  });
  it("the weights table from the monthly sheet: refused without a WIR on every item, with a repeated one, or away from 100%", () => {
    const activity = (i: number, wir: string | null, weight = 0.5) => ({ index: i, column: i, code: `C${i}`, name: `Item ${i}`, groupCode: "G", groupName: "G", divisionCode: "D01", divisionName: "D", weight, wir });
    const sheet = (activities: ReturnType<typeof activity>[]) => ({ activities, units: [] }) as unknown as Parameters<typeof tableFromMatrix>[0];
    expect(tableFromMatrix(sheet([activity(1, "WIR.1.1.1 "), activity(2, "wir.1.1.2")]), "t.xlsx")).toMatchObject({ ok: true, table: { fileName: "t.xlsx", items: [{ wir: "WIR.1.1.1" }, { wir: "WIR.1.1.2" }] } });
    expect(tableFromMatrix(sheet([activity(1, "WIR.1.1.1"), activity(2, null)]), "t")).toMatchObject({ ok: false, reason: "NO_WIR" });
    expect(tableFromMatrix(sheet([activity(1, "WIR.1.1.1"), activity(2, "WIR.1.1.1 (0.5)")]), "t")).toMatchObject({ ok: false, reason: "DUPLICATE_WIR" });
    expect(tableFromMatrix(sheet([activity(1, "WIR.1.1.1"), activity(2, "WIR.1.1.2", 0.4)]), "t")).toMatchObject({ ok: false, reason: "NOT_100" });
  });
});
