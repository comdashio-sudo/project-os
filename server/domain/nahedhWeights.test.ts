import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { addNahedhSheets, consultantInput, matchNahedh, previewNahedh, wirKey } from "./nahedhWeights";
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

describe("matching and the consultant's report", () => {
  it("columns by the full WIR (trailing space, suffix, case), units by zone + block + number; what did not match is listed", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const wirs = COLUMNS.map(column => column.wir as string | null); wirs[10] = "WIR.9.9.999"; wirs[11] = null; // two platform items no column reaches
    const input = platform({ wirs });
    const match = matchNahedh(model, input);
    expect(match.columnMethod.slice(0, 10).every(method => method === "code")).toBe(true);
    const preview = previewNahedh(model, input, match);
    expect(preview.units).toMatchObject({ inFile: 8, matched: 8, byNumberOnly: 0 });
    expect(preview.units.projectUnitsNotInFile).toEqual([{ zone: "Z2", block: "B04", unit: "99" }]);
    expect(preview.columns).toMatchObject({ inFile: 12, matched: 10, byCode: 10 });
    expect(preview.columns.unmatched.map(column => column.wir)).toEqual([COLUMNS[10].wir, COLUMNS[11].wir]);
    expect(preview.columns.itemsNotInFile.map(item => item.code)).toEqual(["IP-011", "IP-012"]);
    expect(preview.cells).toMatchObject({ ok: CELLS.flat().filter(Boolean).length, other: 0 });
    // the consultant's cells: Ok → 1, «-» → 0, an item without a column → 0, a unit not in the file → 0
    const consultant = consultantInput(model, input, match);
    expect(consultant.source).toBe("nahedh");
    expect(consultant.units[0].values).toEqual([1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(consultant.units[8].values.every(value => value === 0)).toBe(true);
    // two items (11, 12) do not reach the file: the units with them Ok in the file differ from the computed ratio
    expect(preview.ratio.compared).toBe(8);
    expect(preview.ratio.different).toBe(UNITS.filter((_unit, u) => u + 2 >= 10).length);
    // the cross with the platform (first four items done on the platform)
    expect(preview.comparison.doneAndApproved + preview.comparison.doneNotApproved + preview.comparison.approvedNotDone + preview.comparison.neither).toBe(9 * 12);
    expect(preview.comparison.doneNotApproved).toBe(4 /* unit 99 */ + 1 /* unit 1: item 4 */);
  });
  it("the file's ratio equals the computed one when every item is matched with the same weights; the file's weights against the platform's", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const input = platform(); input.items[2].weight = 0.07; input.units.forEach(unit => { unit.weights[2] = 0.07; });
    const preview = previewNahedh(model, input, matchNahedh(model, input));
    expect(preview.columns.matched).toBe(12);
    expect(preview.weights).toMatchObject({ compared: 12, different: 1 });
    expect(preview.weights.examples[0].wir).toBe(COLUMNS[2].wir);
    expect(preview.ratio.different).toBe(8); // every unit has item 3 Ok, weighed 7% on the platform and 5% in the file
    const same = platform(); const exact = previewNahedh(model, same, matchNahedh(model, same));
    expect(exact.ratio).toMatchObject({ compared: 8, equal: 8, different: 0 });
  });
  it("the last number of the WIR when exactly one item carries it; the owner's link wins; a second column for an item is listed, not used", async () => {
    const columns = COLUMNS.map((column, i) => (i === 3 ? { ...column, wir: "WIR-0104" } : i === 5 ? { ...column, wir: COLUMNS[4].wir } : column));
    const model = await modelOf(await buildNahedhExport({ columns, units: UNITS, cells: CELLS }));
    const input = platform();
    const match = matchNahedh(model, input, new Map([[model.columns[6].key, "IP-008"], [model.columns[7].key, "IP-007"]]));
    expect(match.columnMethod[3]).toBe("number"); expect(match.columnItem[3]).toBe(3);
    expect(match.columnItem[5]).toBe(-1); expect(match.duplicate[5]).toBe(true);
    expect(match.columnMethod[6]).toBe("owner"); expect(match.columnItem[6]).toBe(7); expect(match.columnItem[7]).toBe(6);
    expect(previewNahedh(model, input, match).columns.unmatched).toEqual([expect.objectContaining({ wir: COLUMNS[4].wir, reason: "DUPLICATE" })]);
  });
  it("NEGATIVE: units of the file not in the project are listed and never reported; a unit matched by its number alone is counted as such", async () => {
    const units = UNITS.map((unit, u) => (u === 0 ? { ...unit, unit: "501" } : u === 1 ? { ...unit, zone: "7" } : unit));
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units, cells: CELLS }));
    const input = platform(); const preview = previewNahedh(model, input, matchNahedh(model, input));
    expect(preview.units.notInProject).toEqual([{ row: 8, zone: "1", block: "1", unit: "501" }]);
    expect(preview.units.byNumberOnly).toBe(1);
    expect(preview.units.matched).toBe(7);
  });
  it("the workbook: the report's layout with the consultant's cells, its title and rule, then the four comparison sheets", async () => {
    const model = await modelOf(await buildNahedhExport({ columns: COLUMNS, units: UNITS, cells: CELLS }));
    const input = platform(); const match = matchNahedh(model, input); const consultant = consultantInput(model, input, match);
    const { bytes, summary } = await buildWeightsReportWorkbook(consultant, { extend: book => addNahedhSheets(book, model, input, consultant, match, "en") });
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(bytes) as never);
    expect(book.worksheets.map(sheet => sheet.name)).toEqual(["Detailed progress", "Summary", "Units comparison", "Items comparison", "Differences", "Not matched"]);
    expect(String(book.worksheets[0].getCell("A1").value)).toContain("Nahedh");
    expect(book.worksheets[0].getCell(7, 13).value).toBe(1); // unit 1, item 1: Ok (two divisions: the items start at M)
    expect(book.worksheets[0].getCell(7, 16).value).toBe(0); // unit 1, item 4: «-»
    expect(summary.units).toBe(9);
    const units = book.getWorksheet("Units comparison")!;
    expect(units.getCell(2, 5).value).toBeCloseTo(0.2, 6); // the file's ratio of unit 1
    expect(units.getCell(10, 5).value).toBe(""); // unit 99 is not in the file
    const differences = book.getWorksheet("Differences")!;
    expect(differences.rowCount - 1).toBe(previewNahedh(model, input, match).comparison.doneNotApproved + previewNahedh(model, input, match).comparison.approvedNotDone);
    expect(String(book.getWorksheet("Summary")!.getCell(6, 2).value)).toContain("«Ok» = 100%");
    expect(weightsReportFileName("Synthetic", "2026-12-21", "ar", "nahedh")).toBe("تقرير الأوزان من ناهض Synthetic 2026-12-21.xlsx");
  });
});
