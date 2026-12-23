// An invoice's item lines: each line's quantity × unit price against its amount, and the lines against the amount before VAT. After the open quality set
// of 2026-12-23 (a pump line of 5 × 300 written as 1,800, which the tool passed because the summary below it added up). Figures are read strictly
// (shared/moneyText.ts); a line whose figures we cannot read is said so, never guessed. Nothing is stored.
import { normalizeName } from "../shared/manpowerSheet";
import { moneyOf } from "../shared/moneyText";
import type { DocumentCheck, UncheckedCheck } from "../shared/documentChecks";

type Column = "item" | "qty" | "price" | "amount";
export type InvoiceLine = { item: string; qty: number | null; price: number | null; amount: number | null; review: Array<"LINE_AMOUNT" | "LINE_UNREADABLE"> };

const key = (text: string) => normalizeName(text);
const loose = (text: string) => key(text).split(" ").map(word => Array.from(word).sort().join("")).join(" ");
const HEADINGS: Array<[Column, string[]]> = [
  ["price", ["unit price", "price", "rate", "unit rate", "سعر الوحدة", "السعر", "سعر الوحده", "الفئة"]],
  ["qty", ["qty", "quantity", "الكمية", "الكميه", "العدد"]],
  ["amount", ["amount", "line total", "total", "value", "المبلغ", "القيمة", "الإجمالي", "المجموع"]],
  ["item", ["item", "description", "items", "البند", "الوصف", "البيان", "الصنف"]],
];
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.0005);
const money = (n: number) => String(Math.round(n * 100) / 100);
const words = (text: string) => key(text).split(" ").filter(w => !["sar", "sr", "ريال"].includes(w)).join(" ");

function columnsOf(row: string[]): Partial<Record<Column, number>> | null {
  const at: Partial<Record<Column, number>> = {};
  const taken = new Set<number>();
  for (const [column, names] of HEADINGS) {
    const keys = names.map(key); const looseKeys = names.map(loose);
    const index = row.findIndex((cell, i) => !taken.has(i) && cell.trim() !== "" && (keys.includes(words(cell)) || looseKeys.includes(loose(words(cell)))));
    if (index >= 0) { at[column] = index; taken.add(index); }
  }
  return at.qty !== undefined && at.price !== undefined && at.amount !== undefined ? at : null;
}

/**
 * The item table and its checks. `stop(label)` says a row is the invoice's own summary (amount before VAT, VAT, total), where the lines end.
 * `subtotal` is the invoice's amount before VAT as read, to check the lines against.
 */
export function readInvoiceLines(rows: string[][], stop: (label: string) => boolean, subtotal: number | null) {
  for (let start = 0; start < rows.length; start++) {
    const head = (rows[start] ?? []).map(cell => (cell ?? "").trim());
    if (head.some(cell => /[0-9٠-٩]/.test(cell))) continue;
    const at = columnsOf(head);
    if (!at) continue;
    const lines: InvoiceLine[] = [];
    for (const raw of rows.slice(start + 1)) {
      const cells = raw.map(cell => (cell ?? "").trim());
      if (!cells.some(Boolean)) { if (lines.length) break; continue; }
      const label = (at.item !== undefined ? cells[at.item] : cells.find(Boolean)) ?? "";
      if (cells.some(cell => cell && stop(cell))) break;
      const qty = moneyOf(cells[at.qty!]); const price = moneyOf(cells[at.price!]); const amount = moneyOf(cells[at.amount!]);
      const written = [at.qty!, at.price!, at.amount!].filter(i => cells[i]);
      if (!written.length) continue;
      const review: InvoiceLine["review"] = [];
      if ((cells[at.qty!] && qty === null) || (cells[at.price!] && price === null) || (cells[at.amount!] && amount === null)) review.push("LINE_UNREADABLE");
      if (qty !== null && price !== null && amount !== null && !near(qty * price, amount)) review.push("LINE_AMOUNT");
      lines.push({ item: label, qty, price, amount, review });
    }
    const checks: DocumentCheck[] = [];
    const unchecked: UncheckedCheck[] = [];
    for (const line of lines) if (line.review.includes("LINE_AMOUNT")) checks.push({ code: "LINE_AMOUNT", ok: false, item: line.item, detail: `${line.item}: ${money(line.qty!)} × ${money(line.price!)} = ${money(line.qty! * line.price!)} / ${money(line.amount!)}`, fields: [], computed: line.qty! * line.price!, stated: line.amount! });
    if (lines.some(line => line.review.includes("LINE_UNREADABLE") || line.qty === null || line.price === null || line.amount === null)) unchecked.push({ code: "LINE_AMOUNT", reason: "MISSING_FIELDS", missing: [], fields: [] });
    else if (lines.length && !lines.some(line => line.review.includes("LINE_AMOUNT"))) checks.push({ code: "LINE_AMOUNT", ok: true, detail: `${lines.length}`, fields: [] });
    // the lines against the amount before VAT, once every line's amount was read
    if (lines.length && subtotal !== null && lines.every(line => line.amount !== null)) {
      const sum = lines.reduce((a, line) => a + line.amount!, 0);
      checks.push({ code: "INVOICE_LINES", ok: near(sum, subtotal), detail: `${money(sum)} / ${money(subtotal)}`, fields: ["subtotal"], computed: sum, stated: subtotal });
    }
    return { lines, checks, unchecked };
  }
  return { lines: [] as InvoiceLine[], checks: [] as DocumentCheck[], unchecked: [] as UncheckedCheck[] };
}
