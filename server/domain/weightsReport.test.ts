import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { DEFAULT_STATUS_FACTORS } from "./pmc";
import { buildWeightsReportWorkbook, columnLetter, endOfRiyadhDay, isDay, lastDayOfMonth, monthDue, statusOnDay, summarise, unitShares, weightsReportFileName, type WeightsReportInput } from "./weightsReport";

// The monthly weights report on SYNTHETIC data only (nothing from any real project): two divisions, five items, four units in two zones; one unit of a
// second model that lacks an item and weighs the others differently, one unit with no progress at all.
const items: WeightsReportInput["items"] = [
  { code: "D01-AAA", name: "Excavation", groupName: "Phase one", divisionName: "Site work", wir: "WIR-0001", weight: 0.1 },
  { code: "D01-BBB", name: "Backfill", groupName: "Phase one", divisionName: "Site work", wir: "WIR-0002", weight: 0.2 },
  { code: "D02-CCC", name: "Footings", groupName: "Phase two", divisionName: "Concrete", wir: null, weight: 0.3 },
  { code: "D02-DDD", name: "Columns", groupName: "Phase two", divisionName: "Concrete", wir: "WIR-0004", weight: 0.25 },
  { code: "D01-EEE", name: "Paving", groupName: "Phase three", divisionName: "Site work", wir: "WIR-0005", weight: 0.15 },
];
const A = [0.1, 0.2, 0.3, 0.25, 0.15];
const B = [0.2, 0.2, 0.35, 0.25, null]; // model B: no paving, other weights
const input = (overrides: Partial<WeightsReportInput> = {}): WeightsReportInput => ({
  projectName: "Synthetic villas", projectCode: "SYN", asOf: "2026-11-30", language: "ar", items, divisions: ["Site work", "Concrete"], factors: { ...DEFAULT_STATUS_FACTORS },
  units: [
    { number: 1, externalCode: "1-1-1", villaLabel: "1", phase: "PH1", zone: "1", block: "1", model: "A", unitWeight: 1, values: [1, 1, 1, 0, 0], weights: A },
    { number: 2, externalCode: null, villaLabel: "2", phase: null, zone: "1", block: "2", model: "A", unitWeight: 1, values: [0, 0, 0, 0, 0], weights: A },
    { number: 3, externalCode: "2-3-3", villaLabel: "3", phase: null, zone: "2", block: "3", model: "B", unitWeight: 1, values: [1, 0, 1, 1, null], weights: B },
    { number: 4, externalCode: "2-3-4", villaLabel: "4", phase: null, zone: "2", block: "3", model: "A", unitWeight: 1, values: [1, 1, 1, 1, 1], weights: A },
  ],
  ...overrides,
});
const read = async (bytes: Uint8Array) => { const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(bytes) as never); return book; };
const formulaOf = (value: ExcelJS.CellValue) => (value && typeof value === "object" && "formula" in value ? (value as { formula: string }).formula : null);
const resultOf = (value: ExcelJS.CellValue) => (value && typeof value === "object" && "formula" in value ? (value as { result: unknown }).result : value);

