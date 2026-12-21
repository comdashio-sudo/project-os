import React from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Field, Select, TableScroll, TextInput, formatNumber, formatPercent } from "@/components/ds";
import { CheckedForm } from "@/components/CheckedForm";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { WriteGate, useCan } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { projectErrorCode } from "@/lib/errorCode";
import { activityItemLabel } from "@shared/activityCodes";

// D-74 (work order 21, on the D-80 contract of #244), the PMC table editors: units created in bulk for a block and a model; a model's activity weights edited together with a
// counter that must reach exactly 100% before they can be saved (rule 4); and a units-by-activities grid where a click moves a cell to its next
// status (the same server write as everywhere else: quality gate, history, EVM). Server: server/pmcEditorService.ts.
const STATUSES = ["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"] as const;
type Status = (typeof STATUSES)[number];
// review of #252: a click moves a cell forward and COMPLETE is the last step, so one click can never send a finished cell back to «not started»
// (a correction goes through the unit card, where the change is deliberate)
const next = (status: Status): Status | null => (status === "COMPLETE" ? null : STATUSES[STATUSES.indexOf(status) + 1]);
const TONE: Record<Status, string> = { NOT_STARTED: "bg-muted text-muted-foreground", IN_PROGRESS: "bg-warning-soft text-warning-soft-foreground", UNDER_REVIEW: "bg-info-soft text-info-soft-foreground", COMPLETE: "bg-success-soft text-success-soft-foreground" };

