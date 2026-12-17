// Q-82 (the owner, I3 03-12 (3)): the site record (field_reports) in the entries table — one row per record with its fields, and «edit» on a field, like Excel
// (double-click). A record is kept as it was entered: the edit is written by the server as a correction beside it (server/siteRecordEntries.ts, 0065), with its
// audit row; the table shows the corrected value, marked, with what was entered beside it.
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
type RecordField = "workforceCount" | "shift" | "weather" | "summary";
const FIELDS: RecordField[] = ["workforceCount", "shift", "weather", "summary"];
type Status = "draft" | "submitted" | "reviewed" | "approved" | "rejected";

const text = {
  ar: {
    title: "سجل الموقع", intro: "كل سجل موقع صفاً: حقوله كما أُدخلت. انقر مرتين على حقل لتصحيحه. السجل لا يُكتب فوقه: يُضاف تصحيح بجانبه بأثر في السجل، ويظهر المصحَّح هنا وبجانبه ما أُدخل.",
    from: "من تاريخ", to: "إلى تاريخ", status: "الحالة", all: "الكل", date: "التاريخ", number: "الرقم", type: "النوع", by: "أدخله", save: "حفظ", cancel: "إلغاء",
    saved: "سُجّل التصحيح بجانب السجل.", entered: "أُدخل", corrected: "مصحَّح", locked: "غير مسموح", none: "لا سجلات بهذه التصفية.", cut: "القائمة أطول من الحد: ضيّق التواريخ.",
    fields: { workforceCount: "العمالة", shift: "الوردية", weather: "الطقس", summary: "الملخص" },
    shifts: { day: "نهارية", night: "ليلية" }, types: { daily: "يومي", inspection: "فحص", progress: "إنجاز" },
    statuses: { draft: "مسودة", submitted: "مُرسل", reviewed: "مُراجَع", approved: "معتمد", rejected: "مرفوض" },
  },
  en: {
    title: "Site record", intro: "Each site record in a row: its fields as entered. Double-click a field to correct it. A record is never written over: a correction is added beside it, traced in the log, and the corrected value shows here with what was entered beside it.",
    from: "From", to: "To", status: "Status", all: "All", date: "Date", number: "No.", type: "Type", by: "Entered by", save: "Save", cancel: "Cancel",
    saved: "The correction was recorded beside the record.", entered: "Entered", corrected: "Corrected", locked: "Not allowed", none: "No records with this filter.", cut: "The list is longer than the limit: narrow the dates.",
    fields: { workforceCount: "Workforce", shift: "Shift", weather: "Weather", summary: "Summary" },
    shifts: { day: "Day", night: "Night" }, types: { daily: "Daily", inspection: "Inspection", progress: "Progress" },
    statuses: { draft: "Draft", submitted: "Submitted", reviewed: "Reviewed", approved: "Approved", rejected: "Rejected" },
  },
  ur: {
    title: "سائٹ ریکارڈ", intro: "ہر سائٹ ریکارڈ ایک قطار میں: درج کیے گئے خانے۔ درستی کے لیے کسی خانے پر دو بار کلک کریں۔ ریکارڈ پر کبھی اوور رائٹ نہیں ہوتا: اس کے ساتھ ایک درستی شامل ہوتی ہے، لاگ میں نشان کے ساتھ، اور درست قدر یہاں درج قدر کے ساتھ دکھتی ہے۔",
    from: "تاریخ سے", to: "تاریخ تک", status: "حالت", all: "سب", date: "تاریخ", number: "نمبر", type: "قسم", by: "درج کنندہ", save: "محفوظ", cancel: "منسوخ",
    saved: "درستی ریکارڈ کے ساتھ درج ہو گئی۔", entered: "درج شدہ", corrected: "درست شدہ", locked: "اجازت نہیں", none: "اس فلٹر کے ساتھ کوئی ریکارڈ نہیں۔", cut: "فہرست حد سے لمبی ہے: تاریخیں محدود کریں۔",
    fields: { workforceCount: "افرادی قوت", shift: "شفٹ", weather: "موسم", summary: "خلاصہ" },
    shifts: { day: "دن", night: "رات" }, types: { daily: "روزانہ", inspection: "معائنہ", progress: "پیش رفت" },
    statuses: { draft: "مسودہ", submitted: "بھیجا گیا", reviewed: "جائزہ شدہ", approved: "منظور شدہ", rejected: "مسترد" },
  },
};

const siteDay = (value: string | Date) => new Date(new Date(value).getTime() + 3 * 3_600_000).toISOString().slice(0, 10);

