// What the e-invoice month screen shows, worked out from the engine's answer (server/zatcaMonth.ts monthView), kept apart from the page so it can be tested:
// one line per invoice that needs sending back, its cause in plain words, the other differences that follow from it folded under it, the riyals at
// stake, sorted largest first, with differences of a halala or two at the end. Nothing here changes a figure: every number is the engine's.
import { formatNumber } from "@/components/ds/format";
export type Finding = { level: "fault" | "question"; notice?: true; more?: string[]; code: string; files: string[]; seller?: string; invoice?: string; ar: string; says?: string; should?: string; currency?: string;
  /** on a rate off its category's: the VAT at the category's rate minus what the invoice states, in its currency (server/zatcaMonthCore.ts) */
  atRate?: { rate: string; vatChange: string } };
export type Cause = { lead: Finding; follows: Finding[] };
export type InvoiceRow = { key: string; invoice?: string; seller?: string; files: string[]; causes: Cause[]; amount: number; vat: number; rounding: boolean; withVat: boolean; message: string;
  /** false when a difference can't be put in riyals here (one number with two amounts, a VAT total in SAR that can't be checked): the row then never says
   *  «المبلغ صحيح» (critic 2026-12-26) */
  amountKnown: boolean;
  /** an invoice in another currency whose difference is known only in that currency: shown with its code, never as riyals (coordinator 2026-12-26) */
  foreign?: { amount: number; currency: string };
  /** a rate in question (off its category's, a category code unknown, an exemption reason on a standard rate): the row never says «المبلغ صحيح»,
   *  and where the VAT at the category's rate can be worked out it is shown beside it as a comparison, never as a verdict, since some supplies really
   *  are zero-rated (quality and coordinator, 2026-12-26). change is in halalas, in currency when the invoice is not in riyals. */
  rateOpen: boolean; rateCheck?: { rate: string; change: number; currency?: string } };
