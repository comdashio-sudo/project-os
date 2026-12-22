import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { Button, Field, TableScroll, TextInput, formatDate, formatNumber } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { WriteGate, useCan } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { NahedhBilling } from "./NahedhBilling";
import { NahedhWeightsImport } from "./NahedhWeightsImport";

// Owner's order 2026-12-20: «تقرير أوزان بنود المشروع» on the progress screen — the matrix (units × items, weights, divisions) in the owner's Excel layout as
// of a day (the last day of the chosen month by default), and the month-end files the platform stores every month, each downloadable. Storing a past month
// now is for whoever manages the project's PMC. Every figure is the server's (server/pmcWeightsReport.ts).
export const WEIGHTS_REPORT_TEXT = {
  ar: {
    title: "التقارير الشهرية — تقرير أوزان بنود المشروع", intro: "مصفوفة إنجاز كل وحدة في كل بند بأوزانه وأقسامه، بشكل ملف Excel المعتمد، حتى نهاية اليوم المختار بتوقيت الرياض. يُحفظ تقرير كل شهر تلقائيًا بعد آخر يوم فيه.",
    month: "الشهر", asOf: "حتى تاريخ", export: "تصدير Excel", store: "حفظ تقرير الشهر", stored: "التقارير المحفوظة", none: "لا تقارير محفوظة بعد. يُحفظ أول تقرير بعد نهاية الشهر.", download: "تنزيل",
    columns: { month: "الشهر", source: "المصدر", asOf: "حتى تاريخ", units: "الوحدات", items: "البنود", progress: "الإنجاز الموزون", by: "أُنشئ" }, automatic: "تلقائيًا", manual: "يدويًا", sourcePlatform: "المنصة", sourceNahedh: "ناهض (الاستشاري)", loading: "جارٍ التحميل…",
    exported: (units: number, items: number, progress: string) => `صُدِّر التقرير: ${units} وحدة × ${items} بند، الإنجاز الموزون ${progress}%.`,
    noWeights: "لا جدول أوزان لهذا المشروع. يظهر التقرير بعد استيراد جدول الأوزان والوحدات في PMC.", noAccess: "تقرير الأوزان لمن يقرأ PMC في هذا المشروع.", headerExport: "تقرير الأوزان (Excel)", billing: "الفوترة",
  },
  en: {
    title: "Monthly reports — project items weights report", intro: "Every unit's progress in every item, with its weights and divisions, in the approved Excel layout, up to the end of the chosen day in Riyadh. Each month's report is stored automatically after its last day.",
    month: "Month", asOf: "As of", export: "Export Excel", store: "Store the month's report", stored: "Stored reports", none: "No stored reports yet. The first is stored after the month ends.", download: "Download",
    columns: { month: "Month", source: "Source", asOf: "As of", units: "Units", items: "Items", progress: "Weighted progress", by: "Created" }, automatic: "automatically", manual: "by hand", sourcePlatform: "Platform", sourceNahedh: "Nahedh (consultant)", loading: "Loading…",
    exported: (units: number, items: number, progress: string) => `Report exported: ${units} units × ${items} items, weighted progress ${progress}%.`,
    noWeights: "No weights table for this project. The report appears once the weights table and the units are imported in PMC.", noAccess: "The weights report is for those who read the PMC of this project.", headerExport: "Weights report (Excel)", billing: "Billing",
  },
  ur: {
    title: "ماہانہ رپورٹیں — منصوبے کی اشیاء کے اوزان کی رپورٹ", intro: "ہر یونٹ کی ہر شے میں پیش رفت، اس کے اوزان اور شعبوں کے ساتھ، منظور شدہ Excel شکل میں، ریاض کے وقت کے مطابق منتخب دن کے اختتام تک۔ ہر مہینے کی رپورٹ اس کے آخری دن کے بعد خود بخود محفوظ ہوتی ہے۔",
    month: "مہینہ", asOf: "تاریخ تک", export: "Excel برآمد کریں", store: "مہینے کی رپورٹ محفوظ کریں", stored: "محفوظ رپورٹیں", none: "ابھی کوئی محفوظ رپورٹ نہیں۔ پہلی رپورٹ مہینہ ختم ہونے کے بعد محفوظ ہوگی۔", download: "ڈاؤن لوڈ",
    columns: { month: "مہینہ", source: "ماخذ", asOf: "تاریخ تک", units: "یونٹس", items: "اشیاء", progress: "وزنی پیش رفت", by: "بنائی گئی" }, automatic: "خود بخود", manual: "دستی طور پر", sourcePlatform: "پلیٹ فارم", sourceNahedh: "ناہض (مشیر)", loading: "لوڈ ہو رہا ہے…",
    exported: (units: number, items: number, progress: string) => `رپورٹ برآمد ہو گئی: ${units} یونٹس × ${items} اشیاء، وزنی پیش رفت ${progress}%۔`,
    noWeights: "اس منصوبے کے لیے اوزان کی کوئی جدول نہیں۔ PMC میں اوزان کی جدول اور یونٹس درآمد ہونے کے بعد رپورٹ ظاہر ہوگی۔", noAccess: "اوزان کی رپورٹ اس منصوبے کی PMC پڑھنے والوں کے لیے ہے۔", headerExport: "اوزان کی رپورٹ (Excel)", billing: "بلنگ",
  },
};

