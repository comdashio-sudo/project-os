// Q-82 (the owner, 02-12): «سجل الإدخالات» — what the site entered (the progress update, a single cell, a daily report, an import), one row per villa
// activity change, in a table like Excel: filters by date, villa, person, activity and source; tick one row or many; «edit» the status on the cell itself
// (double-click), «delete» the ticked rows after a preview that counts them. Both are reverse saves on the server (server/pmcEntries.ts): the cell goes back
// to what it was before (or takes the new status), the map, the board and the reports follow, and nothing is erased — the log and the audit stay as they are.
import React, { useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { Badge, Button, Checkbox, Field, Modal, Segmented, Select, TableScroll, TextInput } from "@/components/ds";
import DailyReportEntries from "./DailyReportEntries";
import SiteRecordEntries from "./SiteRecordEntries";
import QcEntries from "./QcEntries";
import TrialData from "./TrialData";
import { formatDateTime } from "@/components/ds/format";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { SectionErrorBoundary, SourceNotice } from "@/components/SectionResilience";
import { LoadingState } from "@/components/ScreenStates";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { useTableSort } from "@/components/ds/DataTable";
import { activityItemLabel } from "@shared/activityCodes";

const ALL = "__all";
const text = {
  ar: {
    title: "سجل الإدخالات", intro: "كل ما أُدخل على الفلل صفاً صفاً: متى، ومن، والفيلا، والبند، وما كان وما صار. انقر مرتين على الحالة لتعديلها، أو حدّد صفوفاً واحذفها. الحذف يُعيد الفيلا إلى ما كانت عليه قبل الإدخال، ويبقى أثره في السجل.",
    from: "من تاريخ", to: "إلى تاريخ", villa: "الفيلا", person: "المستخدم", activity: "البند", source: "المصدر", all: "الكل",
    when: "التاريخ والوقت", who: "المستخدم", before: "قبل", after: "بعد", state: "الحالة", pick: "تحديد", pickAll: "تحديد الكل الظاهر",
    rows: "صفاً", chosen: "محدَّد", del: "حذف المحدَّد", save: "حفظ", cancel: "إلغاء", edited: "عُدّل الإدخال.", deleted: "حُذفت الإدخالات وعادت الفلل إلى ما قبلها.",
    previewTitle: "حذف الإدخالات المحدَّدة", previewLine: (entries: number, villas: number) => `سيُحذف ${entries} إدخالاً، وتعود ${villas} فيلا إلى حالتها قبلها. الأثر يبقى في السجل.`, confirm: "احذف",
    reversed: "محذوف/معدَّل", older: "ليس الأحدث", locked: "غير مسموح", none: "لا إدخالات بهذه التصفية.", cut: "القائمة أطول من الحد: ضيّق التواريخ.", unknown: "—", log: "سجل الإنجاز المجمّع",
    sources: { manual: "تحديث الإنجاز", import: "استيراد", dailyReport: "تقرير يومي", undo: "تراجع", cell: "خلية واحدة", qc: "استلام QC" },
    statuses: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", UNDER_REVIEW: "مكتمل · بانتظار المراجعة", COMPLETE: "مكتمل" },
    tabs: { villas: "إدخالات الفلل", reports: "التقارير اليومية", site: "سجل الموقع", qc: "استلام QC" }, tabsLabel: "نوع الإدخال", trial: "بيانات التجربة",
    rule: "مدير المشروع يعدّل ويحذف أي إدخال في مشروعه؛ وغيره إدخالاته هو خلال 24 ساعة.",
  },
  en: {
    title: "Entries", intro: "Everything entered on the villas, row by row: when, who, the villa, the activity, what it was and what it became. Double-click a status to edit it, or tick rows and delete them. A delete puts the villa back to what it was before the entry; the trace stays in the log.",
    from: "From", to: "To", villa: "Villa", person: "User", activity: "Activity", source: "Source", all: "All",
    when: "Date and time", who: "User", before: "Before", after: "After", state: "State", pick: "Select", pickAll: "Select all shown",
    rows: "rows", chosen: "selected", del: "Delete selected", save: "Save", cancel: "Cancel", edited: "Entry edited.", deleted: "Entries deleted; the villas went back to what they were.",
    previewTitle: "Delete the selected entries", previewLine: (entries: number, villas: number) => `${entries} entries will be deleted and ${villas} villas go back to their status before them. The trace stays in the log.`, confirm: "Delete",
    reversed: "Deleted/edited", older: "Not the latest", locked: "Not allowed", none: "No entries with this filter.", cut: "The list is longer than the limit: narrow the dates.", unknown: "—", log: "Grouped progress log",
    sources: { manual: "Progress update", import: "Import", dailyReport: "Daily report", undo: "Undo", cell: "Single cell", qc: "QC receipt" },
    statuses: { NOT_STARTED: "Not Started", IN_PROGRESS: "On Progress", UNDER_REVIEW: "Done · awaiting review", COMPLETE: "Done" },
    tabs: { villas: "Villa entries", reports: "Daily reports", site: "Site record", qc: "QC receipts" }, tabsLabel: "Kind of entry", trial: "Trial data",
    rule: "The project manager edits and deletes any entry of the project; anyone else, their own entries of the last 24 hours.",
  },
  ur: {
    title: "اندراجات", intro: "ولاز پر درج ہر چیز قطار بہ قطار: کب، کس نے، ولا، سرگرمی، پہلے کیا تھا اور کیا ہوا۔ حالت میں ترمیم کے لیے دو بار کلک کریں، یا قطاریں منتخب کر کے حذف کریں۔ حذف ولا کو اندراج سے پہلے کی حالت پر لوٹاتا ہے؛ نشان لاگ میں رہتا ہے۔",
    from: "تاریخ سے", to: "تاریخ تک", villa: "ولا", person: "صارف", activity: "سرگرمی", source: "ذریعہ", all: "سب",
    when: "تاریخ اور وقت", who: "صارف", before: "پہلے", after: "بعد", state: "کیفیت", pick: "منتخب", pickAll: "تمام دکھائی دینے والی منتخب کریں",
    rows: "قطاریں", chosen: "منتخب", del: "منتخب حذف کریں", save: "محفوظ", cancel: "منسوخ", edited: "اندراج میں ترمیم ہو گئی۔", deleted: "اندراجات حذف ہو گئے؛ ولاز پہلے کی حالت پر لوٹ گئے۔",
    previewTitle: "منتخب اندراجات حذف کریں", previewLine: (entries: number, villas: number) => `${entries} اندراجات حذف ہوں گے اور ${villas} ولاز پہلے کی حالت پر لوٹیں گے۔ نشان لاگ میں رہے گا۔`, confirm: "حذف کریں",
    reversed: "حذف/ترمیم شدہ", older: "تازہ ترین نہیں", locked: "اجازت نہیں", none: "اس فلٹر کے ساتھ کوئی اندراج نہیں۔", cut: "فہرست حد سے لمبی ہے: تاریخیں محدود کریں۔", unknown: "—", log: "مجموعی پیش رفت لاگ",
    sources: { manual: "پیش رفت اپ ڈیٹ", import: "درآمد", dailyReport: "روزانہ رپورٹ", undo: "واپسی", cell: "ایک خانہ", qc: "کیو سی وصولی" },
    statuses: { NOT_STARTED: "شروع نہیں", IN_PROGRESS: "جاری", UNDER_REVIEW: "زیر جائزہ", COMPLETE: "مکمل" },
    tabs: { villas: "ولا اندراجات", reports: "روزانہ رپورٹیں", site: "سائٹ ریکارڈ", qc: "کیو سی وصولی" }, tabsLabel: "اندراج کی قسم", trial: "آزمائشی ڈیٹا",
    rule: "پروجیکٹ مینیجر پروجیکٹ کے کسی بھی اندراج میں ترمیم اور حذف کر سکتا ہے؛ دیگر صرف پچھلے 24 گھنٹوں کے اپنے اندراجات۔",
  },
};

const siteToday = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
const daysBefore = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
type Status = "NOT_STARTED" | "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETE";

export default function EntriesTable() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const today = siteToday();
  const [from, setFrom] = useState(() => daysBefore(today, 30)); const [to, setTo] = useState(today);
  const [villa, setVilla] = useState(""); const [person, setPerson] = useState(ALL); const [activity, setActivity] = useState(ALL); const [source, setSource] = useState(ALL);
  const [tab, setTab] = useState<"villas" | "reports" | "site" | "qc">("villas");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<{ id: string; status: Status } | null>(null);
  const [preview, setPreview] = useState<{ entries: number; villas: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const query = trpc.pmc.entries.useQuery({
    tenantId, projectId, from: from || undefined, to: to || undefined, villa: villa.trim() || undefined,
    ...(person !== ALL ? { byUserId: Number(person) } : {}), ...(activity !== ALL ? { activityCode: activity } : {}), ...(source !== ALL ? { source: source as "manual" } : {}),
  }, { enabled: Boolean(tenantId && projectId) && tab === "villas" });
  const done = (message: string) => { setNotice(message); setChosen(new Set()); setEditing(null); setPreview(null); void utils.pmc.invalidate(); };
  const reverse = trpc.pmc.reverseEntries.useMutation();
  const edit = trpc.pmc.editEntry.useMutation({ onSuccess: () => done(t.edited) });
  const entries = query.data?.entries ?? [];
  const changeable = entries.filter(entry => entry.canChange);
  const statusLabel = (status: string | null) => (status ? (t.statuses as Record<string, string>)[status] ?? status : t.unknown);
  const sourceLabel = (value: string) => (t.sources as Record<string, string>)[value] ?? value;
  const entrySort = useTableSort(entries, { when: (e: (typeof entries)[number]) => new Date(e.at), who: (e: (typeof entries)[number]) => e.byName, villa: (e: (typeof entries)[number]) => e.villa, activity: (e: (typeof entries)[number]) => `${e.activityCode} ${e.activityName}`, before: (e: (typeof entries)[number]) => statusLabel(e.from), after: (e: (typeof entries)[number]) => statusLabel(e.to), source: (e: (typeof entries)[number]) => sourceLabel(e.source) });
  const people = useMemo(() => {
    const seen = new Map<number, string>();
    for (const entry of entries) if (entry.byUserId !== null && !seen.has(entry.byUserId)) seen.set(entry.byUserId, entry.byName ?? String(entry.byUserId));
    return [{ value: ALL, label: t.all }, ...Array.from(seen, ([id, name]) => ({ value: String(id), label: name }))];
  }, [entries, t.all]);
  const activities = useMemo(() => {
    const seen = new Map<string, string>();
    for (const entry of entries) if (!seen.has(entry.activityCode)) seen.set(entry.activityCode, entry.activityName);
    return [{ value: ALL, label: t.all }, ...Array.from(seen, ([code, name]) => ({ value: code, label: `${code} — ${name}` }))];
  }, [entries, t.all]);
  const sources = [{ value: ALL, label: t.all }, ...Object.keys(t.sources).map(value => ({ value, label: sourceLabel(value) }))];
  const statusOptions = (Object.keys(t.statuses) as Status[]).map(value => ({ value, label: statusLabel(value) }));
  const toggle = (id: string) => setChosen(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allChosen = changeable.length > 0 && changeable.every(entry => chosen.has(entry.id));
  const error = reverse.error ?? edit.error;
  const errorVillas = (error as { data?: unknown; shape?: { data?: { cause?: { villas?: string[] } } } } | null)?.shape?.data?.cause?.villas;

  const askDelete = async () => {
    setNotice(null);
    const ids = Array.from(chosen);
    const result = await reverse.mutateAsync({ tenantId, projectId, ids, dryRun: true }).catch(() => null);
    if (result) setPreview({ entries: result.entries, villas: result.villas });
  };
  const confirmDelete = async () => {
    const ids = Array.from(chosen);
    const result = await reverse.mutateAsync({ tenantId, projectId, ids }).catch(() => null);
    if (result?.written) done(t.deleted); else setPreview(null);
  };

  return (
    <PageMain className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle title={t.title} description={t.intro} />
      <p className="text-sm text-muted-foreground" data-entries-rule>{t.rule}</p>
      <Link href={`/projects/${tenantId}/${projectId}/progress-log`} className="inline-flex min-h-11 items-center self-start rounded-lg border border-border px-4 font-medium text-primary">{t.log}</Link>
      <Segmented label={t.tabsLabel} value={tab} onValueChange={value => setTab(value as "villas" | "reports" | "site" | "qc")} options={[{ value: "villas", label: t.tabs.villas }, { value: "reports", label: t.tabs.reports }, { value: "site", label: t.tabs.site }, { value: "qc", label: t.tabs.qc }]} />
      {tab === "reports" ? <SectionErrorBoundary key="reports" title={t.tabs.reports} isArabic={isArabic}><DailyReportEntries tenantId={tenantId} projectId={projectId} from={from} to={to} setFrom={setFrom} setTo={setTo} today={today} /></SectionErrorBoundary>
        : tab === "site" ? <SectionErrorBoundary key="site" title={t.tabs.site} isArabic={isArabic}><SiteRecordEntries tenantId={tenantId} projectId={projectId} from={from} to={to} setFrom={setFrom} setTo={setTo} today={today} /></SectionErrorBoundary>
        : tab === "qc" ? <SectionErrorBoundary key="qc" title={t.tabs.qc} isArabic={isArabic}><QcEntries tenantId={tenantId} projectId={projectId} from={from} to={to} setFrom={setFrom} setTo={setTo} today={today} /></SectionErrorBoundary> : <>
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      <div className="grid gap-3 rounded-[var(--radius)] border border-border bg-card p-4 sm:grid-cols-3 lg:grid-cols-6" data-entries-filters>
        <Field label={t.from}>{props => <TextInput {...props} type="date" dir="ltr" max={to || today} value={from} onChange={event => setFrom(event.target.value)} />}</Field>
        <Field label={t.to}>{props => <TextInput {...props} type="date" dir="ltr" min={from || undefined} max={today} value={to} onChange={event => setTo(event.target.value)} />}</Field>
        <Field label={t.villa}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" value={villa} onChange={event => setVilla(event.target.value)} />}</Field>
        <Field label={t.person}>{props => <Select id={props.id} options={people} value={person} onValueChange={setPerson} />}</Field>
        <Field label={t.activity}>{props => <Select id={props.id} options={activities} value={activity} onValueChange={setActivity} />}</Field>
        <Field label={t.source}>{props => <Select id={props.id} options={sources} value={source} onValueChange={setSource} />}</Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {query.data ? <Badge tone="neutral"><bdi dir="ltr">{entries.length}</bdi> {t.rows}</Badge> : null}
          {chosen.size ? <Badge tone="primary"><bdi dir="ltr">{chosen.size}</bdi> {t.chosen}</Badge> : null}
        </div>
        <Button variant="danger" disabled={!chosen.size || reverse.isPending} onClick={() => void askDelete()} data-entries-delete>{t.del}</Button>
      </div>
      {notice ? <p role="status" className="rounded-xl bg-success/10 px-4 py-3 text-sm ring-1 ring-success/30">{notice}</p> : null}
      {error ? <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm ring-1 ring-destructive/30">{getLocalizedProjectError(error, language)}{errorVillas?.length ? <> (<bdi dir="ltr">{errorVillas.join(", ")}</bdi>)</> : null}</p> : null}
      {query.isLoading ? <LoadingState isArabic={isArabic} shape="list" rows={6} /> : null}
      {query.data?.truncated ? <p role="note" className="rounded-xl bg-warning/10 px-4 py-3 text-sm ring-1 ring-warning/30">{t.cut}</p> : null}
      {query.data ? (
        <TableScroll label={t.title}>
          <table className="w-full min-w-[56rem] border-collapse text-sm" data-entries-table>
            <thead className="bg-muted/60 text-start">
              <tr>
                <th className="w-10 p-2"><Checkbox aria-label={t.pickAll} checked={allChosen} disabled={!changeable.length} onCheckedChange={value => setChosen(value ? new Set(changeable.map(entry => entry.id)) : new Set())} /></th>
                <th aria-sort={entrySort.ariaSort("when")} className="p-1 text-start">{entrySort.header("when", t.when)}</th><th aria-sort={entrySort.ariaSort("who")} className="p-1 text-start">{entrySort.header("who", t.who)}</th><th aria-sort={entrySort.ariaSort("villa")} className="p-1 text-start">{entrySort.header("villa", t.villa)}</th>
                <th aria-sort={entrySort.ariaSort("activity")} className="p-1 text-start">{entrySort.header("activity", t.activity)}</th><th aria-sort={entrySort.ariaSort("before")} className="p-1 text-start">{entrySort.header("before", t.before)}</th><th aria-sort={entrySort.ariaSort("after")} className="p-1 text-start">{entrySort.header("after", t.after)}</th>
                <th aria-sort={entrySort.ariaSort("source")} className="p-1 text-start">{entrySort.header("source", t.source)}</th><th className="p-2 text-start">{t.state}</th>
              </tr>
            </thead>
            <tbody>
              {entrySort.rows.map(entry => (
                <tr key={entry.id} className="border-t border-border" data-entry-row={entry.canChange ? "open" : "locked"}>
                  <td className="p-2"><Checkbox aria-label={`${t.pick} ${entry.villa} ${activityItemLabel(entry.activityCode, entry.activityName)} ${statusLabel(entry.to)}`} checked={chosen.has(entry.id)} disabled={!entry.canChange} onCheckedChange={() => toggle(entry.id)} /></td>
                  <td className="whitespace-nowrap p-2"><bdi>{formatDateTime(entry.at, language)}</bdi></td>
                  <td className="p-2">{entry.byName ?? t.unknown}</td>
                  <td className="p-2"><bdi dir="ltr">{entry.villa}</bdi>{entry.blockCode ? <span className="text-xs text-muted-foreground"> · {entry.blockCode}</span> : null}</td>
                  <td className="p-2">{activityItemLabel(entry.activityCode, entry.activityName)}</td>
                  <td className="p-2">{statusLabel(entry.from)}</td>
                  <td className="p-2" onDoubleClick={() => entry.canChange && setEditing({ id: entry.id, status: entry.to as Status })} title={entry.canChange ? t.save : undefined}>
                    {editing?.id === entry.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Select aria-label={t.after} options={statusOptions} value={editing.status} onValueChange={value => setEditing({ id: entry.id, status: value as Status })} />
                        <Button size="sm" disabled={edit.isPending || editing.status === entry.to} onClick={() => edit.mutate({ tenantId, projectId, id: entry.id, status: editing.status })}>{t.save}</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>{t.cancel}</Button>
                      </div>
                    ) : <strong className={entry.canChange ? "cursor-text underline decoration-dotted underline-offset-4" : undefined}>{statusLabel(entry.to)}</strong>}
                  </td>
                  <td className="p-2"><Badge tone={entry.source === "undo" ? "warning" : "neutral"}>{sourceLabel(entry.source)}</Badge></td>
                  <td className="p-2 text-xs text-muted-foreground">{entry.reversed ? t.reversed : !entry.latest ? t.older : !entry.canChange ? t.locked : null}</td>
                </tr>
              ))}
              {entries.length === 0 ? <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">{t.none}</td></tr> : null}
            </tbody>
          </table>
        </TableScroll>
      ) : null}
      </>}
      <SectionErrorBoundary key="trial" title={t.trial} isArabic={isArabic}><TrialData tenantId={tenantId} projectId={projectId} /></SectionErrorBoundary>
      <Modal open={preview !== null} onOpenChange={open => { if (!open) setPreview(null); }} title={t.previewTitle} line={preview ? t.previewLine(preview.entries, preview.villas) : undefined}
        confirmLabel={t.confirm} danger loading={reverse.isPending} onConfirm={() => void confirmDelete()} />
    </PageMain>
  );
}