const copy = {
  ar: {
    units: "إنشاء وحدات بالجملة", unitsHint: "وحدات متتالية في بلوك واحد ونموذج واحد. إن وُجد رقم منها في المشروع لا يُنشأ شيء.", block: "البلوك", model: "النموذج", from: "من الرقم", to: "إلى الرقم",
    count: (n: number) => `${formatNumber(n)} وحدة`, create: "إنشاء الوحدات", created: (n: number, from: number, to: number) => `أُنشئت ${formatNumber(n)} وحدة (${from}–${to}).`,
    exportCatalog: "تصدير الدليل (Excel بالاسمين)", exportCatalogHint: "يُعاد استيراده من «الاستيراد ← الكتالوج والأوزان» بلا تكرار؛ اكتب فيه الأسماء الإنجليزية ثم استورده.",
    englishName: "الاسم بالإنجليزية (اختياري)", saveName: "حفظ الاسم", savedName: "حُفظ الاسم الإنجليزي لكل نماذج النشاط.",
    weights: "أوزان الأنشطة", weightsHint: "أوزان أنشطة النموذج معًا؛ لا تُحفظ حتى يكون مجموعها 100% تمامًا.", activity: "النشاط", weight: "الوزن %", total: "المجموع", saveWeights: "حفظ الأوزان", savedWeights: "حُفظت الأوزان.", distribute: "توزيع نسبي حتى 100%", difference: "الفرق", section: "القسم", sub: "البند الفرعي", noModels: "لا نماذج بعد: يُنشأ النموذج وأنشطته من استيراد الأنشطة.",
    grid: "مصفوفة الحالة", gridHint: "انقر الخانة لنقلها إلى الحالة التالية.", show: "عرض", unit: "الوحدة", notInModel: "ليس في نموذج الوحدة", truncated: "تُعرض أول 200 وحدة؛ ضيّق النطاق.", noUnits: "لا وحدات في هذا النطاق.", readOnly: "للعرض فقط: لا تملك صلاحية تحديث الحالة.",
    statuses: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", UNDER_REVIEW: "مكتمل · بانتظار المراجعة", COMPLETE: "مكتمل" } as Record<Status, string>, short: { NOT_STARTED: "—", IN_PROGRESS: "جارٍ", UNDER_REVIEW: "مراجعة", COMPLETE: "✓" } as Record<Status, string>, cellLabel: (unit: number, activity: string, now: string, then: string) => `الوحدة ${unit} · ${activity}: ${now}، انقر لتصبح ${then}`,
  },
  en: {
    units: "Create units in bulk", unitsHint: "Consecutive units in one block and one model. If any of the numbers exists in the project, nothing is created.", block: "Block", model: "Model", from: "From number", to: "To number",
    count: (n: number) => `${formatNumber(n)} units`, create: "Create the units", created: (n: number, from: number, to: number) => `${formatNumber(n)} units created (${from}–${to}).`,
    exportCatalog: "Export the catalogue (Excel, both names)", exportCatalogHint: "It imports back from «Import → Catalogue and weights» without duplicates; type the English names in it, then import it.",
    englishName: "English name (optional)", saveName: "Save name", savedName: "The English name was saved for every model of the activity.",
    weights: "Activity weights", weightsHint: "A model's activity weights together; they cannot be saved until they total exactly 100%.", activity: "Activity", weight: "Weight %", total: "Total", saveWeights: "Save the weights", savedWeights: "The weights were saved.", distribute: "Distribute proportionally to 100%", difference: "Difference", section: "Section", sub: "Sub-item", noModels: "No models yet: a model and its activities come from the activities import.",
    grid: "Status matrix", gridHint: "Click a cell to move it to its next status.", show: "Show", unit: "Unit", notInModel: "Not in the unit's model", truncated: "The first 200 units are shown; narrow the range.", noUnits: "No units in this range.", readOnly: "View only: you cannot update the status.",
    statuses: { NOT_STARTED: "Not Started", IN_PROGRESS: "On Progress", UNDER_REVIEW: "Done · awaiting review", COMPLETE: "Done" } as Record<Status, string>, short: { NOT_STARTED: "—", IN_PROGRESS: "WIP", UNDER_REVIEW: "Rev", COMPLETE: "✓" } as Record<Status, string>, cellLabel: (unit: number, activity: string, now: string, then: string) => `Unit ${unit} · ${activity}: ${now}, click to make it ${then}`,
  },
  ur: {
    units: "یونٹس ایک ساتھ بنائیں", unitsHint: "ایک بلاک اور ایک ماڈل میں مسلسل یونٹس۔ اگر کوئی نمبر پروجیکٹ میں موجود ہو تو کچھ نہیں بنتا۔", block: "بلاک", model: "ماڈل", from: "نمبر سے", to: "نمبر تک",
    count: (n: number) => `${formatNumber(n)} یونٹس`, create: "یونٹس بنائیں", created: (n: number, from: number, to: number) => `${formatNumber(n)} یونٹس بن گئے (${from}–${to})۔`,
    exportCatalog: "کیٹلاگ برآمد کریں (Excel، دونوں نام)", exportCatalogHint: "اسے «درآمد ← کیٹلاگ اور وزن» سے بغیر تکرار کے دوبارہ درآمد کیا جا سکتا ہے؛ اس میں انگریزی نام لکھیں پھر درآمد کریں۔",
    englishName: "انگریزی نام (اختیاری)", saveName: "نام محفوظ کریں", savedName: "انگریزی نام سرگرمی کے ہر ماڈل کے لیے محفوظ ہو گیا۔",
    weights: "سرگرمیوں کے وزن", weightsHint: "ماڈل کی سرگرمیوں کے وزن ایک ساتھ؛ مجموعہ ٹھیک 100% ہونے تک محفوظ نہیں ہوتے۔", activity: "سرگرمی", weight: "وزن %", total: "مجموعہ", saveWeights: "وزن محفوظ کریں", savedWeights: "وزن محفوظ ہو گئے۔", distribute: "تناسب سے 100% تک تقسیم کریں", difference: "فرق", section: "سیکشن", sub: "ذیلی آئٹم", noModels: "ابھی کوئی ماڈل نہیں: ماڈل اور اس کی سرگرمیاں سرگرمیوں کی درآمد سے آتی ہیں۔",
    grid: "حیثیت کا میٹرکس", gridHint: "خانے پر کلک کریں تاکہ وہ اگلی حیثیت پر جائے۔", show: "دکھائیں", unit: "یونٹ", notInModel: "یونٹ کے ماڈل میں نہیں", truncated: "پہلے 200 یونٹس دکھائے گئے ہیں؛ حد کم کریں۔", noUnits: "اس حد میں کوئی یونٹ نہیں۔", readOnly: "صرف دیکھنے کے لیے: آپ حیثیت تازہ نہیں کر سکتے۔",
    statuses: { NOT_STARTED: "شروع نہیں ہوا", IN_PROGRESS: "جاری", UNDER_REVIEW: "جائزے میں", COMPLETE: "مکمل" } as Record<Status, string>, short: { NOT_STARTED: "—", IN_PROGRESS: "جاری", UNDER_REVIEW: "جائزہ", COMPLETE: "✓" } as Record<Status, string>, cellLabel: (unit: number, activity: string, now: string, then: string) => `یونٹ ${unit} · ${activity}: ${now}، کلک کریں تاکہ ${then} ہو`,
  },
};

