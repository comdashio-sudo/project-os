// The daily report's manpower sheet as a file (owner's order 2026-12-20): reading the site's MANPOWER workbook and writing the day's labour matrix in the same layout.
//
// Reading is by LABELS, not by fixed cells: the date (A1, or a date cell near the top), each block by its title («INDIRECT MANPOWER» / «DIRECT MANPOWER», or the
// Arabic «العمالة غير المباشرة» / «العمالة المباشرة»; letter case and spaces do not matter), the shift row under it (Day / Night, «نهاري» / «ليلي»), the company
// header right above the shift row (a merged pair per company: the first pair is the main contractor, an empty slot is skipped), and the role rows down to «Total».
// The total rows, the subcontractor list and the summary are formulas: they are never read as headcounts, only compared with the sums of the cells (a mismatch is a
// warning). The first sheet that holds a block is read, so a cover sheet before it does not matter. Nothing here touches the database.
import ExcelJS from "exceljs";
import { assertSafeZip } from "./domain/zipGuard";
import type { ExportLocale } from "../shared/exportLocale";
import { normalizeCompanyName, normalizeName, roleMatchKey, sheetCellKey, sheetCompanies, sheetRoles, type ManpowerCategory, type ManpowerShift, type SheetCompany, type SheetRole } from "../shared/manpowerSheet";

export const MANPOWER_MAX_PER_CELL = 5000; // the same plausibility limit as the report's own save (DAILY_REPORT_LIMITS.labourPerCell)

export type ManpowerProblem = { code: string; address?: string; detail?: string };
export type ParsedCompany = { header: string; name: string; key: string; isMain: boolean; dayColumn: number; nightColumn: number | null };
export type ParsedCell = { companyKey: string; shift: ManpowerShift; headcount: number; address: string };
export type ParsedRole = { name: string; key: string; row: number; cells: ParsedCell[] };
export type ParsedBlock = { category: ManpowerCategory; address: string; companies: ParsedCompany[]; roles: ParsedRole[]; fileTotals: Array<{ companyKey: string; shift: ManpowerShift; address: string; value: number }> };
export type ParsedManpower = {
  sheetName: string | null;
  date: string | null;
  dateAddress: string | null;
  blocks: ParsedBlock[];
  /** the companies of both blocks, by key (the first pair of a block is the main contractor) */
  companies: Array<{ key: string; name: string; header: string; isMain: boolean }>;
  /** the file's own subcontractor totals and summary (cached formula results or numbers), when present */
  fileSubTotals: Array<{ key: string; name: string; value: number; address: string }>;
  fileSummary: Partial<Record<"indirectMain" | "directMain" | "indirectSubs" | "directSubs" | "overall", { value: number; address: string }>>;
  errors: ManpowerProblem[];
  warnings: ManpowerProblem[];
};

type Read = { kind: "empty" } | { kind: "number"; value: number; formula: boolean } | { kind: "text"; text: string } | { kind: "date"; date: Date } | { kind: "formula"; result: unknown };
function read(cell: ExcelJS.Cell): Read {
  const value = cell.value as unknown;
  if (value === null || value === undefined || value === "") return { kind: "empty" };
  if (typeof value === "number") return { kind: "number", value, formula: false };
  if (typeof value === "string") return value.trim() === "" ? { kind: "empty" } : { kind: "text", text: value };
  if (value instanceof Date) return { kind: "date", date: value };
  if (typeof value === "boolean") return { kind: "text", text: String(value) };
  if (typeof value === "object") {
    const object = value as { formula?: string; sharedFormula?: string; result?: unknown; richText?: Array<{ text: string }>; text?: string; error?: string };
    if (object.formula !== undefined || object.sharedFormula !== undefined) {
      if (typeof object.result === "number") return { kind: "number", value: object.result, formula: true };
      return { kind: "formula", result: object.result };
    }
    if (object.richText) { const text = object.richText.map(part => part.text).join(""); return text.trim() ? { kind: "text", text } : { kind: "empty" }; }
    if (typeof object.text === "string") return object.text.trim() ? { kind: "text", text: object.text } : { kind: "empty" };
    if (object.error) return { kind: "text", text: object.error };
  }
  return { kind: "text", text: String(value) };
}
const textOf = (cell: ExcelJS.Cell) => { const value = read(cell); return value.kind === "text" ? value.text : ""; };

