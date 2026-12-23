import ExcelJS from "exceljs";
import { normalizeName } from "../shared/manpowerSheet";
import { quantityOf } from "./dailyReportDocument";

// Step 7 of the document employee (owner's roadmap, 2026-12-21): the payment claim's item lines, read from the claim itself, and handed to TASLEEM
// Money in Money's own import template. The review against the bill of quantities (over the contract quantity, rate differences, work without an
// approval, duplicate quantities…) is Money's (comdashio-sudo/dashio-nextjs src/lib/claimsReview/review.ts, ten rules, computed in PostgreSQL); it is
// not built a second time here (coordinator 2026-12-21 21:13Z). What this file checks is the reading of each line: quantity × rate = amount,
// previous + this period = to date, and the lines adding up to the claim (Money's own code and wording, ARITHMETIC_VARIANCE). Nothing is stored.

export type ClaimLine = {
  lineNo: number; code: string; description: string | null; unit: string | null; location: string | null;
  boqQty: number | null; previousQty: number | null; qty: number | null; toDateQty: number | null; rate: number | null; amount: number | null;
  review: LineReason[];
};
export type LineReason = "LINE_AMOUNT" | "LINE_TO_DATE" | "NO_QUANTITY" | "NO_RATE";
export type LinesCheck = { code: "ARITHMETIC_VARIANCE"; ok: boolean; detail: string; computed?: number; stated?: number };

type Column = "code" | "description" | "unit" | "location" | "boqQty" | "previousQty" | "qty" | "toDateQty" | "genericQty" | "rate" | "amount";
const key = (text: string) => normalizeName(text);
// checked in this order, so «الكمية حتى تاريخه» is not taken for «الكمية» and «سعر الوحدة» not for «الوحدة»
const HEADERS: Array<[Column, string[]]> = [
  ["toDateQty", ["الكمية حتى تاريخه", "الكمية التراكمية", "الكمية المنفذة حتى تاريخه", "to date qty", "qty to date", "cumulative qty", "cumulative quantity"]],
  ["previousQty", ["الكمية السابقة", "كمية سابقة", "previous qty", "qty previous", "previous quantity"]],
  ["boqQty", ["كمية العقد", "الكمية التعاقدية", "كمية جدول الكميات", "boq qty", "contract qty", "boq quantity", "contract quantity"]],
  ["qty", ["الكمية الحالية", "كمية هذه الفترة", "كمية الفترة", "this period qty", "qty this period", "current qty", "period qty"]],
  ["rate", ["سعر الوحدة", "الفئة", "السعر", "unit rate", "rate", "unit price"]],
  ["amount", ["المبلغ", "القيمة", "قيمة الفترة", "amount", "value", "this period amount"]],
  ["genericQty", ["الكمية", "qty", "quantity"]],
  ["code", ["رقم البند", "رمز البند", "البند", "item no", "item", "item code", "code"]],
  ["description", ["الوصف", "البيان", "وصف البند", "description"]],
  ["unit", ["الوحدة", "unit"]],
  ["location", ["الموقع", "location"]],
];
const TOTAL_WORDS = ["الإجمالي", "المجموع", "إجمالي", "total", "sub total", "subtotal"].map(key);
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.0005);
const numberOf = (text: string | undefined) => { const q = quantityOf(text ?? null); return q ? q.value : null; };

// a PDF loses the order of some Arabic letters (lam-alef above all): a heading or a total word also matches with each word's letters sorted
const loose = (text: string) => key(text).split(" ").map(word => Array.from(word).sort().join("")).join(" ");
const SYNONYMS = HEADERS.flatMap(([, words]) => words.map(key));
const isHeading = (cell: string, words: string[]) => words.some(word => key(word) === key(cell) || loose(word) === loose(cell));
const hasDigit = (row: string[]) => row.some(cell => /[0-9٠-٩]/.test(cell ?? ""));

/** A PDF breaks a long heading over two or three lines («Qty this» / «period»): the next rows, with fewer cells and no figures, finish the cells
 *  that are only the start of a heading, in order. Returns the heading row as one, and how many rows it took. */