const field = "min-h-11 w-28 rounded-[var(--radius)] border border-input bg-card px-2 text-sm text-foreground";
/** The refusal's code, so its sentence is shown under the field it is about (the contract of #244); the sentence itself is the product's translation. */
const codeOf = (error: unknown) => projectErrorCode(error);
/** After a write the three readings the editors and the PMC screens draw from are stale (#244). */
function useRefresh() {
  const utils = trpc.useUtils();
  return () => { void utils.pmc.structure.invalidate(); void utils.pmc.statusGrid.invalidate(); void utils.pmc.progress.invalidate(); };
}

export function PmcEditors({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, copy);
  const structure = trpc.pmc.structure.useQuery({ tenantId, projectId });
  if (structure.error) return <SourceNotice query={structure} isArabic={language === "ar"} title={t.units} />;
  const data = structure.data;
  return (
    <div className="flex flex-col gap-5">
      <WriteGate permission="project.pmc.manage" projectId={projectId}>
        <BulkUnits tenantId={tenantId} projectId={projectId} blocks={data?.blocks ?? []} models={data?.models.map(model => model.modelCode) ?? []} start={(data?.highestUnitNumber ?? 0) + 1} onDone={() => void structure.refetch()} />
        <Weights tenantId={tenantId} projectId={projectId} models={data?.models ?? []} onDone={() => void structure.refetch()} />
      </WriteGate>
      <StatusGrid tenantId={tenantId} projectId={projectId} blocks={data?.blocks ?? []} />
    </div>
  );
}

function BulkUnits({ tenantId, projectId, blocks, models, start, onDone }: { tenantId: string; projectId: string; blocks: Array<{ id: string; code: string; zoneCode: string }>; models: string[]; start: number; onDone: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, copy);
  const [blockId, setBlockId] = React.useState<string>();
  const [modelCode, setModelCode] = React.useState<string>();
  const [from, setFrom] = React.useState(String(start));
  const [to, setTo] = React.useState(String(start + 9));
  React.useEffect(() => { setFrom(String(start)); setTo(String(start + 9)); }, [start]);
  const refresh = useRefresh();
  const create = trpc.pmc.createUnits.useMutation({ onSuccess: () => { refresh(); onDone(); } });
  const count = Number(to) - Number(from) + 1;
  const code = create.error ? codeOf(create.error) : null;
  const message = create.error ? getLocalizedProjectError(create.error, language) : undefined;
  const at = (codes: string[]) => (code && codes.includes(code) ? message : undefined);
  const elsewhere = code && !["PROJECT_OS_PMC_BLOCK_NOT_FOUND", "PROJECT_OS_PMC_MODEL_NOT_FOUND", "PROJECT_OS_PMC_UNIT_RANGE_INVALID", "PROJECT_OS_PMC_UNITS_EXIST"].includes(code) ? message : null;
  const form = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (code) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); }, [code, create.error]);
  return (
    <Card aria-label={t.units}>
      <CardHeader><CardTitle>{t.units}</CardTitle><p className="text-sm text-muted-foreground">{t.unitsHint}</p></CardHeader>
      <CardBody>
        <div ref={form}>
        <CheckedForm className="grid gap-3 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] sm:items-end" onSubmit={event => { event.preventDefault(); if (blockId && modelCode) create.mutate({ tenantId, projectId, blockId, modelCode, from: Number(from), to: Number(to) }); }}>
          <Field label={t.block} required error={at(["PROJECT_OS_PMC_BLOCK_NOT_FOUND"])}>{props => <Select {...props} invalid={Boolean(props["aria-invalid"])} value={blockId} onValueChange={setBlockId} options={blocks.map(block => ({ value: block.id, label: `${block.zoneCode} / ${block.code}` }))} />}</Field>
          <Field label={t.model} required error={at(["PROJECT_OS_PMC_MODEL_NOT_FOUND"])}>{props => <Select {...props} invalid={Boolean(props["aria-invalid"])} value={modelCode} onValueChange={setModelCode} options={models.map(model => ({ value: model, label: model }))} />}</Field>
          <Field label={t.from} required error={at(["PROJECT_OS_PMC_UNITS_EXIST"])}>{props => <TextInput {...props} invalid={Boolean(props["aria-invalid"])} dir="ltr" type="number" min="1" step="1" required value={from} onChange={event => setFrom(event.target.value)} />}</Field>
          <Field label={t.to} required error={at(["PROJECT_OS_PMC_UNIT_RANGE_INVALID"])}>{props => <TextInput {...props} invalid={Boolean(props["aria-invalid"])} dir="ltr" type="number" min="1" step="1" required value={to} onChange={event => setTo(event.target.value)} />}</Field>
          <Button type="submit" className="min-h-11" loading={create.isPending} disabled={!blockId || !modelCode || !(count >= 1)}>{t.create}{count >= 1 ? ` · ${t.count(count)}` : ""}</Button>
        </CheckedForm>
        </div>
        {elsewhere ? <p role="alert" className="mt-3 text-sm font-medium text-destructive">{elsewhere}</p> : null}
        {create.data ? <p role="status" className="mt-3 text-sm text-success">{t.created(create.data.created, create.data.from, create.data.to)}</p> : null}
      </CardBody>
    </Card>
  );
}

