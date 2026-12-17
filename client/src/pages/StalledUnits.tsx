// Q-14 (a): the project's stalled villas — started, not complete, and no progress or QC movement for more than the project's threshold of WORKING days
// (3 by default; over 14 is long-stalled). Sorted by days, filtered by block, model and last activity; each villa opens its card. The threshold is the
// project's own and only a PMC manager may change it (the server refuses anyone else).
import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Field, Select, TextInput } from "@/components/ds";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { WriteGate } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

const ALL = "__all";
const text = {
  ar: { title: "الوحدات المتوقفة", intro: "الفلل التي بدأ العمل فيها ولم تكتمل، ولم يتحرك فيها إنجاز ولا QC منذ أكثر من الحد بأيام العمل (لا تُحسب العطل).", stalled: "متوقفة", long: "متوقفة طويلًا", active: "نشطة", block: "البلوك", model: "النموذج", phase: "المرحلة", lastActivity: "آخر بند تحرّك", all: "الكل", villa: "فيلا", days: "أيام عمل", lastMoved: "آخر حركة", next: "البند التالي", threshold: "حد التوقف (أيام عمل)", save: "حفظ الحد", saved: "حُفظ الحد.", none: "لا وحدات متوقفة بهذا التصفية.", showActive: "أظهر النشطة أيضًا" },
  en: { title: "Stalled units", intro: "Villas where work has started, not complete, with no progress or QC movement for more than the threshold in working days (days off are not counted).", stalled: "Stalled", long: "Long stalled", active: "Active", block: "Block", model: "Model", phase: "Phase", lastActivity: "Last activity moved", all: "All", villa: "Villa", days: "working days", lastMoved: "Last movement", next: "Next activity", threshold: "Stall threshold (working days)", save: "Save the threshold", saved: "The threshold was saved.", none: "No stalled units with this filter.", showActive: "Show the active ones too" },
  ur: { title: "رکی ہوئی یونٹس", intro: "وہ ولاز جن پر کام شروع ہوا، مکمل نہیں، اور حد سے زیادہ کام کے دنوں سے کوئی پیش رفت یا کیو سی نہیں (چھٹیاں شمار نہیں)۔", stalled: "رکی ہوئی", long: "طویل عرصے سے رکی ہوئی", active: "فعال", block: "بلاک", model: "ماڈل", phase: "مرحلہ", lastActivity: "آخری متحرک سرگرمی", all: "سب", villa: "ولا", days: "کام کے دن", lastMoved: "آخری حرکت", next: "اگلی سرگرمی", threshold: "رکاوٹ کی حد (کام کے دن)", save: "حد محفوظ کریں", saved: "حد محفوظ ہو گئی۔", none: "اس فلٹر کے ساتھ کوئی رکی ہوئی یونٹ نہیں۔", showActive: "فعال بھی دکھائیں" },
};

/** Writes the screen's filters into the address without a new history entry (ALL is left out). */
export function writeFilters(filters: Record<string, string>) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(filters)) { if (value && value !== ALL) params.set(key, value); else params.delete(key); }
  const query = params.toString();
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
}

