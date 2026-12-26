// What the e-invoice month screen shows, worked out from the engine's answer (server/zatcaMonth.ts monthView), kept apart from the page so it can be tested:
// one line per invoice that needs sending back, its cause in plain words, the other differences that follow from it folded under it, the riyals at
// stake, sorted largest first, with differences of a halala or two at the end. Nothing here changes a figure: every number is the engine's.
import { formatNumber } from "@/components/ds/format";
export type Finding = { level: "fault" | "question"; notice?: true; more?: string[]; code: string; files: string[]; seller?: string; invoice?: string; ar: string; says?: string; should?: string };
export type Cause = { lead: Finding; follows: Finding[] };
export type InvoiceRow = { key: string; invoice?: string; seller?: string; files: string[]; causes: Cause[]; amount: number; vat: number; rounding: boolean; withVat: boolean; message: string };

const cents = (v?: string) => (v !== undefined && /^-?\d+(\.\d+)?$/.test(v) ? Math.round(Number(v) * 100) : null);
const delta = (f: Finding) => { const a = cents(f.says), b = cents(f.should); return a === null || b === null ? null : Math.abs(a - b); };
/** money in riyals with thousands separators, two decimals, Latin digits as on the invoice */
export const sar = (n: number) => formatNumber(n / 100, 2); // halalas → "11,256.48", through the one number format (work order 19)
export const money = (v?: string) => { const c = cents(v); return c === null ? (v ?? "") : sar(c); };

// the order in which a cause is looked for: a line, a category's rate, then the totals built on them
const FIRST = ["CATEGORY_RATE", "VAT_CATEGORY_MISSING", "LINE_NET", "LINE_VAT", "LINE_WITH_VAT", "ALLOWANCE_AMOUNT", "CHARGE_AMOUNT", "LINES_SUM", "ALLOWANCES_SUM", "CHARGES_SUM", "BEFORE_VAT", "VAT_TAXABLE", "VAT_AMOUNT", "VAT_TOTAL", "VAT_TOTALS_AGREE", "TOTAL_WITH_VAT", "PAYABLE"];
const rank = (f: Finding) => { const i = FIRST.indexOf(f.code); return i < 0 ? FIRST.length : i; };
const CATEGORY = new Set(["VAT_CATEGORY_MISSING", "VAT_TAXABLE", "VAT_AMOUNT"]);
/** a difference follows from those before it when its size is one of theirs, two of theirs together, or the VAT on one of theirs (to two halalas) */
function explained(d: number, seen: number[]) {
  const near = (x: number) => Math.abs(d - x) <= 2;
  return seen.some(near) || seen.some((x, i) => seen.some((y, j) => i !== j && near(x + y))) || seen.some(x => near(Math.round(x * 0.15)));
}
export function causesOf(items: Finding[]): Cause[] {
  const sorted = [...items].sort((a, b) => rank(a) - rank(b));
  const out: Cause[] = []; const seen: number[] = [];
  for (const f of sorted) {
    const d = delta(f); const last = out[out.length - 1];
    // a category's wrong rate leaves its taxable amount and VAT without lines: those follow from it
    if (last && last.lead.code === "CATEGORY_RATE" && CATEGORY.has(f.code)) { last.follows.push(f); continue; }
    if (last && d !== null && explained(d, seen)) { last.follows.push(f); seen.push(d); continue; }
    out.push({ lead: f, follows: [] }); if (d !== null) seen.push(d);
  }
  return out;
}
/** the finding's words without the figures it carries (they are shown in their own cells) and with its rule apart */
export function words(ar: string) {
  const rule = /\s*\[([^\]]+)\]\s*$/.exec(ar)?.[1];
  const text = ar.replace(/\s*\[[^\]]+\]\s*$/, "").replace(/: المحسوب [^\s]+ والمكتوب [^\s(]+/, "");
  return { text, rule };
}
/** the cause in plain words for the folded line (the engine's full sentence and rule stay in the detail) */
const PLAIN: Record<string, (f: Finding) => string> = {
  LINE_NET: f => `${/^(السطر \d+)/.exec(f.ar)?.[1] ?? "سطر"}: صافيه محسوب خطأ`, LINE_VAT: f => `${/^(السطر \d+)/.exec(f.ar)?.[1] ?? "سطر"}: ضريبته محسوبة خطأ`,
  LINE_WITH_VAT: f => `${/^(السطر \d+)/.exec(f.ar)?.[1] ?? "سطر"}: مبلغه شامل الضريبة خطأ`,
  LINES_SUM: () => "إجمالي البنود لا يطابق مجموع أسطرها", ALLOWANCES_SUM: () => "إجمالي الخصومات لا يطابق الخصومات", CHARGES_SUM: () => "إجمالي الرسوم لا يطابق الرسوم",
  BEFORE_VAT: () => "المبلغ قبل الضريبة محسوب خطأ", VAT_TAXABLE: () => "المبلغ الخاضع للضريبة خطأ", VAT_AMOUNT: () => "الضريبة محسوبة خطأ",
  VAT_TOTAL: () => "إجمالي الضريبة لا يطابق تفصيلها", TOTAL_WITH_VAT: () => "الإجمالي شامل الضريبة محسوب خطأ", PAYABLE: () => "المبلغ المستحق محسوب خطأ",
  CATEGORY_RATE: f => (f.says && f.should ? `نسبة الضريبة مكتوبة ${Number(f.says)}% والصحيح ${Number(f.should)}%` : "نسبة الضريبة لا تناسب فئتها"),
};
export const plain = (f: Finding) => PLAIN[f.code]?.(f) ?? words(f.ar).text;
const of = (items: Finding[], code: string) => items.find(f => f.code === code);
export function invoiceRows(faults: Finding[]): InvoiceRow[] {
  const by = new Map<string, Finding[]>();
  for (const f of faults) { const k = f.files.join("، "); by.set(k, [...(by.get(k) ?? []), f]); }
  const rows = Array.from(by.entries()).map(([key, items]) => {
    const causes = causesOf(items);
    // riyals: what the buyer would pay wrongly, from the payable or the total with VAT; a rate written wrong while the money is right is 0 riyals,
    // and a percentage is never counted as riyals
    const rateOnly = causes.every(c => c.lead.code === "CATEGORY_RATE");
    const sizes = items.filter(f => f.code !== "CATEGORY_RATE" && !(rateOnly && CATEGORY.has(f.code))).map(delta).filter((d): d is number => d !== null);
    const pay = of(items, "PAYABLE") ?? of(items, "TOTAL_WITH_VAT");
    const amount = (pay && delta(pay)) ?? (sizes.length ? Math.max(...sizes) : 0);
    const vatF = of(items, "VAT_TOTAL"); const vat = (vatF && delta(vatF)) ?? 0;
    const first = items[0];
    const said = causes.map(c => { const w = plain(c.lead); return c.lead.says !== undefined && c.lead.should !== undefined ? `${w} (في الفاتورة ${money(c.lead.says)} والصحيح ${money(c.lead.should)})` : w; });
    const message = `السلام عليكم، في فاتورتكم رقم ${first.invoice ?? key}: ${said.join("؛ و")}. نرجو إرسال إشعار دائن أو مدين يصححها، أو فاتورة مصححة. وشكراً لكم.`;
    return { key, invoice: first.invoice, seller: first.seller, files: first.files, causes, amount, vat, withVat: Boolean(pay && delta(pay)), rounding: amount > 0 && amount <= 2 && sizes.every(d => d <= 2), message };
  });
  // largest first; a halala or two at the end
  return rows.sort((a, b) => Number(a.rounding) - Number(b.rounding) || b.amount - a.amount);
}