/**
 * Q-49: an activity's optional English name, saved on its own (for every model of the code) — display only, the weights above are untouched. The Arabic
 * name stays the required one; an empty field clears the English name.
 */
function EnglishName({ tenantId, projectId, code, stored }: { tenantId: string; projectId: string; code: string; stored: string }) {
  const { language } = useLanguage(); const t = pickLanguage(language, copy);
  const [value, setValue] = React.useState(stored);
  React.useEffect(() => setValue(stored), [stored]);
  const refresh = useRefresh();
  const save = trpc.pmc.saveActivityEnglishName.useMutation({ onSuccess: () => refresh() });
  const changed = value.trim() !== stored.trim();
  return (
    <div className="flex flex-wrap items-center gap-2" data-english-name={code}>
      <input aria-label={`${t.englishName}: ${code}`} className="min-h-11 w-48 rounded-[var(--radius)] border border-input bg-card px-2 text-sm text-foreground" dir="ltr" lang="en" maxLength={255} value={value} onChange={event => setValue(event.target.value)} />
      <Button variant="secondary" className="min-h-11" loading={save.isPending} disabled={!changed} onClick={() => save.mutate({ tenantId, projectId, activityCode: code, nameEn: value.trim() || null })}>{t.saveName}</Button>
      {save.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(save.error, language)}</p> : null}
      {save.isSuccess && !changed ? <p role="status" className="text-xs text-success">{t.savedName}</p> : null}
    </div>
  );
}