export default function SiteRecordEntries({ tenantId, projectId, from, to, setFrom, setTo, today }: { tenantId: string; projectId: string; from: string; to: string; setFrom: (value: string) => void; setTo: (value: string) => void; today: string }) {
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const [status, setStatus] = useState(ALL);
  const [editing, setEditing] = useState<{ reportId: string; field: RecordField; value: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const query = trpc.pmc.siteRecordEntries.useQuery({ tenantId, projectId, from: from || undefined, to: to || undefined, ...(status !== ALL ? { status: status as Status } : {}) }, { enabled: Boolean(tenantId && projectId) });
  const correct = trpc.pmc.correctSiteRecordField.useMutation({ onSuccess: () => { setNotice(t.saved); setEditing(null); void utils.pmc.invalidate(); } });
  const records = query.data?.records ?? [];
  const statusLabel = (value: string) => (t.statuses as Record<string, string>)[value] ?? value;
  const statuses = [{ value: ALL, label: t.all }, ...Object.keys(t.statuses).map(value => ({ value, label: statusLabel(value) }))];
  const display = (field: RecordField, value: string) => field === "shift" ? ((t.shifts as Record<string, string>)[value] ?? value) : value;

  const recordSort = useTableSort(records, { date: (r: (typeof records)[number]) => new Date(r.reportedAt), number: (r: (typeof records)[number]) => r.reportNumber, type: (r: (typeof records)[number]) => (t.types as Record<string, string>)[r.reportType] ?? r.reportType, by: (r: (typeof records)[number]) => r.createdByName, status: (r: (typeof records)[number]) => statusLabel(r.status) });
  return (
    <div className="flex flex-col gap-4" data-site-record-entries>
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <div className="grid gap-3 rounded-[var(--radius)] border border-border bg-card p-4 sm:grid-cols-3" data-site-record-filters>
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
          <table className="w-full min-w-[60rem] border-collapse text-sm" data-site-record-table>
            <thead className="bg-muted/60">
              <tr>
                <th aria-sort={recordSort.ariaSort("date")} className="p-1 text-start">{recordSort.header("date", t.date)}</th><th aria-sort={recordSort.ariaSort("number")} className="p-1 text-start">{recordSort.header("number", t.number)}</th><th aria-sort={recordSort.ariaSort("type")} className="p-1 text-start">{recordSort.header("type", t.type)}</th><th aria-sort={recordSort.ariaSort("by")} className="p-1 text-start">{recordSort.header("by", t.by)}</th><th aria-sort={recordSort.ariaSort("status")} className="p-1 text-start">{recordSort.header("status", t.status)}</th>
                {FIELDS.map(field => <th key={field} className="p-2 text-start">{t.fields[field]}</th>)}
              </tr>
            </thead>
            <tbody>
              {recordSort.rows.map(record => (
                <tr key={record.id} className="border-t border-border align-top" data-site-record-row={record.canCorrect ? "open" : "locked"}>
                  <td className="whitespace-nowrap p-2"><Link href={`/projects/${tenantId}/${projectId}/field-records`} className="font-medium text-primary underline-offset-4 hover:underline"><bdi dir="ltr">{siteDay(record.reportedAt)}</bdi></Link></td>
                  <td className="p-2"><bdi dir="ltr">{record.reportNumber}</bdi></td>
                  <td className="p-2">{(t.types as Record<string, string>)[record.reportType] ?? record.reportType}</td>
                  <td className="p-2">{record.createdByName ?? "—"}</td>
                  <td className="p-2"><Badge tone={record.status === "approved" ? "success" : record.status === "rejected" ? "danger" : "neutral"}>{statusLabel(record.status)}</Badge>
                    {!record.canCorrect ? <div className="mt-1 text-xs text-muted-foreground">{t.locked}</div> : null}</td>
                  {FIELDS.map(field => {
                    const entered = record.figures[field];
                    const corrected = (record.corrected as Partial<Record<RecordField, string>>)[field];
                    const shown = corrected ?? entered;
                    const isEditing = editing?.reportId === record.id && editing.field === field;
                    const typed = editing?.value.trim() ?? "";
                    return (
                      <td key={field} className={field === "summary" ? "max-w-[18rem] p-2" : "whitespace-nowrap p-2"} data-site-record-cell={field}
                        onDoubleClick={() => record.canCorrect && !isEditing && setEditing({ reportId: record.id, field, value: shown === "—" ? "" : shown })}>
                        {isEditing ? (
                          <div className="flex flex-col gap-2">
                            {field === "shift"
                              ? <Select aria-label={t.fields.shift} options={[{ value: "day", label: t.shifts.day }, { value: "night", label: t.shifts.night }]} value={editing.value} onValueChange={value => setEditing({ ...editing, value })} />
                              : field === "summary"
                                ? <textarea aria-label={t.fields.summary} className="min-h-20 w-full rounded-lg border border-input bg-background p-2" maxLength={10000} value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} />
                                : <TextInput aria-label={t.fields[field]} dir={field === "workforceCount" ? "ltr" : undefined} inputMode={field === "workforceCount" ? "numeric" : undefined} maxLength={field === "weather" ? 160 : undefined} value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} />}
                            <div className="flex gap-2">
                              <Button size="sm" disabled={correct.isPending || typed === (shown === "—" ? "" : shown)} onClick={() => correct.mutate({ tenantId, projectId, reportId: record.id, field, value: editing.value })}>{t.save}</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>{t.cancel}</Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span className={record.canCorrect ? "cursor-text underline decoration-dotted underline-offset-4" : undefined}>{field === "workforceCount" ? <bdi dir="ltr">{shown}</bdi> : field === "summary" ? <span className="line-clamp-3">{shown}</span> : display(field, shown)}</span>
                            {corrected !== undefined ? <div className="mt-1 text-xs text-muted-foreground" data-site-record-corrected><Badge tone="warning">{t.corrected}</Badge> {t.entered}: <bdi dir={field === "workforceCount" ? "ltr" : undefined}>{display(field, entered)}</bdi></div> : null}
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {records.length === 0 ? <tr><td colSpan={5 + FIELDS.length} className="p-6 text-center text-muted-foreground">{t.none}</td></tr> : null}
            </tbody>
          </table>
        </TableScroll>
      ) : null}
    </div>
  );
}
