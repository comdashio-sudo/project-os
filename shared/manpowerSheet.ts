// The daily report's manpower sheet (owner's order 2026-12-20): the labour matrix drawn as the site's own MANPOWER sheet — an indirect block and a direct block,
// a row per role, a column pair (day / night) per company with the main contractor first, a total row, then each subcontractor's total and the summary.
// Pure helpers shared by the screen (the sheet view), the export (the workbook in the same layout) and the import (matching the file's names to the project's lists).
//
// Which company is the main contractor: the project's company whose role is «main» (project_companies.role; at most one active, held by a partial unique index).
// The subcontractors follow in the order they were added to the project (createdAt, then name), so «1-», «2-» in the sheet keep their place day after day.

export type ManpowerShift = "day" | "night";
export type ManpowerCategory = "direct" | "indirect";
export type SheetCompany = { id: string; name: string; role: "main" | "sub"; active: boolean; createdAt?: Date | string | null };
export type SheetRole = { id: string; name: string; category: ManpowerCategory; active: boolean; sortOrder?: number | null };
/** headcount per «company|role|shift» (the screen's cells; a number or the text typed) */
export type SheetCells = Record<string, string | number>;

export const sheetCellKey = (companyId: string, roleId: string, shift: ManpowerShift) => `${companyId}|${roleId}|${shift}`;
const count = (value: string | number | undefined) => { if (value === undefined) return 0; const text = String(value).trim(); return /^\d+$/.test(text) ? Number(text) : 0; };

/** A name as the matching compares it: letter case, spaces, punctuation and trailing dots folded; Arabic letter forms and Arabic-Indic digits unified. */
export function normalizeName(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // harakat and tatweel
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/[!-/:-@[-`{-~\u00A1-\u00BF\u00D7\u00F7\u060C\u061B\u061F\u066A-\u066D\u06D4\u2010-\u2027\u2030-\u205E\u3000-\u303F\uFE30-\uFE4F\uFF01-\uFF0F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
/** The key two role names are compared by: the normalised name without its spaces («Main-Co», «MAIN CO» and «mainco» are one name). */
export const roleMatchKey = (value: string) => normalizeName(value).replace(/ /g, "");
/** A company header of the sheet, compared the same way; the slot's number («1- », «2) », «3.») is not part of the name. */
export function normalizeCompanyName(value: string) {
  return roleMatchKey(value.replace(/^\s*[\d\u0660-\u0669]+\s*[-.)–]\s*/, ""));
}
/** The text of a company header without its slot number, spaces collapsed (the name a new company is added with). */
export const cleanCompanyName = (value: string) => value.replace(/^\s*[\d\u0660-\u0669]+\s*[-.)–]\s*/, "").replace(/\s+/g, " ").trim();
export const cleanRoleName = (value: string) => value.replace(/\s+/g, " ").trim();

const time = (value: SheetCompany["createdAt"]) => (value ? new Date(value).getTime() : 0);
/**
 * The sheet's columns: the main contractor first, then the subcontractors in the order they were added. Inactive companies are left out unless the cells name them
 * (an older report keeps showing who worked that day).
 */
export function sheetCompanies(companies: SheetCompany[], cells: SheetCells = {}) {
  const used = new Set(Object.entries(cells).filter(([, value]) => count(value) > 0).map(([key]) => key.split("|")[0]));
  const shown = companies.filter(company => company.active || used.has(company.id));
  const main = shown.filter(company => company.role === "main").sort((a, b) => Number(b.active) - Number(a.active) || time(a.createdAt) - time(b.createdAt));
  const subs = shown.filter(company => company.role === "sub").sort((a, b) => time(a.createdAt) - time(b.createdAt) || a.name.localeCompare(b.name));
  return { main: main[0] ?? null, subs: [...main.slice(1), ...subs] };
}
/** The rows of one block: the project's active roles of that category in their order, and any other role the cells name. */
export function sheetRoles(roles: SheetRole[], category: ManpowerCategory, cells: SheetCells = {}) {
  const used = new Set(Object.entries(cells).filter(([, value]) => count(value) > 0).map(([key]) => key.split("|")[1]));
  return roles.filter(role => role.category === category && (role.active || used.has(role.id)))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
}

export type SheetTotals = {
  /** per block, per «company|shift»: the column's total */
  columns: Record<ManpowerCategory, Record<string, number>>;
  /** per subcontractor: both blocks, both shifts */
  perSub: Array<{ companyId: string; name: string; total: number }>;
  summary: { indirectMain: number; directMain: number; indirectSubs: number; directSubs: number; overall: number };
};
/** The sheet's totals, computed from the cells (the same figures the export writes as formulas). */
export function sheetTotals(companies: SheetCompany[], roles: SheetRole[], cells: SheetCells): SheetTotals {
  const { main, subs } = sheetCompanies(companies, cells);
  const columns: SheetTotals["columns"] = { direct: {}, indirect: {} };
  const categoryOf = new Map(roles.map(role => [role.id, role.category]));
  for (const [key, value] of Object.entries(cells)) {
    const [companyId, roleId, shift] = key.split("|");
    const category = categoryOf.get(roleId);
    if (!category) continue;
    const column = `${companyId}|${shift}`;
    columns[category][column] = (columns[category][column] ?? 0) + count(value);
  }
  const of = (category: ManpowerCategory, companyId: string) => (columns[category][`${companyId}|day`] ?? 0) + (columns[category][`${companyId}|night`] ?? 0);
  const indirectMain = main ? of("indirect", main.id) : 0;
  const directMain = main ? of("direct", main.id) : 0;
  const perSub = subs.map(company => ({ companyId: company.id, name: company.name, total: of("indirect", company.id) + of("direct", company.id) }));
  const indirectSubs = subs.reduce((sum, company) => sum + of("indirect", company.id), 0);
  const directSubs = subs.reduce((sum, company) => sum + of("direct", company.id), 0);
  return { columns, perSub, summary: { indirectMain, directMain, indirectSubs, directSubs, overall: indirectMain + directMain + indirectSubs + directSubs } };
}