function joinHeading(rows: string[][], start: number): { row: string[]; used: number } {
  const row = rows[start].map(cell => (cell ?? "").trim());
  let used = 1;
  const startsLonger = (cell: string) => cell !== "" && SYNONYMS.some(word => word.startsWith(`${key(cell)} `));
  for (let next = start + 1; next < Math.min(rows.length, start + 3); next += 1) {
    const more = (rows[next] ?? []).map(cell => (cell ?? "").trim()).filter(Boolean);
    if (!more.length || hasDigit(more) || more.length >= row.length) break;
    // the cells still open: first those that are no heading yet («Qty this»), else also the headings a longer one starts with («الكمية» of «الكمية الحالية»);
    // the next line's words go to them in order only when the counts agree, so nothing is guessed
    const unfinished = row.map((cell, i) => ({ cell, i })).filter(({ cell }) => startsLonger(cell) && !SYNONYMS.includes(key(cell)));
    const open = unfinished.length === more.length ? unfinished : row.map((cell, i) => ({ cell, i })).filter(({ cell }) => startsLonger(cell));
    if (open.length !== more.length) break;
    more.forEach((word, k) => { row[open[k].i] = `${row[open[k].i]} ${word}`; });
    used += 1;
  }
  return { row, used };
}

function columnsOf(row: string[]): Partial<Record<Column, number>> | null {
  const taken = new Set<number>();
  const at: Partial<Record<Column, number>> = {};
  for (const [column, words] of HEADERS) {
    const index = row.findIndex((cell, i) => !taken.has(i) && (cell ?? "").trim() !== "" && isHeading(cell, words));
    if (index >= 0) { at[column] = index; taken.add(index); }
  }
  if (at.genericQty !== undefined && at.qty === undefined) { at.qty = at.genericQty; }
  return at.code !== undefined && at.rate !== undefined && (at.qty !== undefined || at.toDateQty !== undefined) ? at : null;
}

/** The claim's item table: the first row that names an item, a rate and a quantity is the header; lines run until a total row or the table's end. */
export function readClaimLines(rows: string[][]): { lines: ClaimLine[]; boqQuantities: boolean } {
  for (let start = 0; start < rows.length; start += 1) {
    if (hasDigit(rows[start] ?? [])) continue;
    const heading = joinHeading(rows, start);
    const at = columnsOf(heading.row);
    if (!at) continue;
    const lines: ClaimLine[] = [];
    for (const row of rows.slice(start + heading.used)) {
      const cells = row.map(value => (value ?? "").trim());
      const first = cells.find(Boolean) ?? "";
      if (TOTAL_WORDS.some(word => key(first).startsWith(word) || loose(first) === loose(word))) break;
      if (!cells.some(Boolean)) break;
      // a PDF puts a long description's next words on a line of their own: they belong to the line above
      if (cells.filter(Boolean).length === 1 && lines.length) { const last = lines[lines.length - 1]; last.description = [last.description, first].filter(Boolean).join(" "); continue; }
      const cell = (column: Column) => (at[column] === undefined ? undefined : cells[at[column]!] ?? "");
      const code = cell("code") ?? "";
      if (!code) continue;
      const previousQty = numberOf(cell("previousQty")); const toDateQty = numberOf(cell("toDateQty"));
      const stated = at.qty !== undefined ? numberOf(cell("qty")) : null;
      const qty = stated ?? (toDateQty !== null && previousQty !== null ? toDateQty - previousQty : toDateQty);
      const rate = numberOf(cell("rate")); const amount = numberOf(cell("amount"));
      const review: LineReason[] = [];
      if (qty === null) review.push("NO_QUANTITY");
      if (rate === null) review.push("NO_RATE");
      if (qty !== null && rate !== null && amount !== null && !near(qty * rate, amount)) review.push("LINE_AMOUNT");
      if (stated !== null && previousQty !== null && toDateQty !== null && !near(previousQty + stated, toDateQty)) review.push("LINE_TO_DATE");
      lines.push({ lineNo: lines.length + 1, code, description: cell("description") || null, unit: cell("unit") || null, location: cell("location") || null,
        boqQty: numberOf(cell("boqQty")), previousQty, qty, toDateQty, rate, amount, review });
    }
    if (lines.length) return { lines, boqQuantities: lines.every(line => line.boqQty !== null) };
  }
  return { lines: [], boqQuantities: false };
}