// the Arabic words as the comparison sees them (normalised once from their right spelling)
const AR = { total: normalizeName("إجمالي"), theTotal: normalizeName("الإجمالي"), sum: normalizeName("المجموع"), overall: normalizeName("الإجمالي الكلي"), subList: normalizeName("مقاولو الباطن - القوى العاملة") };
const isTotal = (text: string) => ["total", "grand total", AR.theTotal, AR.total, AR.sum].includes(normalizeName(text));
const isDay = (text: string) => { const n = normalizeName(text); return /\bday\b/.test(n) || n.includes("نهار"); };
const isNight = (text: string) => { const n = normalizeName(text); return /\bnight\b/.test(n) || n.includes("ليل"); };
/** «INDIRECT MANPOWER» / «العمالة غير المباشرة» — a block title, never a summary line («Total Direct Manpower …»). */
function blockCategory(text: string): ManpowerCategory | null {
  const n = normalizeName(text);
  if (!n || n.startsWith("total") || n.includes(AR.total) || n.includes("sub contractor") || n.includes("مقاول")) return null;
  const workers = /\b(manpower|labour|labor)\b/.test(n) || /عمال|قوي|قوى/.test(n);
  if (!workers) return null;
  if (/\bindirect\b/.test(n) || n.includes("غير المباشر") || n.includes("غير مباشر")) return "indirect";
  if (/\bdirect\b/.test(n) || n.includes("المباشر") || n.includes("مباشر")) return "direct";
  return null;
}
const SUMMARY_LABELS: Array<{ key: keyof ParsedManpower["fileSummary"]; test: (n: string) => boolean }> = [
  { key: "overall", test: n => n.startsWith("overall total") || n.startsWith(AR.overall) },
  { key: "indirectSubs", test: n => (n.startsWith("total indirect") && n.includes("sub")) || (n.startsWith(AR.total) && n.includes("غير المباشر") && n.includes("مقاول")) },
  { key: "directSubs", test: n => (n.startsWith("total direct") && n.includes("sub")) || (n.startsWith(AR.total) && !n.includes("غير") && n.includes("المباشر") && n.includes("مقاول")) },
  { key: "indirectMain", test: n => (n.startsWith("total indirect") && !n.includes("sub")) || (n.startsWith(AR.total) && n.includes("غير المباشر") && !n.includes("مقاول")) },
  { key: "directMain", test: n => (n.startsWith("total direct") && !n.includes("sub")) || (n.startsWith(AR.total) && !n.includes("غير") && n.includes("المباشر") && !n.includes("مقاول")) },
];
const isSubList = (text: string) => { const n = normalizeName(text); return (n.includes("sub contractor") && n.includes("manpower") && !n.includes("total")) || n === AR.subList; };

const dayOf = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** A date written as text: 2026-12-15, 15/12/2026, 15-Dec-2026, «15 December 2026». */
export function dateFromText(text: string): string | null {
  const t = text.trim().replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 0x0660));
  let m = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t);
  const valid = (y: number, mo: number, d: number) => { const date = new Date(Date.UTC(y, mo - 1, d)); return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? dayOf(date) : null; };
  if (m) return valid(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t);
  if (m) return valid(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /(\d{1,2})[\s-]*([A-Za-z]{3,})[\s-,]*(\d{4})/.exec(t);
  if (m) { const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()); if (month >= 0) return valid(Number(m[3]), month + 1, Number(m[1])); }
  return null;
}

/** Reads the manpower workbook (the bytes of an .xlsx). Never throws on a malformed sheet: what is wrong is in `errors`, what is doubtful in `warnings`. */
export async function parseManpowerWorkbook(bytes: Buffer | Uint8Array): Promise<ParsedManpower> {
  const result: ParsedManpower = { sheetName: null, date: null, dateAddress: null, blocks: [], companies: [], fileSubTotals: [], fileSummary: {}, errors: [], warnings: [] };
  const book = new ExcelJS.Workbook();
  try { assertSafeZip(bytes); await book.xlsx.load(Buffer.from(bytes) as unknown as ArrayBuffer); } catch { result.errors.push({ code: "NOT_XLSX" }); return result; }
  // the first sheet that holds a block title followed by a shift row
  for (const sheet of book.worksheets) {
    const blocks = findBlocks(sheet);
    if (!blocks.length) continue;
    result.sheetName = sheet.name.trim();
    readSheet(sheet, blocks, result);
    return result;
  }
  result.errors.push({ code: "NO_BLOCK" });
  return result;
}

