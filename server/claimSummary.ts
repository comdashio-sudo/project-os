// A payment certificate's summary table: one line per trade or section with what was certified before, this period and to date (in money), and a
// total row. After the blind check of 2026-12-23 (a claim whose electrical line said 350,000 this period where 1,150,000 − 900,000 = 250,000, and whose
// total followed the wrong figure, was called «يطابق»), every line is checked on its own: to date − previous = this period; and every column adds up to
// its total row. Figures are read strictly (shared/moneyText.ts); a figure we cannot read is asked for, never guessed. Nothing is stored.
import { normalizeName } from "../shared/manpowerSheet";
import { moneyOf } from "../shared/moneyText";
import type { DocumentCheck, UncheckedCheck } from "../shared/documentChecks";

type Column = "previous" | "thisPeriod" | "toDate";
export type SummaryLine = { label: string; previous: number | null; thisPeriod: number | null; toDate: number | null; review: Array<"LINE_PERIOD" | "LINE_UNREADABLE"> };
export type ClaimSummary = { lines: SummaryLine[]; total: Omit<SummaryLine, "review"> | null; checks: DocumentCheck[]; unchecked: UncheckedCheck[] };

const key = (text: string) => normalizeName(text);
const loose = (text: string) => key(text).split(" ").map(word => Array.from(word).sort().join("")).join(" ");
const UNITS = new Set(["sar", "sr", "ريال", "ر", "س", "رس", "amount", "value", "القيمه", "المبلغ", "قيمه", "مبلغ"]);
/** a column heading without its currency or its «value» word: «Previous (SAR)» → «previous», «قيمة الأعمال السابقة» stays as written */
const plain = (text: string) => key(text).split(" ").filter((word, i, all) => !(UNITS.has(word) && all.length > 1)).join(" ");

const HEADINGS: Array<[Column, string[]]> = [
  ["toDate", ["to date", "total to date", "cumulative", "cumulative to date", "gross to date", "حتى تاريخه", "الإجمالي حتى تاريخه", "التراكمي", "الإجمالي التراكمي", "الأعمال حتى تاريخه", "المنفذ حتى تاريخه"]],
  ["previous", ["previous", "previously certified", "previous certificates", "السابق", "السابقه", "الأعمال السابقه", "المستخلصات السابقه", "المعتمد سابقا", "ما سبق صرفه"]],
  ["thisPeriod", ["this period", "current", "current period", "this certificate", "this month", "الحالي", "الحاليه", "هذه الفتره", "الفتره الحاليه", "هذا المستخلص", "المستخلص الحالي", "أعمال الفتره"]],
];
const TOTAL_WORDS = ["total", "grand total", "totals", "sub total", "subtotal", "الإجمالي", "الاجمالي", "المجموع", "إجمالي", "اجمالي", "المجموع الكلي"].map(key);
const isTotal = (cell: string) => { const k = key(cell); return TOTAL_WORDS.some(word => k === word || k.startsWith(`${word} `)) || TOTAL_WORDS.some(word => loose(cell) === loose(word)); };

function headingColumns(row: string[]): Partial<Record<Column, number>> | null {
  const at: Partial<Record<Column, number>> = {};
  const taken = new Set<number>();
  for (const [column, words] of HEADINGS) {
    const keys = words.map(key); const looseKeys = words.map(loose);
    const index = row.findIndex((cell, i) => !taken.has(i) && cell.trim() !== "" && (keys.includes(plain(cell)) || keys.includes(key(cell)) || looseKeys.includes(loose(plain(cell)))));
    if (index >= 0) { at[column] = index; taken.add(index); }
  }
  // two of the three money columns make it a summary table; the third is then worked out and checked where it is written
  return Object.keys(at).length >= 2 ? at : null;
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.0005);
const money = (n: number) => String(Math.round(n * 100) / 100);

