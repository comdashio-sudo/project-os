// Q-82 batch 2 (the owner, 02-12): the daily reports in the entries table — one row per report with its figures, and «edit» on a figure, like Excel
// (double-click). A sent or approved report is frozen: the edit is written by the server as a correction beside the report (server/dailyReportEntries.ts),
// with its audit row; the table shows the corrected figure, marked, with what was sent beside it. A draft is edited in the report screen itself.
import React, { useState } from "react";
import { Link } from "wouter";
import { Badge, Button, Field, Select, TableScroll, TextInput } from "@/components/ds";
import { SourceNotice } from "@/components/SectionResilience";
import { LoadingState } from "@/components/ScreenStates";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { useTableSort } from "@/components/ds/DataTable";

const ALL = "__all";
type ReportField = "mainLabourCount" | "subLabourCount" | "workHours" | "remainingDays" | "dayProgressPercent" | "summary" | "obstacles" | "recommendations";
const FIELDS: ReportField[] = ["mainLabourCount", "subLabourCount", "workHours", "remainingDays", "dayProgressPercent", "summary", "obstacles", "recommendations"];
const NUMERIC = new Set<ReportField>(["mainLabourCount", "subLabourCount", "workHours", "remainingDays", "dayProgressPercent"]);

const text = {
  ar: {
    title: "التقارير اليومية", intro: "كل تقرير يومي صفاً: أرقامه كما أُرسلت. انقر مرتين على رقم أو ملاحظة لتصحيحها. التقرير المُرسل لا يُكتب فوقه: يُضاف تصحيح بجانبه بأثر في السجل، ويظهر الرقم المصحَّح هنا وفي التقرير.",
    from: "من تاريخ", to: "إلى تاريخ", status: "حالة التقرير", all: "الكل", date: "التاريخ", number: "الرقم", by: "أعدّه", save: "حفظ", cancel: "إلغاء",
    saved: "سُجّل التصحيح بجانب التقرير.", sent: "أُرسل", corrected: "مصحَّح", draft: "لم يُرسل بعد: يُعدَّل من شاشة التقرير", locked: "غير مسموح", open: "فتح", none: "لا تقارير بهذه التصفية.", cut: "القائمة أطول من الحد: ضيّق التواريخ.",
    fields: { mainLabourCount: "عمالة رئيسية", subLabourCount: "عمالة مقاولين", workHours: "ساعات العمل", remainingDays: "الأيام المتبقية", dayProgressPercent: "إنجاز اليوم %", summary: "الملخص", obstacles: "المعوقات", recommendations: "التوصيات" },
    statuses: { draft: "مُدخل", submitted: "مُرسل", approved: "معتمد", rejected: "مرفوض" },
  },
  en: {
    title: "Daily reports", intro: "Each daily report in a row: its figures as sent. Double-click a figure or a note to correct it. A sent report is never written over: a correction is added beside it, traced in the log, and the corrected figure shows here and in the report.",
    from: "From", to: "To", status: "Report status", all: "All", date: "Date", number: "No.", by: "Prepared by", save: "Save", cancel: "Cancel",
    saved: "The correction was recorded beside the report.", sent: "Sent", corrected: "Corrected", draft: "Not sent yet: edited in the report screen", locked: "Not allowed", open: "Open", none: "No reports with this filter.", cut: "The list is longer than the limit: narrow the dates.",
    fields: { mainLabourCount: "Main labour", subLabourCount: "Subcontractor labour", workHours: "Work hours", remainingDays: "Days remaining", dayProgressPercent: "Day progress %", summary: "Summary", obstacles: "Obstacles", recommendations: "Recommendations" },
    statuses: { draft: "Entered", submitted: "Submitted", approved: "Approved", rejected: "Rejected" },
  },
  ur: {
    title: "روزانہ رپورٹیں", intro: "ہر روزانہ رپورٹ ایک قطار میں: بھیجے گئے اعداد۔ درستی کے لیے کسی عدد یا نوٹ پر دو بار کلک کریں۔ بھیجی گئی رپورٹ پر کبھی اوور رائٹ نہیں ہوتا: اس کے ساتھ ایک درستی شامل ہوتی ہے، لاگ میں نشان کے ساتھ، اور درست عدد یہاں اور رپورٹ میں دکھتا ہے۔",
    from: "تاریخ سے", to: "تاریخ تک", status: "رپورٹ کی حالت", all: "سب", date: "تاریخ", number: "نمبر", by: "تیار کنندہ", save: "محفوظ", cancel: "منسوخ",
    saved: "درستی رپورٹ کے ساتھ درج ہو گئی۔", sent: "بھیجا گیا", corrected: "درست شدہ", draft: "ابھی نہیں بھیجی گئی: رپورٹ اسکرین سے ترمیم ہوتی ہے", locked: "اجازت نہیں", open: "کھولیں", none: "اس فلٹر کے ساتھ کوئی رپورٹ نہیں۔", cut: "فہرست حد سے لمبی ہے: تاریخیں محدود کریں۔",
    fields: { mainLabourCount: "مرکزی مزدور", subLabourCount: "ذیلی ٹھیکیدار مزدور", workHours: "کام کے گھنٹے", remainingDays: "باقی دن", dayProgressPercent: "دن کی پیش رفت %", summary: "خلاصہ", obstacles: "رکاوٹیں", recommendations: "سفارشات" },
    statuses: { draft: "درج شدہ", submitted: "بھیجا گیا", approved: "منظور شدہ", rejected: "مسترد" },
  },
};