function Weights({ tenantId, projectId, models, onDone }: { tenantId: string; projectId: string; models: Array<{ modelCode: string; totalWeight: number; activities: Array<{ id: string; code: string; name: string; weightPercent: number; section?: string; sub?: string; nameEn?: string | null }> }>; onDone: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, copy);
  const [modelCode, setModelCode] = React.useState<string | undefined>(models[0]?.modelCode);
  React.useEffect(() => { if (!modelCode && models[0]) setModelCode(models[0].modelCode); }, [models, modelCode]);
  const model = models.find(item => item.modelCode === modelCode);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  React.useEffect(() => { setDraft(Object.fromEntries((model?.activities ?? []).map(activity => [activity.id, String(activity.weightPercent)]))); }, [model]);
  const refresh = useRefresh();
  const save = trpc.pmc.saveActivityWeights.useMutation({ onSuccess: () => { refresh(); onDone(); } });
  // Q-49: the catalogue with both names, as a file that imports back
  const exportCatalog = trpc.pmc.exportCatalog.useMutation({
    onSuccess: file => { const bytes = Uint8Array.from(atob(file.base64), c => c.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); const link = document.createElement("a"); link.href = url; link.download = file.fileName; link.click(); URL.revokeObjectURL(url); },
  });
  const total = Math.round((model?.activities ?? []).reduce((sum, activity) => sum + (Number(draft[activity.id]) || 0), 0) * 10000) / 10000;
  const complete = Math.abs(total - 100) <= 0.0001;
  // Q-3: the owner's own tool has a «distribute proportionally» button — every weight scaled by the same factor so the model totals exactly 100% (the last one takes the rounding)
  const distribute = () => {
    const activities = model?.activities ?? [];
    if (!(total > 0)) return;
    const scaled = activities.map(activity => Math.round(((Number(draft[activity.id]) || 0) * 100 / total) * 10000) / 10000);
    const rest = Math.round((100 - scaled.slice(0, -1).reduce((sum, value) => sum + value, 0)) * 10000) / 10000;
    if (scaled.length) scaled[scaled.length - 1] = rest;
    setDraft(Object.fromEntries(activities.map((activity, index) => [activity.id, String(scaled[index])])));
  };
  if (!models.length) return <Card aria-label={t.weights}><CardBody><p className="text-sm text-muted-foreground">{t.noModels}</p></CardBody></Card>;
  return (
    <Card aria-label={t.weights}>
      <CardHeader><CardTitle>{t.weights}</CardTitle><p className="text-sm text-muted-foreground">{t.weightsHint}</p></CardHeader>
      <CardBody className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="text-sm"><span className="mb-1 block">{t.model}</span><Select aria-label={t.model} className="min-w-32" value={modelCode} onValueChange={setModelCode} options={models.map(item => ({ value: item.modelCode, label: item.modelCode }))} /></div>
          <p data-weight-total className="flex items-center gap-2 text-sm"><span>{t.total}:</span><Badge tone={complete ? "success" : "warning"}><bdi dir="ltr">{formatPercent(total, 2)} / 100%</bdi></Badge>{!complete && <span data-weight-difference>{t.difference}: <bdi dir="ltr">{formatPercent(Math.round((100 - total) * 10000) / 10000, 2)}</bdi></span>}</p>
        </div>
        {/* review of #252: on a phone the weight fields were cut at the start edge of a plain scroller; TableScroll says when it scrolls and fades the edge */}
        <TableScroll label={t.weights}>
          <table className="w-full text-sm" aria-label={t.weights}>
            <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="py-2 text-start">{t.section}</th><th scope="col" className="py-2 text-start">{t.activity}</th><th scope="col" className="py-2 text-start">{t.weight}</th><th scope="col" className="py-2 ps-3 text-start">{t.englishName}</th></tr></thead>
            <tbody className="divide-y divide-border">{(model?.activities ?? []).map(activity => (
              <tr key={activity.id}><td className="py-2 pe-3 align-top text-xs text-muted-foreground">{activity.section ?? ""}{activity.sub && activity.sub !== activity.section ? <><br />{activity.sub}</> : null}</td><th scope="row" className="py-2 text-start font-normal">{activityItemLabel(activity.code, activity.name, " · ")}</th>
                <td className="py-1"><input aria-label={`${t.weight}: ${activityItemLabel(activity.code, activity.name)}`} className={field} dir="ltr" inputMode="decimal" value={draft[activity.id] ?? ""} onChange={event => setDraft(current => ({ ...current, [activity.id]: event.target.value }))} /></td>
                <td className="py-1 ps-3"><EnglishName tenantId={tenantId} projectId={projectId} code={activity.code} stored={activity.nameEn ?? ""} /></td></tr>
            ))}</tbody>
          </table>
        </TableScroll>
        <div className="flex flex-wrap items-center gap-3">
          {!complete && total > 0 && <Button variant="secondary" onClick={distribute}>{t.distribute}</Button>}
          <Button variant="secondary" loading={exportCatalog.isPending} onClick={() => exportCatalog.mutate({ tenantId, projectId, locale: language })} title={t.exportCatalogHint} data-export-catalog>{t.exportCatalog}</Button>
          {exportCatalog.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(exportCatalog.error, language)}</p> : null}
          <Button loading={save.isPending} disabled={!complete || !model} onClick={() => model && save.mutate({ tenantId, projectId, modelCode: model.modelCode, weights: model.activities.map(activity => ({ activityDefinitionId: activity.id, weightPercent: Number(draft[activity.id]) || 0 })) })}>{t.saveWeights}</Button>
          {save.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(save.error, language)}</p> : null}
          {save.isSuccess ? <p role="status" className="text-sm text-success">{t.savedWeights}</p> : null}
        </div>
      </CardBody>
    </Card>
  );
}

