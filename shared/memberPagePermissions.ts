// Q-80 (3): the per-member permissions screen, one row per project page and four columns «sees / enters / edits / deletes». Each cell is ONE permission
// code the server checks for that page (PAGE_ACCESS for «sees», the code the page's writes require for «enters»). Where a page has no separate edit or
// delete code the cell is null: the screen shows it switched off with «follows enters», because the server allows edit/delete to whoever enters.
// A code shared by several pages (project.read opens most of them) is ONE permission: switching it changes every row that shows it.
import { PAGE_ACCESS, type PageKey } from "./pageAccess";

export type PageAction = "view" | "enter" | "edit" | "delete";
export type MemberPageRow = { page: PageKey | "money"; label: { ar: string; en: string; ur: string } } & Record<PageAction, string | null>;

export const MEMBER_PAGE_ROWS: readonly MemberPageRow[] = [
  { page: "controls", label: { ar: "لوحة المشروع", en: "Project board", ur: "پروجیکٹ بورڈ" }, view: "project.read", enter: null, edit: null, delete: null },
  { page: "dailyReport", label: { ar: "التقرير اليومي", en: "Daily report", ur: "روزانہ رپورٹ" }, view: "project.read", enter: "project.field.manage", edit: null, delete: null },
  { page: "progress", label: { ar: "تحديث الإنجاز", en: "Progress update", ur: "پیش رفت کی تازہ کاری" }, view: "project.pmc.read", enter: "project.pmc.update", edit: null, delete: null },
  { page: "qc", label: { ar: "استلام QC", en: "QC receipt", ur: "QC وصولی" }, view: "project.pmc.read", enter: "project.qc.receive", edit: null, delete: null },
  { page: "pmc", label: { ar: "الماستر بلان والاستيراد", en: "Master plan and imports", ur: "ماسٹر پلان اور درآمد" }, view: "project.pmc.read", enter: "project.pmc.manage", edit: null, delete: null },
  { page: "quality", label: { ar: "الجودة", en: "Quality", ur: "معیار" }, view: "project.read", enter: "project.quality.manage", edit: null, delete: null },
  { page: "safety", label: { ar: "السلامة", en: "Safety", ur: "حفاظت" }, view: "project.read", enter: "project.hse.manage", edit: null, delete: null },
  { page: "schedule", label: { ar: "البرنامج الزمني", en: "Schedule", ur: "شیڈول" }, view: "project.read", enter: "project.schedule.manage", edit: null, delete: null },
  { page: "baseline", label: { ar: "ملف المشروع الأساسي", en: "Project base file", ur: "پروجیکٹ کی بنیادی فائل" }, view: "project.read", enter: "project.wbs.manage", edit: null, delete: null },
  { page: "money", label: { ar: "المالية (التدفق النقدي والميزانية)", en: "Money (cash flow and budget)", ur: "مالیات (نقد بہاؤ اور بجٹ)" }, view: "project.cashflow.read", enter: "project.budget.manage", edit: null, delete: null },
];

/** Codes that come from the role only: the server overrides catalogue codes and project.read is not one (it opens the project itself), so its cells are locked. */
export const ROLE_ONLY_CODES: readonly string[] = ["project.read"];

/** Every code the screen shows. */
export const MEMBER_PAGE_CODES: readonly string[] = Array.from(new Set(MEMBER_PAGE_ROWS.flatMap(row => [row.view, row.enter, row.edit, row.delete].filter((code): code is string => !!code))));

/** The overrides that turn the member's role codes into the wanted set: what to add and what to take away. */
export function overridesFor(roleCodes: readonly string[], wanted: ReadonlySet<string>) {
  const role = new Set(roleCodes);
  return { grants: Array.from(wanted).filter(code => !role.has(code)).sort(), revokes: Array.from(role).filter(code => !wanted.has(code)).sort() };
}

/** For the test: each page row's «sees» code is one the page's own gate accepts. */
export const viewCodeOpensPage = (row: MemberPageRow) => row.page === "money" || PAGE_ACCESS[row.page].some(group => group.includes(row.view as never));
