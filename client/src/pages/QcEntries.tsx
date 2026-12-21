// Q-82 batch 3 (the owner, 02-12): the QC receipts in the entries table — one row per change of a villa×activity receipt, like Excel: tick rows and «delete»
// them after a preview that counts them, or double-click the mark to «edit» it (received or not, and the date). Both are new receipt events on the server
// (server/qcEntries.ts): the receipt goes back to what it was before (or takes the new mark), the counters and the villa card follow, and nothing is erased.
import React, { useState } from "react";
import { Badge, Button, Checkbox, Field, Modal, Select, TableScroll, TextInput } from "@/components/ds";
import { formatDateTime } from "@/components/ds/format";
import { SourceNotice } from "@/components/SectionResilience";
import { LoadingState } from "@/components/ScreenStates";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { useTableSort } from "@/components/ds/DataTable";
import { activityItemLabel } from "@shared/activityCodes";

const text = {
  ar: {
    title: "استلام QC", intro: "كل تغيير على استلام QC صفاً: الفيلا والبند وما كان وما صار وتاريخ الاستلام. انقر مرتين على الاستلام لتعديله، أو حدّد صفوفاً واحذفها. الحذف يعيد الاستلام إلى ما كان عليه قبل التغيير، ويبقى أثره في السجل.",
    from: "من تاريخ", to: "إلى تاريخ", villa: "الفيلا", when: "التاريخ والوقت", who: "المستخدم", activity: "البند", before: "قبل", after: "بعد", on: "تاريخ الاستلام", state: "الحالة",
    received: "مستلَم", notReceived: "غير مستلَم", none: "—", pick: "تحديد", pickAll: "تحديد الكل الظاهر", rows: "صفاً", chosen: "محدَّد", del: "حذف المحدَّد", save: "حفظ", cancel: "إلغاء",
    edited: "عُدّل الاستلام.", deleted: "حُذفت التغييرات وعاد الاستلام إلى ما قبلها.", previewTitle: "حذف تغييرات QC المحدَّدة",
    previewLine: (entries: number, villas: number) => `سيُحذف ${entries} تغييراً، ويعود استلام ${villas} فيلا إلى ما كان عليه قبلها. الأثر يبقى في السجل.`, confirm: "احذف",
    older: "ليس الأحدث", locked: "غير مسموح", empty: "لا تغييرات QC بهذه التصفية.", cut: "القائمة أطول من الحد: ضيّق التواريخ.",
  },
  en: {
    title: "QC receipts", intro: "Every change of a QC receipt in a row: the villa, the activity, what it was, what it became and the receipt date. Double-click the mark to edit it, or tick rows and delete them. A delete puts the receipt back to what it was before the change; the trace stays in the log.",
    from: "From", to: "To", villa: "Villa", when: "Date and time", who: "User", activity: "Activity", before: "Before", after: "After", on: "Receipt date", state: "State",
    received: "Received", notReceived: "Not received", none: "—", pick: "Select", pickAll: "Select all shown", rows: "rows", chosen: "selected", del: "Delete selected", save: "Save", cancel: "Cancel",
    edited: "Receipt edited.", deleted: "Changes deleted; the receipts went back to what they were.", previewTitle: "Delete the selected QC changes",
    previewLine: (entries: number, villas: number) => `${entries} changes will be deleted and the receipts of ${villas} villas go back to what they were before them. The trace stays in the log.`, confirm: "Delete",
    older: "Not the latest", locked: "Not allowed", empty: "No QC changes with this filter.", cut: "The list is longer than the limit: narrow the dates.",
  },
  ur: {
    title: "کیو سی وصولی", intro: "کیو سی وصولی کی ہر تبدیلی ایک قطار میں: ولا، سرگرمی، پہلے کیا تھا، کیا ہوا اور وصولی کی تاریخ۔ ترمیم کے لیے نشان پر دو بار کلک کریں، یا قطاریں منتخب کر کے حذف کریں۔ حذف وصولی کو تبدیلی سے پہلے کی حالت پر لوٹاتا ہے؛ نشان لاگ میں رہتا ہے۔",
    from: "تاریخ سے", to: "تاریخ تک", villa: "ولا", when: "تاریخ اور وقت", who: "صارف", activity: "سرگرمی", before: "پہلے", after: "بعد", on: "وصولی کی تاریخ", state: "کیفیت",
    received: "وصول شدہ", notReceived: "وصول نہیں", none: "—", pick: "منتخب", pickAll: "تمام دکھائی دینے والی منتخب کریں", rows: "قطاریں", chosen: "منتخب", del: "منتخب حذف کریں", save: "محفوظ", cancel: "منسوخ",
    edited: "وصولی میں ترمیم ہو گئی۔", deleted: "تبدیلیاں حذف ہو گئیں؛ وصولیاں پہلے کی حالت پر لوٹ گئیں۔", previewTitle: "منتخب کیو سی تبدیلیاں حذف کریں",
    previewLine: (entries: number, villas: number) => `${entries} تبدیلیاں حذف ہوں گی اور ${villas} ولاز کی وصولی پہلے کی حالت پر لوٹے گی۔ نشان لاگ میں رہے گا۔`, confirm: "حذف کریں",
    older: "تازہ ترین نہیں", locked: "اجازت نہیں", empty: "اس فلٹر کے ساتھ کوئی کیو سی تبدیلی نہیں۔", cut: "فہرست حد سے لمبی ہے: تاریخیں محدود کریں۔",
  },
};

