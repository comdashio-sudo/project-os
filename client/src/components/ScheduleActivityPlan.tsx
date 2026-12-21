// Q-88: on the live schedule screen, each P6 activity linked to the weight items it carries (their groups are the sections) and the villas it covers, and at
// the data date its planned, actual and variance — per activity, per section and per villa. Everything comes from schedule.activityPlan
// (server/scheduleActivityPlan.ts); what cannot be computed says why («not linked», «no dates», …), never 0. A person with project.pmc.manage links
// activities (schedule.saveActivityLinks, audited); others read. Hidden for someone without project.pmc.read.
import React, { useMemo, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Checkbox, Select, TableScroll, TextInput } from "@/components/ds";
import { formatDate, formatPercent } from "@/components/ds/format";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { projectErrorCode } from "@/lib/errorCode";
import { pickLanguage } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { trpc } from "@/lib/trpc";
import { projectErrorMessages } from "@shared/projectErrors";
import { activityItemLabel } from "@shared/activityCodes";

type Scope = "all" | "zones" | "blocks" | "units";
type Draft = { itemCodes: string[]; scope: Scope; scopeValues: string[] };
type Reason = "NOT_LINKED" | "NO_DATES" | "NO_UNITS" | "NO_WEIGHT";

const text = {
  ar: {
    title: "المخطط مقابل الفعلي لأنشطة الجدول", intro: "اربط كل نشاط من جدول P6 ببنود الأوزان التي ينفّذها (وأقسامها) وبالفلل التي يغطيها. المخطط من تواريخ خط الأساس عند تاريخ البيانات، والفعلي من حالة البنود في الفلل بأوزانها، والانحراف = الفعلي − المخطط (السالب تأخر).",
    coverage: "تغطية الربط من وزن المشروع", linkedScope: "على النطاق المربوط فقط (ليس إنجاز المشروع كله)", excluded: "بنود خارج الربط (لا تدخل المخطط مقابل الفعلي)", overlapPairs: "أنشطة تتداخل (الخلية تُحسب مرة واحدة)", cells: "خلية",
    method: { baseline_linear: "المخطط تقدير خطي بين تاريخي بداية النشاط ونهايته في خط الأساس (لا توزيع زمني معتمد مستورد)", current_linear: "لا خط أساس: المخطط تقدير خطي بين تاريخي الجدول الحالي" }, plannedNA: "المخطط عند هذا التاريخ غير متاح", byCode: "بالكود", byName: "بالاسم",
    dataDate: "تاريخ البيانات", noDataDate: "لا تاريخ بيانات في الجدول: الحساب عند اليوم", noBaseline: "لا خط أساس: المخطط من تواريخ الجدول الحالي",
    linked: "مربوط", computed: "محسوب", of: "من", activities: "نشاط", overlaps: "تُعدّ مرتين (فيلا × بند في نشاطين)",
    sections: "الأقسام", villas: "الفلل", activity: "النشاط", section: "القسم", planned: "المخطط", actual: "الفعلي", variance: "الانحراف", link: "الربط", villa: "الفيلا", count: "أنشطة",
    reasons: { NOT_LINKED: "غير مربوط", NO_DATES: "بلا تواريخ", NO_UNITS: "لا فلل في النطاق", NO_WEIGHT: "بنوده بلا وزن في نماذج فلله" },
    scopes: { all: "كل الفلل", zones: "مناطق", blocks: "بلوكات", units: "فلل محددة" }, items: "البنود", itemsHint: "رموز البنود مفصولة بفاصلة، أو اختر قسمًا كاملًا", unitsHint: "أرقام الفلل مفصولة بفاصلة",
    edit: "تعديل", close: "إغلاق", remove: "إزالة الربط", suggestion: "اقتراح", use: "استخدم", review: { BLOCK_NOT_IN_REGISTER: "راجِعه: بلوك غير موجود في سجل بلوكات المشروع", BLOCK_SCOPE_AMBIGUOUS: "راجِعه: نطاق البلوكات ملتبس" }, save: "احفظ الربط", saved: "حُفظ الربط.", readOnly: "للقراءة: الحفظ يحتاج صلاحية إدارة ضبط المشروع (PMC).",
    onlyUnlinked: "غير المربوطة فقط", findVilla: "ابحث عن فيلا", behind: "الأكثر تأخرًا", noSchedule: "لا جدول P6 مستورد لهذا المشروع بعد.", noRollup: "لا نشاط محسوب بعد: اربط الأنشطة أولًا.", itemsCount: "بند",
  },
  en: {
    title: "Schedule activities: planned against actual", intro: "Link each P6 activity to the weight items it carries (and so their sections) and the villas it covers. Planned comes from the baseline dates at the data date, actual from the items' status in those villas at their weights, and variance = actual − planned (negative is behind).",
    coverage: "Link coverage of the project's weight", linkedScope: "On the linked scope only (not the whole project's progress)", excluded: "Items outside the links (not in planned vs actual)", overlapPairs: "Overlapping activities (the cell counts once)", cells: "cells",
    method: { baseline_linear: "Planned is a linear estimate between the activity's baseline start and finish (no approved time-phased baseline is imported)", current_linear: "No baseline: planned is a linear estimate between the current schedule's dates" }, plannedNA: "Planned at this date is not available", byCode: "by code", byName: "by name",
    dataDate: "Data date", noDataDate: "The schedule has no data date: computed as of today", noBaseline: "No baseline: planned comes from the current schedule's dates",
    linked: "linked", computed: "computed", of: "of", activities: "activities", overlaps: "counted twice (villa × item in two activities)",
    sections: "Sections", villas: "Villas", activity: "Activity", section: "Section", planned: "Planned", actual: "Actual", variance: "Variance", link: "Link", villa: "Villa", count: "Activities",
    reasons: { NOT_LINKED: "Not linked", NO_DATES: "No dates", NO_UNITS: "No villa in scope", NO_WEIGHT: "Its items weigh nothing in its villas' models" },
    scopes: { all: "All villas", zones: "Zones", blocks: "Blocks", units: "Named villas" }, items: "Items", itemsHint: "Item codes separated by commas, or pick a whole section", unitsHint: "Villa numbers separated by commas",
    edit: "Edit", close: "Close", remove: "Remove link", suggestion: "Suggestion", use: "Use", review: { BLOCK_NOT_IN_REGISTER: "Review it: a block not in the project's block register", BLOCK_SCOPE_AMBIGUOUS: "Review it: the block scope is ambiguous" }, save: "Save links", saved: "Links saved.", readOnly: "Read only: saving needs the PMC management permission.",
    onlyUnlinked: "Unlinked only", findVilla: "Find a villa", behind: "Most behind", noSchedule: "No P6 schedule has been imported for this project yet.", noRollup: "Nothing computed yet: link the activities first.", itemsCount: "items",
  },
  ur: {
    title: "شیڈول کی سرگرمیاں: منصوبہ بند بمقابلہ اصل", intro: "P6 کی ہر سرگرمی کو ان وزن آئٹمز (اور ان کے حصوں) سے جوڑیں جو وہ کرتی ہے اور ان ولاز سے جن کا احاطہ کرتی ہے۔ منصوبہ بند ڈیٹا کی تاریخ پر بنیادی تاریخوں سے، اصل ان ولاز میں آئٹمز کی حالت سے ان کے وزن کے ساتھ، اور انحراف = اصل − منصوبہ بند (منفی یعنی پیچھے)۔",
    coverage: "منصوبے کے وزن میں ربط کی کوریج", linkedScope: "صرف مربوط دائرے پر (پورے منصوبے کی پیش رفت نہیں)", excluded: "ربط سے باہر آئٹمز", overlapPairs: "متداخل سرگرمیاں (خانہ ایک بار)", cells: "خانے",
    method: { baseline_linear: "منصوبہ: بنیادی تاریخوں کے درمیان خطی اندازہ", current_linear: "بنیاد نہیں: موجودہ جدول کی تاریخوں سے خطی اندازہ" }, plannedNA: "اس تاریخ پر منصوبہ دستیاب نہیں", byCode: "کوڈ سے", byName: "نام سے",
    dataDate: "ڈیٹا کی تاریخ", noDataDate: "شیڈول میں ڈیٹا کی تاریخ نہیں: آج کے حساب سے", noBaseline: "بنیادی شیڈول نہیں: منصوبہ بند موجودہ شیڈول کی تاریخوں سے",
    linked: "جڑی ہوئی", computed: "حساب شدہ", of: "میں سے", activities: "سرگرمیاں", overlaps: "دو بار شمار (ولا × آئٹم دو سرگرمیوں میں)",
    sections: "حصے", villas: "ولاز", activity: "سرگرمی", section: "حصہ", planned: "منصوبہ بند", actual: "اصل", variance: "انحراف", link: "ربط", villa: "ولا", count: "سرگرمیاں",
    reasons: { NOT_LINKED: "ربط نہیں", NO_DATES: "تاریخیں نہیں", NO_UNITS: "دائرے میں کوئی ولا نہیں", NO_WEIGHT: "اس کے آئٹمز کا اس کی ولاز کے ماڈلز میں وزن نہیں" },
    scopes: { all: "تمام ولاز", zones: "زونز", blocks: "بلاکس", units: "مخصوص ولاز" }, items: "آئٹمز", itemsHint: "آئٹم کوڈز کوما سے الگ، یا پورا حصہ منتخب کریں", unitsHint: "ولا نمبر کوما سے الگ",
    edit: "ترمیم", close: "بند کریں", remove: "ربط ہٹائیں", suggestion: "تجویز", use: "استعمال کریں", review: { BLOCK_NOT_IN_REGISTER: "جائزہ لیں: ایسا بلاک جو منصوبے کے بلاک رجسٹر میں نہیں", BLOCK_SCOPE_AMBIGUOUS: "جائزہ لیں: بلاکس کا دائرہ مبہم ہے" }, save: "ربط محفوظ کریں", saved: "ربط محفوظ ہو گیا۔", readOnly: "صرف پڑھنے کے لیے: محفوظ کرنے کے لیے PMC کے انتظام کی اجازت درکار ہے۔",
    onlyUnlinked: "صرف غیر مربوط", findVilla: "ولا تلاش کریں", behind: "سب سے زیادہ پیچھے", noSchedule: "اس منصوبے کے لیے ابھی کوئی P6 شیڈول درآمد نہیں ہوا۔", noRollup: "ابھی کچھ حساب نہیں ہوا: پہلے سرگرمیاں جوڑیں۔", itemsCount: "آئٹمز",
  },
};

