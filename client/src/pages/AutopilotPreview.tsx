// D126 (owner's order 2026-12-21): the in-product preview of DASHIO Autopilot. The person picks one file of their own (Word, Excel or CSV, at most
// 3 MB) and sees what Autopilot would write to their Google Sheet: the tabs, the alerts and the follow-up draft. The server runs the same Code.gs that
// works inside a customer's Google account, in memory (server/autopilotPreview.ts): no mailbox is linked, nothing is saved, nothing goes to Google, and
// this screen has no export or download. The trial (30 minutes from the first result, then payment) is the shared trial layer's; the screen only shows it.
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, FileDropzone, Logo, PageIntro, TableScroll } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

const MAX_BYTES = 3_000_000;
const ACCEPT = [".docx", ".xlsx", ".csv"];
/** A tab this wide (columns) takes the whole row on a wide screen; narrower tabs sit two to a row from 1280px. */
const WIDE_TAB = 6;
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });

const TEXT = {
  ar: { title: "معاينة DASHIO Autopilot", summary: "جرّب ملفك أنت: نعرض ما سيكتبه Autopilot في جدولك، والتنبيهات، ومسودة الرد على المرسل.", privacy: "يقرأ تقرير الموقع اليومي وفواتير الموردين. المعاينة لا تربط بريدك ولا تكتب في Google ولا تحفظ ملفك: يُقرأ في الذاكرة ويُحذف فور انتهاء المعاينة.", pick: "اختر ملفاً (Word أو Excel أو CSV، حتى 3 ميجابايت)", run: "اعرض المعاينة", running: "جارٍ القراءة…", tooBig: "الملف أكبر من 3 ميجابايت.", status: "حالة الملف", errors: "أخطاء", warnings: "تحذيرات", draft: "مسودة الرد على المرسل (لا تُرسل تلقائياً)", noDraft: "لا ملاحظات تحتاج رداً على المرسل.", more: "يظهر أول 20 سطراً من", of: "سطراً", trialActive: "تجربتك تنتهي بعد", minutes: "دقيقة", trialPaid: "اشتراكك مفعّل.", trialNone: "تبدأ تجربتك (30 دقيقة) عند أول معاينة ناجحة لملفك.", ready: "استلمنا الملف. اضغط «اعرض المعاينة» لتبدأ.", reading: "نقرأ ملفك الآن…", done: "اكتملت المعاينة، والنتيجة تحت هذا القسم.", locked: "التصدير والحفظ في Google يُفتحان بعد تأكيد الدفع. لا يُخصم أي مبلغ تلقائياً.", products: "كل المنتجات", home: "الصفحة الرئيسية" },
  en: { title: "DASHIO Autopilot preview", summary: "Try your own file: see what Autopilot would write to your sheet, the alerts and the reply draft.", privacy: "It reads site daily reports and supplier invoices. The preview links no mailbox, writes nothing to Google and keeps no file: it is read in memory and discarded when the preview ends.", pick: "Choose a file (Word, Excel or CSV, up to 3 MB)", run: "Show the preview", running: "Reading…", tooBig: "The file is larger than 3 MB.", status: "File status", errors: "Errors", warnings: "Warnings", draft: "Reply draft to the sender (never sent automatically)", noDraft: "Nothing needs a reply to the sender.", more: "Showing the first 20 rows of", of: "rows", trialActive: "Your trial ends in", minutes: "min", trialPaid: "Your subscription is active.", trialNone: "Your 30-minute trial starts with the first successful preview of your file.", ready: "File received. Press «Show the preview» to start.", reading: "Reading your file…", done: "The preview is ready below.", locked: "Export and saving to Google open once payment is confirmed. Nothing is charged automatically.", products: "All products", home: "Home" },
  ur: { title: "DASHIO Autopilot پیش منظر", summary: "اپنی فائل آزمائیں: دیکھیں Autopilot آپ کی شیٹ میں کیا لکھے گا، الرٹس اور جواب کا مسودہ۔", privacy: "یہ سائٹ کی روزانہ رپورٹ اور سپلائرز کی انوائسز پڑھتا ہے۔ پیش منظر کوئی میل باکس نہیں جوڑتا، Google میں کچھ نہیں لکھتا اور فائل نہیں رکھتا: یہ میموری میں پڑھی جاتی ہے اور پیش منظر ختم ہوتے ہی ہٹا دی جاتی ہے۔", pick: "فائل منتخب کریں (Word، Excel یا CSV، 3 MB تک)", run: "پیش منظر دکھائیں", running: "پڑھا جا رہا ہے…", tooBig: "فائل 3 MB سے بڑی ہے۔", status: "فائل کی حالت", errors: "غلطیاں", warnings: "انتباہات", draft: "بھیجنے والے کو جواب کا مسودہ (خود بخود نہیں بھیجا جاتا)", noDraft: "بھیجنے والے کو جواب کی ضرورت نہیں۔", more: "پہلی 20 قطاریں دکھائی جا رہی ہیں، کل", of: "قطاریں", trialActive: "آپ کا ٹرائل ختم ہوگا", minutes: "منٹ میں", trialPaid: "آپ کی سبسکرپشن فعال ہے۔", trialNone: "آپ کا 30 منٹ کا ٹرائل آپ کی فائل کے پہلے کامیاب پیش منظر سے شروع ہوتا ہے۔", ready: "فائل مل گئی۔ شروع کرنے کے لیے «پیش منظر دکھائیں» دبائیں۔", reading: "آپ کی فائل پڑھی جا رہی ہے…", done: "پیش منظر نیچے تیار ہے۔", locked: "ادائیگی کی تصدیق کے بعد برآمد اور Google میں محفوظ کرنا کھلتا ہے۔ خود بخود کوئی رقم نہیں کٹتی۔", products: "تمام مصنوعات", home: "ہوم" },
};