/** The last day of a month «YYYY-MM». */
export const lastDayOf = (month: string) => { const [year, m] = month.split("-").map(Number); return new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10); };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function saveBase64(fileName: string, base64: string) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a"); link.href = url; link.download = fileName; link.click(); URL.revokeObjectURL(url);
}

/** The project has no PMC weights to report on: the PMC licence is missing (the server refuses the read for it), or no weights table was imported. */
export const weightsMissing = (list: { data?: { hasWeights?: boolean }; error?: { message?: string } | null }) =>
  list.data?.hasWeights === false || list.error?.message === "PROJECT_OS_LICENSE_FEATURE_NOT_AVAILABLE";

/** «Weights report (Excel)» for a page's header: the report as of the last day of the page's month, the same export as the section's own button. */
export function WeightsReportExportButton({ tenantId, projectId, month }: { tenantId: string; projectId: string; month: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WEIGHTS_REPORT_TEXT);
  const list = trpc.pmc.weightsReports.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId) });
  const exportReport = trpc.pmc.exportWeightsReport.useMutation({ onSuccess: file => saveBase64(file.fileName, file.base64) });
  if (!MONTH.test(month) || !list.data || weightsMissing(list)) return null;
  return (
    <Button type="button" variant="secondary" className="min-h-11" icon={<FileSpreadsheet className="h-4 w-4" />} loading={exportReport.isPending} data-weights-header-export=""
      aria-describedby={exportReport.error ? "weights-header-export-error" : undefined} onClick={() => exportReport.mutate({ tenantId, projectId, asOf: lastDayOf(month), locale: language })}>
      {t.headerExport}{exportReport.error ? <span id="weights-header-export-error" role="alert" className="sr-only">{getLocalizedProjectError(exportReport.error, language)}</span> : null}
    </Button>
  );
}

