import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildManpowerWorkbook, dateFromText, parseManpowerWorkbook, parsedTotals } from "./manpowerSheet";
import { normalizeCompanyName, normalizeName, roleMatchKey, sheetCompanies, sheetTotals } from "../shared/manpowerSheet";

// The manpower sheet (owner's order 2026-12-20), read by labels and written in the site's layout. Every workbook here is made up in code: the names, the roles and
// the figures are examples, never the site's file.
type Block = { title: string; roles: Array<[string, Record<string, number | string | { formula: string; result?: number }>]> };
type Layout = { date?: unknown; main?: string; subs?: Array<string | null>; day?: string; night?: string; total?: string; indirect?: Block; direct?: Block; coverSheet?: boolean; summary?: boolean; badTotal?: boolean };
const letter = (column: number) => String.fromCharCode(64 + column);

/** A sheet in the site's layout: A1 the date, B:C the main contractor, D empty, pairs from E; blocks of rows, «Total» with SUM formulas (cached results). */
async function workbook(layout: Layout) {
  const book = new ExcelJS.Workbook();
  if (layout.coverSheet) { const cover = book.addWorksheet("Cover"); cover.getCell("A1").value = "Daily report (example)"; cover.getCell("A3").value = "Weather: clear"; }
  const sheet = book.addWorksheet(" MANPOWER");
  const subs = layout.subs ?? ["1- Sub Alpha (example)", "2- Sub Beta (example)", null, null];
  const pairs = [layout.main ?? "Main Co (example)", ...subs];
  const columnOf = (index: number) => (index === 0 ? 2 : 5 + (index - 1) * 2);
  const nameToIndex = (name: string) => pairs.findIndex(item => item !== null && item.replace(/^\d+-\s*/, "") === name);
  sheet.getCell("A1").value = (layout.date ?? new Date(Date.UTC(2026, 11, 15))) as ExcelJS.CellValue;
  let row = 2;
  const totals: Record<string, { first: number; last: number }> = {};
  for (const [key, block] of [["indirect", layout.indirect], ["direct", layout.direct]] as const) {
    if (!block) continue;
    if (key === "direct") { row += 2; sheet.getCell(row, 1).value = block.title; sheet.getCell(row, 2).value = pairs[0]; sheet.getCell(row, 5).value = "Sub Contractor Direct"; row += 1; }
    else sheet.getCell(row, 1).value = block.title;
    pairs.forEach((name, index) => { const c = columnOf(index); sheet.mergeCells(row, c, row, c + 1); sheet.getCell(row, c).value = name; });
    row += 1;
    pairs.forEach((_name, index) => { const c = columnOf(index); sheet.getCell(row, c).value = layout.day ?? "Day Shift"; sheet.getCell(row, c + 1).value = layout.night ?? "Night Shift"; });
    row += 1;
    const first = row;
    for (const [role, values] of block.roles) {
      sheet.getCell(row, 1).value = role;
      for (const [cellName, value] of Object.entries(values)) {
        const [company, shift] = cellName.split("|");
        const c = columnOf(nameToIndex(company)) + (shift === "night" ? 1 : 0);
        sheet.getCell(row, c).value = value as ExcelJS.CellValue;
      }
      row += 1;
    }
    row += 1; // a blank row before the total, as the site's sheet has
    totals[key] = { first, last: row - 1 };
    sheet.getCell(row, 1).value = layout.total ?? "Total";
    pairs.forEach((_name, index) => {
      for (const offset of [0, 1]) {
        const c = columnOf(index) + offset;
        let sum = 0; for (let r = first; r < row; r++) { const v = sheet.getCell(r, c).value; sum += typeof v === "number" ? v : 0; }
        sheet.getCell(row, c).value = { formula: `SUM(${letter(c)}${first}:${letter(c)}${row - 1})`, result: layout.badTotal && key === "indirect" && index === 0 && offset === 0 ? sum + 1 : sum };
      }
    });
    row += 1;
  }
  if (layout.summary) {
    row += 3;
    sheet.getCell(row, 1).value = "Sub Contractor - Manpower"; sheet.getCell(row, 5).value = "Summary";
    sheet.getCell(row + 1, 1).value = "1- Sub Alpha (example)"; sheet.getCell(row + 1, 2).value = { formula: "SUM(E4:F9)", result: 7 };
    sheet.getCell(row + 1, 5).value = "Total Indirect Manpower (Main Co)"; sheet.getCell(row + 1, 9).value = { formula: "SUM(B4:C9)", result: 6 };
    sheet.getCell(row + 5, 5).value = "Overall Total Manpower"; sheet.getCell(row + 5, 9).value = { formula: "SUM(I1:J4)", result: 999 };
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}

const both: Layout = {
  indirect: { title: "INDIRECT MANPOWER", roles: [["PROJECT MANAGER", { "Main Co (example)|day": 1 }], ["SR.ENGINEER, DESIGN ELECTRICAL", { "Main Co (example)|day": 2, "Main Co (example)|night": 1 }], ["Driver ", { "Main Co (example)|day": 2, "Sub Beta (example)|day": 1 }], ["", {}]] },
  direct: { title: "DIRECT MANPOWER", roles: [["Labor - Helpers", { "Main Co (example)|day": 4, "Sub Alpha (example)|day": 0, "Sub Alpha (example)|night": 5, "Sub Beta (example)|day": 6 }], ["Welder", { "Sub Beta (example)|night": 3 }]] },
};

describe("normalising names for the match", () => {
  it("folds case, spaces, punctuation, trailing dots, Arabic letter forms and digits", () => {
    expect(normalizeName("  SR.ENGINEER,  Design   Electrical. ")).toBe("sr engineer design electrical");
    expect(roleMatchKey("Main-Co")).toBe(roleMatchKey("MAIN CO"));
    expect(normalizeName("مهندس  مدنى.")).toBe(normalizeName("مهندس مدني"));
    expect(normalizeCompanyName("2- Sub Beta (example)")).toBe(normalizeCompanyName("sub beta example"));
    expect(normalizeCompanyName("١- شركة ألفا")).toBe(normalizeCompanyName("شركة الفا"));
  });
  it("reads a date written as text", () => {
    expect(dateFromText("15-Dec-2026")).toBe("2026-12-15");
    expect(dateFromText("15/12/2026")).toBe("2026-12-15");
    expect(dateFromText("2026-12-15")).toBe("2026-12-15");
    expect(dateFromText("31/02/2026")).toBeNull();
  });
});

describe("reading the manpower sheet by its labels", () => {
  it("reads both blocks, the main contractor and two subcontractors, night cells, and skips the empty slots", async () => {
    const parsed = await parseManpowerWorkbook(await workbook(both));
    expect(parsed.errors).toEqual([]);
    expect(parsed.date).toBe("2026-12-15");
    expect(parsed.sheetName).toBe("MANPOWER");
    expect(parsed.companies.map(company => [company.name, company.isMain])).toEqual([["Main Co (example)", true], ["Sub Alpha (example)", false], ["Sub Beta (example)", false]]);
    const [indirect, direct] = parsed.blocks;
    expect(indirect.category).toBe("indirect");
    expect(indirect.roles.map(role => role.name)).toEqual(["PROJECT MANAGER", "SR.ENGINEER, DESIGN ELECTRICAL", "Driver"]);
    expect(direct.roles.find(role => role.name === "Welder")!.cells).toEqual([expect.objectContaining({ shift: "night", headcount: 3 })]);
    // a zero is no cell
    expect(direct.roles[0].cells.map(cell => cell.headcount)).toEqual([4, 5, 6]);
    expect(parsedTotals(parsed)).toMatchObject({ indirectMain: 6, directMain: 4, indirectSubs: 1, directSubs: 14, overall: 25 });
    // the file's own totals agree: no warning
    expect(parsed.warnings).toEqual([]);
  });

  it("reads Arabic titles and shift labels, and a date written as text near the top", async () => {
    const parsed = await parseManpowerWorkbook(await workbook({ ...both, date: "التاريخ: 15/12/2026", day: "وردية نهارية", night: "ليلي", total: "الإجمالي",
      indirect: { ...both.indirect!, title: "العمالة غير المباشرة" }, direct: { ...both.direct!, title: "العمالة المباشرة" } }));
    expect(parsed.errors).toEqual([]);
    expect(parsed.date).toBe("2026-12-15");
    expect(parsed.blocks.map(block => block.category)).toEqual(["indirect", "direct"]);
    expect(parsedTotals(parsed).overall).toBe(25);
  });

  it("compares the file's cached totals and summary with the sums, and warns on a mismatch", async () => {
    const parsed = await parseManpowerWorkbook(await workbook({ ...both, badTotal: true, summary: true }));
    expect(parsed.errors).toEqual([]);
    expect(parsed.warnings).toEqual(expect.arrayContaining([expect.objectContaining({ code: "TOTAL_MISMATCH", detail: "6≠5" }), expect.objectContaining({ code: "SUMMARY_MISMATCH", detail: "999≠25" }), expect.objectContaining({ code: "SUMMARY_MISMATCH", detail: "7≠5" })]));
    expect(parsed.fileSummary.indirectMain?.value).toBe(6);
    // the main contractor's indirect line agrees (6 = 6): only the overall and the first subcontractor are warned
    expect(parsed.warnings.filter(item => item.code === "SUMMARY_MISMATCH")).toHaveLength(2);
  });

  it("reads the sheet after a cover sheet", async () => {
    const parsed = await parseManpowerWorkbook(await workbook({ ...both, coverSheet: true }));
    expect(parsed.errors).toEqual([]);
    expect(parsed.sheetName).toBe("MANPOWER");
    expect(parsed.blocks).toHaveLength(2);
  });

  it("refuses a file with no block", async () => {
    const book = new ExcelJS.Workbook(); book.addWorksheet("Sheet1").getCell("A1").value = "Something else";
    const parsed = await parseManpowerWorkbook(Buffer.from(await book.xlsx.writeBuffer()));
    expect(parsed.errors).toEqual([{ code: "NO_BLOCK" }]);
    expect((await parseManpowerWorkbook(Buffer.from("not a workbook"))).errors).toEqual([{ code: "NOT_XLSX" }]);
  });

  it("refuses a non-integer or negative headcount, names the cell", async () => {
    const parsed = await parseManpowerWorkbook(await workbook({ ...both, direct: { title: "DIRECT MANPOWER", roles: [["Welder", { "Main Co (example)|day": 2.5, "Sub Alpha (example)|night": -1, "Sub Beta (example)|day": "three" }]] } }));
    expect(parsed.errors.map(item => item.code)).toEqual(["BAD_HEADCOUNT", "BAD_HEADCOUNT", "BAD_HEADCOUNT"]);
    expect(parsed.errors.every(item => /^[A-Z]+\d+$/.test(item.address ?? ""))).toBe(true);
  });

  it("refuses a role written twice in one block (the same name after normalising)", async () => {
    const parsed = await parseManpowerWorkbook(await workbook({ ...both, direct: { title: "DIRECT MANPOWER", roles: [["Welder", { "Main Co (example)|day": 1 }], ["WELDER.", { "Main Co (example)|day": 2 }]] } }));
    expect(parsed.errors).toEqual([expect.objectContaining({ code: "DUPLICATE_ROLE", detail: "WELDER." })]);
  });

  it("refuses a number under an empty company slot", async () => {
    const layout: Layout = { ...both, subs: ["1- Sub Alpha (example)", null], indirect: { title: "INDIRECT MANPOWER", roles: [["PROJECT MANAGER", { "Main Co (example)|day": 1 }]] }, direct: { title: "DIRECT MANPOWER", roles: [["Welder", { "Main Co (example)|day": 1 }]] } };
    const bytes = await workbook(layout);
    const book = new ExcelJS.Workbook(); await book.xlsx.load(bytes as unknown as ArrayBuffer);
    const sheet = book.worksheets[0];
    const welder = sheet.getColumn(1).values.findIndex(value => value === "Welder");
    sheet.getCell(welder, 7).value = 4; // G: the empty second slot
    const parsed = await parseManpowerWorkbook(Buffer.from(await book.xlsx.writeBuffer()));
    expect(parsed.errors).toEqual([expect.objectContaining({ code: "CELL_WITHOUT_COMPANY", address: `G${welder}` })]);
  });
});

describe("writing the sheet in the site's layout", () => {
  const companies = [
    { id: "m", name: "Main Co (example)", role: "main" as const, active: true, createdAt: new Date("2026-01-01") },
    { id: "b", name: "Sub Beta (example)", role: "sub" as const, active: true, createdAt: new Date("2026-01-03") },
    { id: "a", name: "Sub Alpha (example)", role: "sub" as const, active: true, createdAt: new Date("2026-01-02") },
  ];
  const roles = [
    { id: "pm", name: "Project manager (example)", category: "indirect" as const, active: true, sortOrder: 10 },
    { id: "dr", name: "Driver (example)", category: "indirect" as const, active: true, sortOrder: 20 },
    { id: "hl", name: "Helper (example)", category: "direct" as const, active: true, sortOrder: 10 },
  ];
  const cells = { "m|pm|day": 1, "m|dr|day": 2, "b|dr|night": 1, "m|hl|day": 4, "a|hl|night": 5, "b|hl|day": 6 };

  it("orders the main contractor first and the subcontractors as they were added", () => {
    const { main, subs } = sheetCompanies(companies);
    expect([main!.id, ...subs.map(item => item.id)]).toEqual(["m", "a", "b"]);
    expect(sheetTotals(companies, roles, cells).summary).toEqual({ indirectMain: 3, directMain: 4, indirectSubs: 1, directSubs: 11, overall: 19 });
  });

  it("writes the date, merged pairs, Day / Night, role rows, Total as SUM formulas, the subcontractor list and the summary as formulas", async () => {
    const bytes = await buildManpowerWorkbook({ reportDate: "2026-12-15", locale: "en", companies, roles, cells });
    const book = new ExcelJS.Workbook(); await book.xlsx.load(bytes as unknown as ArrayBuffer);
    const sheet = book.worksheets[0];
    expect(sheet.name).toBe("MANPOWER");
    expect((sheet.getCell("A1").value as Date).toISOString().slice(0, 10)).toBe("2026-12-15");
    expect(sheet.getCell("A2").value).toBe("INDIRECT MANPOWER");
    expect(sheet.getCell("B2").value).toBe("Main Co (example)");
    expect(sheet.getCell("E2").value).toBe("1- Sub Alpha (example)");
    expect(sheet.getCell("G2").value).toBe("2- Sub Beta (example)");
    expect(sheet.getCell("C2").isMerged && sheet.getCell("F2").isMerged).toBe(true);
    expect([sheet.getCell("B3").value, sheet.getCell("C3").value, sheet.getCell("S3").value, sheet.getCell("T3").value]).toEqual(["Day Shift", "Night Shift", "Day Shift", "Night Shift"]);
    expect(sheet.getCell("A4").value).toBe("Project manager (example)");
    expect(sheet.getCell("B5").value).toBe(2);
    expect(sheet.getCell("H5").value).toBe(1);
    expect(sheet.getCell("A6").value).toBe("Total");
    expect(sheet.getCell("B6").value).toEqual({ formula: "SUM(B4:B5)", result: 3 });
    // the direct block, then the list and the summary
    const column = sheet.getColumn(1).values as unknown[];
    const direct = column.indexOf("DIRECT MANPOWER");
    expect(sheet.getCell(direct, 5).value).toBe("Sub Contractor Direct");
    const list = column.indexOf("Sub Contractor - Manpower");
    expect(sheet.getCell(list, 5).value).toBe("Summary");
    const listCell = sheet.getCell(list + 1, 2).value as { formula: string; result: number };
    expect(listCell.formula).toMatch(/^SUM\(E4:F5\)\+SUM\(E\d+:F\d+\)$/);
    expect(listCell.result).toBe(5);
    expect(sheet.getCell(list + 1, 5).value).toBe("Total Indirect Manpower (Main Co (example))");
    expect(sheet.getCell(list + 5, 9).value).toEqual({ formula: `SUM(I${list + 1}:J${list + 4})`, result: 19 });
  });

  it("reads back what it wrote, in English and in Arabic, with the same figures", async () => {
    for (const locale of ["en", "ar"] as const) {
      const parsed = await parseManpowerWorkbook(await buildManpowerWorkbook({ reportDate: "2026-12-15", locale, companies, roles, cells }));
      expect(parsed.errors, locale).toEqual([]);
      expect(parsed.warnings, locale).toEqual([]);
      expect(parsed.date).toBe("2026-12-15");
      expect(parsedTotals(parsed)).toMatchObject({ indirectMain: 3, directMain: 4, indirectSubs: 1, directSubs: 11, overall: 19 });
      expect(Object.keys(parsed.fileSummary).sort(), locale).toEqual(["directMain", "directSubs", "indirectMain", "indirectSubs", "overall"]);
      expect(parsed.fileSubTotals.map(item => item.value), locale).toEqual([5, 7]);
    }
  });
});
