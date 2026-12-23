// Q-70 (1): «سجل الإنجاز» — one row per entry a person made: when, who, the activity, the villas (as ranges), before → after, and the source (the progress
// update, an import, a daily report, an undo, a single cell, a QC receipt). The dates are read on the server (pmc.progressLog); person, block, activity and
// source are lists chosen on the screen, and the Excel export is exactly the rows the screen shows. Q-69 layout: the log first and wide, the filters beside it.
import React, { useMemo, useRef, useState } from "react";
import { isLaptop, useDismiss } from "@/hooks/useDismiss";
import { Link, useLocation, useParams, useSearch } from "wouter";
import { DelayAnswer } from "@/components/pmc/DelayAnswer";
import { Badge, Button, Field, Select, TextInput, Modal } from "@/components/ds";
import { formatDateTime } from "@/components/ds/format";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import { ItemMultiSelect } from "@/components/ItemMultiSelect";
import { ReportFilterSummary, filtersText, type ReportBadge } from "@/components/ReportFilterSummary";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { SourceNotice } from "@/components/SectionResilience";
import { LoadingState } from "@/components/ScreenStates";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { activityItemLabel } from "@shared/activityCodes";

const ALL = "__all";
const PAGE = 100;
const text = {
  ar: {
    title: "سجل الإنجاز", intro: "كل إدخال إنجاز في صف واحد: متى، ومن، والبند، والفلل، وما كان وما صار، ومن أين جاء. القائمة تُصدَّر إلى Excel كما تظهر. يغطي إنجاز جدول الأوزان واستلامات QC؛ وتحديثات سجل الموقع نفسه لها تاريخها في شاشة الموقع ↔ الاستشاري.",
    filters: "التصفية", extra: "فلاتر إضافية", villa: "رقم الفيلا", from: "من تاريخ", to: "إلى تاريخ", person: "المستخدم", block: "البلوك", activity: "البند", source: "المصدر", all: "الكل",
    when: "التاريخ والوقت", who: "المستخدم", villas: "الفلل", count: "عدد الفلل", change: "قبل ← بعد", entries: "إدخالًا", more: "أظهر المزيد",
    none: "لا إدخالات بهذه التصفية.", cut: "السجل أطول من الحد في هذه المدة: ضيّق التواريخ لترى الأقدم.", unknown: "—",
    sources: { manual: "تحديث الإنجاز", import: "استيراد", dailyReport: "تقرير يومي", undo: "تراجع", cell: "خلية واحدة", qc: "استلام QC" },
    statuses: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", UNDER_REVIEW: "مكتمل · بانتظار المراجعة", COMPLETE: "مكتمل", RECEIVED: "مستلم", NOT_RECEIVED: "غير مستلم" },
  },
  en: {
    title: "Progress log", intro: "Every progress entry in one row: when, who, the activity, the villas, what it was and what it became, and where it came from. The list exports to Excel as shown. It covers the weights-table progress and QC receipts; the site record's own updates have their history on the site ↔ consultant screen.",
    filters: "Filters", extra: "More filters", villa: "Villa number", from: "From", to: "To", person: "User", block: "Block", activity: "Activity", source: "Source", all: "All",
    when: "Date and time", who: "User", villas: "Villas", count: "Villas", change: "Before → after", entries: "entries", more: "Show more",
    none: "No entries with this filter.", cut: "The log is longer than the limit in these dates: narrow the dates to see older entries.", unknown: "—",
    sources: { manual: "Progress update", import: "Import", dailyReport: "Daily report", undo: "Undo", cell: "Single cell", qc: "QC receipt" },
    statuses: { NOT_STARTED: "Not Started", IN_PROGRESS: "On Progress", UNDER_REVIEW: "Done · awaiting review", COMPLETE: "Done", RECEIVED: "Received", NOT_RECEIVED: "Not received" },
  },
  ur: {
    title: "پیش رفت لاگ", intro: "ہر پیش رفت اندراج ایک قطار میں: کب، کس نے، سرگرمی، ولاز، پہلے کیا تھا اور کیا ہوا، اور کہاں سے آیا۔ فہرست جیسی دکھتی ہے ویسی Excel میں برآمد ہوتی ہے۔ یہ وزن کی جدول کی پیش رفت اور کیو سی وصولیوں کا احاطہ کرتا ہے؛ سائٹ ریکارڈ کی اپنی تبدیلیوں کی تاریخ سائٹ ↔ مشیر اسکرین پر ہے۔",
    filters: "فلٹر", extra: "مزید فلٹرز", villa: "ولا نمبر", from: "تاریخ سے", to: "تاریخ تک", person: "صارف", block: "بلاک", activity: "سرگرمی", source: "ذریعہ", all: "سب",
    when: "تاریخ اور وقت", who: "صارف", villas: "ولاز", count: "ولاز کی تعداد", change: "پہلے ← بعد", entries: "اندراجات", more: "مزید دکھائیں",
    none: "اس فلٹر کے ساتھ کوئی اندراج نہیں۔", cut: "ان تاریخوں میں لاگ حد سے لمبا ہے: پرانے دیکھنے کے لیے تاریخیں محدود کریں۔", unknown: "—",
    sources: { manual: "پیش رفت اپ ڈیٹ", import: "درآمد", dailyReport: "روزانہ رپورٹ", undo: "واپسی", cell: "ایک خانہ", qc: "کیو سی وصولی" },
    statuses: { NOT_STARTED: "شروع نہیں", IN_PROGRESS: "جاری", UNDER_REVIEW: "زیر جائزہ", COMPLETE: "مکمل", RECEIVED: "وصول", NOT_RECEIVED: "وصول نہیں" },
  },
};