export function MonthlyWeightsReports({ tenantId, projectId, month: pageMonth }: { tenantId: string; projectId: string; /** the month chosen on the page around it (the monthly report), chosen here too */ month?: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WEIGHTS_REPORT_TEXT);
  const scope = { tenantId, projectId };
  const list = trpc.pmc.weightsReports.useQuery(scope, { enabled: Boolean(tenantId && projectId) });
  // the month whose report is due (the one that has just ended in Riyadh), as the server says; until it answers, last month by this browser's clock
  const fallback = (() => { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7); })();
  const [month, setMonth] = useState<string | null>(null);
  const [asOf, setAsOf] = useState<string | null>(null);
  // a new month on the page around it is chosen here again
  useEffect(() => { setMonth(null); setAsOf(null); }, [pageMonth]);
  const chosenMonth = month ?? (pageMonth && MONTH.test(pageMonth) ? pageMonth : null) ?? list.data?.monthDue ?? fallback;
  const chosenDay = asOf ?? lastDayOf(chosenMonth);
  const [notice, setNotice] = useState<string | null>(null);
  const seesMoney = useCan("project.budget.manage", projectId); // the server refuses the amounts without it (wo22Shared.ts)
  const [billing, setBilling] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const exportReport = trpc.pmc.exportWeightsReport.useMutation({ onSuccess: file => { saveBase64(file.fileName, file.base64); setNotice(t.exported(file.units, file.items, formatNumber(file.progressPercent, 2))); } });
  const download = trpc.pmc.downloadWeightsReport.useMutation({ onSuccess: file => { const link = document.createElement("a"); link.href = file.url; link.download = file.fileName; link.rel = "noopener"; document.body.appendChild(link); link.click(); link.remove(); } });
  const store = trpc.pmc.storeWeightsReportMonth.useMutation({ onSuccess: () => utils.pmc.weightsReports.invalidate(scope) });
  const failure = exportReport.error ?? download.error ?? store.error;
  const reports = list.data?.reports ?? [];
  if (weightsMissing(list)) return (
    <section className="space-y-2 rounded-xl border border-border p-4" data-weights-reports="" data-weights-missing="">
      <h3 className="text-lg font-semibold">{t.title}</h3>
      <p role="note" className="text-sm text-muted-foreground">{t.noWeights}</p>
    </section>
  );
  return (
    <section className="space-y-3 rounded-xl border border-border p-4" data-weights-reports="">
      <h3 className="text-lg font-semibold">{t.title}</h3>
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t.month}>{props => <TextInput {...props} type="month" dir="ltr" className="min-h-11" value={chosenMonth} onChange={event => { if (MONTH.test(event.target.value)) { setMonth(event.target.value); setAsOf(null); } }} />}</Field>
        <Field label={t.asOf}>{props => <TextInput {...props} type="date" dir="ltr" className="min-h-11" value={chosenDay} onChange={event => { if (DAY.test(event.target.value)) setAsOf(event.target.value); }} />}</Field>
        <Button variant="secondary" className="min-h-11" icon={<FileSpreadsheet className="h-4 w-4" />} loading={exportReport.isPending} data-weights-export="" onClick={() => { setNotice(null); exportReport.mutate({ ...scope, asOf: chosenDay, locale: language }); }}>{t.export}</Button>
        <WriteGate permission="project.pmc.manage" projectId={projectId}>
          <Button variant="ghost" className="min-h-11" loading={store.isPending} data-weights-store="" onClick={() => store.mutate({ ...scope, month: chosenMonth })}>{t.store}</Button>
        </WriteGate>
      </div>
      <NahedhWeightsImport tenantId={tenantId} projectId={projectId} />
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {failure && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-soft-foreground">{getLocalizedProjectError(failure, language)}</p>}
      <h4 className="font-semibold">{t.stored}</h4>
      {list.isLoading ? <p className="text-sm text-muted-foreground">{t.loading}</p> : list.error ? <p role="alert" className="text-sm">{getLocalizedProjectError(list.error, language)}</p> : reports.length === 0 ? <p className="text-sm text-muted-foreground" data-weights-none="">{t.none}</p> : (
        <TableScroll label={t.stored}>
          <table className="w-full text-sm" data-weights-list="">
            <thead><tr>{[t.columns.month, t.columns.source, t.columns.asOf, t.columns.units, t.columns.items, t.columns.progress, t.columns.by, ""].map((label, index) => <th key={index} scope="col" className="p-2 text-start">{label}</th>)}</tr></thead>
            <tbody>{reports.map(report => (
              <tr key={report.id} className="border-t border-border">
                <td className="p-2"><bdi dir="ltr">{report.month}</bdi></td>
                <td className="p-2" data-weights-source={report.source ?? "platform"}>{report.source === "nahedh" ? t.sourceNahedh : t.sourcePlatform}</td>
                <td className="p-2">{formatDate(report.asOf, language)}</td>
                <td className="p-2">{formatNumber(report.units, 0)}</td>
                <td className="p-2">{formatNumber(report.items, 0)}</td>
                <td className="p-2">{formatNumber(report.progressPercent, 2)}%</td>
                <td className="p-2">{report.automatic ? t.automatic : t.manual}</td>
                <td className="flex flex-wrap gap-2 p-2"><Button variant="secondary" className="min-h-11" icon={<Download className="h-4 w-4" />} loading={download.isPending && download.variables?.reportId === report.id} onClick={() => download.mutate({ ...scope, reportId: report.id })}>{t.download}</Button>{seesMoney && report.source === "nahedh" && <Button variant="secondary" className="min-h-11" data-weights-billing={report.month} onClick={() => setBilling(report.id)}>{t.billing}</Button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </TableScroll>
      )}
      {billing && <NahedhBilling key={billing} tenantId={tenantId} projectId={projectId} reportId={billing} onClose={() => setBilling(null)} />}
    </section>
  );
}