const pct = (value: number | null) => value === null ? "—" : formatPercent(value);
const split = (value: string) => value.split(/[,،\s]+/).map(item => item.trim()).filter(Boolean);
const same = (a: Draft | undefined, b: Draft | undefined) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function Variance({ value }: { value: number | null }) {
  if (value === null) return <span>—</span>;
  const tone = value < -0.005 ? "danger" : value > 0.005 ? "success" : "neutral";
  return <Badge tone={tone}><bdi dir="ltr">{value > 0 ? "+" : ""}{formatPercent(value)}</bdi></Badge>;
}

export function ScheduleActivityPlan({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const canRead = useCan("project.pmc.read", projectId);
  const canEdit = useCan("project.pmc.manage", projectId);
  const utils = trpc.useUtils();
  const query = trpc.schedule.activityPlan.useQuery({ tenantId, projectId }, { enabled: canRead, retry: false });
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [onlyUnlinked, setOnlyUnlinked] = useState(false);
  const [villaQuery, setVillaQuery] = useState("");
  const save = trpc.schedule.saveActivityLinks.useMutation({ onSuccess: async () => { setEdits({}); setDone(true); setOpen(null); await utils.schedule.activityPlan.invalidate({ tenantId, projectId }); } });
  const data = query.data;
  const saved = useMemo(() => Object.fromEntries((data?.activities ?? []).filter(row => row.link).map(row => [row.id, { itemCodes: row.link!.itemCodes, scope: row.link!.scope as Scope, scopeValues: row.link!.scopeValues }])) as Record<string, Draft>, [data]);
  if (!canRead) return null;
  if (query.error) return <Card data-activity-plan><CardHeader><CardTitle>{t.title}</CardTitle></CardHeader><CardBody><SourceNotice query={query} isArabic={language === "ar"} title={t.title} /></CardBody></Card>;
  if (!data) return null;

  const current = (id: string): Draft => edits[id] ?? saved[id] ?? { itemCodes: [], scope: "all", scopeValues: [] };
  const change = (id: string, next: Draft) => { setDone(false); setEdits(previous => ({ ...previous, [id]: next })); };
  const changed = Object.entries(edits).filter(([id, draft]) => !same(draft, saved[id]));
  const sectionItems = new Map<string, string[]>();
  for (const item of data.items) (sectionItems.get(item.groupCode) ?? sectionItems.set(item.groupCode, []).get(item.groupCode)!).push(item.code);
  const errorCode = save.error ? projectErrorCode(save.error) : null;
  const errorText = save.error ? (errorCode && errorCode in projectErrorMessages ? projectErrorMessages[errorCode as keyof typeof projectErrorMessages][language] : save.error.message) : null;
  const rows = data.activities.filter(row => !onlyUnlinked || !row.link);
  const r = data.readiness;
  const villaRows = villaQuery.trim() ? data.villas.filter(row => row.key === villaQuery.trim()) : [...data.villas].sort((a, b) => (a.variance ?? 0) - (b.variance ?? 0)).slice(0, 10);
  // the linked weight items by their names in the weights table (the generated «ACT-…» key is never shown; the codes stay the link's key)
  const itemName = new Map(data.items.map(item => [item.code, activityItemLabel(item.code, item.name)]));
  const namesOf = (codes: string[]) => codes.map(code => itemName.get(code) ?? activityItemLabel(code, null)).join(language === "en" ? ", " : "، ");
  const linkLabel = (draft: Draft) => draft.itemCodes.length
    ? <><bdi>{draft.itemCodes.length <= 3 ? namesOf(draft.itemCodes) : `${draft.itemCodes.length}`}</bdi>{draft.itemCodes.length > 3 ? ` ${t.itemsCount}` : ""} · {t.scopes[draft.scope]}{draft.scopeValues.length ? <> <bdi dir="ltr">{draft.scopeValues.slice(0, 4).join(", ")}{draft.scopeValues.length > 4 ? ` (+${draft.scopeValues.length - 4})` : ""}</bdi></> : null}</>
    : <span className="text-muted-foreground">{t.reasons.NOT_LINKED}</span>;

  return <Card data-activity-plan>
    <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
    <CardBody className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      {data.activities.length === 0 ? <p className="text-sm" data-activity-plan-empty>{t.noSchedule}</p> : <>
        <div className="flex flex-wrap items-center gap-2 text-sm" data-activity-plan-readiness>
          <span data-data-date><Badge tone="neutral">{data.dataDate ? <>{t.dataDate}: <bdi>{formatDate(data.dataDate, language)}</bdi></> : t.noDataDate}</Badge></span>
          {!data.hasBaseline ? <Badge tone="warning">{t.noBaseline}</Badge> : null}
          <Badge tone={r.linked === r.activities ? "success" : "warning"}>{t.linked}: <bdi dir="ltr">{r.linked} / {r.activities}</bdi></Badge>
          <Badge tone="neutral">{t.computed}: <bdi dir="ltr">{r.computed}</bdi></Badge>
          {(Object.keys(r.byReason) as Reason[]).filter(key => key !== "NOT_LINKED" && r.byReason[key]).map(key => <Badge key={key} tone="warning">{t.reasons[key]}: <bdi dir="ltr">{r.byReason[key]}</bdi></Badge>)}
          {data.overlaps ? <span data-overlaps><Badge tone="warning">{t.overlaps}: <bdi dir="ltr">{data.overlaps}</bdi></Badge></span> : null}
        </div>
        <div className="grid gap-2 rounded-lg border border-border p-3 text-sm sm:grid-cols-2" data-activity-plan-coverage>
          <div><div className="text-xs text-muted-foreground">{t.coverage}</div><div className="text-xl font-semibold" data-coverage-percent><bdi dir="ltr">{pct(data.coverage.percent)}</bdi></div></div>
          <div><div className="text-xs text-muted-foreground">{t.linkedScope}</div>{data.linkedScope ? <div className="flex flex-wrap gap-3" data-linked-scope><span>{t.planned} <bdi dir="ltr">{pct(data.linkedScope.planned)}</bdi></span><span>{t.actual} <bdi dir="ltr">{pct(data.linkedScope.actual)}</bdi></span><span>{t.variance} <Variance value={data.linkedScope.variance} /></span></div> : <div className="text-muted-foreground">{t.plannedNA}</div>}</div>
          <p className="text-xs text-muted-foreground sm:col-span-2" data-planned-method>{t.method[data.plannedMethod]}</p>
          {data.coverage.excludedItems.length ? <details className="sm:col-span-2" data-excluded-items><summary className="cursor-pointer text-xs">{t.excluded}: <bdi dir="ltr">{data.coverage.excludedItems.length}</bdi></summary><p className="mt-1 text-xs" dir="ltr">{data.coverage.excludedItems.slice(0, 60).map(item => item.code).join(", ")}{data.coverage.excludedItems.length > 60 ? " …" : ""}</p></details> : null}
          {data.coverage.overlapPairs.length ? <details className="sm:col-span-2" data-overlap-pairs><summary className="cursor-pointer text-xs">{t.overlapPairs}: <bdi dir="ltr">{data.coverage.overlapPairs.length}</bdi></summary><ul className="mt-1 text-xs">{data.coverage.overlapPairs.slice(0, 20).map(pair => <li key={pair.activityIds.join("|")}><bdi dir="ltr">{pair.codes.join(" ↔ ")}</bdi> · <bdi dir="ltr">{pair.cells}</bdi> {t.cells}</li>)}</ul></details> : null}
        </div>

        <section className="flex flex-col gap-2" data-activity-plan-sections>
          <h3 className="font-medium">{t.sections}</h3>
          {data.sections.length === 0 ? <p className="text-sm text-muted-foreground">{t.noRollup}</p> : <TableScroll label={t.sections}>
            <table className="w-full text-sm"><thead><tr className="text-start text-muted-foreground">
              <th className="p-2 text-start">{t.section}</th><th className="p-2 text-start">{t.planned}</th><th className="p-2 text-start">{t.actual}</th><th className="p-2 text-start">{t.variance}</th><th className="p-2 text-start">{t.count}</th>
            </tr></thead><tbody>{data.sections.map(row => <tr key={row.key} className="border-t" data-section={row.code}>
              <td className="p-2"><bdi dir="ltr" className="font-medium">{row.code}</bdi> {row.name}</td>
              <td className="p-2"><bdi dir="ltr">{pct(row.planned)}</bdi></td><td className="p-2"><bdi dir="ltr">{pct(row.actual)}</bdi></td><td className="p-2"><Variance value={row.variance} /></td><td className="p-2"><bdi dir="ltr">{row.activities}</bdi></td>
            </tr>)}</tbody></table>
          </TableScroll>}
        </section>

        <section className="flex flex-col gap-2" data-activity-plan-villas>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">{t.villas} {villaQuery.trim() ? null : <span className="text-xs text-muted-foreground">({t.behind})</span>}</h3>
            <div className="w-40"><TextInput aria-label={t.findVilla} placeholder={t.findVilla} inputMode="numeric" value={villaQuery} onChange={event => setVillaQuery(event.target.value)} dir="ltr" /></div>
          </div>
          {data.villas.length === 0 ? <p className="text-sm text-muted-foreground">{t.noRollup}</p> : <TableScroll label={t.villas}>
            <table className="w-full text-sm"><thead><tr className="text-muted-foreground">
              <th className="p-2 text-start">{t.villa}</th><th className="p-2 text-start">{t.planned}</th><th className="p-2 text-start">{t.actual}</th><th className="p-2 text-start">{t.variance}</th><th className="p-2 text-start">{t.count}</th>
            </tr></thead><tbody>{villaRows.map(row => <tr key={row.key} className="border-t" data-villa={row.key}>
              <td className="p-2"><bdi dir="ltr" className="font-medium">{row.key}</bdi></td>
              <td className="p-2"><bdi dir="ltr">{pct(row.planned)}</bdi></td><td className="p-2"><bdi dir="ltr">{pct(row.actual)}</bdi></td><td className="p-2"><Variance value={row.variance} /></td><td className="p-2"><bdi dir="ltr">{row.activities}</bdi></td>
            </tr>)}</tbody></table>
          </TableScroll>}
        </section>

        <section className="flex flex-col gap-2" data-activity-plan-activities>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">{t.activity}</h3>
            <Checkbox checked={onlyUnlinked} onCheckedChange={setOnlyUnlinked} className="text-sm">{t.onlyUnlinked}</Checkbox>
          </div>
          {!canEdit ? <p className="text-xs text-muted-foreground" data-activity-plan-readonly>{t.readOnly}</p> : null}
          <div className="flex flex-col divide-y rounded border">
            {rows.map(row => {
              const draft = current(row.id);
              const editing = canEdit && open === row.id;
              return <div key={row.id} className="flex flex-col gap-2 p-3" data-activity={row.code}>
                <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-4">
                  <div className="lg:w-72 lg:shrink-0"><bdi dir="ltr" className="font-medium">{row.code}</bdi> <span className="text-sm">{row.name}</span></div>
                  <div className="flex-1 text-sm" data-link>{linkLabel(draft)}{row.sectionCodes.length ? <span className="ms-2 inline-block whitespace-nowrap text-xs text-muted-foreground">{t.section}: <bdi dir="ltr">{row.sectionCodes.join(", ")}</bdi></span> : null}</div>
                  <div className="flex flex-wrap items-center gap-3 text-sm" data-figures>
                    {row.reason ? <span data-reason={row.reason}><Badge tone={row.reason === "NOT_LINKED" ? "neutral" : "warning"}>{t.reasons[row.reason as Reason]}</Badge></span> : <>
                      <span>{t.planned} <bdi dir="ltr">{pct(row.planned)}</bdi></span><span>{t.actual} <bdi dir="ltr">{pct(row.actual)}</bdi></span><Variance value={row.variance} />
                    </>}
                    {canEdit ? <Button size="sm" className="min-h-11" variant="ghost" aria-expanded={editing} onClick={() => setOpen(editing ? null : row.id)} data-edit-activity={row.code}>{editing ? t.close : t.edit}</Button> : null}
                  </div>
                </div>
                {row.suggestion && !draft.itemCodes.length ? <div className="flex items-center gap-2 text-xs" data-suggestion>
                  <Badge tone="info">{t.suggestion} ({row.suggestion.by === "code" ? t.byCode : t.byName}): <bdi>{namesOf(row.suggestion.itemCodes)}</bdi> · {t.scopes[row.suggestion.scope as Scope]} <bdi dir="ltr">{row.suggestion.scopeValues.join(", ")}</bdi></Badge>
                  {row.suggestion.review ? <span data-suggestion-review={row.suggestion.review.reason}><Badge tone="warning">{t.review[row.suggestion.review.reason as keyof typeof t.review]}: <bdi dir="ltr">{row.suggestion.review.values.join(", ")}</bdi></Badge></span> : null}
                  {canEdit ? <Button size="sm" className="min-h-11" variant="ghost" onClick={() => change(row.id, { itemCodes: row.suggestion!.itemCodes, scope: row.suggestion!.scope as Scope, scopeValues: row.suggestion!.scopeValues })}>{t.use}</Button> : null}
                </div> : null}
                {editing ? <div className="flex flex-col gap-3 rounded bg-muted/30 p-2" data-activity-editor>
                  <label className="flex flex-col gap-1 text-sm">{t.items}
                    <TextInput dir="ltr" value={draft.itemCodes.join(", ")} onChange={event => change(row.id, { ...draft, itemCodes: split(event.target.value) })} aria-describedby={`items-${row.id}`} />
                    <span id={`items-${row.id}`} className="text-xs text-muted-foreground">{t.itemsHint}</span>
                  </label>
                  <div className="flex flex-wrap gap-2" aria-label={t.sections}>
                    {Array.from(sectionItems.entries()).map(([code, codes]) => <Button key={code} size="sm" className="min-h-11" variant={codes.every(item => draft.itemCodes.includes(item)) ? "secondary" : "ghost"} onClick={() => change(row.id, { ...draft, itemCodes: Array.from(new Set([...draft.itemCodes, ...codes])) })}><bdi dir="ltr">{code}</bdi></Button>)}
                  </div>
                  <div className="lg:w-64"><Select aria-label={t.link} value={draft.scope} onValueChange={value => change(row.id, { ...draft, scope: value as Scope, scopeValues: [] })} options={(["all", "zones", "blocks", "units"] as const).map(value => ({ value, label: t.scopes[value] }))} /></div>
                  {draft.scope === "zones" || draft.scope === "blocks" ? <div className="grid gap-x-3 sm:grid-cols-3 xl:grid-cols-6" aria-label={t.scopes[draft.scope]}>
                    {(draft.scope === "zones" ? data.zones : data.blocks).map(code => <Checkbox key={code} checked={draft.scopeValues.includes(code)} onCheckedChange={on => change(row.id, { ...draft, scopeValues: on ? [...draft.scopeValues, code] : draft.scopeValues.filter(value => value !== code) })} className="justify-start text-sm"><bdi dir="ltr">{code}</bdi></Checkbox>)}
                  </div> : null}
                  {draft.scope === "units" ? <label className="flex flex-col gap-1 text-sm">{t.unitsHint}<TextInput dir="ltr" inputMode="numeric" value={draft.scopeValues.join(", ")} onChange={event => change(row.id, { ...draft, scopeValues: split(event.target.value) })} /></label> : null}
                  {saved[row.id] ? <div><Button size="sm" className="min-h-11" variant="ghost" onClick={() => change(row.id, { itemCodes: [], scope: "all", scopeValues: [] })}>{t.remove}</Button></div> : null}
                </div> : null}
              </div>;
            })}
          </div>
          {canEdit ? <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!changed.length || save.isPending} onClick={() => save.mutate({ tenantId, projectId, links: changed.map(([activityId, draft]) => ({ activityId, ...draft })) })} data-save-activity-links>{t.save}{changed.length ? ` (${changed.length})` : ""}</Button>
            {done ? <span className="text-sm text-success" role="status">{t.saved}</span> : null}
            {errorText ? <span className="text-sm text-destructive" role="alert" data-activity-plan-error>{errorText}</span> : null}
          </div> : null}
        </section>
      </>}
    </CardBody>
  </Card>;
}