function useMinutesLeft(endsAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!endsAt) return; const id = window.setInterval(() => setNow(Date.now()), 15_000); return () => window.clearInterval(id); }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 60_000)) : null;
}

export default function AutopilotPreview() {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const preview = trpc.autopilot.preview.useMutation();
  const answer = preview.data;
  const resultRef = React.useRef<HTMLDivElement>(null);
  // the result opens where the eye is: on a phone it is below the fold, so the page moves to it once it arrives
  useEffect(() => { if (answer) resultRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }); }, [answer]);
  const minutesLeft = useMinutesLeft(answer?.trial.state === "active" ? answer.trial.endsAt : null);

  const run = async () => {
    if (!file) return;
    if (file.size > MAX_BYTES) { setProblem(t.tooBig); return; }
    setProblem(null);
    // the sheet, the alerts and the draft come back in the screen's language: English for English (and Urdu, which has no Autopilot pack yet), Arabic otherwise
    preview.mutate({ fileName: file.name, fileBase64: await toBase64(file), language: language === "ar" ? "ar" : "en" });
  };
  const trialLine = !answer ? t.trialNone : answer.trial.state === "paid" ? t.trialPaid : answer.trial.state === "active" && minutesLeft != null ? `${t.trialActive} ${minutesLeft} ${t.minutes}` : t.trialNone;

  // DASHIO's logo colours (owner, 2026-12-21), as on the Zero Data Entry screen: the file panel with the teal edge, the trial a brand-tint pill, a
  // file read cleanly in the brand tint; amber and red only for warnings and errors. The table headers are the sheet's own: the DASHIO brand colour (navy since 2026-12-22) with white text, as Code.gs writes them in the customer's sheet (AP_BRAND).
  // Layout (owner, 2026-12-21: every screen fits the device it opens on): one column on a phone; from 1024px the explanation and the file picker
  // sit side by side; from 1280px narrow tabs sit two to a row; the page grows to 1536px on very wide screens. A table wider than its card scrolls
  // inside its own frame (TableScroll), never the page.
  return (
    <DirectionProvider direction="a">
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card"><div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8 2xl:max-w-screen-2xl"><Link href="/" aria-label={t.home} className="inline-flex min-h-11 items-center"><Logo size={28} /></Link><LanguageToggle /></div></header>
        <div data-page-content className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-8 md:py-8 2xl:max-w-screen-2xl">
          <Link href="/products" className="inline-flex min-h-11 items-center self-start text-sm text-primary underline">{t.products}</Link>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)] lg:items-start">
            <div className="flex min-w-0 flex-col gap-3">
              <PageIntro title={t.title} summary={t.summary} />
              <p className="max-w-prose text-sm leading-7 text-muted-foreground">{t.privacy}</p>
            </div>
            <Card as="section" className="flex min-w-0 flex-col gap-3 border border-secondary p-5" aria-label={t.pick}>
              <p className="text-sm font-semibold">{t.pick}</p>
              <FileDropzone accept={ACCEPT} maxBytes={MAX_BYTES} disabled={preview.isPending}
                items={file ? [{ id: "file", name: file.name, size: file.size, status: preview.isPending ? "uploading" : answer?.preview.ok ? "done" : "queued" }] : []}
                onFiles={files => { setFile(files[0] ?? null); setProblem(null); preview.reset(); }}
                onRemove={() => { setFile(null); preview.reset(); }} />
              <div><Button className="w-full sm:w-auto" onClick={run} disabled={!file || preview.isPending}>{preview.isPending ? t.running : t.run}</Button></div>
              {file ? <p role="status" className="text-sm font-medium" data-testid="step-line">{preview.isPending ? t.reading : answer ? t.done : t.ready}</p> : null}
              <p className="self-start rounded-[var(--radius)] bg-accent px-3 py-1 text-sm font-medium text-accent-foreground" data-testid="trial-line">{trialLine}</p>
              {problem ? <p role="alert" className="text-sm text-danger-soft-foreground">{problem}</p> : null}
              {preview.error ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(preview.error, language)}</p> : null}
            </Card>
          </div>
          {answer ? (
            <>
              <div ref={resultRef} aria-hidden="true" />
              <Card as="section" className="flex flex-wrap items-center gap-2 p-5" aria-label={t.status}>
                <span className="text-sm font-semibold">{t.status}:</span>
                <Badge tone={!answer.preview.ok ? "warning" : answer.preview.errors ? "danger" : answer.preview.warnings ? "warning" : "primary"}>{answer.preview.statusLabel}</Badge>
                {answer.preview.template ? <Badge tone="neutral">{answer.preview.template}</Badge> : null}
                <span className="text-sm">{t.errors}: {answer.preview.errors} · {t.warnings}: {answer.preview.warnings}</span>
              </Card>
              <div className="grid gap-5 xl:grid-cols-2">
                {answer.preview.tabs.map(tab => (
                  <Card as="section" key={tab.key} className={`flex min-w-0 flex-col gap-2 p-5${tab.headers.length > WIDE_TAB ? " xl:col-span-2" : ""}`} aria-label={tab.name}>
                    <h2 className="text-base font-semibold">{tab.name}</h2>
                    <TableScroll label={tab.name}>
                      <table className="w-full text-sm"><thead><tr>{tab.headers.map(h => <th key={h} scope="col" className="whitespace-nowrap bg-primary px-3 py-2 text-start font-medium text-primary-foreground">{h}</th>)}</tr></thead>
                        <tbody>{tab.rows.map((row, i) => <tr key={i} className="border-t border-border">{row.map((value, j) => <td key={j} className="px-3 py-2 align-top leading-6" dir="auto">{String(value)}</td>)}</tr>)}</tbody></table>
                    </TableScroll>
                    {tab.totalRows > tab.rows.length ? <p className="text-xs text-muted-foreground">{t.more} {tab.totalRows} {t.of}</p> : null}
                  </Card>
                ))}
              </div>
              <Card as="section" className="flex flex-col gap-2 p-5" aria-label={t.draft}>
                <h2 className="text-base font-semibold">{t.draft}</h2>
                {answer.preview.draft ? <p className="max-w-prose whitespace-pre-line text-sm leading-7">{answer.preview.draft}</p> : <p className="text-sm">{t.noDraft}</p>}
              </Card>
              <p className="text-sm">{t.locked}</p>
            </>
          ) : null}
        </div>
      </main>
    </DirectionProvider>
  );
}