export default function QcEntries({ tenantId, projectId, from, to, setFrom, setTo, today }: { tenantId: string; projectId: string; from: string; to: string; setFrom: (value: string) => void; setTo: (value: string) => void; today: string }) {
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const [villa, setVilla] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<{ id: string; received: boolean; date: string } | null>(null);
  const [preview, setPreview] = useState<{ entries: number; villas: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const query = trpc.pmc.qcEntries.useQuery({ tenantId, projectId, from: from || undefined, to: to || undefined, villa: villa.trim() || undefined }, { enabled: Boolean(tenantId && projectId) });
  const done = (message: string) => { setNotice(message); setChosen(new Set()); setEditing(null); setPreview(null); void utils.pmc.invalidate(); };
  const reverse = trpc.pmc.reverseQcEntries.useMutation();
  const edit = trpc.pmc.editQcEntry.useMutation({ onSuccess: () => done(t.edited) });
  const entries = query.data?.entries ?? [];
  const changeable = entries.filter(entry => entry.canChange);
  const mark = (value: boolean | null) => (value === null ? t.none : value ? t.received : t.notReceived);
  const toggle = (id: string) => setChosen(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allChosen = changeable.length > 0 && changeable.every(entry => chosen.has(entry.id));
  const error = reverse.error ?? edit.error;
  const errorVillas = (error as { shape?: { data?: { cause?: { villas?: string[] } } } } | null)?.shape?.data?.cause?.villas;
  const qcSort = useTableSort(entries, { when: (e: (typeof entries)[number]) => new Date(e.at), who: (e: (typeof entries)[number]) => e.byName, villa: (e: (typeof entries)[number]) => e.villa, activity: (e: (typeof entries)[number]) => `${e.activityCode} ${e.activityName}`, before: (e: (typeof entries)[number]) => mark(e.from), after: (e: (typeof entries)[number]) => mark(e.to) });
  const marks = [{ value: "true", label: t.received }, { value: "false", label: t.notReceived }];

  const askDelete = async () => {
    setNotice(null);
    const result = await reverse.mutateAsync({ tenantId, projectId, ids: Array.from(chosen), dryRun: true }).catch(() => null);
    if (result) setPreview({ entries: result.entries, villas: result.villas });
  };
  const confirmDelete = async () => {
    const result = await reverse.mutateAsync({ tenantId, projectId, ids: Array.from(chosen) }).catch(() => null);
    if (result?.written) done(t.deleted); else setPreview(null);
  };

  return (
    <div className="flex flex-col gap-4" data-qc-entries>
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <div className="grid gap-3 rounded-[var(--radius)] border border-border bg-card p-4 sm:grid-cols-3" data-qc-entries-filters>
        <Field label={t.from}>{props => <TextInput {...props} type="date" dir="ltr" max={to || today} value={from} onChange={event => setFrom(event.target.value)} />}</Field>
        <Field label={t.to}>{props => <TextInput {...props} type="date" dir="ltr" min={from || undefined} max={today} value={to} onChange={event => setTo(event.target.value)} />}</Field>
        <Field label={t.villa}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" value={villa} onChange={event => setVilla(event.target.value)} />}</Field>
      </div>
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {query.data ? <Badge tone="neutral"><bdi dir="ltr">{entries.length}</bdi> {t.rows}</Badge> : null}
          {chosen.size ? <Badge tone="primary"><bdi dir="ltr">{chosen.size}</bdi> {t.chosen}</Badge> : null}
        </div>
        <Button variant="danger" disabled={!chosen.size || reverse.isPending} onClick={() => void askDelete()} data-qc-entries-delete>{t.del}</Button>
      </div>
      {notice ? <p role="status" className="rounded-xl bg-success/10 px-4 py-3 text-sm ring-1 ring-success/30">{notice}</p> : null}
      {error ? <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm ring-1 ring-destructive/30">{getLocalizedProjectError(error, language)}{errorVillas?.length ? <> (<bdi dir="ltr">{errorVillas.join(", ")}</bdi>)</> : null}</p> : null}
      {query.isLoading ? <LoadingState isArabic={isArabic} shape="list" rows={6} /> : null}
      {query.data?.truncated ? <p role="note" className="rounded-xl bg-warning/10 px-4 py-3 text-sm ring-1 ring-warning/30">{t.cut}</p> : null}
      {query.data ? (
        <TableScroll label={t.title}>
          <table className="w-full min-w-[56rem] border-collapse text-sm" data-qc-entries-table>
            <thead className="bg-muted/60">
              <tr>
                <th className="w-10 p-2"><Checkbox aria-label={t.pickAll} checked={allChosen} disabled={!changeable.length} onCheckedChange={value => setChosen(value ? new Set(changeable.map(entry => entry.id)) : new Set())} /></th>
                <th aria-sort={qcSort.ariaSort("when")} className="p-1 text-start">{qcSort.header("when", t.when)}</th><th aria-sort={qcSort.ariaSort("who")} className="p-1 text-start">{qcSort.header("who", t.who)}</th><th aria-sort={qcSort.ariaSort("villa")} className="p-1 text-start">{qcSort.header("villa", t.villa)}</th><th aria-sort={qcSort.ariaSort("activity")} className="p-1 text-start">{qcSort.header("activity", t.activity)}</th>
                <th aria-sort={qcSort.ariaSort("before")} className="p-1 text-start">{qcSort.header("before", t.before)}</th><th aria-sort={qcSort.ariaSort("after")} className="p-1 text-start">{qcSort.header("after", t.after)}</th><th className="p-2 text-start">{t.state}</th>
              </tr>
            </thead>
            <tbody>
              {qcSort.rows.map(entry => (
                <tr key={entry.id} className="border-t border-border" data-qc-row={entry.canChange ? "open" : "locked"}>
                  <td className="p-2"><Checkbox aria-label={`${t.pick} ${entry.villa} ${activityItemLabel(entry.activityCode, entry.activityName)} ${mark(entry.to)}`} checked={chosen.has(entry.id)} disabled={!entry.canChange} onCheckedChange={() => toggle(entry.id)} /></td>
                  <td className="whitespace-nowrap p-2"><bdi>{formatDateTime(entry.at, language)}</bdi></td>
                  <td className="p-2">{entry.byName ?? t.none}</td>
                  <td className="p-2"><bdi dir="ltr">{entry.villa}</bdi></td>
                  <td className="p-2">{activityItemLabel(entry.activityCode, entry.activityName)}</td>
                  <td className="p-2">{mark(entry.from)}</td>
                  <td className="p-2" data-qc-cell onDoubleClick={() => entry.canChange && editing?.id !== entry.id && setEditing({ id: entry.id, received: entry.to, date: entry.on })}>
                    {editing?.id === entry.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Select aria-label={t.after} options={marks} value={String(editing.received)} onValueChange={value => setEditing({ ...editing, received: value === "true" })} />
                        <TextInput aria-label={t.on} type="date" dir="ltr" max={today} value={editing.date} onChange={event => setEditing({ ...editing, date: event.target.value })} />
                        <Button size="sm" disabled={edit.isPending || !editing.date || (editing.received === entry.to && editing.date === entry.on)} onClick={() => edit.mutate({ tenantId, projectId, id: entry.id, received: editing.received, date: editing.date })}>{t.save}</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>{t.cancel}</Button>
                      </div>
                    ) : (
                      <><strong className={entry.canChange ? "cursor-text underline decoration-dotted underline-offset-4" : undefined}>{mark(entry.to)}</strong> <span className="text-xs text-muted-foreground"><bdi dir="ltr">{entry.on}</bdi></span></>
                    )}
                  </td>
                  <td className="p-2 text-xs text-muted-foreground">{!entry.latest ? t.older : !entry.canChange ? t.locked : null}</td>
                </tr>
              ))}
              {entries.length === 0 ? <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">{t.empty}</td></tr> : null}
            </tbody>
          </table>
        </TableScroll>
      ) : null}
      <Modal open={preview !== null} onOpenChange={open => { if (!open) setPreview(null); }} title={t.previewTitle} line={preview ? t.previewLine(preview.entries, preview.villas) : undefined}
        confirmLabel={t.confirm} danger loading={reverse.isPending} onConfirm={() => void confirmDelete()} />
    </div>
  );
}