describe("the monthly weights report workbook (owner's layout, synthetic data)", () => {
  it("POSITIVE: the fixed columns A–J, the divisions K…, the items after them, the weights row, the four header rows, the report date, frozen, RTL", async () => {
    const { bytes } = await buildWeightsReportWorkbook(input());
    const book = await read(bytes);
    const sheet = book.worksheets[0];
    expect(book.worksheets.map(s => s.name)).toEqual(["الإنجاز التفصيلي", "الملخص"]);
    expect(sheet.views[0]).toMatchObject({ state: "frozen", xSplit: 12, ySplit: 6, rightToLeft: true });
    // fixed headers, merged over rows 3–5
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => sheet.getCell(3, c).value)).toEqual(["م", "كود اوراكيل", "رقم القطعة", "اسم المشروع", "STAGE", "ZONE", "BLOCK", "رمز النموذج", "كود الفيلا", "نسبة الانجاز الفعلي للفيلا"]);
    expect(sheet.getCell("A5").isMerged).toBe(true);
    // divisions K, L in the order they first appear; items M… in the given order
    expect([sheet.getCell("K3").value, sheet.getCell("L3").value]).toEqual(["Site work", "Concrete"]);
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(5, c).value)).toEqual(["Excavation", "Backfill", "Footings", "Columns", "Paving"]);
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(4, c).value)).toEqual(["Site work", "Site work", "Concrete", "Concrete", "Site work"]);
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(3, c).value)).toEqual(["Phase one", "Phase one", "Phase two", "Phase two", "Phase three"]);
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(6, c).value)).toEqual(["WIR-0001", "WIR-0002", "", "WIR-0004", "WIR-0005"]);
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(2, c).value)).toEqual([0.1, 0.2, 0.3, 0.25, 0.15]);
    expect(sheet.getCell("K2").value).toBe("وزن البند");
    expect(sheet.getCell("M2").numFmt).toBe("0.00%");
    expect(formulaOf(sheet.getCell("R2").value)).toBe("SUM(M2:Q2)");
    // the report date beside its label (the third and fourth item columns, as the owner keeps it)
    expect(sheet.getCell("O1").value).toBe("تاريخ التقرير :");
    expect((sheet.getCell("P1").value as Date).toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(String(sheet.getCell("A1").value)).toContain("Synthetic villas");
  });

  it("POSITIVE: each unit row — identity, item credits, villa total and division shares as LIVE formulas over the weights row (no division by the unit count)", async () => {
    const { bytes } = await buildWeightsReportWorkbook(input());
    const sheet = (await read(bytes)).worksheets[0];
    // unit 1 on row 7
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => sheet.getCell(7, c).value)).toEqual([1, "1-1-1", "1", "SYN", "PH1", 1, 1, "A", 1]);
    expect(formulaOf(sheet.getCell("J7").value)).toBe("SUM(K7:L7)");
    expect(formulaOf(sheet.getCell("K7").value)).toBe("SUMPRODUCT(--($M$4:$Q$4=K$3),$M$2:$Q$2,$M7:$Q7)");
    expect(formulaOf(sheet.getCell("K7").value)).not.toMatch(/\/\d+/);
    expect(resultOf(sheet.getCell("K7").value)).toBeCloseTo(0.3, 10); // excavation + backfill
    expect(resultOf(sheet.getCell("L7").value)).toBeCloseTo(0.3, 10); // footings
    expect(resultOf(sheet.getCell("J7").value)).toBeCloseTo(0.6, 10);
    expect(formulaOf(sheet.getCell("R7").value)).toBe("SUMPRODUCT($M$2:$Q$2,M7:Q7)");
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(7, c).value)).toEqual([1, 1, 1, 0, 0]);
    // the unit without an ERP code gets the owner's formula zone-block-villa
    expect(formulaOf(sheet.getCell("B8").value)).toBe('F8&"-"&G8&"-"&I8');
    // a unit with no progress at all is 0 in every item of its model, and 0 in total
    expect([13, 14, 15, 16, 17].map(c => sheet.getCell(8, c).value)).toEqual([0, 0, 0, 0, 0]);
    expect(resultOf(sheet.getCell("J8").value) ?? 0).toBe(0); // the library does not write a result of 0; Excel computes it on open (fullCalcOnLoad)
  });

  it("NEGATIVE: a unit of a model with other weights is never computed over another model's weights row — its shares are its own figures, and an item it lacks is blank", async () => {
    const { bytes } = await buildWeightsReportWorkbook(input());
    const sheet = (await read(bytes)).worksheets[0];
    expect(formulaOf(sheet.getCell("K9").value)).toBeNull();
    expect(sheet.getCell("K9").value).toBeCloseTo(0.2, 10); // its own excavation weight
    expect(sheet.getCell("L9").value).toBeCloseTo(0.6, 10); // 0.35 + 0.25
    expect(sheet.getCell("Q9").value).toBeNull(); // no paving in model B
    expect(sheet.getCell("R9").value).toBeCloseTo(0.8, 10);
  });

  it("the totals row averages the units; the summary sheet gives the project, each division, each zone and block", async () => {
    const { bytes, summary } = await buildWeightsReportWorkbook(input());
    const sheet = (await read(bytes)).worksheets[0];
    expect(sheet.getCell("A11").value).toBe("الإجمالي");
    expect(formulaOf(sheet.getCell("J11").value)).toBe("AVERAGE(J7:J10)");
    expect(resultOf(sheet.getCell("J11").value)).toBeCloseTo((0.6 + 0 + 0.8 + 1) / 4, 10);
    expect(resultOf(sheet.getCell("Q11").value)).toBeCloseTo(1 / 3, 10); // the paving, over the three units that have it
    expect(summary.progress).toBeCloseTo(0.6, 10);
    expect(summary.divisions.map(d => d.name)).toEqual(["Site work", "Concrete"]);
    expect(summary.divisions[0].weight).toBeCloseTo(0.45, 10);
    expect(summary.zones).toEqual([{ zone: "1", units: 2, progress: 0.3 }, { zone: "2", units: 2, progress: 0.9 }]);
    const s = (await read(bytes)).worksheets[1];
    expect(s.getCell("A1").value).toBe("المشروع");
    expect(s.getCell("B3").value).toBe(4);
    expect(s.getCell("B5").value).toBeCloseTo(0.6, 10);
  });

  it("unit weights that differ: the project is weighted by them and the totals are figures, not an unweighted AVERAGE", async () => {
    const data = input();
    data.units[3] = { ...data.units[3], unitWeight: 3 };
    const { bytes, summary } = await buildWeightsReportWorkbook(data);
    const sheet = (await read(bytes)).worksheets[0];
    expect(formulaOf(sheet.getCell("J11").value)).toBeNull();
    expect(summary.progress).toBeCloseTo((0.6 + 0 + 0.8 + 3) / 6, 10);
  });

  it("English headers for English, left to right", async () => {
    const { bytes } = await buildWeightsReportWorkbook(input({ language: "en" }));
    const sheet = (await read(bytes)).worksheets[0];
    expect(sheet.getCell("A3").value).toBe("No.");
    expect(sheet.views[0].rightToLeft).toBe(false);
  });

  it("unitShares and summarise agree with the formulas' arithmetic", () => {
    const data = input();
    expect(unitShares(data.units[0], items, data.divisions)).toEqual({ shares: [0.3, 0.3], total: 0.6 });
    expect(summarise(data).units).toBe(4);
  });
});

