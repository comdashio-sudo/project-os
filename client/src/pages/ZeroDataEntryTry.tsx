// D126-ZERO (owner's order 2026-12-21): the Zero Data Entry trial screen. The person chooses their own site daily report (Word or PDF); the server reads it
// in memory and this screen shows what it holds and what does not add up (server/zeroDataEntry.ts). Nothing is saved in DASHIO: no report, no project, no
// file kept, so there is nothing to delete; the person's file stays on their device. The first file read without errors starts the 30-minute trial on the
// server's clock; when it ends the screen locks. Export (Excel) opens only once the product is paid, as the server checks; there is no automatic charge.
import React, { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { Button, FileButton, PageIntro, TableScroll } from "@/components/ds";

const MAX_BYTES = 3 * 1024 * 1024;
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

const text = {
  ar: {
    title: "إدخال بلا كتابة: جرّب بملفك", lede: "ارفع تقرير الموقع اليومي كما هو (وورد أو PDF) وشاهد ما لا يتطابق.",
    privacy: "لا يُحفظ ملفك ولا بياناته في DASHIO. يُقرأ الملف للعرض فقط، ويبقى عندك.", choose: "اختيار ملف التقرير", reading: "جارٍ قراءة الملف…", tooLarge: "الملف أكبر من 3 ميجابايت.",
    trialNone: "تبدأ التجربة (30 دقيقة) عند أول نتيجة ناجحة لملفك.", trialRunning: (left: string) => `التجربة جارية: بقي ${left}`, trialEnded: "انتهت تجربتك. لم يُخصم أي مبلغ. التصدير يُفتح بعد تأكيد الدفع.", paid: "الخطة مفعّلة: التصدير متاح.",
    exportBtn: "تصدير Excel", exportLocked: "التصدير مقفل حتى تأكيد الدفع.", sections: { manpower: "القوى العاملة", equipment: "المعدات", work: "الإنجاز اليومي" },
    company: "الشركة", direct: "مباشرة", indirect: "غير مباشرة", total: "الإجمالي", name: "المعدة", quantity: "العدد", activity: "البند", unit: "الوحدة", planned: "المخطط", actual: "المنفذ", variance: "الفرق",
    fileSays: (stated: number, computed: number) => `الملف يقول ${stated}، والصفوف مجموعها ${computed}.`, problems: "ملاحظات الفحص", none: "لا ملاحظات.", photos: (n: number) => `صور في الملف: ${n} (لا تُعرض في التجربة).`,
    errors: { PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: "التجربة غير متاحة الآن.", PROJECT_OS_ZDE_TRIAL_ENDED: "انتهت تجربتك. لم يُخصم أي مبلغ.", PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: "التصدير يحتاج تأكيد الدفع.", PROJECT_OS_ZDE_FILE_TOO_LARGE: "الملف أكبر من 3 ميجابايت.", PROJECT_OS_ZDE_FILE_EMPTY: "الملف فارغ.", PDF_SCANNED: "ملف PDF بلا نص مقروء (صفحة ممسوحة). ارفع ملف وورد أو PDF محفوظًا من البرنامج.", NOT_A_DAILY_REPORT: "لم يُعثر على أقسام تقرير يومي.", NOT_A_DOCUMENT: "الملف ليس وورد ولا PDF.", UNREADABLE: "تعذّرت قراءة الملف.", TOTAL_MISMATCH: "إجمالي الملف يخالف مجموع صفوفه", ROW_TOTAL_MISMATCH: "إجمالي صف يخالف مجموعه", VARIANCE_MISMATCH: "الفرق المكتوب يخالف المنفذ ناقص المخطط", PDF_ARABIC_TEXT: "PDF عربي: راجع الأسماء", other: "تعذّر إكمال الطلب." } as Record<string, string>,
  },
  en: {
    title: "Zero Data Entry: try it with your file", lede: "Upload the site daily report as it is (Word or PDF) and see what doesn't add up.",
    privacy: "Your file and its data are not saved in DASHIO. The file is read for display only and stays with you.", choose: "Choose the report file", reading: "Reading the file…", tooLarge: "The file is larger than 3 MB.",
    trialNone: "The 30-minute trial starts at your file's first successful result.", trialRunning: (left: string) => `Trial running: ${left} left`, trialEnded: "Your trial has ended. Nothing was charged. Export opens once payment is confirmed.", paid: "Plan active: export is open.",
    exportBtn: "Export Excel", exportLocked: "Export is locked until payment is confirmed.", sections: { manpower: "Manpower", equipment: "Equipment", work: "Daily progress" },
    company: "Company", direct: "Direct", indirect: "Indirect", total: "Total", name: "Machine", quantity: "Qty", activity: "Activity", unit: "Unit", planned: "Planned", actual: "Done", variance: "Variance",
    fileSays: (stated: number, computed: number) => `The file says ${stated}, and its rows add up to ${computed}.`, problems: "Check results", none: "No findings.", photos: (n: number) => `Photos in the file: ${n} (not shown in the trial).`,
    errors: { PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: "The trial isn't available right now.", PROJECT_OS_ZDE_TRIAL_ENDED: "Your trial has ended. Nothing was charged.", PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: "Export needs a confirmed payment.", PROJECT_OS_ZDE_FILE_TOO_LARGE: "The file is larger than 3 MB.", PROJECT_OS_ZDE_FILE_EMPTY: "The file is empty.", PDF_SCANNED: "A PDF with no readable text (a scanned page). Upload the Word file or a PDF saved from the program.", NOT_A_DAILY_REPORT: "No daily report sections were found.", NOT_A_DOCUMENT: "The file is neither Word nor PDF.", UNREADABLE: "The file could not be read.", TOTAL_MISMATCH: "The file's total differs from its rows", ROW_TOTAL_MISMATCH: "A row's total differs from its sum", VARIANCE_MISMATCH: "The variance differs from done minus planned", PDF_ARABIC_TEXT: "Arabic PDF: check the names", other: "The request could not be completed." } as Record<string, string>,
  },
  ur: {
    title: "Zero Data Entry: اپنی فائل سے آزمائیں", lede: "سائٹ کی روزانہ رپورٹ جیسی ہے اپ لوڈ کریں (Word یا PDF) اور دیکھیں کیا میل نہیں کھاتا۔",
    privacy: "آپ کی فائل اور اس کا ڈیٹا DASHIO میں محفوظ نہیں ہوتا۔ فائل صرف دکھانے کے لیے پڑھی جاتی ہے اور آپ کے پاس رہتی ہے۔", choose: "رپورٹ فائل منتخب کریں", reading: "فائل پڑھی جا رہی ہے…", tooLarge: "فائل 3 MB سے بڑی ہے۔",
    trialNone: "30 منٹ کی آزمائش آپ کی فائل کے پہلے کامیاب نتیجے پر شروع ہوتی ہے۔", trialRunning: (left: string) => `آزمائش جاری: ${left} باقی`, trialEnded: "آپ کی آزمائش ختم ہو گئی۔ کچھ وصول نہیں ہوا۔ ادائیگی کی تصدیق کے بعد ایکسپورٹ کھلتا ہے۔", paid: "پلان فعال: ایکسپورٹ کھلا ہے۔",
    exportBtn: "Excel ایکسپورٹ", exportLocked: "ادائیگی کی تصدیق تک ایکسپورٹ بند ہے۔", sections: { manpower: "افرادی قوت", equipment: "مشینیں", work: "روزانہ پیش رفت" },
    company: "کمپنی", direct: "براہِ راست", indirect: "بالواسطہ", total: "کل", name: "مشین", quantity: "تعداد", activity: "سرگرمی", unit: "اکائی", planned: "منصوبہ", actual: "مکمل", variance: "فرق",
    fileSays: (stated: number, computed: number) => `فائل ${stated} کہتی ہے، اور قطاروں کا جوڑ ${computed} ہے۔`, problems: "جانچ کے نتائج", none: "کوئی نتیجہ نہیں۔", photos: (n: number) => `فائل میں تصاویر: ${n} (آزمائش میں نہیں دکھائی جاتیں)۔`,
    errors: { PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: "آزمائش ابھی دستیاب نہیں۔", PROJECT_OS_ZDE_TRIAL_ENDED: "آپ کی آزمائش ختم ہو گئی۔ کچھ وصول نہیں ہوا۔", PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: "ایکسپورٹ کے لیے ادائیگی کی تصدیق درکار ہے۔", PROJECT_OS_ZDE_FILE_TOO_LARGE: "فائل 3 MB سے بڑی ہے۔", PROJECT_OS_ZDE_FILE_EMPTY: "فائل خالی ہے۔", PDF_SCANNED: "ایسی PDF جس میں پڑھنے کے قابل متن نہیں (اسکین شدہ صفحہ)۔ Word فائل یا پروگرام سے محفوظ PDF اپ لوڈ کریں۔", NOT_A_DAILY_REPORT: "روزانہ رپورٹ کے حصے نہیں ملے۔", NOT_A_DOCUMENT: "فائل نہ Word ہے نہ PDF۔", UNREADABLE: "فائل نہیں پڑھی جا سکی۔", TOTAL_MISMATCH: "فائل کا مجموعہ قطاروں سے مختلف", ROW_TOTAL_MISMATCH: "قطار کا مجموعہ اس کے جوڑ سے مختلف", VARIANCE_MISMATCH: "فرق مکمل منفی منصوبہ سے مختلف", PDF_ARABIC_TEXT: "عربی PDF: نام دیکھ لیں", other: "درخواست مکمل نہیں ہو سکی۔" } as Record<string, string>,
  },
};

type Access = { state: "unavailable" | "none" | "trial_running" | "trial_ended" | "paid"; trialEndsAt: string | null; exportAllowed: boolean };
const cell = "border-b border-border px-3 py-2 text-start align-top";

type Column<T> = { label: string; value: (row: T) => React.ReactNode; text?: boolean };
/** One section's rows: a table on a wide screen, and on a phone one card per row (label beside value) so nothing is cut or scrolls sideways. */
function Rows<T>({ label, columns, rows }: { label: string; columns: Array<Column<T>>; rows: T[] }) {
  return (
    <div className="space-y-2">
      <h2 className="text-lg font-semibold">{label}</h2>
      <div className="hidden md:block"><TableScroll label={label}><table className="w-full text-sm"><thead><tr>{columns.map(column => <th key={column.label} scope="col" className={`${cell} font-medium text-muted-foreground`}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{columns.map(column => <td key={column.label} className={cell} dir={column.text ? "auto" : undefined}>{column.value(row)}</td>)}</tr>)}</tbody></table></TableScroll></div>
      <ul className="space-y-2 md:hidden" aria-label={label}>{rows.map((row, i) => (
        <li key={i} className="rounded-[var(--radius)] border border-border p-3">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{columns.map(column => <React.Fragment key={column.label}><dt className="text-muted-foreground">{column.label}</dt><dd className="min-w-0 break-words" dir={column.text ? "auto" : undefined}>{column.value(row) ?? ""}</dd></React.Fragment>)}</dl>
        </li>))}</ul>
    </div>
  );
}

export default function ZeroDataEntryTry() {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const accessQuery = trpc.zeroDataEntry.access.useQuery(undefined, { retry: false });
  const preview = trpc.zeroDataEntry.preview.useMutation();
  const exporter = trpc.zeroDataEntry.export.useMutation();
  const [file, setFile] = useState<{ name: string; base64: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);

  const access: Access | undefined = preview.data?.access ?? accessQuery.data;
  const endsAt = access?.trialEndsAt ? Date.parse(access.trialEndsAt) : null;
  const ended = access?.state === "trial_ended" || (access?.state === "trial_running" && endsAt !== null && endsAt <= now);
  useEffect(() => { if (ended && access?.state === "trial_running") void utils.zeroDataEntry.access.invalidate(); }, [ended, access?.state, utils]);
  const errorText = (error: unknown) => { const code = (error as { message?: string })?.message ?? ""; return t.errors[code] ?? t.errors.other; };

  const choose = async (picked: File | null) => {
    if (!picked) return;
    setMessage(null);
    if (picked.size > MAX_BYTES) { setMessage(t.tooLarge); return; }
    const next = { name: picked.name, base64: await toBase64(picked) };
    setFile(next);
    preview.mutate({ fileName: next.name, fileBase64: next.base64 }, { onError: error => setMessage(errorText(error)) });
  };
  const download = () => {
    if (!file) return;
    exporter.mutate({ fileName: file.name, fileBase64: file.base64 }, {
      onError: error => setMessage(errorText(error)),
      onSuccess: out => { const bytes = Uint8Array.from(atob(out.fileBase64), ch => ch.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); const a = document.createElement("a"); a.href = url; a.download = out.fileName; a.click(); URL.revokeObjectURL(url); },
    });
  };

  const view = !ended ? preview.data?.preview : undefined;
  const status = !access ? null : access.state === "unavailable" ? t.errors.PROJECT_OS_ZDE_TRIAL_UNAVAILABLE : access.state === "paid" ? t.paid : ended ? t.trialEnded : access.state === "trial_running" && endsAt ? t.trialRunning(clock(endsAt - now)) : t.trialNone;
  const problem = (code: string, detail?: string) => `${t.errors[code] ?? code}${detail ? ` (${detail})` : ""}`;

  return (
    <main className="mx-auto w-full max-w-screen-2xl space-y-5 px-4 py-6 md:px-8" data-page="zero-data-entry-try">
      <header className="space-y-2">
        <PageIntro title={t.title} summary={t.lede} />
        <p className="text-sm text-muted-foreground">{t.privacy}</p>
      </header>
      <section className="flex flex-col items-stretch gap-3 rounded-[var(--radius)] border border-border p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <FileButton label={t.choose} accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={ended || access?.state === "unavailable" || preview.isPending} onFile={picked => { void choose(picked); }} />
        {preview.isPending ? <span className="text-sm">{t.reading}</span> : null}
        {status ? <span className="text-sm font-medium" role="status" data-trial-state={ended ? "trial_ended" : access?.state}>{status}</span> : null}
      </section>
      {message ? <p className="text-sm text-destructive" role="alert">{message}</p> : null}
      {accessQuery.error && !access ? <p className="text-sm text-destructive" role="alert">{errorText(accessQuery.error)}</p> : null}

      {view ? (
        <section className="space-y-5" data-preview>
          {view.errors.length ? <ul className="space-y-1 text-sm text-destructive">{view.errors.map((e, i) => <li key={i}>{problem(e.code, e.detail)}</li>)}</ul> : null}
          {view.manpower.length ? (
            <div className="space-y-2">
              {view.checks.manpower.stated?.total != null && view.checks.manpower.stated.total !== view.checks.manpower.computed.total ? <p className="rounded-[var(--radius)] border border-destructive p-3 text-sm font-medium text-destructive" role="note">{t.fileSays(view.checks.manpower.stated.total, view.checks.manpower.computed.total)}</p> : null}
              <Rows label={t.sections.manpower} rows={view.manpower} columns={[{ label: t.company, value: row => row.company, text: true }, { label: t.direct, value: row => row.direct ?? "" }, { label: t.indirect, value: row => row.indirect ?? "" }, { label: t.total, value: row => row.total ?? "" }]} />
            </div>) : null}
          {view.equipment.length ? <Rows label={t.sections.equipment} rows={view.equipment} columns={[{ label: t.name, value: row => row.name, text: true }, { label: t.quantity, value: row => row.quantity ?? "" }]} /> : null}
          {view.work.length ? <Rows label={t.sections.work} rows={view.work} columns={[{ label: t.activity, value: row => row.activity, text: true }, { label: t.unit, value: row => row.unit ?? "", text: true }, { label: t.planned, value: row => row.planned ?? "" }, { label: t.actual, value: row => row.actual ?? "" }, { label: t.variance, value: row => row.variance ?? "" }]} /> : null}
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t.problems}</h2>
            {view.warnings.length ? <ul className="list-disc space-y-1 ps-5 text-sm">{view.warnings.map((w, i) => <li key={i}>{problem(w.code, w.detail)}</li>)}</ul> : <p className="text-sm text-muted-foreground">{t.none}</p>}
            {view.photoCount ? <p className="text-sm text-muted-foreground">{t.photos(view.photoCount)}</p> : null}
          </div>
        </section>
      ) : null}

      <section className="flex flex-wrap items-center gap-3">
        <Button onClick={download} disabled={!access?.exportAllowed || !file || exporter.isPending}>{t.exportBtn}</Button>
        {!access?.exportAllowed ? <span className="text-sm text-muted-foreground">{t.exportLocked}</span> : null}
      </section>
    </main>
  );
}
