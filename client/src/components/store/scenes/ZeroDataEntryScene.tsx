import { formatAmount } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { ZERO_DATA_ENTRY_SCENE as S } from "@shared/storeScenes/zeroDataEntry";
import React, { useEffect, useRef, useState } from "react";
import "./scenes.css";
import "./zero-data-entry.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// product at work. Zero Data Entry: a tax invoice as the reader saw it, each value tagged with the cell it lands in, and beside it the Excel file the
// product's own export writes for that invoice (its «Fields» sheet, columns B to E), then the three checks with their rule written out and the verdict
// with the money it is off by. Three made-up invoices behind three chips: one right, one whose stated total is 20 riyals over, one whose VAT is 10% and
// whose VAT number is a digit short. Every field, cell and figure is the product's own (scripts/store-scenes/zero-data-entry.mjs). Drawn at build time on
// the second invoice (the store's 1,200 + 180 / 1,400 example), so nothing moves when the page starts; its values drop into their cells once when the
// scene comes into view, unless the person asked for less motion, and each chip lands the next invoice's values the same way.
// What the product does not do is never shown: it reads the header fields of one file (no item lines, no comparing invoices), and the file downloads
// only after subscribing, which the sheet says.
type Invoice = (typeof S.invoices)[number];
const COLUMNS = ["B", "C", "D", "E"] as const;
// one file's reading and export, the shape both languages share
type Line = { key: string; label: string; value: string; number: number | null; confidence: string; level: string; r: number };
type View = { file: string; title: string; workbook: string; tabs: readonly string[]; head: Record<(typeof COLUMNS)[number], string>; lines: readonly Line[] };
const START = S.invoices.findIndex(invoice => invoice.id === "total");