function StatusGrid({ tenantId, projectId, blocks }: { tenantId: string; projectId: string; blocks: Array<{ id: string; code: string; zoneCode: string }> }) {
  const { language } = useLanguage(); const t = pickLanguage(language, copy);
  const canUpdate = useCan("project.pmc.update", projectId);
  const [blockId, setBlockId] = React.useState<string>();
  const [from, setFrom] = React.useState("1");
  const [to, setTo] = React.useState("20");
  const [asked, setAsked] = React.useState<{ blockId?: string; from?: number; to?: number } | null>(null);
  const grid = trpc.pmc.statusGrid.useQuery({ tenantId, projectId, ...(asked ?? {}) }, { enabled: asked !== null });
  const refresh = useRefresh();
  const change = trpc.pmc.setUnitActivityStatus.useMutation({ onSuccess: refresh });
  const statusOf = new Map((grid.data?.cells ?? []).map(cell => [`${cell.unitId}:${cell.activityDefinitionId}`, cell.status as Status]));
  // one column per activity code across the units shown; a unit of another model has no cell in it
  const codes = Array.from(new Set((grid.data?.activities ?? []).map(activity => activity.code)));
  const definitionOf = new Map((grid.data?.activities ?? []).map(activity => [`${activity.modelCode}:${activity.code}`, activity]));
  return (
    <Card aria-label={t.grid}>
      <CardHeader><CardTitle>{t.grid}</CardTitle><p className="text-sm text-muted-foreground">{canUpdate ? t.gridHint : t.readOnly}</p></CardHeader>
      <CardBody className="flex flex-col gap-4">
        <CheckedForm className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); setAsked({ ...(blockId ? { blockId } : {}), from: Number(from), to: Number(to) }); }}>
          <div className="text-sm"><span className="mb-1 block">{t.block}</span><Select aria-label={t.block} className="min-w-40" value={blockId} placeholder="—" onValueChange={setBlockId} options={blocks.map(block => ({ value: block.id, label: `${block.zoneCode} / ${block.code}` }))} /></div>
          <label className="text-sm"><span className="mb-1 block">{t.from}</span><input className={field} dir="ltr" type="number" min="1" step="1" required value={from} onChange={event => setFrom(event.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block">{t.to}</span><input className={field} dir="ltr" type="number" min="1" step="1" required value={to} onChange={event => setTo(event.target.value)} /></label>
          <Button type="submit" variant="secondary">{t.show}</Button>
        </CheckedForm>
        <div className="flex flex-wrap gap-2" aria-hidden="true">{STATUSES.map(status => <span key={status} className={`rounded-full px-2.5 py-0.5 text-xs ${TONE[status]}`}>{t.statuses[status]}</span>)}</div>
        {grid.error ? <SourceNotice query={grid} isArabic={language === "ar"} title={t.grid} /> : null}
        {change.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(change.error, language)}</p> : null}
        {grid.data && !grid.data.units.length ? <p className="text-sm text-muted-foreground">{t.noUnits}</p> : null}
        {grid.data?.units.length ? (
          // review of #252: activities past the frame's edge are scrolled to, with the hint and the fade, and the unit column stays in place
          <TableScroll label={t.grid}>
            <table className="text-xs" aria-label={t.grid}>
              <thead><tr><th scope="col" className="sticky start-0 bg-card px-2 py-2 text-start">{t.unit}</th>{codes.map(code => <th key={code} scope="col" className="px-1 py-2 text-center font-medium"><bdi>{code}</bdi></th>)}</tr></thead>
              <tbody>{grid.data.units.map(unit => (
                <tr key={unit.id} className="border-t border-border">
                  <th scope="row" className="sticky start-0 bg-card px-2 py-1 text-start font-medium tabular-nums">{unit.unitNumber} <span className="text-muted-foreground">({unit.modelCode})</span></th>
                  {codes.map(code => {
                    const definition = definitionOf.get(`${unit.modelCode}:${code}`);
                    if (!definition) return <td key={code} className="px-1 py-1 text-center text-muted-foreground" title={t.notInModel}>—</td>;
                    const status = statusOf.get(`${unit.id}:${definition.id}`) ?? "NOT_STARTED";
                    return (
                      <td key={code} className="px-1 py-1">
                        <button type="button" data-cell-status={status} disabled={!canUpdate || change.isPending || next(status) === null} aria-label={next(status) ? t.cellLabel(unit.unitNumber, definition.name, t.statuses[status], t.statuses[next(status)!]) : `${t.unit} ${unit.unitNumber} · ${definition.name}: ${t.statuses[status]}`}
                          onClick={() => { const to = next(status); if (to) change.mutate({ tenantId, projectId, unitId: unit.id, activityDefinitionId: definition.id, status: to }); }}
                          className={`min-h-11 min-w-11 rounded-[calc(var(--radius)-2px)] px-1.5 text-[11px] font-medium ${TONE[status]} disabled:cursor-default`}>{t.short[status]}</button>
                      </td>
                    );
                  })}
                </tr>
              ))}</tbody>
            </table>
          </TableScroll>
        ) : null}
        {grid.data?.truncated ? <p className="text-xs text-muted-foreground">{t.truncated}</p> : null}
      </CardBody>
    </Card>
  );
}