/** «700–703, 705»: consecutive villa numbers as ranges (the same folding as server/domain/progressLog.ts villaRanges). */
export function villaRanges(villas: string[]): string {
  const parts: string[] = []; let start: string | null = null; let previous: string | null = null;
  const flush = () => { if (start !== null) parts.push(start === previous ? start : `${start}–${previous}`); };
  for (const villa of villas) {
    const consecutive = previous !== null && /^\d+$/.test(villa) && /^\d+$/.test(previous) && Number(villa) === Number(previous) + 1;
    if (!consecutive) { flush(); start = villa; }
    previous = villa;
  }
  flush();
  return parts.join(", ");
}

/** The site's day (Riyadh, UTC+3), as the server counts it. */
const siteToday = (now = new Date()) => new Date(now.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
const daysBefore = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

export default function ProgressLog() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language, isArabic, isRtl } = useLanguage();
  const arrow = isRtl ? "←" : "→"; // before → after, read in the page's own direction
  const t = pickLanguage(language, text);
  const today = siteToday();
  // I4 (4 د): the filters live in the address (?from=&to=&person=&block=&activity=&source=&villa=), so an indicator elsewhere opens the log already
  // filtered and «back» returns to the same view; a missing «from» is the last 30 days, an empty one is every date
  const search = useSearch(); const [location, navigate] = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const from = params.has("from") ? params.get("from")! : daysBefore(today, 30); const to = params.has("to") ? params.get("to")! : today;
  const person = params.get("person") || ALL; const block = params.get("block") || ALL; const chosenItems = (params.get("activity") ?? "").split(",").map(code => code.trim()).filter(Boolean); const activity = chosenItems.length ? chosenItems.join(",") : ALL; const source = params.get("source") || ALL; const villa = params.get("villa") ?? "";
  const setParam = (key: string) => (value: string) => {
    const next = new URLSearchParams(search);
    if (value === ALL || (key === "villa" && !value)) next.delete(key); else next.set(key, value);
    navigate(`${location}?${next.toString()}`, { replace: true });
  };
  const setFrom = setParam("from"); const setTo = setParam("to"); const setPerson = setParam("person"); const setBlock = setParam("block"); const setActivity = setParam("activity"); const setSource = setParam("source"); const setVilla = setParam("villa");
  const [shownCount, setShownCount] = useState(PAGE);
  const [filtersOpen, setFiltersOpen] = useState(isLaptop);
  // on a phone the filters are a fold above the list: a press outside closes them; on a laptop they are part of the page and stay
  const filtersRef = useRef<HTMLDetailsElement>(null);
  useDismiss(filtersRef, filtersOpen && !isLaptop(), () => setFiltersOpen(false), { inline: true });
  const activeFilters = [person, block, activity, source].filter(value => value !== ALL).length + (villa ? 1 : 0);
  // review of #569 (C, change 1): every filter goes to the server, which narrows an entry to the chosen block's villas — the screen and the export show
  // exactly what the server answers, never a whole-project answer filtered here (which kept another block's villas inside a two-block entry)
  const canCorrect = useCan("project.manage", projectId);
  const canUpdate = useCan("project.pmc.update", projectId);
  const me = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();
  const correction = trpc.pmc.undoProgressBatch.useMutation({onSuccess: () => utils.pmc.invalidate()});
  // I3 04-12 15:45 (2): ONE villa of a save taken back (its line), with a dialog naming the villa, the activity and the status before and after
  const [lineUndo, setLineUndo] = useState<{ id: string; villa: string; activity: string; now: string; after: string | null; others: number; requestId: string } | null>(null);
  const rowCorrection = trpc.pmc.undoProgressRow.useMutation({ onSuccess: () => { setLineUndo(null); void utils.pmc.invalidate(); } });
  const lineText = pickLanguage(language, {
    ar: { open: "التراجع عن تحديث فيلا واحدة", title: (villa: string) => `التراجع عن تحديث الفيلا ${villa}`, now: "الآن", after: "بعد التأكيد", others: (n: number) => n ? `بقية فلل هذا الحفظ (${n}) لا تتغير.` : "هذه الفيلا وحدها في هذا الحفظ.", done: "أُعيدت", confirm: "تأكيد التراجع" },
    en: { open: "Take back one villa's update", title: (villa: string) => `Take back the update of villa ${villa}`, now: "Now", after: "After confirming", others: (n: number) => n ? `The other villas of this save (${n}) do not change.` : "This villa is the only one in this save.", done: "taken back", confirm: "Confirm" },
    ur: { open: "ایک ولا کی اپڈیٹ واپس لیں", title: (villa: string) => `ولا ${villa} کی اپڈیٹ واپس لیں`, now: "ابھی", after: "تصدیق کے بعد", others: (n: number) => n ? `اس محفوظ کاری کے باقی ولاز (${n}) نہیں بدلتے۔` : "اس محفوظ کاری میں صرف یہی ولا ہے۔", done: "واپس", confirm: "تصدیق" },
  });
  const query = trpc.pmc.progressLog.useQuery({
    tenantId, projectId, from: from || undefined, to: to || undefined,
    ...(person !== ALL ? { byUserId: Number(person) } : {}), ...(block !== ALL ? { blockCode: block } : {}), ...(chosenItems.length ? { activityCodes: chosenItems } : {}), ...(source !== ALL ? { source: source as "manual" } : {}), ...(villa.trim() ? { villa: villa.trim() } : {}),
  }, { enabled: Boolean(tenantId && projectId) });
  const entries = query.data?.entries ?? [];
  type Entry = (typeof entries)[number];
  const statusLabel = (status: string | null) => (status ? (t.statuses as Record<string, string>)[status] ?? status : t.unknown);
  const sourceLabel = (value: string) => (t.sources as Record<string, string>)[value] ?? value;
  const shown = entries;
  // the lists of the last answer stay while the next one loads: without this every choice emptied the open list for a moment
  const lastFilters = useRef(query.data?.filters);
  if (query.data) lastFilters.current = query.data.filters;
  const lists = lastFilters.current;
  const activityOptions = [{ value: ALL, label: t.all }, ...(lists?.activities ?? []).map(item => ({ value: item.code, label: activityItemLabel(item.code, item.name) }))];
  const people = [{ value: ALL, label: t.all }, ...(lists?.people ?? []).map(entry => ({ value: String(entry.id), label: entry.name ?? String(entry.id) }))];
  const blocks = [{ value: ALL, label: t.all }, ...(lists?.blocks ?? []).map(code => ({ value: code, label: code }))];
  const sources = [{ value: ALL, label: t.all }, ...Object.keys(t.sources).map(value => ({ value, label: sourceLabel(value) }))];
  const when = (iso: string) => formatDateTime(iso, language);
  // owner's order 13-12 14:31: what the log is showing stays in view while the filter panel is folded, each choice comes off alone, and the Excel header lists them
  const labelOf = (list: Array<{ value: string; label: string }>, value: string) => list.find(entry => entry.value === value)?.label ?? value;
  const badges: ReportBadge[] = [
    ...(person !== ALL ? [{ key: "person", label: `${t.person}: ${labelOf(people, person)}`, onRemove: () => setPerson(ALL) }] : []),
    ...(block !== ALL ? [{ key: "block", label: `${t.block}: ${block}`, onRemove: () => setBlock(ALL) }] : []),
    ...chosenItems.map(code => ({ key: `activity:${code}`, label: `${t.activity}: ${labelOf(activityOptions, code)}`, onRemove: () => { const rest = chosenItems.filter(item => item !== code); setActivity(rest.length ? rest.join(",") : ALL); } })),
    ...(source !== ALL ? [{ key: "source", label: `${t.source}: ${sourceLabel(source)}`, onRemove: () => setSource(ALL) }] : []),
    ...(villa ? [{ key: "villa", label: `${t.villa}: ${villa}`, onRemove: () => setVilla("") }] : []),
  ];
  const period = `${t.from}: ${from || "—"} · ${t.to}: ${to || "—"}`;
  const clearAll = () => { const next = new URLSearchParams(search); for (const key of ["person", "block", "activity", "source", "villa"]) next.delete(key); navigate(`${location}?${next.toString()}`, { replace: true }); };
  const exportColumns = [
    { header: t.when, kind: "date" as const, value: (row: Entry) => new Date(row.at) },
    { header: t.who, value: (row: Entry) => row.byName ?? t.unknown },
    { header: t.activity, value: (row: Entry) => activityItemLabel(row.activityCode, row.activityName) },
    { header: t.villas, value: (row: Entry) => villaRanges(row.villas) },
    { header: t.count, kind: "number" as const, value: (row: Entry) => row.villaCount },
    { header: t.block, value: (row: Entry) => row.blocks.join(", ") },
    { header: t.change, value: (row: Entry) => `${statusLabel(row.from)} ${arrow} ${statusLabel(row.to)}` },
    { header: t.source, value: (row: Entry) => sourceLabel(row.source) },
  ];

  return (
    <PageMain className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 md:p-6">
      <PageTitle title={t.title} description={t.intro} />
      <Link href={`/projects/${tenantId}/${projectId}/pmc?tab=editors`} className="inline-flex min-h-11 items-center self-start rounded-lg border border-border px-4 font-medium text-primary">{pickLanguage(language, { ar: "فتح جدول تعديل حالة الفلل والأوزان", en: "Open villa status and weights editor", ur: "ولاز کی حالت اور اوزان میں ترمیم" })}</Link>
      <Link href={`/projects/${tenantId}/${projectId}/entries`} className="inline-flex min-h-11 items-center self-start rounded-lg border border-border px-4 font-medium text-primary" data-entries-link>{pickLanguage(language, { ar: "تعديل الإدخالات وحذفها صفاً صفاً", en: "Edit and delete entries row by row", ur: "اندراجات میں قطار بہ قطار ترمیم اور حذف" })}</Link>
      {/* I4: the strip reads after the log's first page has answered — never in the same batch (it would hold the log's first entry back) */}
      <DelayAnswer tenantId={tenantId} projectId={projectId} enabled={!query.isLoading} />
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      {/* who is signed in decides whether the «reverse update batch» button shows: a failure is said, never read as «nobody may reverse» */}
      <SourceNotice query={me} isArabic={isArabic} title={pickLanguage(language, { ar: "هوية المستخدم", en: "Signed-in user", ur: "سائن ان صارف" })} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="flex min-w-0 flex-col gap-3" aria-label={t.title} data-progress-log>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ReportFilterSummary count={shown.length} countLabel={t.entries} badges={badges} onClear={clearAll} period={period} loaded={Boolean(query.data)} />
            <ExportExcelButton fileName="progress-log" sheetName={t.title} title={t.title} filters={filtersText(badges, period)} rows={shown} columns={exportColumns} />
          </div>
          {/* Q-73 (2): while the log is read, its rows' shape, not an empty list */}
          {query.isLoading ? <LoadingState isArabic={isArabic} shape="list" rows={6} /> : null}
          {query.data?.truncated ? <p role="note" className="rounded-xl bg-warning/10 px-4 py-3 text-sm ring-1 ring-warning/30">{t.cut}</p> : null}
          {correction.error && <p role="alert">{getLocalizedProjectError(correction.error, language)}</p>}
          {correction.isSuccess && <p role="status">{pickLanguage(language, { ar: "تم التراجع عن التحديث.", en: "Update reversed.", ur: "اپڈیٹ واپس کر دی گئی۔" })}</p>}
          <ul className="flex flex-col gap-2">
            {shown.slice(0, shownCount).map(entry => (
              <li key={entry.key} className="rounded-[var(--radius)] border border-border bg-card p-3" data-log-entry={entry.source}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{activityItemLabel(entry.activityCode, entry.activityName)}</span>
                  <Badge tone={entry.source === "undo" ? "warning" : entry.source === "qc" ? "info" : "neutral"}>{sourceLabel(entry.source)}</Badge>
                </div>
                <p className="mt-1 text-sm">{statusLabel(entry.from)} {arrow} <strong>{statusLabel(entry.to)}</strong> · {t.villas} (<bdi dir="ltr">{entry.villaCount}</bdi>): <bdi dir="ltr">{villaRanges(entry.villas)}</bdi></p>
                <p className="mt-1 text-[13px] text-muted-foreground" data-entry-meta><bdi>{when(entry.at)}</bdi> · {entry.byName ?? t.unknown}{entry.blocks.length ? <> · {entry.blocks.join(", ")}</> : null}</p>
                {canCorrect && canUpdate && entry.byUserId === me.data?.id && entry.source === "manual" && entry.lines?.length ? (
                  <details className="mt-2" data-line-undo>
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">{lineText.open}</summary>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {entry.lines.map(line => (
                        <Button key={line.id} variant="secondary" className="min-h-9" disabled={line.undone || rowCorrection.isPending} data-line={line.villa}
                          onClick={() => { rowCorrection.reset(); setLineUndo({ id: line.id, villa: line.villa, activity: activityItemLabel(entry.activityCode, entry.activityName), now: statusLabel(entry.to), after: entry.from ? statusLabel(entry.from) : statusLabel("NOT_STARTED"), others: (entry.lines?.length ?? 1) - 1, requestId: crypto.randomUUID() }); }}>
                          <bdi dir="ltr">{line.villa}</bdi>{line.undone ? <> · {lineText.done}</> : null}
                        </Button>
                      ))}
                    </div>
                  </details>
                ) : null}
                {canCorrect && canUpdate && entry.byUserId === me.data?.id && entry.source === "manual" && /^batch [0-9a-f-]{36}\|/i.test(entry.key) &&
                  <Button variant="secondary" disabled={correction.isPending} onClick={() => {
                    const confirm = pickLanguage(language, { ar: `التراجع عن عملية الحفظ كاملة، بما فيها الفلل الأخرى في نفس الدفعة (${entry.villaCount} فلل)؟`, en: `Reverse this entire save, including every villa in the batch (${entry.villaCount} villas)?`, ur: `اسی بیچ کے تمام ولاز (${entry.villaCount}) سمیت پوری اپڈیٹ واپس کریں؟` });
                    if (window.confirm(confirm)) correction.mutate({tenantId, projectId, batchId: entry.key.slice(6, 42), correctHistorical: true});
                  }}>{pickLanguage(language, { ar: "تراجع عن دفعة التحديث", en: "Reverse update batch", ur: "اپڈیٹ بیچ واپس کریں" })}</Button>}
              </li>
            ))}
            {query.data && shown.length === 0 && <li className="rounded-[var(--radius)] border border-dashed p-6 text-center text-sm text-muted-foreground">{t.none}</li>}
          </ul>
          {shown.length > shownCount ? <div><Button variant="secondary" onClick={() => setShownCount(count => count + PAGE)}>{t.more}</Button></div> : null}
        </section>
        {/* on a phone the filters fold into one line above the log (the log is what matters first); on a laptop they stand open beside it */}
        <aside className="order-first lg:order-last">
          <details ref={filtersRef} open={filtersOpen} onToggle={event => setFiltersOpen((event.target as HTMLDetailsElement).open)} className="rounded-[var(--radius)] border border-border bg-card" data-log-filters>
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-2 font-semibold">{t.filters}{activeFilters ? <Badge tone="primary"><bdi dir="ltr">{activeFilters}</bdi></Badge> : null}</summary>
            <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-1">
              <Field label={t.from}>{props => <TextInput {...props} type="date" dir="ltr" max={to || today} value={from} onChange={event => setFrom(event.target.value)} />}</Field>
              <Field label={t.to}>{props => <TextInput {...props} type="date" dir="ltr" min={from || undefined} max={today} value={to} onChange={event => setTo(event.target.value)} />}</Field>
              <Field label={t.block}>{props => <Select id={props.id} options={blocks} value={block} onValueChange={setBlock} />}</Field>
              <ItemMultiSelect label={t.activity} items={lists?.activities ?? []} selected={chosenItems} onChange={next => setActivity(next.length ? next.join(",") : ALL)} />
              <details className="sm:col-span-2 lg:col-span-1" data-extra-filters open={Boolean(person !== ALL || source !== ALL || villa)}>
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t.extra}</summary>
                <div className="grid gap-3 pt-2">
                  <Field label={t.person}>{props => <Select id={props.id} options={people} value={person} onValueChange={setPerson} />}</Field>
                  <Field label={t.source}>{props => <Select id={props.id} options={sources} value={source} onValueChange={setSource} />}</Field>
                  <Field label={t.villa}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" value={villa} onChange={event => setVilla(event.target.value)} data-villa-filter="" />}</Field>
                </div>
              </details>
            </div>
          </details>
        </aside>
      </div>
      {lineUndo ? (
        <Modal open onOpenChange={value => { if (!value) setLineUndo(null); }} title={lineText.title(lineUndo.villa)} line={lineUndo.activity} danger confirmLabel={lineText.confirm} loading={rowCorrection.isPending}
          onConfirm={() => rowCorrection.mutate({ tenantId, projectId, historyId: lineUndo.id, clientRequestId: lineUndo.requestId })}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm" data-line-summary>
            <dt className="text-muted-foreground">{lineText.now}</dt><dd>{lineUndo.now}</dd>
            <dt className="text-muted-foreground">{lineText.after}</dt><dd><strong>{lineUndo.after}</strong></dd>
          </dl>
          <p className="mt-2 text-sm" data-line-impact>{lineText.others(lineUndo.others)}</p>
          {rowCorrection.error ? <p role="alert" className="mt-2 text-sm text-danger-soft-foreground">{getLocalizedProjectError(rowCorrection.error, language)}</p> : null}
        </Modal>
      ) : null}
    </PageMain>
  );
}