const TEXT = {
  ar: {
    reader: "موظف المستندات يقرأ الفاتورة", sample: "Zero Data Entry · فواتير مثال", types: "Word · PDF",
    title: "فاتورة مثال كما قرأها: خاناتها في Excel وحسابها مراجَع",
    pick: "اختر فاتورة", invoice: (n: number) => `فاتورة ${n}`, pickAria: (n: number, seller: string) => `اعرض الفاتورة ${n} من ${seller}`,
    seenClean: "سليمة", seenFlag: "فيها خطأ",
    tally: (invoices: number, cells: number) => `${invoices === 1 ? "فاتورة واحدة" : invoices === 2 ? "فاتورتان" : `${invoices} فواتير`}: ${cells} ${cells <= 10 ? "خانات" : "خانة"} قُرئت ولم تكتب منها حرفاً`,
    paper: "الفاتورة كما قرأها", legend: "بجانب كل قيمة عنوان خانتها في الملف",
    book: "ملف Excel الذي يكتبه لها", locked: "يُنزَّل بعد الاشتراك", sheet: (name: string) => `ورقة ${name} من الملف`, cellAria: (ref: string, level: string) => `خانة ${ref}، ${level}`,
    level: { high: "ثقة عالية", medium: "للمراجعة", low: "للمراجعة" } as Record<string, string>,
    checks: "الفحوص الثلاثة، والقاعدة مكتوبة", vat15: "الضريبة = 15% من المبلغ", total: "المبلغ + الضريبة = الإجمالي", vatNumber: "الرقم الضريبي: 15 خانة تبدأ وتنتهي بـ3",
    digits: (n: number) => `${n} ${n <= 10 ? "خانات" : "خانة"}`, pass: "مطابق", miss: "لا يطابق",
    clean: "فاتورة سليمة: تُنقل كما هي", cleanWhy: (n: number) => `الخانات ${n === 7 ? "السبع" : n} بثقة عالية، والفحوص الثلاثة مطابقة.`,
    totalGap: (m: string, over: boolean) => `الإجمالي المكتوب ${over ? "يزيد" : "ينقص"} ${m} عن المبلغ مع ضريبته`,
    vatGap: (m: string, over: boolean) => `الضريبة المكتوبة ${over ? "أكثر" : "أقل"} ${m} من 15% من المبلغ`,
    badNumber: (n: number) => `والرقم الضريبي ${n} ${n <= 10 ? "خانات" : "خانة"} لا 15.`,
    flagged: (n: number) => `${n === 1 ? "خانة واحدة معلَّمة" : n === 2 ? "خانتان معلَّمتان" : `${n} خانات معلَّمة`} للمراجعة في الملف.`,
    note: "فواتير مختلَقة قرأها قارئ Zero Data Entry نفسه، والجدول هو ملف التصدير نفسه. يقرأ ترويسة الفاتورة ومجاميعها، لا أسطر البنود.",
  },
  en: {
    reader: "Zero Data Entry reads the invoice", sample: "Zero Data Entry · sample invoices", types: "Word · PDF",
    title: "A sample invoice as it was read: its fields in Excel, its sums checked",
    pick: "Choose an invoice", invoice: (n: number) => `Invoice ${n}`, pickAria: (n: number, seller: string) => `Show invoice ${n} from ${seller}`,
    seenClean: "right", seenFlag: "has an error",
    tally: (invoices: number, cells: number) => `${invoices} ${invoices === 1 ? "invoice" : "invoices"}: ${cells} fields read, not one character typed by you`,
    paper: "The invoice as it was read", legend: "Beside each value, the cell it lands in",
    book: "The Excel file it writes for it", locked: "Downloads after subscribing", sheet: (name: string) => `Sheet ${name} of the file`, cellAria: (ref: string, level: string) => `cell ${ref}, ${level}`,
    level: { high: "high confidence", medium: "to review", low: "to review" } as Record<string, string>,
    checks: "The three checks, rule written out", vat15: "VAT = 15% of the amount", total: "Amount + VAT = total", vatNumber: "VAT number: 15 digits, starting and ending in 3",
    digits: (n: number) => `${n} digits`, pass: "matches", miss: "does not match",
    clean: "A clean invoice: it goes in as it is", cleanWhy: (n: number) => `All ${n} fields read with high confidence, and the three checks match.`,
    totalGap: (m: string, over: boolean) => `The stated total is ${m} ${over ? "over" : "short of"} the amount plus its VAT`,
    vatGap: (m: string, over: boolean) => `The stated VAT is ${m} ${over ? "over" : "short of"} 15% of the amount`,
    badNumber: (n: number) => `And the VAT number has ${n} digits, not 15.`,
    flagged: (n: number) => `${n} ${n === 1 ? "field" : "fields"} marked for review in the file.`,
    note: "Made-up invoices read by Zero Data Entry's own reader; the sheet is its own export file. It reads the invoice's header and totals, not its item lines.",
  },
  ur: {
    reader: "Zero Data Entry انوائس پڑھتا ہے", sample: "Zero Data Entry · مثالی انوائسز", types: "Word یا PDF فائل",
    title: "مثالی انوائس جیسی پڑھی گئی: اس کے خانے Excel میں اور حساب جانچا ہوا",
    pick: "انوائس چنیں", invoice: (n: number) => `انوائس ${n}`, pickAria: (n: number, seller: string) => `${seller} کی انوائس ${n} دکھائیں`,
    seenClean: "درست", seenFlag: "غلطی ہے",
    tally: (invoices: number, cells: number) => `${invoices} انوائس: ${cells} خانے پڑھے گئے، آپ نے ایک حرف بھی نہیں لکھا`,
    paper: "انوائس جیسی پڑھی گئی", legend: "ہر قدر کے ساتھ فائل میں اس کے خانے کا پتہ",
    book: "اس کے لیے لکھی گئی Excel فائل", locked: "سبسکرپشن کے بعد ڈاؤن لوڈ", sheet: (name: string) => `فائل کی شیٹ ${name}`, cellAria: (ref: string, level: string) => `خانہ ${ref}، ${level}`,
    level: { high: "زیادہ اعتماد", medium: "جانچ کے لیے", low: "جانچ کے لیے" } as Record<string, string>,
    checks: "تین جانچیں، قاعدہ لکھا ہوا", vat15: "ٹیکس = رقم کا 15%", total: "رقم + ٹیکس = کل", vatNumber: "ٹیکس نمبر: 15 ہندسے، شروع اور آخر میں 3",
    digits: (n: number) => `${n} ہندسے`, pass: "مطابق", miss: "مطابق نہیں",
    clean: "درست انوائس: جیسی ہے ویسی درج", cleanWhy: (n: number) => `تمام ${n} خانے زیادہ اعتماد سے پڑھے گئے، اور تینوں جانچیں مطابق ہیں۔`,
    totalGap: (m: string, over: boolean) => `لکھا ہوا کل، رقم اور ٹیکس سے ${m} ${over ? "زیادہ" : "کم"} ہے`,
    vatGap: (m: string, over: boolean) => `لکھا ہوا ٹیکس رقم کے 15% سے ${m} ${over ? "زیادہ" : "کم"} ہے`,
    badNumber: (n: number) => `اور ٹیکس نمبر ${n} ہندسوں کا ہے، 15 کا نہیں۔`,
    flagged: (n: number) => `فائل میں ${n} خانے جانچ کے لیے نشان زد۔`,
    note: "فرضی انوائسز جنہیں Zero Data Entry کے اپنے ریڈر نے پڑھا؛ جدول اس کی اپنی ایکسپورٹ فائل ہے۔ یہ انوائس کا ہیڈر اور مجموعے پڑھتا ہے، آئٹم لائنیں نہیں۔",
  },
};