type Found = { category: ManpowerCategory; row: number; column: number; shiftRow: number };
function findBlocks(sheet: ExcelJS.Worksheet): Found[] {
  const found: Found[] = [];
  const lastRow = Math.min(sheet.rowCount, 2000); const lastColumn = Math.min(sheet.columnCount, 80);
  for (let row = 1; row <= lastRow; row++) {
    for (let column = 1; column <= lastColumn; column++) {
      const cell = sheet.getCell(row, column);
      if (cell.isMerged && cell.master.address !== cell.address) continue;
      const category = blockCategory(textOf(cell));
      if (!category || found.some(block => block.category === category)) continue;
      // the shift row: within four rows of the title, Day and Night labels to its right
      for (let r = row; r <= Math.min(row + 4, lastRow); r++) {
        let days = 0; let nights = 0;
        for (let c = column + 1; c <= lastColumn; c++) { const text = textOf(sheet.getCell(r, c)); if (isDay(text)) days++; else if (isNight(text)) nights++; }
        if (days > 0 && nights > 0) { found.push({ category, row, column, shiftRow: r }); break; }
      }
    }
  }
  return found.sort((a, b) => a.row - b.row);
}

function readSheet(sheet: ExcelJS.Worksheet, found: Found[], result: ParsedManpower) {
  const lastRow = Math.min(sheet.rowCount, 2000); const lastColumn = Math.min(sheet.columnCount, 80);
  // the date: A1, else the first date cell (or date text) in the first five rows
  const a1 = read(sheet.getCell(1, 1));
  const asDate = (value: Read) => (value.kind === "date" ? dayOf(value.date) : value.kind === "text" ? dateFromText(value.text) : null);
  if (asDate(a1)) { result.date = asDate(a1); result.dateAddress = "A1"; }
  else for (let row = 1; row <= Math.min(5, lastRow) && !result.date; row++) for (let column = 1; column <= lastColumn && !result.date; column++) {
    const cell = sheet.getCell(row, column); const value = asDate(read(cell)); if (value) { result.date = value; result.dateAddress = cell.address; }
  }
  if (!result.date) result.warnings.push({ code: "NO_DATE" });

  const companies = new Map<string, ParsedManpower["companies"][number]>();
  for (const [index, block] of Array.from(found.entries())) {
    const end = Math.min(found[index + 1]?.row ?? lastRow + 1, lastRow + 1);
    const headerRow = block.shiftRow - 1 >= block.row ? block.shiftRow - 1 : block.row;
    const parsed: ParsedBlock = { category: block.category, address: sheet.getCell(block.row, block.column).address, companies: [], roles: [], fileTotals: [] };
    // the company pairs: a Day column, the Night column next to it, the header above (a merged cell gives its value to the whole pair)
    for (let column = block.column + 1; column <= lastColumn; column++) {
      if (!isDay(textOf(sheet.getCell(block.shiftRow, column)))) continue;
      const nightColumn = isNight(textOf(sheet.getCell(block.shiftRow, column + 1))) ? column + 1 : null;
      const headerCell = sheet.getCell(headerRow, column);
      const header = (headerCell.isMerged ? textOf(headerCell.master) : textOf(headerCell)).trim();
      const isMain = parsed.companies.length === 0; // the first pair (column B in the site's sheet)
      if (!header) { parsed.companies.push({ header: "", name: "", key: "", isMain, dayColumn: column, nightColumn }); continue; }
      const key = isMain ? `main:${normalizeCompanyName(header)}` : normalizeCompanyName(header);
      parsed.companies.push({ header, name: header.replace(/^\s*[\d\u0660-\u0669]+\s*[-.)–]\s*/, "").replace(/\s+/g, " ").trim(), key, isMain, dayColumn: column, nightColumn });
      if (!companies.has(key)) companies.set(key, { key, name: parsed.companies.at(-1)!.name, header, isMain });
    }
    // the role rows, down to «Total» (or the next block)
    let totalRow: number | null = null;
    const seen = new Map<string, number>();
    for (let row = block.shiftRow + 1; row < end; row++) {
      const label = textOf(sheet.getCell(row, block.column)).trim();
      if (label && isTotal(label)) { totalRow = row; break; }
      const cells: ParsedCell[] = [];
      for (const company of parsed.companies) {
        for (const [shift, column] of [["day", company.dayColumn], ["night", company.nightColumn]] as const) {
          if (column === null) continue;
          const cell = sheet.getCell(row, column); const value = read(cell);
          if (value.kind === "empty") continue;
          if (value.kind === "formula") { result.errors.push({ code: "FORMULA_WITHOUT_VALUE", address: cell.address }); continue; }
          const text = value.kind === "text" ? value.text.trim() : value.kind === "number" ? String(value.value) : "";
          // a whole number from zero, as a number or as text; a formula's computed value is taken, and said
          if (!(value.kind === "number" ? Number.isInteger(value.value) && value.value >= 0 : /^\d+$/.test(text))) { result.errors.push({ code: "BAD_HEADCOUNT", address: cell.address, detail: text.slice(0, 40) }); continue; }
          if (value.kind === "number" && value.formula) result.warnings.push({ code: "FORMULA_CELL", address: cell.address });
          const headcount = Number(text);
          if (headcount > MANPOWER_MAX_PER_CELL) { result.errors.push({ code: "HEADCOUNT_TOO_LARGE", address: cell.address, detail: text }); continue; }
          if (headcount === 0) continue;
          if (!company.key) { result.errors.push({ code: "CELL_WITHOUT_COMPANY", address: cell.address }); continue; }
          cells.push({ companyKey: company.key, shift, headcount, address: cell.address });
        }
      }
      if (!label) { if (cells.length) result.errors.push({ code: "NUMBERS_WITHOUT_ROLE", address: sheet.getCell(row, block.column).address }); continue; }
      const key = roleMatchKey(label);
      if (seen.has(key)) { result.errors.push({ code: "DUPLICATE_ROLE", address: sheet.getCell(row, block.column).address, detail: label.slice(0, 80) }); continue; }
      seen.set(key, row);
      parsed.roles.push({ name: label.replace(/\s+/g, " ").trim(), key, row, cells });
    }
    if (totalRow === null) result.warnings.push({ code: "NO_TOTAL_ROW", address: parsed.address });
    else for (const company of parsed.companies) {
      if (!company.key) continue;
      for (const [shift, column] of [["day", company.dayColumn], ["night", company.nightColumn]] as const) {
        if (column === null) continue;
        const cell = sheet.getCell(totalRow, column); const value = read(cell);
        if (value.kind !== "number") continue;
        parsed.fileTotals.push({ companyKey: company.key, shift, address: cell.address, value: value.value });
        const sum = parsed.roles.reduce((total, role) => total + role.cells.filter(item => item.companyKey === company.key && item.shift === shift).reduce((s, item) => s + item.headcount, 0), 0);
        if (sum !== value.value) result.warnings.push({ code: "TOTAL_MISMATCH", address: cell.address, detail: `${value.value}≠${sum}` });
      }
    }
    result.blocks.push(parsed);
  }
  result.companies = Array.from(companies.values());

  // the file's own subcontractor list and summary (values only; compared, never imported)
  const lastBlock = found.at(-1)!;
  for (let row = lastBlock.shiftRow + 1; row <= lastRow; row++) {
    for (let column = 1; column <= lastColumn; column++) {
      const cell = sheet.getCell(row, column);
      if (cell.isMerged && cell.master.address !== cell.address) continue;
      const text = textOf(cell); if (!text) continue;
      const n = normalizeName(text);
      const summary = SUMMARY_LABELS.find(label => label.test(n));
      if (summary && !result.fileSummary[summary.key]) { const value = valueRight(sheet, row, column, lastColumn); if (value) result.fileSummary[summary.key] = value; continue; }
      if (isSubList(text) && !result.fileSubTotals.length) {
        for (let r = row + 1; r <= Math.min(row + 40, lastRow); r++) {
          const name = textOf(sheet.getCell(r, column)).trim(); if (!name) continue;
          const value = valueRight(sheet, r, column, Math.min(column + 3, lastColumn)); if (!value) continue;
          result.fileSubTotals.push({ key: normalizeCompanyName(name), name, value: value.value, address: value.address });
        }
      }
    }
  }
  checkSummary(result);
}