export default function StalledUnits() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const scope = { tenantId, projectId };
  const query = trpc.pmc.stalledUnits.useQuery(scope, { enabled: Boolean(tenantId && projectId) });
  // Q-19 (D): the filters live in the address (?block=&model=&phase=&activity=&state=all), so a link from the board opens them and going back keeps them
  const asked = useMemo(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search), []);
  const [section, setSection] = useState(asked.get("section") || ALL);
  const [block, setBlock] = useState(asked.get("block") || ALL); const [model, setModel] = useState(asked.get("model") || ALL); const [phase, setPhase] = useState(asked.get("phase") || ALL); const [activity, setActivity] = useState(asked.get("activity") || ALL); const [showActive, setShowActive] = useState(asked.get("state") === "all");
  useEffect(() => { writeFilters({ block, model, phase, section, activity, state: showActive ? "all" : "stalled" }); }, [block, model, phase, section, activity, showActive]);
  const [threshold, setThreshold] = useState("");
  const save = trpc.pmc.setStallThreshold.useMutation({ onSuccess: () => void query.refetch() });
  const rows = query.data?.rows ?? [];
  const options = (values: string[]) => [{ value: ALL, label: t.all }, ...Array.from(new Set(values.filter(Boolean))).sort().map(value => ({ value, label: value }))];
  const sectionLabel = pickLanguage(language, { ar: "القسم", en: "Section", ur: "سیکشن" });
  const sectionOptions = [{ value: ALL, label: t.all }, ...Array.from(new Map(rows.flatMap(row =>
    row.lastSection ? [[row.lastSection.code, row.lastSection.name] as const] : []
  )), ([value, name]) => ({ value, label: name && name !== value ? `${name} · ${value}` : value }))
    .sort((a, b) => a.label.localeCompare(b.label, language))];
  const activityOptions = [{ value: ALL, label: t.all }, ...Array.from(new Map(rows.flatMap(row =>
    row.lastActivity && (section === ALL || row.lastSection?.code === section)
      ? [[row.lastActivity.code, row.lastActivity.name] as const] : []
  )), ([value, name]) => ({ value, label: name === value ? value : `${name} · ${value}` }))
    .sort((a, b) => a.label.localeCompare(b.label, language))];
  const shown = useMemo(() => rows.filter(row => (showActive || row.state !== "active") && (block === ALL || row.blockCode === block) && (model === ALL || row.modelCode === model) && (phase === ALL || (row.phase ?? "") === phase) && (section === ALL || row.lastSection?.code === section) && (activity === ALL || row.lastActivity?.code === activity)), [rows, block, model, phase, section, activity, showActive]);
  // Q-57: the table the screen shows (after its filters) as Excel; the day the villa last moved stays a date, the working days a number
  const exportColumns = [
    { header: t.villa, value: (row: (typeof rows)[number]) => row.villa },
    { header: t.block, value: (row: (typeof rows)[number]) => row.blockCode },
    { header: t.model, value: (row: (typeof rows)[number]) => row.modelCode },
    { header: `${t.stalled} / ${t.long} / ${t.active}`, value: (row: (typeof rows)[number]) => stateLabel(row.state) },
    { header: t.days, kind: "number" as const, value: (row: (typeof rows)[number]) => row.workingDays },
    { header: t.lastMoved, kind: "date" as const, value: (row: (typeof rows)[number]) => (row.lastMovedOn ? new Date(`${row.lastMovedOn}T12:00:00Z`) : null) },
    { header: sectionLabel, value: (row: (typeof rows)[number]) => row.lastSection?.name ?? "" },
    { header: t.lastActivity, value: (row: (typeof rows)[number]) => row.lastActivity?.name ?? "" },
    { header: t.next, value: (row: (typeof rows)[number]) => row.nextActivity?.name ?? "" },
  ];
  const stateLabel = (state: string) => (state === "long" ? t.long : state === "stalled" ? t.stalled : t.active);

  return (
    <PageMain className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:p-6">
      <PageTitle title={t.title} description={t.intro} />
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      {query.data && (
        <div className="flex flex-wrap gap-2" data-stall-counts>
          <Badge tone="danger">{t.long}: <bdi dir="ltr">{query.data.counts.long}</bdi></Badge>
          <Badge tone="warning">{t.stalled}: <bdi dir="ltr">{query.data.counts.stalled}</bdi></Badge>
          <Badge tone="success">{t.active}: <bdi dir="ltr">{query.data.counts.active}</bdi></Badge>
        </div>
      )}
      <Card>
        <CardBody className="grid gap-3 sm:grid-cols-3">
          <Field label={t.block}>{props => <Select id={props.id} options={options(rows.map(row => row.blockCode))} value={block} onValueChange={setBlock} />}</Field>
          {/* Q-60 batch 2c: the phase, only when the villa register gave the villas one */}
          {rows.some(row => row.phase) ? <Field label={t.phase}>{props => <Select id={props.id} options={options(rows.map(row => row.phase ?? "").filter(Boolean))} value={phase} onValueChange={setPhase} />}</Field> : null}
          <Field label={t.model}>{props => <Select id={props.id} options={options(rows.map(row => row.modelCode))} value={model} onValueChange={setModel} />}</Field>
          {sectionOptions.length > 1 && <Field label={sectionLabel}>{props => <Select id={props.id} options={sectionOptions} value={section}
            onValueChange={value => { setSection(value); if (value !== ALL && !rows.some(row => row.lastSection?.code === value && row.lastActivity?.code === activity)) setActivity(ALL); }} />}</Field>}
          <Field label={t.lastActivity}>{props => <Select id={props.id} options={activityOptions} value={activity} onValueChange={setActivity} />}</Field>
          <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" className="h-5 w-5" checked={showActive} onChange={event => setShowActive(event.target.checked)} />{t.showActive}</label>
        </CardBody>
      </Card>
      <div><ExportExcelButton fileName="stalled-units" sheetName={t.title} title={t.title} rows={shown} columns={exportColumns} /></div>
      <ul className="flex flex-col gap-2" data-stall-rows>
        {shown.map(row => (
          <li key={row.unitId}>
            <Link href={`/m/${tenantId}/${projectId}/unit/${encodeURIComponent(row.villa)}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-border bg-card p-3 hover:bg-muted">
              <span className="font-medium">{t.villa} <bdi dir="ltr">{row.villa}</bdi> · {row.blockCode} · {row.modelCode}</span>
              <Badge tone={row.state === "long" ? "danger" : row.state === "stalled" ? "warning" : "success"}>{stateLabel(row.state)} · <bdi dir="ltr">{row.workingDays}</bdi> {t.days}</Badge>
              <span className="w-full text-xs text-muted-foreground">{t.lastMoved}: <bdi dir="ltr">{row.lastMovedOn}</bdi>{row.lastSection ? <> · {sectionLabel}: {row.lastSection.name} <bdi dir="ltr">{row.lastSection.code}</bdi></> : null}{row.lastActivity ? <> · {t.lastActivity}: {row.lastActivity.name} <bdi dir="ltr">{row.lastActivity.code}</bdi></> : null}{row.nextActivity ? <> · {t.next}: {row.nextActivity.name}</> : null}</span>
            </Link>
          </li>
        ))}
        {query.data && shown.length === 0 && <li className="rounded-[var(--radius)] border border-dashed p-6 text-center text-sm text-muted-foreground">{t.none}</li>}
      </ul>
      <WriteGate permission="project.pmc.manage" projectId={projectId}>
        <Card>
          <CardHeader><CardTitle>{t.threshold}</CardTitle></CardHeader>
          <CardBody className="flex flex-wrap items-end gap-3">
            <Field label={t.threshold}>{props => <TextInput {...props} type="number" inputMode="numeric" dir="ltr" min={1} max={60} value={threshold || String(query.data?.threshold ?? "")} onChange={event => setThreshold(event.target.value)} />}</Field>
            <Button loading={save.isPending} onClick={() => save.mutate({ ...scope, thresholdDays: Number(threshold || query.data?.threshold) })}>{t.save}</Button>
            {save.error && <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(save.error, language)}</p>}
            {save.isSuccess && <p role="status" className="text-sm text-success">{t.saved}</p>}
          </CardBody>
        </Card>
      </WriteGate>
    </PageMain>
  );
}