/** The first summary table in the file, its lines' and its columns' arithmetic; null when the file has no such table. */
export function readClaimSummary(rows: string[][]): ClaimSummary | null {
  for (let start = 0; start < rows.length; start++) {
    const head = (rows[start] ?? []).map(cell => (cell ?? "").trim());
    if (head.some(cell => /[0-9٠-٩]{2,}/.test(cell))) continue;
    const at = headingColumns(head);
    if (!at) continue;
    const moneyColumns = Object.values(at) as number[];
    const labelAt = head.findIndex((cell, i) => cell !== "" && !moneyColumns.includes(i));
    const lines: SummaryLine[] = [];
    let total: ClaimSummary["total"] = null;
    for (const raw of rows.slice(start + 1)) {
      const cells = raw.map(cell => (cell ?? "").trim());
      if (!cells.some(Boolean)) { if (lines.length) break; continue; }
      const label = (labelAt >= 0 ? cells[labelAt] : cells.find(cell => cell && moneyOf(cell) === null)) ?? "";
      const value = (column: Column) => (at[column] === undefined ? null : moneyOf(cells[at[column]!]));
      const written = (column: Column) => at[column] !== undefined && Boolean(cells[at[column]!]);
      const figures = { previous: value("previous"), thisPeriod: value("thisPeriod"), toDate: value("toDate") };
      if (label && isTotal(label)) { total = { label, ...figures }; break; }
      // a row with no money in any column is a sub-heading, not a line
      if (!(["previous", "thisPeriod", "toDate"] as Column[]).some(written)) continue;
      const review: SummaryLine["review"] = [];
      if ((["previous", "thisPeriod", "toDate"] as Column[]).some(column => written(column) && figures[column] === null)) review.push("LINE_UNREADABLE");
      if (figures.previous !== null && figures.thisPeriod !== null && figures.toDate !== null && !near(figures.toDate - figures.previous, figures.thisPeriod)) review.push("LINE_PERIOD");
      lines.push({ label, ...figures, review });
    }
    if (!lines.length) continue;
    const checks: DocumentCheck[] = [];
    const unchecked: UncheckedCheck[] = [];
    const complete = at.previous !== undefined && at.thisPeriod !== undefined && at.toDate !== undefined;
    // each line: to date − previous = this period
    for (const line of lines) {
      if (line.previous === null || line.thisPeriod === null || line.toDate === null) continue;
      if (line.review.includes("LINE_PERIOD")) checks.push({ code: "CLAIM_LINE_PERIOD", ok: false, item: line.label, detail: `${line.label}: ${money(line.toDate)} − ${money(line.previous)} = ${money(line.toDate - line.previous)} / ${money(line.thisPeriod)}`, fields: ["thisPeriod"], computed: line.toDate - line.previous, stated: line.thisPeriod });
    }
    if (complete && lines.every(line => line.previous !== null && line.thisPeriod !== null && line.toDate !== null) && !lines.some(line => line.review.includes("LINE_PERIOD")))
      checks.push({ code: "CLAIM_LINES_PERIOD", ok: true, detail: `${lines.length}`, fields: [] });
    if (lines.some(line => line.review.includes("LINE_UNREADABLE")) || !complete) unchecked.push({ code: "CLAIM_LINES_PERIOD", reason: "MISSING_FIELDS", missing: [], fields: [] });
    // each column against its total row
    if (total) for (const column of ["previous", "thisPeriod", "toDate"] as Column[]) {
      const stated = total[column];
      if (at[column] === undefined) continue;
      const values = lines.map(line => line[column]);
      if (stated === null || values.some(v => v === null)) { unchecked.push({ code: `CLAIM_COLUMN_${column.toUpperCase()}`, reason: "MISSING_FIELDS", missing: [], fields: [] }); continue; }
      const sum = values.reduce((a, b) => a! + b!, 0)!;
      checks.push({ code: `CLAIM_COLUMN_${column === "thisPeriod" ? "THIS_PERIOD" : column === "toDate" ? "TO_DATE" : "PREVIOUS"}`, ok: near(sum, stated), detail: `${money(sum)} / ${money(stated)}`, fields: [column], computed: sum, stated });
    }
    return { lines, total, checks, unchecked };
  }
  return null;
}