describe("the day and the month, in Riyadh time", () => {
  it("the month due is the latest one whose last day has ended in Riyadh", () => {
    expect(monthDue(new Date("2026-11-30T20:59:59.000Z"))).toBe("2026-10"); // 23:59:59 on 30 Nov in Riyadh
    expect(monthDue(new Date("2026-11-30T21:00:00.000Z"))).toBe("2026-11"); // 00:00 on 1 Dec in Riyadh
    expect(monthDue(new Date("2026-12-15T09:00:00.000Z"))).toBe("2026-11");
    expect(monthDue(new Date("2027-01-01T03:00:00.000Z"))).toBe("2026-12"); // across the year
  });
  it("the last day of a month, the end of a Riyadh day, a day's form", () => {
    expect(lastDayOfMonth("2026-11")).toBe("2026-11-30");
    expect(lastDayOfMonth("2028-02")).toBe("2028-02-29");
    expect(endOfRiyadhDay("2026-11-30").toISOString()).toBe("2026-11-30T21:00:00.000Z");
    expect(isDay("2026-11-30")).toBe(true);
    expect(isDay("2026-11-31")).toBe(false);
    expect(isDay("30/11/2026")).toBe(false);
  });
  it("the file name the owner asked for, without characters a file system refuses", () => {
    expect(weightsReportFileName("Synthetic / villas", "2026-11-30")).toBe("تقرير أوزان بنود المشروع Synthetic - villas 2026-11-30.xlsx");
    expect(weightsReportFileName("P", "2026-11-30", "en")).toBe("Project items weights report P 2026-11-30.xlsx");
  });
  it("column letters", () => { expect([1, 10, 19, 26, 27, 146, 147].map(columnLetter)).toEqual(["A", "J", "S", "Z", "AA", "EP", "EQ"]); });
});

describe("a cell's status on the report day (the as-of cut)", () => {
  const cut = endOfRiyadhDay("2026-11-30");
  const cell = (overrides: Partial<Parameters<typeof statusOnDay>[0]>) => ({ status: "COMPLETE" as const, lastChangedAt: new Date("2026-12-05T08:00:00Z"), before: null, firstAfterFrom: undefined, ...overrides });
  it("the last change before the cut wins, whatever the cell says now", () => { expect(statusOnDay(cell({ before: "IN_PROGRESS" }), cut)).toBe("IN_PROGRESS"); });
  it("NEGATIVE: a change made AFTER the cut does not count; the cell is where that change started from", () => {
    expect(statusOnDay(cell({ firstAfterFrom: null }), cut)).toBe("NOT_STARTED");
    expect(statusOnDay(cell({ firstAfterFrom: "UNDER_REVIEW" }), cut)).toBe("UNDER_REVIEW");
  });
  it("a cell with no history counts its status only when it was set before the cut", () => {
    expect(statusOnDay(cell({ lastChangedAt: new Date("2026-11-30T20:00:00Z") }), cut)).toBe("COMPLETE"); // 23:00 Riyadh on the 30th
    expect(statusOnDay(cell({ lastChangedAt: new Date("2026-11-30T21:00:00Z") }), cut)).toBe("NOT_STARTED"); // 00:00 Riyadh on the 1st
  });
});