const sheetOf = (invoice: Invoice, lang: "ar" | "en"): View => invoice[lang];

export function ZeroDataEntryScene() {
  const { language } = useLanguage();
  // the reader's English file for English and Urdu (the product writes Urdu readers the English workbook), its Arabic file for Arabic
  const lang = language === "ar" ? "ar" : "en";
  const t = pickLanguage(language, TEXT);
  const money = (value: number) => formatMoney(value, "SAR", language, Number.isInteger(value) ? 0 : 2);
  const [index, setIndex] = useState(START);
  const [seen, setSeen] = useState<boolean[]>(() => S.invoices.map((_, i) => i === START));
  const [play, setPlay] = useState(false);
  const touched = useRef(false);
  const ref = useRef<HTMLElement>(null);
  const invoice = S.invoices[index];
  const view = sheetOf(invoice, lang);
  const c = invoice.checks;
  const clean = c.vat15.ok && c.total.ok && c.vatNumber.ok;
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const seenOnce = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seenOnce.disconnect();
      if (!touched.current) setPlay(true);
    }, { threshold: 0.6 });
    seenOnce.observe(node);
    return () => seenOnce.disconnect();
  }, []);
  const choose = (next: number) => {
    touched.current = true;
    setIndex(next);
    setSeen(before => before.map((was, i) => was || i === next));
    setPlay(true);
  };
  const opened = seen.filter(Boolean).length;
  const isClean = (one: Invoice) => one.checks.vat15.ok && one.checks.total.ok && one.checks.vatNumber.ok;
  const formula = (text: string, ok: boolean, stated: number) => <span dir="ltr">{text}{ok ? null : <b> ≠ {formatAmount(stated)}</b>}</span>;
  const headline = clean ? t.clean
    : !c.total.ok ? t.totalGap(money(Math.abs(c.total.gap)), c.total.gap > 0)
    : !c.vat15.ok ? t.vatGap(money(Math.abs(c.vat15.gap)), c.vat15.gap > 0)
    : t.flagged(invoice.needsReview);
  const why = clean ? t.cleanWhy(S.fieldsPerInvoice)
    : [!c.total.ok && !c.vat15.ok ? t.vatGap(money(Math.abs(c.vat15.gap)), c.vat15.gap > 0) : "", c.vatNumber.ok ? "" : t.badNumber(c.vatNumber.digits), t.flagged(invoice.needsReview)].filter(Boolean).join(" ");
  const dir = lang === "ar" ? "rtl" : "ltr";
  return (
    <figure ref={ref} className="zd-scene" data-scene="zero-data-entry" data-state={clean ? "clean" : "flag"} data-play={play ? "" : undefined} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{t.reader}</b><span>{t.sample}</span></div>
        <span className="sc-chip">{t.types}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="zd-stage" key={invoice.id}>
        <section className="zd-paper" dir={dir} aria-label={t.paper}>
          <small className="zd-file"><bdi dir="ltr">{view.file}</bdi></small>
          <b className="zd-doc">{view.title}</b>
          <dl>
            {view.lines.map((line, i) => (
              <div key={line.key} data-level={line.level} style={{ "--i": i } as React.CSSProperties}>
                <dt>{line.label}</dt>
                <dd><span dir="auto">{line.value}</span><i className="zd-ref" role="img" aria-label={t.cellAria(`C${line.r}`, t.level[line.level])}>C{line.r}</i></dd>
              </div>
            ))}
          </dl>
          <p className="zd-legend">{t.legend}</p>
        </section>
        <section className="zd-book" aria-label={t.book}>
          <div className="zd-bar"><i aria-hidden="true" /><span><bdi dir="ltr">{view.workbook}</bdi></span><small>{t.locked}</small></div>
          <table dir={dir} aria-label={t.sheet(view.tabs[0])}>
            <thead>
              <tr><th aria-hidden="true" />{COLUMNS.map(col => <th key={col} scope="col" aria-hidden="true">{col}</th>)}</tr>
              <tr className="zd-h"><th scope="row">1</th>{COLUMNS.map(col => <td key={col}>{view.head[col]}</td>)}</tr>
            </thead>
            <tbody>
              {view.lines.map((line, i) => (
                <tr key={line.key} data-level={line.level} style={{ "--i": i } as React.CSSProperties}>
                  <th scope="row">{line.r}</th>
                  <td dir="ltr" className="zd-key">{line.key}</td>
                  <td className="zd-c" dir="auto" title={line.value} data-long={/^\d{13,}$/.test(line.value) ? "" : undefined}>{line.value}</td>
                  <td dir="ltr" className="zd-n">{line.number === null ? null : String(line.number)}</td>
                  <td className="zd-e">{line.confidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="zd-tabs">{view.tabs.map((tab, i) => <span key={tab} aria-current={i === 0 ? "true" : undefined}>{tab}</span>)}</div>
        </section>
      </div>
      <div className="sc-control zd-control">
        <div className="zd-picks" role="group" aria-label={t.pick}>
          {S.invoices.map((one, i) => (
            <button key={one.id} type="button" aria-pressed={i === index} aria-label={t.pickAria(i + 1, one.seller[lang])} onClick={() => choose(i)} data-seen={seen[i] ? (isClean(one) ? "clean" : "flag") : undefined}>
              <b>{t.invoice(i + 1)}</b><small>{seen[i] ? (isClean(one) ? t.seenClean : t.seenFlag) : one.invoiceNo}</small>
            </button>
          ))}
        </div>
        <p>{t.tally(opened, opened * S.fieldsPerInvoice)}</p>
      </div>
      <div className="sc-result" aria-live="polite">
        <strong data-up={clean ? "" : undefined}>{headline}</strong>
        <small>{why}</small>
      </div>
      <section className="zd-checks" aria-label={t.checks}>
        <h4>{t.checks}</h4>
        <ul>
          <li data-ok={c.vat15.ok ? "" : undefined}><i role="img" aria-label={c.vat15.ok ? t.pass : t.miss}>{c.vat15.ok ? "✓" : "✗"}</i><span>{t.vat15}</span>{formula(`15% × ${formatAmount(invoice.subtotal)} = ${formatAmount(c.vat15.expected)}`, c.vat15.ok, c.vat15.stated)}</li>
          <li data-ok={c.total.ok ? "" : undefined}><i role="img" aria-label={c.total.ok ? t.pass : t.miss}>{c.total.ok ? "✓" : "✗"}</i><span>{t.total}</span>{formula(`${formatAmount(invoice.subtotal)} + ${formatAmount(invoice.vat)} = ${formatAmount(c.total.computed)}`, c.total.ok, c.total.stated)}</li>
          <li data-ok={c.vatNumber.ok ? "" : undefined}><i role="img" aria-label={c.vatNumber.ok ? t.pass : t.miss}>{c.vatNumber.ok ? "✓" : "✗"}</i><span>{t.vatNumber}</span><span className="zd-digits">{t.digits(c.vatNumber.digits)}</span></li>
        </ul>
      </section>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