function valueRight(sheet: ExcelJS.Worksheet, row: number, column: number, lastColumn: number) {
  for (let c = column + 1; c <= lastColumn; c++) { const cell = sheet.getCell(row, c); if (cell.isMerged && cell.master.address !== cell.address) continue; const value = read(cell); if (value.kind === "number") return { value: value.value, address: cell.address }; }
  return null;
}

/** The sums the file's cells give, in the summary's terms (main contractor = the first pair of each block). */
export function parsedTotals(parsed: ParsedManpower) {
  const sum = (category: ManpowerCategory, main: boolean) => parsed.blocks.filter(block => block.category === category).flatMap(block => block.roles.flatMap(role => role.cells))
    .filter(cell => parsed.companies.find(company => company.key === cell.companyKey)?.isMain === main).reduce((total, cell) => total + cell.headcount, 0);
  const indirectMain = sum("indirect", true); const directMain = sum("direct", true); const indirectSubs = sum("indirect", false); const directSubs = sum("direct", false);
  const perCompany = parsed.companies.map(company => ({ key: company.key, name: company.name, isMain: company.isMain, total: parsed.blocks.flatMap(block => block.roles.flatMap(role => role.cells)).filter(cell => cell.companyKey === company.key).reduce((total, cell) => total + cell.headcount, 0) }));
  return { indirectMain, directMain, indirectSubs, directSubs, overall: indirectMain + directMain + indirectSubs + directSubs, perCompany };
}
function checkSummary(result: ParsedManpower) {
  const totals = parsedTotals(result);
  for (const [key, file] of Object.entries(result.fileSummary) as Array<[keyof ParsedManpower["fileSummary"], { value: number; address: string }]>) {
    if (file.value !== totals[key]) result.warnings.push({ code: "SUMMARY_MISMATCH", address: file.address, detail: `${file.value}≠${totals[key]}` });
  }
  for (const file of result.fileSubTotals) {
    const company = totals.perCompany.find(item => !item.isMain && item.key === file.key);
    if (company && company.total !== file.value) result.warnings.push({ code: "SUMMARY_MISMATCH", address: file.address, detail: `${file.value}≠${company.total}` });
  }
}