/** The same invoice uploaded more than once: one copy to keep and nothing to ask the supplier (critic 2026-12-26). */
export type Duplicate = { invoice?: string; seller?: string; files: string[] };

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
/** the amounts written after the finding's colon («رقم فاتورة واحد بأرقام مختلفة: 12019.57 / 22137.81») */
const amountsIn = (ar: string) => (ar.split(": ").slice(1).join(": ").match(/-?\d+(?:\.\d+)?/g) ?? []).map(v => money(v));
/** the cause in plain words for the folded line (the engine's full sentence and rule stay in the detail) */
const PLAIN: Record<string, (f: Finding) => string> = {
  LINE_NET: f => `${/^(السطر \d+)/.exec(f.ar)?.[1] ?? "سطر"}: صافيه محسوب خطأ`, LINE_VAT: f => `${/^(السطر \d+)/.exec(f.ar)?.[1] ?? "سطر"}: ضريبته محسوبة خطأ`,
  LINE_WITH_VAT: f => `${/^(السطر \d+)/.exec(f.ar)?.[1] ?? "سطر"}: مبلغه شامل الضريبة خطأ`,
  LINES_SUM: () => "إجمالي البنود لا يطابق مجموع أسطرها", ALLOWANCES_SUM: () => "إجمالي الخصومات لا يطابق الخصومات", CHARGES_SUM: () => "إجمالي الرسوم لا يطابق الرسوم",
  BEFORE_VAT: () => "المبلغ قبل الضريبة محسوب خطأ", VAT_TAXABLE: () => "المبلغ الخاضع للضريبة خطأ", VAT_AMOUNT: () => "الضريبة محسوبة خطأ",
  VAT_TOTAL: () => "إجمالي الضريبة لا يطابق تفصيلها", TOTAL_WITH_VAT: () => "الإجمالي شامل الضريبة محسوب خطأ", PAYABLE: () => "المبلغ المستحق محسوب خطأ",
  CATEGORY_RATE: f => (f.says && f.should ? `نسبة الضريبة مكتوبة ${Number(f.says)}%، وفئتها تكون بنسبة ${Number(f.should)}%` : "نسبة الضريبة لا تناسب فئتها"),
  SAME_NUMBER_DIFFERENT: f => { const n = amountsIn(f.ar); return `رقم واحد على فاتورتين بمبلغين مختلفين${n.length > 1 ? `: ${n.join(" و")}` : ""}`; },
  VAT_TOTALS_SAME: () => "ضريبتها بالريال مكتوبة بالرقم نفسه الذي بعملة الفاتورة",
  PAYMENT_MEANS: f => { const code = f.says ?? /:\s*([^\s\[]+)\s*(?:\[|$)/.exec(f.ar)?.[1]; return `رمز طريقة الدفع${code ? ` (${code})` : ""} ليس من رموز الهيئة`; },
};
export const plain = (f: Finding) => PLAIN[f.code]?.(f) ?? words(f.ar).text;
const of = (items: Finding[], code: string) => items.find(f => f.code === code);
/** Faults that say nothing about the money: a field, a code, a form or a rate written wrong while every total adds up. Any other fault with no figures
 *  of its own leaves the amount open, so its row says «المبلغ غير مؤكد», never «المبلغ صحيح». */
const NOT_MONEY = new Set(["CATEGORY_RATE", "CATEGORY_CODE", "S_WITH_REASON", "EXEMPTION_CODE", "O_WITH_OTHER_ALLOWANCE", "SELLER_VAT_FORM", "BUYER_VAT_FORM",
  "SELLER_ID", "BUYER_ID", "PROFILE", "UUID_FORM", "ISSUE_DATE_FUTURE", "TIME_FORM", "EXPORT_SELF_BILLED", "SIMPLIFIED_FLAGS", "ICV_FORM", "PIH_FORM", "PIH_LENGTH",
  "MIME_CODE", "ADDRESS_FORM", "COUNTRY_CODE", "DATE_FORM", "PAYMENT_MEANS", "PERCENT_FORM", "INDICATOR_FORM", "CHARGE_CODE", "PREPAY_TYPE", "ITEM_NAME",
  "CONTACT_FORM", "QR_READ", "QR_SELLER_VAT", "SELLER_IS_BUYER", "RATE_FIVE",
  // a category with no line in the breakdown, alone: had it carried VAT, the VAT totals would differ and the row would have riyals
  "VAT_CATEGORY_MISSING"]);
/** a missing field that carries money (a VAT total, the tax currency or its rate) leaves the amount open too */
// a missing field the money hangs on: a total, an allowance's or charge's amount or category, a breakdown's figures or rate, a line's VAT, the
// prepayment's details (BR-KSA-73/75: the prepaid amount deducted can't be checked without them; quality 2026-12-26), the tax currency and its rate
const MONEY_RULES = /\[(BR-53|BR-KSA-68|BR-KSA-87|BR-1[2-5]|BR-CO-1[3-6]|BR-3[12]|BR-3[67]|BR-4[1-8]|BR-KSA-5[23]|BR-KSA-7[35]|BR-KSA-EN16931-0[45])\]/;
/** a rate in question: the money then depends on which rate the supply is under */
const RATE_CODES = new Set(["CATEGORY_RATE", "S_WITH_REASON", "CATEGORY_CODE"]);
const moneyOpen = (f: Finding) => delta(f) === null && (f.code === "MISSING_FIELD" ? MONEY_RULES.test(f.ar) : !NOT_MONEY.has(f.code));
export const isDuplicate = (f: Finding) => f.code === "DUPLICATE";
/** Findings the free page leaves out: a jump in a supplier's invoice counter (ICV). The counter numbers every invoice the supplier's device issues, to
 *  every customer, so a buyer's month almost always has gaps in it and can learn nothing from them; ZATCA checks the chain itself. Shown, it took
 *  every invoice of that supplier out of the clean count (critic, 2026-12-26: six sound invoices from two suppliers read «0 لم نجد فيها خطأ»). */
export const LEFT_OUT = new Set(["COUNTER_GAP"]);
export type FileState = "back" | "rounding" | "ask" | "copy" | "fine";
/** Each checked invoice in exactly one group, by its own state: an extra copy of a file uploaded twice, sent back (a row of its own), off by a
 *  halala or two of rounding (sent back too, in its own folded list, as the offer page's scene counts it), a question about it alone, or fine. The groups add up to the invoices checked (coordinator 2026-12-26). */
export function monthGroups(view: { counts: { exact: number }; faults: Finding[]; questions: Finding[] }) {
  const twins = duplicatesOf(view.faults);
  const extra = new Set(twins.flatMap(d => d.files.slice(1)));
  // a file's own findings only: an extra copy repeats the first copy's, so it adds no row or question of its own
  const own = (f: Finding) => !isDuplicate(f) && !f.files.every(n => extra.has(n));
  const rows = invoiceRows(view.faults.filter(own));
  const shown = view.questions.filter(f => !LEFT_OUT.has(f.code) && own(f));
  const state = new Map<string, FileState>();
  for (const n of Array.from(extra)) state.set(n, "copy");
  for (const r of rows) if (!r.rounding) for (const n of r.files) if (!state.has(n)) state.set(n, "back");
  for (const r of rows) if (r.rounding) for (const n of r.files) if (!state.has(n)) state.set(n, "rounding");
  // a question about an invoice already sent back goes with its row; the others are the questions for you
  const rowAsks = new Map<string, Finding[]>(); const questions: Finding[] = [];
  for (const q of shown) {
    const row = q.files.every(n => ["back", "rounding", "copy"].includes(state.get(n) ?? "")) ? rows.find(r => q.files.some(n => r.files.includes(n))) : undefined;
    if (row) rowAsks.set(row.key, [...(rowAsks.get(row.key) ?? []), q]); else questions.push(q);
  }
  for (const q of questions) for (const n of q.files) if (!state.has(n)) state.set(n, "ask");
  const count = (s: FileState) => Array.from(state.values()).filter(x => x === s).length;
  const fine = view.counts.exact - state.size;
  return { rows, rowAsks, twins, questions, state, fine, back: count("back"), rounding: count("rounding"), ask: count("ask"), copies: count("copy") };
}
/** each invoice uploaded more than once, with its files */
export function duplicatesOf(faults: Finding[]): Duplicate[] {
  return faults.filter(isDuplicate).map(f => ({ invoice: f.invoice, seller: f.seller, files: f.files }));
}
export function invoiceRows(faults: Finding[]): InvoiceRow[] {
  const by = new Map<string, Finding[]>();
  for (const f of faults) { if (isDuplicate(f)) continue; const k = f.files.join("، "); by.set(k, [...(by.get(k) ?? []), f]); }
  const rows = Array.from(by.entries()).map(([key, items]) => {
    const causes = causesOf(items);
    // riyals: what the buyer would pay wrongly, from the payable or the total with VAT; a rate written wrong while the money is right is 0 riyals,
    // and a percentage is never counted as riyals
    const rateOnly = causes.every(c => c.lead.code === "CATEGORY_RATE");
    // riyals only from figures in SAR; an invoice's figures in another currency give its difference in that currency (coordinator 2026-12-26)
    const counted = items.filter(f => f.code !== "CATEGORY_RATE" && !(rateOnly && CATEGORY.has(f.code)));
    const inSar = counted.filter(f => !f.currency), inOther = counted.filter(f => f.currency);
    const sizes = inSar.map(delta).filter((d): d is number => d !== null);
    const pay = [of(inSar, "PAYABLE"), of(inSar, "TOTAL_WITH_VAT")].find(Boolean);
    const amount = (pay && delta(pay)) ?? (sizes.length ? Math.max(...sizes) : 0);
    const vatF = of(inSar, "VAT_TOTAL"); const vat = (vatF && delta(vatF)) ?? 0;
    const otherSizes = inOther.map(delta).filter((d): d is number => d !== null);
    const otherPay = [of(inOther, "PAYABLE"), of(inOther, "TOTAL_WITH_VAT")].find(Boolean);
    const foreignAmount = (otherPay && delta(otherPay)) ?? (otherSizes.length ? Math.max(...otherSizes) : 0);
    const foreign = !amount && foreignAmount ? { amount: foreignAmount, currency: inOther[0].currency! } : undefined;
    const first = items[0];
    const unit = (f: Finding) => (f.currency && !NOT_MONEY.has(f.code) ? ` ${f.currency}` : "");
    const said = causes.map(c => { const w = plain(c.lead); return !RATE_CODES.has(c.lead.code) && c.lead.says !== undefined && c.lead.should !== undefined ? `${w} (في الفاتورة ${money(c.lead.says)}${unit(c.lead)} والصحيح ${money(c.lead.should)}${unit(c.lead)})` : w; });
    const twice = of(items, "SAME_NUMBER_DIFFERENT"); const shown = twice ? amountsIn(twice.ar) : [];
    // one number on two invoices with other figures: which one stands is the supplier's to say, before anything is paid
    const rateOpen = items.some(f => RATE_CODES.has(f.code));
    const atF = items.find(f => f.atRate);
    const rateCheck = atF?.atRate ? { rate: atF.atRate.rate, change: Math.round(Number(atF.atRate.vatChange) * 100), ...(atF.currency ? { currency: atF.currency } : {}) } : undefined;
    const fx = (n: number) => `${sar(Math.abs(n))} ${rateCheck?.currency ?? "ريال"}`;
    // a rate in question alone: which rate the supply is under is the supplier's to say; the comparison at the category's rate goes with it
    const rateAsk = rateOpen && causes.every(c => RATE_CODES.has(c.lead.code))
      ? `السلام عليكم، في فاتورتكم رقم ${first.invoice ?? key}: ${said.join("؛ و")}. نرجو تأكيد نوع التوريد ونسبته${rateCheck && rateCheck.change !== 0 ? `: إن كان بنسبة ${rateCheck.rate}% فنرجو إشعاراً ${rateCheck.change > 0 ? "مديناً" : "دائناً"} بفرق الضريبة (${fx(rateCheck.change)})، وإن كانت النسبة المكتوبة هي نسبته فنرجو فاتورة مصححة بفئة الضريبة المناسبة` : "، وفاتورة مصححة بفئة الضريبة ونسبتها المناسبتين"}. وشكراً لكم.`
      : null;
    // a payment means code alone, wrong or missing: the money stands, so the ask is a corrected invoice with the code of how it is really paid
    // (UNTDID 4461's own meanings of the codes most used here; ZATCA takes a subset of that list)
    const meansAsk = causes.every(c => c.lead.code === "PAYMENT_MEANS" || (c.lead.code === "MISSING_FIELD" && /\[BR-49\]/.test(c.lead.ar)))
      ? `السلام عليكم، في فاتورتكم رقم ${first.invoice ?? key}: ${said.join("؛ و")}. نرجو إرسال فاتورة مصححة برمز طريقة الدفع الفعلية، مثل 10 للدفع نقداً، أو 30 للتحويل، أو 42 للدفع إلى حساب بنكي، أو 48 للبطاقة البنكية. المبلغ لا يتغير. وشكراً لكم.`
      : null;
    const message = rateAsk ?? meansAsk ?? (twice && causes.length === 1
      ? `السلام عليكم، وصلتنا منكم فاتورتان برقم ${first.invoice ?? key} بمبلغين مختلفين${shown.length > 1 ? ` (${shown.map(v => `${v}${twice!.currency ? ` ${twice!.currency}` : ""}`).join(" و")})` : ""}. نرجو تأكيد الصحيحة منهما، وإلغاء الأخرى بإشعار دائن. وشكراً لكم.`
      : `السلام عليكم، في فاتورتكم رقم ${first.invoice ?? key}: ${said.join("؛ و")}. نرجو إرسال إشعار دائن أو مدين يصححها، أو فاتورة مصححة. وشكراً لكم.`);
    // a category whose rate alone is written wrong leaves its taxable amount and VAT without lines: those follow from the rate, as for the riyals above
    // riyals known only from SAR figures: an invoice in another currency with no SAR difference has its own currency's figure, or none
    const amountKnown = amount > 0 || (!foreign && !rateOpen && !inOther.some(f => delta(f) !== null) && !items.filter(f => !(rateOnly && CATEGORY.has(f.code))).some(moneyOpen));
    const shownAmount = amount || foreign?.amount || 0; const shownSizes = amount ? sizes : otherSizes;
    return { key, invoice: first.invoice, seller: first.seller, files: first.files, causes, amount, vat, withVat: Boolean(amount ? pay && delta(pay) : otherPay && delta(otherPay)), rounding: shownAmount > 0 && shownAmount <= 2 && shownSizes.every(d => d <= 2), message, amountKnown, rateOpen, ...(rateCheck ? { rateCheck } : {}), ...(foreign ? { foreign } : {}) };
  });
  // largest first; a halala or two at the end
  return rows.sort((a, b) => Number(a.rounding) - Number(b.rounding) || b.amount - a.amount || (b.foreign?.amount ?? 0) - (a.foreign?.amount ?? 0));
}
