// The e-invoice month screen of Zero Data Entry (coordinator 2026-12-24): a month of ZATCA XML invoices checked by the engine (server/zatcaMonth.ts).
// Open on the buyer's own files since quality passed freeze 365906ac (coordinator, 2026-12-25): a free try, not on sale. Since 2026-12-26 (coordinator)
// the free check runs in the visitor's own browser, with no account (client/src/lib/zatcaBrowser/checkMonth.ts, the same engine as the server's, proven
// equal by server/zatcaBrowserParity.test.ts): nothing is sent, analytics included (scripts/e2e-zde-journey.mjs). Only the paid workbook sends the files.
// Read in five seconds: three figures (invoices fine, to send back, questions) and the riyals of VAT at stake; then one folded line per invoice to send
// back, largest first, its cause in plain words and the differences that follow from it under it, with its message for the supplier; the questions one
// at a time; the files we could not check; the workbook, whose totals cover only the invoices checked and are not a VAT return.
// Routed at /zero-data-entry/xml; the local pictures come from scripts/zde-xml-screen.
import { StoreWay } from "@/components/store/StoreWay";
import { useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { checkMonthHere, type BrowserMonthView, type MonthFile } from "@/lib/zatcaBrowser/checkMonth";
import { FileDropzone } from "@/components/ds/FileDropzone";
import { PageIntro } from "@/components/ds/PageIntro";
import { duplicatesOf, invoiceRows, isDuplicate, money, plain, sar, words, type Finding, type InvoiceRow } from "@/lib/zatcaMonthScreen";
import "./zeroDataEntryXml.css";

type View = {
  countsLine: { ar: string; en: string }; notCoveredLine: { ar: string; en: string };
  counts: { exact: number; qr: number; none: number; pictures: number; broken: number };
  faults: Finding[]; questions: Finding[]; notices?: Finding[];
  qr: Array<{ name: string; seller: string; vatNumber: string; time: string; total: string; vat: string; ask?: string; message: string }>;
  none: Array<{ name: string; reason: string; picture: boolean; why: string; message: string }>;
  workbook: { fileName: string; base64: string };
};

/** the one-line promise, the same product, name and price in each language (the Documents Employee, SAR 99 a month, the approved price) */
export const XML_PROMISE = {
  ar: "تحقّق من فواتير الشهر الإلكترونية (XML) بقواعد الهيئة فاتورةً فاتورة، مع كل فرق وما يجب أن يكون. موظف المستندات، 99 ريالاً في الشهر.",
  en: "Check a month of e-invoices (XML) against ZATCA's rules, invoice by invoice, with every difference and what it should be. The Documents Employee, SAR 99 a month.",
  ur: "مہینے بھر کی ای انوائسز (XML) کو زکوٰۃ، ٹیکس اور کسٹمز اتھارٹی کے قواعد پر ایک ایک کر کے جانچیں، ہر فرق اور درست رقم کے ساتھ۔ دستاویزات کا ملازم، 99 ریال ماہانہ۔",
} as const;
type PromiseLang = keyof typeof XML_PROMISE;

// an XML file that holds data but wasn't checked is never called a file with no data (quality, 2026-12-25)
const UNCHECKED_XML = new Set(["BREAKS_UBL", "BREAKS_STANDARD", "UNREADABLE", "DTD_REFUSED", "TOO_BIG"]);
// a file name in an Arabic line: the name reads right to left, its extension stays after it
function FileName({ name }: { name: string }) {
  const m = /^(.*?)(\.[A-Za-z0-9]{2,5})$/.exec(name);
  // the extension is left out of the line (an Arabic name and a Latin extension never sit right together); the full name is the title
  return <bdi title={name}>{m ? m[1] : name}</bdi>;
}
// the invoice number a file is named for, as ZATCA names files (VAT number_date_invoice number)
const invoiceOfFile = (name: string) => /_([^_]+)\.(xml|pdf)$/i.exec(name)?.[1];
// Arabic count words: 1, 2, 3 to 10, 11 and up
const count = (n: number, one: string, two: string, few: string, many: string) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`);
function download(w: View["workbook"]) {
  const bytes = Uint8Array.from(atob(w.base64), c => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = w.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// the clipboard, or where a browser refuses it, the older way through a selected text box
async function toClipboard(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* falls back below */ }
  const box = document.createElement("textarea"); box.value = text; box.setAttribute("readonly", ""); box.style.position = "fixed"; box.style.opacity = "0";
  document.body.appendChild(box); box.select(); const done = document.execCommand("copy"); box.remove(); return done;
}
function Copy({ id, text }: { id: string; text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="zx-copy" data-copy={id} onClick={() => void toClipboard(text).then(setDone)}>{done ? "نُسخت الرسالة" : "انسخ الرسالة للمورد"}</button>;
}
/** cur: the currency the two figures are in when it is not SAR, written beside each so a dollar figure never reads as riyals */
function Nums({ says, should, label = "الصحيح", cur }: { says?: string; should?: string; label?: string; cur?: string }) {
  if (says === undefined && should === undefined) return null;
  const unit = cur ? <small className="zx-cur"> {cur}</small> : null;
  return <dl className="zx-nums"><div><dt>في الفاتورة</dt><dd dir="ltr">{says === undefined ? "غير موجود" : <>{money(says)}{unit}</>}</dd></div><div><dt>{label}</dt><dd dir="ltr">{should === undefined ? "—" : <>{money(should)}{unit}</>}</dd></div></dl>;
}
/** a finding's figures are money in another currency (a rate or a count carries none) */
/** the VAT at a category's own rate, beside the rate written: a comparison, never a verdict (some supplies really are zero-rated) */
function compareAt(at: { rate: string; change: number; currency?: string }) {
  const unit = at.currency ?? "ريال";
  return at.change === 0
    ? `ضريبة الفاتورة تساوي نسبة ${Number(at.rate)}% من المبلغ الخاضع، والنسبة المكتوبة وحدها لا تناسب الفئة.`
    : `للمقارنة: بنسبة ${Number(at.rate)}% تكون الضريبة والمبلغ المستحق ${at.change > 0 ? "أكثر" : "أقل"} بـ ${sar(Math.abs(at.change))} ${unit}.`;
}
const RATE_LEADS = new Set(["CATEGORY_RATE", "S_WITH_REASON", "CATEGORY_CODE"]);
const curOf = (f: Finding) => (f.currency && f.code !== "CATEGORY_RATE" && f.code !== "PERCENT_FORM" ? f.currency : undefined);
function Row({ r }: { r: InvoiceRow }) {
  const lead = r.causes[0];
  return (
    <details className="zx-row" data-invoice={r.invoice ?? r.key}>
      <summary>
        <span className="zx-row-main"><span className="zx-row-top"><b>{r.invoice ?? r.key}</b> · <bdi>{r.seller}</bdi></span><span className="zx-cause">{plain(lead.lead)}{r.causes.length > 1 ? `، و${count(r.causes.length - 1, "سبب آخر", "سببان آخران", "أسباب أخرى", "سبباً آخر")}` : ""}</span></span>
        {r.amount ? <span className="zx-amount" dir="ltr">{sar(r.amount)}<small>{r.withVat ? "ريال، الفرق شامل الضريبة" : "ريال"}</small></span> : r.foreign ? <span className="zx-amount" dir="ltr" data-amount-currency={r.foreign.currency}>{sar(r.foreign.amount)}<small>{r.foreign.currency}{r.withVat ? "، الفرق شامل الضريبة" : ""}</small></span> : r.rateOpen ? <span className="zx-amount is-open" data-rate-check>النسبة تحتاج تحققاً</span> : r.amountKnown ? <span className="zx-amount is-right">المبلغ صحيح</span> : <span className="zx-amount is-open" data-amount-open>المبلغ غير مؤكد</span>}
      </summary>
      <div className="zx-open">
        <p className="zx-name" dir="ltr">{r.files.join("، ")}</p>
        {r.causes.map((c, i) => { const w = words(c.lead.ar); return (
          <div key={i} className="zx-diff">
            <p>{w.text}</p>
            <Nums says={c.lead.says} should={c.lead.should} cur={curOf(c.lead)} label={RATE_LEADS.has(c.lead.code) ? "نسبة الفئة" : undefined} />
            {w.rule && <p className="zx-rule" dir="ltr">{w.rule}</p>}
            {c.follows.length > 0 && (
              <details className="zx-follows" data-follows={c.follows.length}>
                <summary>{count(c.follows.length, "يتبعه فرق واحد في الإجماليات", "يتبعه فرقان في الإجماليات", "فروق في الإجماليات تتبعه", "فرقاً في الإجماليات تتبعه")}</summary>
                {c.follows.map((f, j) => { const fw = words(f.ar); return <div key={j} className="zx-diff zx-sub"><p>{fw.text}</p><Nums says={f.says} should={f.should} cur={curOf(f)} />{fw.rule && <p className="zx-rule" dir="ltr">{fw.rule}</p>}</div>; })}
              </details>
            )}
          </div>
        ); })}
        {r.rateCheck && <p className="zx-compare" data-rate-compare>{compareAt(r.rateCheck)}</p>}
        <p className="zx-todo"><b>ما العمل:</b> {r.rateOpen && !r.amount && !r.foreign ? "بعض التوريدات صفرية أو معفاة فعلاً، فلا نقول إن الفاتورة صحيحة ولا إنها خطأ. تأكد من المورد من نوع التوريد ونسبته قبل أن تدفعها أو تخصم ضريبتها." : r.amount || r.foreign ? "اطلب من المورد إشعاراً دائناً أو مديناً يصححها قبل أن تخصم ضريبتها أو تدفعها." : r.amountKnown ? "المبلغ صحيح، لكن الفاتورة لا تطابق المعيار: اطلب نسخة مصححة." : "لا تدفعها ولا تخصم ضريبتها قبل أن يؤكد المورد المبلغ الصحيح."}</p>
        <blockquote className="zx-msg">{r.message}</blockquote>
        <Copy id={r.invoice ?? r.key} text={r.message} />
      </div>
    </details>
  );
}
/** what a visitor gets, shown before the tap: a finished result in small, with made-up figures */
function Example() {
  return (
    <figure className="zx-example" aria-label="مثال على النتيجة" data-example>
      <figcaption>هكذا تظهر النتيجة</figcaption>
      <div className="zx-figs zx-figs-small"><div><b>30</b><span>لم نجد فيها خطأ</span></div><div className="is-back"><b>4</b><span>تُرد للمورد</span></div><div><b>1</b><span>سؤال لك</span></div></div>
      <p className="zx-stake">ضريبة مختلفة: <b dir="ltr">1,469.23</b> ريال</p>
      <div className="zx-row zx-row-static"><span className="zx-row-main"><span className="zx-row-top"><b>AF-1182</b> · شركة الأفق لتجارة الحديد</span><span className="zx-cause">إجمالي البنود لا يطابق مجموع أسطرها</span></span><span className="zx-amount" dir="ltr">11,256.48<small>ريال، الفرق شامل الضريبة</small></span></div>
    </figure>
  );
}

/** a notice's dates kept whole on one line (the engine marks each with an isolate, U+2066 … U+2069) */
const dated = (text: string) => text.split(/\u2066(\d{4}-\d{2}-\d{2})\u2069/).map((part, i) => (i % 2 ? <bdi key={i} className="zx-date">{part}</bdi> : part));
/** the month's files, checked on this device (client/src/lib/zatcaBrowser/checkMonth.ts): at most 200 files and 25 MB at once, the size of a real month */
const MAX_FILES = 200, MAX_BYTES = 25 * 1024 * 1024;
const asBase64 = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000))); return btoa(s); };
/** the store's try-out month, the same 40 made-up files the server's fixture holds, loaded only when the visitor opens it */
async function sampleFiles(): Promise<MonthFile[]> {
  const sample = (await import("../../../server/fixtures/zatca/sample-month.json")).default as Array<{ name: string; base64: string }>;
  return sample.map(f => ({ name: f.name, bytes: Uint8Array.from(atob(f.base64), c => c.charCodeAt(0)) }));
}

/** For a visitor who chose English or Urdu (critic 2026-12-26: the page was all Arabic with no word why): the results are in Arabic for now, said in their
 *  language, with what stays the same. Only what the checker really does. */
export const ARABIC_ONLY_NOTE = {
  en: "This checker shows its results in Arabic for now. Figures, invoice numbers and file names read the same, and the check still runs on your device, with no account.",
  ur: "یہ جانچ فی الحال اپنے نتائج عربی میں دکھاتی ہے۔ رقمیں، انوائس نمبر اور فائلوں کے نام وہی رہتے ہیں، اور جانچ اب بھی بغیر اکاؤنٹ آپ کے آلے پر ہوتی ہے۔",
} as const;

export default function ZeroDataEntryXmlMonth({ promiseLang: asked }: { promiseLang?: PromiseLang }) {
  const { language } = useLanguage();
  const promiseLang: PromiseLang = asked ?? (language === "en" || language === "ur" ? language : "ar");
  // the free check runs here, on the visitor's device, with no account (coordinator 2026-12-26); the month's workbook is the paid part and the server's:
  // only an account whose access allows export can ask for it, and only then are the files sent
  const { user } = useAuth();
  const access = trpc.zeroDataEntry.access.useQuery(undefined, { enabled: Boolean(user), retry: false });
  const exportAllowed = Boolean(user && (access.data as { exportAllowed?: boolean } | undefined)?.exportAllowed);
  const sampleBook = trpc.zeroDataEntry.xmlSampleMonth.useMutation();
  const ownBook = trpc.zeroDataEntry.xmlMonth.useMutation();
  const [view, setView] = useState<BrowserMonthView | null>(null);
  const [busy, setBusy] = useState<"sample" | "own" | null>(null);
  const [failed, setFailed] = useState(false);
  const [tooMany, setTooMany] = useState<string | null>(null);
  const checked = useRef<{ sample: boolean; files: MonthFile[] }>({ sample: false, files: [] });
  const run = async (kind: "sample" | "own", files: () => Promise<MonthFile[]>) => {
    setBusy(kind); setFailed(false);
    try { const list = await files(); checked.current = { sample: kind === "sample", files: kind === "own" ? list : [] }; setView(await checkMonthHere(list)); }
    catch { setFailed(true); }
    finally { setBusy(null); }
  };
  const pick = async (files: File[]) => {
    setTooMany(null);
    if (!files.length) return;
    if (files.length > MAX_FILES || files.reduce((n, f) => n + f.size, 0) > MAX_BYTES) { setTooMany(`حتى ${MAX_FILES} ملف و25 ميغابايت في المرة الواحدة. قسّم الشهر إلى دفعتين.`); return; }
    await run("own", async () => Promise.all(files.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))));
  };
  const workbook = async () => {
    const done = checked.current.sample ? await sampleBook.mutateAsync() : await ownBook.mutateAsync({ files: checked.current.files.map(f => ({ fileName: f.name, fileBase64: asBase64(f.bytes) })) });
    download((done as View).workbook);
  };
  const [q, setQ] = useState(0);
  const rows = useMemo(() => (view ? invoiceRows(view.faults) : []), [view]);
  const big = rows.filter(r => !r.rounding), small = rows.filter(r => r.rounding);
  const twins = useMemo(() => (view ? duplicatesOf(view.faults) : []), [view]);
  const touched = useMemo(() => new Set(view ? [...view.faults.filter(f => !isDuplicate(f)), ...view.questions].flatMap(f => f.files) : []), [view]);
  // a sound invoice uploaded twice is one sound invoice: its extra copies are not counted as fine
  const fine = view ? view.counts.exact - touched.size - twins.reduce((n, d) => n + (d.files.some(f => touched.has(f)) ? 0 : d.files.length - 1), 0) : 0;
  const vat = rows.reduce((n, r) => n + r.vat, 0);
  const missing = view ? [...view.qr.map(f => ({ name: f.name, state: "رمز QR فقط", why: `${f.ask ? `${f.ask}. ` : ""}في الرمز: الإجمالي ${money(f.total)} والضريبة ${money(f.vat)}. قارنهما بالمطبوع على الفاتورة: لم نفحص البنود ولا الحساب.`, message: f.message })), ...view.none.map(f => ({ name: f.name, state: f.picture ? "صورة، لم نقرأ رمزها" : UNCHECKED_XML.has(f.reason) ? "لم نفحص أرقامه" : "لا بيانات", why: f.why, message: f.message, pdfNoXml: f.reason === "NO_DATA" && /\.pdf$/i.test(f.name) }))] : [];

  return (
    <main className="zx" dir="rtl" lang="ar">
      <div className="sl-trybar" data-way-strip><StoreWay back={"/products/zero-data-entry"} /></div>
      <header className="zx-head">
        <PageIntro title="فواتير الشهر الإلكترونية" summary="مجاني الآن على ملفات شهرك، والبيع لم يُفتح بعد." />
        {promiseLang !== "ar" && <p className="zx-lang-note" data-arabic-only={promiseLang} lang={promiseLang} dir={promiseLang === "en" ? "ltr" : "rtl"}>{ARABIC_ONLY_NOTE[promiseLang]}</p>}
        <p className="zx-promise" data-promise={promiseLang} lang={promiseLang} dir={promiseLang === "en" ? "ltr" : "rtl"}>{XML_PROMISE[promiseLang]}</p>
      </header>

      {!view && (
        <section className="zx-start">
          <p className="zx-takes" data-takes>يأخذ ملفات XML للفاتورة الإلكترونية، أو PDF/A-3 فيه ملف XML، وإيصالات برمز QR‏. لا يتحقق من صحة التوقيع الرقمي ولا من ترتيب العناصر، ولا يقرأ ملفات PDF العادية أو الصور. يجري الفحص على جهازك، بلا حساب: لا تغادر ملفاتك جهازك ولا تُحفظ.</p>
          {/* both ways in on a phone's first screen, no account (coordinator 2026-12-26): the visitor's own files, then the example; where to get XML after */}
          <div className="zx-drop" data-cta="zx-own">
            <FileDropzone multiple accept={[".xml", ".pdf", ".png", ".jpg", ".jpeg"]} maxBytes={MAX_BYTES} items={[]} disabled={Boolean(busy)} onFiles={files => void pick(files)}
              hint={busy === "own" ? "نفحص ملفاتك على جهازك…" : `ملفات XML أو PDF/A-3 أو صور إيصالات QR، حتى ${MAX_FILES} ملف و25 ميغابايت في المرة`} />
          </div>
          <button type="button" className="zx-ghost" data-cta="zx-sample" disabled={Boolean(busy)} onClick={() => void run("sample", sampleFiles)}>{busy === "sample" ? "نفحص الشهر…" : "أو افتح شهراً تجريبياً"}</button>
          <p>مجاناً. الشهر التجريبي مختلق من 40 ملفاً لخمسة موردين.</p>
          <details className="zx-where" data-where-xml>
            <summary>من أين أحصل على ملفات XML؟</summary>
            <ul>
              <li><b>من ملف PDF الذي وصلك:</b> الهيئة تطلب أن تُرسل الفاتورة الضريبية بصيغة XML أو PDF/A-3 في داخله ملف XML (الدليل التفصيلي للفوترة الإلكترونية، 4.1.2 و6.6). ارفع الـPDF كما هو: إن كان فيه XML أخرجناه وفحصناه، وإن لم يكن قلنا لك.</li>
              <li><b>من المورد:</b> إن وصلتك صورة أو PDF ليس فيه XML، فاطلب منه الملف. نكتب لك الرسالة له مع النتيجة.</li>
              <li><b>إيصال الشراء المبسط:</b> يصل مطبوعاً أو PDF برمز QR، فنقرأ رمزه فقط.</li>
            </ul>
          </details>
          {tooMany && <p className="zx-err" role="alert">{tooMany}</p>}
          {failed && <p className="zx-err" role="alert">لم يُفحص الشهر. حاول مرة أخرى.</p>}
          <Example />
        </section>
      )}

      {view && (
        <>
          <section className="zx-counts" data-counts>
            <div className="zx-figs" data-figures>
              <div data-fig="fine"><b>{fine}</b><span>لم نجد فيها خطأ</span></div>
              <div data-fig="back" className="is-back"><b>{big.length}</b><span>تُرد للمورد</span></div>
              <div data-fig="ask"><b>{view.questions.length}</b><span>{view.questions.length === 1 ? "سؤال لك" : "أسئلة لك"}</span></div>
            </div>
            {small.length > 0 && <p className="zx-small" data-rounding-count>و{count(small.length, "فاتورة واحدة بفرق تقريب", "فاتورتان بفرق تقريب", "فواتير بفرق تقريب", "فاتورة بفرق تقريب")} (هللة أو هللتان)، لا تحتاج ردّاً.</p>}
            <p className="zx-stake" data-stake>ضريبة مختلفة في الفواتير المردودة: <b dir="ltr">{sar(vat)}</b> ريال</p>
            <p className="zx-small" data-counts-line>{view.countsLine.ar}</p>
            <details className="zx-left"><summary>ما الذي لم نفحصه</summary><p className="zx-small">{view.notCoveredLine.ar}</p></details>
          </section>

          <section className="zx-block" data-faults>
            <h2>تُرد للمورد</h2>
            <div className="zx-list">{big.map(r => <Row key={r.key} r={r} />)}</div>
            {small.length > 0 && (
              <details className="zx-rounding" data-rounding>
                <summary>فروق تقريب: {count(small.length, "فاتورة واحدة", "فاتورتان", "فواتير", "فاتورة")} بفرق هللة أو هللتين</summary>
                <p className="zx-small">المعيار يعدّها خطأ، فاطلب تصحيحها إن أردت ملفاً مطابقاً.</p>
                <div className="zx-list">{small.map(r => <Row key={r.key} r={r} />)}</div>
              </details>
            )}
          </section>

          {twins.length > 0 && (
            <section className="zx-block" data-duplicates>
              <h2>{twins.length === 1 ? "فاتورة رُفعت أكثر من مرة" : `${twins.length} فواتير رُفعت أكثر من مرة`}</h2>
              <ul className="zx-notes">{twins.map(d => (
                <li key={d.files.join("|")} data-duplicate={d.invoice ?? d.files[0]}><b>{d.invoice ?? d.files[0]}</b>{d.seller && <> · <bdi>{d.seller}</bdi></>}: الملف نفسه {d.files.length === 2 ? "مرتين" : `${d.files.length} مرات`} (<span dir="ltr">{d.files.join("، ")}</span>). احتفظ بنسخة واحدة ولا تدفعها مرتين، ولا يلزم أن تراسل المورد.</li>
              ))}</ul>
            </section>
          )}

          {view.questions.length > 0 && (
            <section className="zx-block" data-questions>
              <h2>{view.questions.length === 1 ? "سؤال لك" : `${view.questions.length} أسئلة لك`}</h2>
              {(() => { const f = view.questions[q]; const w = words(f.ar); return (
                <article className="zx-card zx-q" data-question={q + 1}>
                  {view.questions.length > 1 && <p className="zx-pos" data-position={`${q + 1}/${view.questions.length}`}>{q + 1} من {view.questions.length}</p>}
                  <p className="zx-file"><b>{f.invoice ?? invoiceOfFile(f.files[0]) ?? <span dir="ltr">{f.files.join("، ")}</span>}</b>{f.seller && <> · <bdi>{f.seller}</bdi></>}</p>
                  <p>{w.text}</p>
                  <Nums says={f.says} should={f.should} label="المحسوب" cur={curOf(f)} />
                  {f.atRate && <p className="zx-compare" data-rate-compare>{compareAt({ rate: f.atRate.rate, change: Math.round(Number(f.atRate.vatChange) * 100), ...(f.currency ? { currency: f.currency } : {}) })}</p>}
                  <p className="zx-todo"><b>ما العمل:</b> تأكد من المورد. إن كان صحيحاً فلا شيء عليك.</p>
                  {view.questions.length > 1 && (
                    <div className="zx-nav">
                      <button type="button" disabled={q === 0} onClick={() => setQ(q - 1)}>السابق</button>
                      <button type="button" data-cta="zx-next" disabled={q === view.questions.length - 1} onClick={() => setQ(q + 1)}>السؤال التالي</button>
                    </div>
                  )}
                </article>
              ); })()}
            </section>
          )}

          {(view.notices?.length ?? 0) > 0 && (
            <section className="zx-block" data-notices>
              <h2>{view.notices!.length === 1 ? "ملاحظة للسؤال" : `${view.notices!.length} ملاحظات للسؤال`}</h2>
              <p className="zx-small">قد تكون صحيحة. ليست أخطاء، ولا تدخل في الفواتير المردودة ولا في فرق الضريبة.</p>
              <ul className="zx-notes">{view.notices!.map((n, i) => <li key={`${n.code}-${i}`} data-notice={n.code}>{n.invoice ? <b>{n.invoice} · </b> : n.seller ? <b>{n.seller} · </b> : null}{dated(n.ar)}{n.more?.length ? <details className="zx-more" data-notice-more><summary>اعرض الكل ({n.more.length + 1})</summary><ul>{n.more.map(m => <li key={m}>{dated(m)}</li>)}</ul></details> : null}</li>)}</ul>
            </section>
          )}

          {missing.length > 0 && (
            <section className="zx-block" data-missing>
              <h2>هل عندك ملفات XML لهذه؟</h2>
              <p className="zx-small">{count(missing.length, "ملف لم نفحصه", "ملفان لم نفحصهما", "ملفات لم نفحصها", "ملفاً لم نفحصها")} لأنها بلا ملف XML نقرؤه. أضف ملفها إن كان عندك، وإلا فرسالة المورد جاهزة.</p>
              <div className="zx-list">
                {missing.map(m => (
                  <details key={m.name} className="zx-row" data-missing-file={m.name}>
                    <summary><span className="zx-row-main"><b className="zx-fname"><FileName name={m.name} /></b></span><span className="zx-state">{m.state}</span></summary>
                    <div className="zx-open"><p className="zx-why">{m.why}</p><blockquote className="zx-msg">{m.message}</blockquote><Copy id={m.name} text={m.message} />
                      {"pdfNoXml" in m && m.pdfNoXml ? <p className="zx-small" data-docs-service>بحثنا داخل هذا الملف ولم نجد فيه ملف XML. إن لم يرسله المورد، فخدمتنا <a href="/services/documents-to-excel">تحويل المستندات إلى Excel</a> تنقل أرقامه إلى جدول.</p> : null}</div>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section className="zx-block zx-book" data-workbook>
            {exportAllowed ? (
              <>
                <button type="button" className="zx-cta" data-cta="zx-workbook" disabled={sampleBook.isPending || ownBook.isPending} onClick={() => void workbook()}>{sampleBook.isPending || ownBook.isPending ? "نبني الملف…" : "نزّل ملف Excel للشهر"}</button>
                <p className="zx-small" data-workbook-sends>لبناء ملف Excel تُرسل ملفات الشهر إلى خادمنا، وتُقرأ في الذاكرة ولا تُحفظ.</p>
                {(sampleBook.isError || ownBook.isError) && <p className="zx-err" role="alert">لم يُبنَ الملف. حاول مرة أخرى.</p>}
              </>
            ) : user && access.isError ? <p data-workbook-unknown role="status">لم نستطع الآن معرفة إن كان اشتراكك يشمل ملف Excel. أعد فتح الصفحة بعد قليل، والفحص نفسه لا يتأثر.</p>
              : <p data-workbook-held>ملف Excel للشهر في النسخة الكاملة. البيع لم يُفتح بعد.</p>}
            <p className="zx-small">إجماليات الملف تشمل الفواتير الـ{view.counts.exact} التي فُحصت فقط، وليست مبالغ جاهزة لإقرار ضريبي.</p>
          </section>
        </>
      )}
    </main>
  );
}