/** The lines against the claim's own figure for this period: Money's ARITHMETIC_VARIANCE («إجمالي الغلاف ≠ مجموع الأسطر»), so both products say it alike. */
export function linesCheck(lines: ClaimLine[], thisPeriod: number | null): LinesCheck | null {
  if (!lines.length || thisPeriod === null) return null;
  const sum = lines.reduce((total, line) => total + (line.amount ?? (line.qty !== null && line.rate !== null ? line.qty * line.rate : 0)), 0);
  const rounded = Math.round(sum * 100) / 100;
  return { code: "ARITHMETIC_VARIANCE", ok: near(rounded, thisPeriod), detail: `${rounded} / ${thisPeriod}`, computed: rounded, stated: thisPeriod };
}

// TASLEEM Money's import template (dashio-nextjs src/lib/money/template.ts SHEETS, read 2026-12-21): its reader finds a sheet by its Arabic name and
// a column by its Arabic or English heading, so these must stay word for word. Money's own checks then run on it; an empty required cell is reported
// by Money with its row, never guessed here (the claim's submission date and status are the person's to fill when the claim does not say them).
export const MONEY_TEMPLATE = {
  contract: { name: "العقد", cols: [["title", "اسم المراجعة"], ["contract_ref", "رقم العقد"], ["retention_pct", "نسبة المحتجزات %"]] },
  boq: { name: "البنود", cols: [["code", "رمز البند"], ["description", "الوصف"], ["unit", "الوحدة"], ["rate", "سعر الوحدة (ر.س)"], ["qty", "الكمية"]] },
  claims: { name: "المستخلصات", cols: [["ref", "رقم المستخلص"], ["period", "الفترة"], ["status", "الحالة"], ["submitted_on", "تاريخ التقديم"], ["stated_gross", "إجمالي الغلاف (ر.س)"]] },
  lines: { name: "أسطر المستخلصات", cols: [["claim_ref", "رقم المستخلص"], ["line_no", "رقم السطر"], ["item_code", "رمز البند"], ["location", "الموقع"], ["qty", "الكمية"], ["rate", "سعر الوحدة (ر.س)"], ["approvals", "أرقام الاعتمادات (بفاصلة)"]] },
} as const;

/** The claim as a filled Money template. The bill of quantities sheet is filled only from lines that state their contract quantity. */
export async function moneyTemplateWorkbook(input: { claimNo: string | null; period: string | null; retentionPct: number | null; thisPeriod: number | null; lines: ClaimLine[]; title?: string }) {
  const book = new ExcelJS.Workbook();
  const sheet = (spec: { name: string; cols: readonly (readonly [string, string])[] }, rows: unknown[][]) => {
    const ws = book.addWorksheet(spec.name, { views: [{ rightToLeft: true }] });
    ws.addRow(spec.cols.map(([, heading]) => heading)).font = { bold: true };
    for (const row of rows) ws.addRow(row);
  };
  const ref = input.claimNo ?? "";
  sheet(MONEY_TEMPLATE.contract, [[input.title ?? `مستخلص ${ref}`.trim(), "", input.retentionPct ?? ""]]);
  const boq = new Map<string, ClaimLine>();
  for (const line of input.lines) if (line.boqQty !== null && !boq.has(line.code)) boq.set(line.code, line);
  sheet(MONEY_TEMPLATE.boq, Array.from(boq.values()).map(line => [line.code, line.description ?? "", line.unit ?? "", line.rate ?? "", line.boqQty]));
  sheet(MONEY_TEMPLATE.claims, [[ref, input.period ?? "", "", "", input.thisPeriod ?? ""]]);
  sheet(MONEY_TEMPLATE.lines, input.lines.map(line => [ref, line.lineNo, line.code, line.location ?? "", line.qty ?? "", line.rate ?? "", ""]));
  return Buffer.from(await book.xlsx.writeBuffer());
}