export default function DailyReportEntries({ tenantId, projectId, from, to, setFrom, setTo, today }: { tenantId: string; projectId: string; from: string; to: string; setFrom: (value: string) => void; setTo: (value: string) => void; today: string }) {
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const [status, setStatus] = useState(ALL);
  const [editing, setEditing] = useState<{ reportId: string; field: ReportField; value: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const query = trpc.pmc.reportEntries.useQuery({ tenantId, projectId, from: from || undefined, to: to || undefined, ...(status !== ALL ? { status: status as "submitted" } : {}) }, { enabled: Boolean(tenantId && projectId) });
  const correct = trpc.pmc.correctReportField.useMutation({ onSuccess: () => { setNotice(t.saved); setEditing(null); void utils.pmc.invalidate(); } });
  const reports = query.data?.reports ?? [];
  const statusLabel = (value: string) => (t.statuses as Record<string, string>)[value] ?? value;
  const statuses = [{ value: ALL, label: t.all }, ...Object.keys(t.statuses).map(value => ({ value, label: statusLabel(value) }))];

  const reportSort = useTableSort(reports, { date: (r: (typeof reports)[number]) => r.reportDate, number: (r: (typeof reports)[number]) => r.reportNumber, by: (r: (typeof reports)[number]) => r.preparedByName, status: (r: (typeof reports)[number]) => statusLabel(r.status) });
  return (
    <div className="flex flex-col gap-4" data-report-entries>
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <div className="grid gap-3 rounded-[var(--radius)] border border-border bg-card p-4 sm:grid-cols-3" data-report-entries-filters>
        <Field label={t.from}>{props => <TextInput {...props} type="date" dir="ltr" max={to || today} value={from} onChange={event => setFrom(event.target.value)} />}</Field>
        <Field label={t.to}>{props => <TextInput {...props} type="date" dir="ltr" min={from || undefined} max={today} value={to} onChange={event => setTo(event.target.value)} />}</Field>
        <Field label={t.status}>{props => <Select id={props.id} options={statuses} value={status} onValueChange={setStatus} />}</Field>
      </div>
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      {notice ? <p role="status" className="rounded-xl bg-success/10 px-4 py-3 text-sm ring-1 ring-success/30">{notice}</p> : null}
      {correct.error ? <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm ring-1 ring-destructive/30">{getLocalizedProjectError(correct.error, language)}</p> : null}
      {query.isLoading ? <LoadingState isArabic={isArabic} shape="list" rows={4} /> : null}
      {query.data?.truncated ? <p role="note" className="rounded-xl bg-warning/10 px-4 py-3 text-sm ring-1 ring-warning/30">{t.cut}</p> : null}
      {query.data ? (
        <TableScroll label={t.title}>
          <table className="w-full min-w-[72rem] border-collapse text-sm" data-report-entries-table>
            <thead className="bg-muted/60">
              <tr>
                <th aria-sort={reportSort.ariaSort("date")} className="p-1 text-start">{reportSort.header("date", t.date)}</th><th aria-sort={reportSort.ariaSort("number")} className="p-1 text-start">{reportSort.header("number", t.number)}</th><th aria-sort={reportSort.ariaSort("by")} className="p-1 text-start">{reportSort.header("by", t.by)}</th><th aria-sort={reportSort.ariaSort("status")} className="p-1 text-start">{reportSort.header("status", t.status)}</th>
                {FIELDS.map(field => <th key={field} className="p-2 text-start">{t.fields[field]}</th>)}
              </tr>
            </thead>
            <tbody>
              {reportSort.rows.map(report => (
                <tr key={report.id} className="border-t border-border align-top" data-report-row={report.canCorrect ? "open" : report.status === "draft" ? "draft" : "locked"}>
                  <td className="whitespace-nowrap p-2"><Link href={`/m/${tenantId}/${projectId}/report?date=${report.reportDate}`} className="font-medium text-primary underline-offset-4 hover:underline"><bdi dir="ltr">{report.reportDate}</bdi></Link></td>
                  <td className="p-2"><bdi dir="ltr">{report.reportNumber ?? "—"}</bdi></td>
                  <td className="p-2">{report.preparedByName ?? "—"}</td>
                  <td className="p-2"><Badge tone={report.status === "approved" ? "success" : report.status === "rejected" ? "danger" : "neutral"}>{statusLabel(report.status)}</Badge>
                    {!report.canCorrect ? <div className="mt-1 text-xs text-muted-foreground">{report.status === "draft" ? t.draft : t.locked}</div> : null}</td>
                  {FIELDS.map(field => {
                    const sent = report.figures[field];
                    const corrected = (report.corrected as Partial<Record<ReportField, string>>)[field];
                    const shown = corrected ?? sent;
                    const isEditing = editing?.reportId === report.id && editing.field === field;
                    return (
                      <td key={field} className={NUMERIC.has(field) ? "whitespace-nowrap p-2" : "max-w-[16rem] p-2"} data-report-cell={field}
                        onDoubleClick={() => report.canCorrect && !isEditing && setEditing({ reportId: report.id, field, value: shown === "—" ? "" : shown })}>
                        {isEditing ? (
                          <div className="flex flex-col gap-2">
                            {NUMERIC.has(field)
                              ? <TextInput aria-label={t.fields[field]} dir="ltr" inputMode="decimal" value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} />
                              : <textarea aria-label={t.fields[field]} className="min-h-20 w-full rounded-lg border border-input bg-background p-2" maxLength={5000} value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} />}
                            <div className="flex gap-2">
                              <Button size="sm" disabled={correct.isPending || editing.value.trim() === (shown === "—" ? "" : shown)} onClick={() => correct.mutate({ tenantId, projectId, reportId: report.id, field, value: editing.value })}>{t.save}</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>{t.cancel}</Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span className={report.canCorrect ? "cursor-text underline decoration-dotted underline-offset-4" : undefined}>{NUMERIC.has(field) ? <bdi dir="ltr">{shown}</bdi> : <span className="line-clamp-3">{shown}</span>}</span>
                            {corrected !== undefined ? <div className="mt-1 text-xs text-muted-foreground" data-report-corrected><Badge tone="warning">{t.corrected}</Badge> {t.sent}: <bdi dir={NUMERIC.has(field) ? "ltr" : undefined}>{sent}</bdi></div> : null}
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {reports.length === 0 ? <tr><td colSpan={4 + FIELDS.length} className="p-6 text-center text-muted-foreground">{t.none}</td></tr> : null}
            </tbody>
          </table>
        </TableScroll>
      ) : null}
    </div>
  );
}