// ------------------------------------------------------------------ writing the sheet

const WORDS = {
  en: { sheet: "MANPOWER", indirect: "INDIRECT MANPOWER", direct: "DIRECT MANPOWER", subIndirect: "Sub Contractor Indirect", subDirect: "Sub Contractor Direct", day: "Day Shift", night: "Night Shift", total: "Total", subList: "Sub Contractor - Manpower", summary: "Summary",
    indirectMain: (main: string) => `Total Indirect Manpower (${main})`, directMain: (main: string) => `Total Direct Manpower (${main})`, indirectSubs: "Total Indirect Sub-Contractor Manpower", directSubs: "Total Direct Sub-Contractor Manpower", overall: "Overall Total Manpower" },
  ar: { sheet: "القوى العاملة", indirect: "العمالة غير المباشرة", direct: "العمالة المباشرة", subIndirect: "مقاول الباطن - غير مباشر", subDirect: "مقاول الباطن - مباشر", day: "وردية نهارية", night: "وردية ليلية", total: "الإجمالي", subList: "مقاولو الباطن - القوى العاملة", summary: "الملخص",
    indirectMain: (main: string) => `إجمالي العمالة غير المباشرة (${main})`, directMain: (main: string) => `إجمالي العمالة المباشرة (${main})`, indirectSubs: "إجمالي العمالة غير المباشرة لمقاولي الباطن", directSubs: "إجمالي العمالة المباشرة لمقاولي الباطن", overall: "الإجمالي الكلي للقوى العاملة" },
} as const;
// Urdu takes the English words, as the labour sheet and the import templates do
const wordsOf = (locale: ExportLocale) => (locale === "ar" ? WORDS.ar : WORDS.en);
function letter(column: number) { let out = ""; for (let n = column; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out; return out; }
export const MANPOWER_SUB_SLOTS = 8;

/**
 * The day's labour matrix in the site's MANPOWER layout: the date in A1, the main contractor in B:C, column D empty, the subcontractors in pairs from E (eight slots,
 * more when the project has more), Day / Night under each, a row per role, the totals as SUM formulas (with their computed results), then the subcontractor list and
 * the summary as formulas. Pure: the lists and the cells in, the bytes out.
 */
export async function buildManpowerWorkbook(input: { reportDate: string; locale: ExportLocale; companies: SheetCompany[]; roles: SheetRole[]; cells: Record<string, number> }) {
  const w = wordsOf(input.locale);
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(w.sheet, { views: [{ rightToLeft: input.locale === "ar" }] });
  const { main, subs } = sheetCompanies(input.companies, input.cells);
  const slots = Math.max(MANPOWER_SUB_SLOTS, subs.length);
  const lastColumn = 5 + slots * 2 - 1; // E = 5
  const subColumn = (index: number) => 5 + index * 2;
  const value = (companyId: string | undefined, roleId: string, shift: ManpowerShift) => (companyId ? input.cells[sheetCellKey(companyId, roleId, shift)] ?? 0 : 0);
  const bold = { bold: true } as const;
  const center = { horizontal: "center", vertical: "middle", wrapText: true } as const;
  const thin = { style: "thin" } as const;
  const box = (cell: ExcelJS.Cell) => { cell.border = { top: thin, left: thin, bottom: thin, right: thin }; };
  const head = (cell: ExcelJS.Cell, text: ExcelJS.CellValue) => { cell.value = text; cell.font = bold; cell.alignment = center; box(cell); cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } }; };
  const sum = (formula: string, result: number) => ({ formula, result });
  const [y, m, d] = input.reportDate.split("-").map(Number);
  const mainName = main?.name ?? "—";

  const ranges: Record<ManpowerCategory, { first: number; last: number }> = { indirect: { first: 0, last: 0 }, direct: { first: 0, last: 0 } };
  const totals: Record<ManpowerCategory, Record<number, number>> = { indirect: {}, direct: {} };
  let row = 1;
  for (const category of ["indirect", "direct"] as const) {
    const roles = sheetRoles(input.roles, category, input.cells);
    // the title row (the date in A1 above the indirect block, as the site's sheet does), the company row, the shift row
    if (category === "indirect") {
      const date = sheet.getCell(1, 1); date.value = new Date(Date.UTC(y, m - 1, d)); date.numFmt = "dd-mmm-yyyy"; date.font = bold; date.alignment = center; box(date);
      sheet.mergeCells(1, 2, 1, 3); head(sheet.getCell(1, 2), mainName);
      sheet.mergeCells(1, 5, 1, lastColumn); head(sheet.getCell(1, 5), w.subIndirect);
      row = 2;
      sheet.mergeCells(row, 1, row + 1, 1); head(sheet.getCell(row, 1), w.indirect);
    } else {
      sheet.mergeCells(row, 1, row + 2, 1); head(sheet.getCell(row, 1), w.direct);
      sheet.mergeCells(row, 2, row, 3); head(sheet.getCell(row, 2), mainName);
      sheet.mergeCells(row, 5, row, lastColumn); head(sheet.getCell(row, 5), w.subDirect);
      row += 1;
    }
    const companyRow = row;
    sheet.mergeCells(companyRow, 2, companyRow, 3); head(sheet.getCell(companyRow, 2), mainName);
    for (let index = 0; index < slots; index++) { sheet.mergeCells(companyRow, subColumn(index), companyRow, subColumn(index) + 1); head(sheet.getCell(companyRow, subColumn(index)), subs[index] ? `${index + 1}- ${subs[index].name}` : ""); }
    const shiftRow = companyRow + 1;
    for (const column of [2, ...Array.from({ length: slots }, (_v, index) => subColumn(index))]) { head(sheet.getCell(shiftRow, column), w.day); head(sheet.getCell(shiftRow, column + 1), w.night); }
    row = shiftRow + 1;
    const first = row;
    for (const role of roles) {
      const label = sheet.getCell(row, 1); label.value = role.name; box(label);
      const put = (column: number, companyId: string | undefined, shift: ManpowerShift) => { const cell = sheet.getCell(row, column); const n = value(companyId, role.id, shift); cell.value = n || null; cell.alignment = { horizontal: "center" }; box(cell); totals[category][column] = (totals[category][column] ?? 0) + n; };
      put(2, main?.id, "day"); put(3, main?.id, "night");
      for (let index = 0; index < slots; index++) { put(subColumn(index), subs[index]?.id, "day"); put(subColumn(index) + 1, subs[index]?.id, "night"); }
      row += 1;
    }
    const last = Math.max(first, row - 1);
    ranges[category] = { first, last };
    const totalLabel = sheet.getCell(row, 1); totalLabel.value = w.total; totalLabel.font = bold; box(totalLabel);
    for (const column of [2, 3, ...Array.from({ length: slots * 2 }, (_v, index) => 5 + index)]) {
      const cell = sheet.getCell(row, column); cell.value = sum(`SUM(${letter(column)}${first}:${letter(column)}${last})`, totals[category][column] ?? 0); cell.font = bold; cell.alignment = { horizontal: "center" }; box(cell);
    }
    row += category === "indirect" ? 3 : 4;
  }

  // the subcontractor list (A:B) and the summary (E:J) side by side
  const listRow = row;
  sheet.mergeCells(listRow, 1, listRow, 2); head(sheet.getCell(listRow, 1), w.subList);
  sheet.mergeCells(listRow, 5, listRow, 10); head(sheet.getCell(listRow, 5), w.summary);
  const ind = ranges.indirect; const dir = ranges.direct;
  const blockSum = (category: ManpowerCategory, from: number, to: number) => { let total = 0; for (let c = from; c <= to; c++) total += totals[category][c] ?? 0; return total; };
  for (let index = 0; index < slots; index++) {
    const r = listRow + 1 + index; const c = subColumn(index);
    const name = sheet.getCell(r, 1); name.value = subs[index] ? `${index + 1}- ${subs[index].name}` : null; box(name);
    const cell = sheet.getCell(r, 2);
    cell.value = sum(`SUM(${letter(c)}${ind.first}:${letter(c + 1)}${ind.last})+SUM(${letter(c)}${dir.first}:${letter(c + 1)}${dir.last})`, blockSum("indirect", c, c + 1) + blockSum("direct", c, c + 1)); box(cell);
  }
  const summary: Array<[string, string, number]> = [
    [w.indirectMain(mainName), `SUM(B${ind.first}:C${ind.last})`, blockSum("indirect", 2, 3)],
    [w.directMain(mainName), `SUM(B${dir.first}:C${dir.last})`, blockSum("direct", 2, 3)],
    [w.indirectSubs, `SUM(E${ind.first}:${letter(lastColumn)}${ind.last})`, blockSum("indirect", 5, lastColumn)],
    [w.directSubs, `SUM(E${dir.first}:${letter(lastColumn)}${dir.last})`, blockSum("direct", 5, lastColumn)],
  ];
  summary.forEach(([label, formula, result], index) => {
    const r = listRow + 1 + index;
    sheet.mergeCells(r, 5, r, 8); const name = sheet.getCell(r, 5); name.value = label; box(name);
    sheet.mergeCells(r, 9, r, 10); const cell = sheet.getCell(r, 9); cell.value = sum(formula, result); cell.alignment = { horizontal: "center" }; box(cell);
  });
  const overallRow = listRow + 1 + summary.length;
  sheet.mergeCells(overallRow, 5, overallRow, 8); const overallName = sheet.getCell(overallRow, 5); overallName.value = w.overall; overallName.font = bold; box(overallName);
  sheet.mergeCells(overallRow, 9, overallRow, 10); const overall = sheet.getCell(overallRow, 9);
  overall.value = sum(`SUM(I${listRow + 1}:J${listRow + summary.length})`, summary.reduce((total, [, , result]) => total + result, 0)); overall.font = bold; overall.alignment = { horizontal: "center" }; box(overall);

  sheet.getColumn(1).width = 42; sheet.getColumn(4).width = 3;
  for (let c = 2; c <= lastColumn; c++) if (c !== 4) sheet.getColumn(c).width = 11;
  return Buffer.from(await book.xlsx.writeBuffer());
}
