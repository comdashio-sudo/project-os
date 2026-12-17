// The owner's order 17-12: «update the schedule from the works». On the live schedule, the planning engineer previews what the works say each linked P6
// activity stands at (schedule.worksUpdatePreview: current %, computed %, change, status, the actual dates the works give — nothing written), unticks what
// should not move, and confirms (schedule.applyWorksUpdate, audited; refused whole if the works changed since the preview). The links themselves are Q-88's
// (schedule.saveActivityLinks); «accept every suggestion» saves the platform's proposals for the activities not linked yet in one go. Hidden for someone
// who cannot manage the schedule. Nothing is computed here that the server did not return; an activity not computed says why, never 0.
import React, { useMemo, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Checkbox, TableScroll } from "@/components/ds";
import { formatPercent } from "@/components/ds/format";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { projectErrorCode } from "@/lib/errorCode";
import { pickLanguage } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { trpc } from "@/lib/trpc";
import { projectErrorMessages } from "@shared/projectErrors";

type Skip = "FINISHED_IN_SCHEDULE" | "UNCHANGED";
type Status = "not_started" | "in_progress" | "completed" | "blocked";
const text = {
  ar: {
    title: "تحديث الجدول من الأعمال", intro: "يحسب لكل نشاط مربوط ببنود الأوزان نسبة إنجازه من حالة البنود في كل فلل نطاقه (وزن الفيلا × وزن البند × معامل الحالة)، ثم يكتبها في الجدول بعد معاينتك وتأكيدك. الحالة: 0 لم يبدأ، 100 مكتمل، وغيرها جارٍ. تاريخ البداية الفعلية أول تغيير مؤرَّخ لبند في النطاق، والنهاية آخر تغيير عند 100، ويُكتبان فقط إن كانا فارغين؛ لا تاريخ يُختلق.",
    linked: "أنشطة مربوطة", suggestions: "اقتراحات ربط لم تُعتمد", acceptAll: "اعتمد كل الاقتراحات", accepted: "اعتُمدت الاقتراحات.", preview: "معاينة التحديث", refresh: "أعد المعاينة", apply: "حدّث الجدول", applied: "حُدّث الجدول", activitiesWord: "نشاط",
    activity: "النشاط", current: "الحالي", computed: "من الأعمال", change: "التغيير", status: "الحالة", dates: "التواريخ الفعلية", include: "يُحدَّث", start: "بداية", finish: "نهاية", undated: "لا تاريخ مسجّل للبنود: يبقى فارغًا",
    toUpdate: "سيُحدَّث", completing: "يكتمل", starting: "يبدأ", lowered: "تنخفض نسبته", none: "لا نشاط محسوب من الأعمال: اربط الأنشطة ببنود الأوزان أولًا.", nothing: "الجدول مطابق للأعمال: لا شيء يُحدَّث.", selectAll: "حدّد الكل",
    skip: { FINISHED_IN_SCHEDULE: "منتهٍ في الجدول والأعمال دون 100: لا يُعاد فتحه", UNCHANGED: "بلا تغيير" },
    notComputed: { NOT_LINKED: "غير مربوط", NO_UNITS: "لا فلل في النطاق", NO_WEIGHT: "بنوده بلا وزن في نماذج فلله" },
    statuses: { not_started: "لم يبدأ", in_progress: "جارٍ", completed: "مكتمل", blocked: "متوقف" },
  },
  en: {
    title: "Update the schedule from the works", intro: "For each activity linked to weight items, its percent complete is computed from the items' status in every villa of its scope (villa weight × item weight × status factor), then written into the schedule after your preview and confirmation. Status: 0 not started, 100 completed, otherwise in progress. The actual start is the earliest dated change of an item in scope and the finish the latest one at 100, written only when empty; no date is invented.",
    linked: "Linked activities", suggestions: "Link suggestions not accepted", acceptAll: "Accept every suggestion", accepted: "Suggestions accepted.", preview: "Preview the update", refresh: "Preview again", apply: "Update the schedule", applied: "Schedule updated", activitiesWord: "activities",
    activity: "Activity", current: "Current", computed: "From the works", change: "Change", status: "Status", dates: "Actual dates", include: "Update", start: "Start", finish: "Finish", undated: "No date recorded for the items: left empty",
    toUpdate: "To update", completing: "Completing", starting: "Starting", lowered: "Percent goes down", none: "No activity is computed from the works: link the activities to weight items first.", nothing: "The schedule matches the works: nothing to update.", selectAll: "Select all",
    skip: { FINISHED_IN_SCHEDULE: "Finished in the schedule, works below 100: not reopened", UNCHANGED: "No change" },
    notComputed: { NOT_LINKED: "Not linked", NO_UNITS: "No villa in scope", NO_WEIGHT: "Its items weigh nothing in its villas' models" },
    statuses: { not_started: "Not started", in_progress: "In progress", completed: "Completed", blocked: "Blocked" },
  },
  ur: {
    title: "کام سے شیڈول کی تازہ کاری", intro: "وزن آئٹمز سے جڑی ہر سرگرمی کی تکمیل کا فیصد اس کے دائرے کی ہر ولا میں آئٹمز کی حالت سے نکالا جاتا ہے (ولا کا وزن × آئٹم کا وزن × حالت کا ضارب)، پھر آپ کے پیش نظارہ اور تصدیق کے بعد شیڈول میں لکھا جاتا ہے۔ حالت: 0 شروع نہیں ہوئی، 100 مکمل، ورنہ جاری۔ اصل آغاز دائرے میں کسی آئٹم کی پہلی تاریخ والی تبدیلی اور اختتام 100 پر آخری تبدیلی ہے، صرف خالی ہونے پر لکھے جاتے ہیں؛ کوئی تاریخ گھڑی نہیں جاتی۔",
    linked: "جڑی ہوئی سرگرمیاں", suggestions: "ربط کی غیر منظور شدہ تجاویز", acceptAll: "تمام تجاویز منظور کریں", accepted: "تجاویز منظور ہو گئیں۔", preview: "تازہ کاری کا پیش نظارہ", refresh: "دوبارہ پیش نظارہ", apply: "شیڈول تازہ کریں", applied: "شیڈول تازہ ہو گیا", activitiesWord: "سرگرمیاں",
    activity: "سرگرمی", current: "موجودہ", computed: "کام سے", change: "تبدیلی", status: "حالت", dates: "اصل تاریخیں", include: "تازہ کریں", start: "آغاز", finish: "اختتام", undated: "آئٹمز کی کوئی تاریخ درج نہیں: خالی رہے گی",
    toUpdate: "تازہ ہوں گی", completing: "مکمل ہوں گی", starting: "شروع ہوں گی", lowered: "فیصد کم ہوگا", none: "کام سے کوئی سرگرمی نہیں نکلی: پہلے سرگرمیوں کو وزن آئٹمز سے جوڑیں۔", nothing: "شیڈول کام کے مطابق ہے: تازہ کرنے کو کچھ نہیں۔", selectAll: "سب منتخب کریں",
    skip: { FINISHED_IN_SCHEDULE: "شیڈول میں ختم، کام 100 سے کم: دوبارہ نہیں کھولی جائے گی", UNCHANGED: "کوئی تبدیلی نہیں" },
    notComputed: { NOT_LINKED: "ربط نہیں", NO_UNITS: "دائرے میں کوئی ولا نہیں", NO_WEIGHT: "اس کے آئٹمز کا اس کی ولاز کے ماڈلز میں وزن نہیں" },
    statuses: { not_started: "شروع نہیں ہوئی", in_progress: "جاری", completed: "مکمل", blocked: "رکی ہوئی" },
  },
};

const pct = (value: number | null) => (value === null ? "—" : formatPercent(value));

export function ScheduleFromWorks({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const canWrite = useCan(["project.schedule.manage", "project.manage"], projectId);
  const canLink = useCan("project.pmc.manage", projectId);
  const utils = trpc.useUtils();
  const [requested, setRequested] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<number | null>(null);
  const [acceptedAll, setAcceptedAll] = useState(false);
  const plan = trpc.schedule.activityPlan.useQuery({ tenantId, projectId }, { enabled: canWrite && canLink, retry: false });
  const preview = trpc.schedule.worksUpdatePreview.useQuery({ tenantId, projectId }, { enabled: canWrite && requested, retry: false });
  const refreshAll = async () => {
    await Promise.all([utils.schedule.live.invalidate({ tenantId, projectId }), utils.schedule.computedProgress.invalidate({ tenantId, projectId }), utils.schedule.activityPlan.invalidate({ tenantId, projectId }), utils.schedule.worksUpdatePreview.invalidate({ tenantId, projectId })]);
  };
  const apply = trpc.schedule.applyWorksUpdate.useMutation({ onSuccess: async done => { setResult(done.updated); setExcluded(new Set()); await refreshAll(); } });
  const accept = trpc.schedule.saveActivityLinks.useMutation({ onSuccess: async () => { setAcceptedAll(true); await refreshAll(); } });
  const suggestions = useMemo(() => (plan.data?.activities ?? []).filter(row => !row.link && row.suggestion).map(row => row.suggestion!), [plan.data]);
  const applicable = useMemo(() => (preview.data?.changes ?? []).filter(change => change.skip === null), [preview.data]);
  if (!canWrite) return null;
  const chosen = applicable.filter(change => !excluded.has(change.activityId));
  const errorOf = (error: unknown) => {
    if (!error) return null;
    const code = projectErrorCode(error as Parameters<typeof projectErrorCode>[0]);
    return code && code in projectErrorMessages ? projectErrorMessages[code as keyof typeof projectErrorMessages][language] : (error as { message?: string }).message ?? null;
  };
  const errorText = errorOf(apply.error) ?? errorOf(accept.error);
  const data = preview.data;
  const statusLabel = (status: string) => t.statuses[status as Status] ?? status;

  return <Card data-schedule-from-works>
    <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
    <CardBody className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <div className="flex flex-wrap items-center gap-2">
        {canLink && suggestions.length ? <>
          <span data-suggestions-count><Badge tone="info">{t.suggestions}: <bdi dir="ltr">{suggestions.length}</bdi></Badge></span>
          <Button variant="secondary" className="min-h-11" disabled={accept.isPending} data-accept-suggestions
            onClick={() => { setAcceptedAll(false); accept.mutate({ tenantId, projectId, links: suggestions.map(item => ({ activityId: item.activityId, itemCodes: item.itemCodes, scope: item.scope, scopeValues: item.scopeValues })) }); }}>{t.acceptAll}</Button>
        </> : null}
        {acceptedAll ? <span className="text-sm text-success" role="status">{t.accepted}</span> : null}
        <Button className="min-h-11" data-preview-works onClick={() => { setResult(null); if (requested) void preview.refetch(); else setRequested(true); }}>{requested ? t.refresh : t.preview}</Button>
      </div>
      {preview.error ? <SourceNotice query={preview} isArabic={language === "ar"} title={t.title} /> : null}
      {plan.error ? <SourceNotice query={plan} isArabic={language === "ar"} title={t.title} /> : null}
      {result !== null ? <p className="text-sm text-success" role="status" data-works-applied>{t.applied}: <bdi dir="ltr">{result}</bdi> {t.activitiesWord}</p> : null}
      {errorText ? <p className="text-sm text-destructive" role="alert" data-works-error>{errorText}</p> : null}
      {data ? <>
        <div className="flex flex-wrap items-center gap-2 text-sm" data-works-summary>
          <Badge tone="neutral">{t.linked}: <bdi dir="ltr">{data.linkedActivities}</bdi></Badge>
          <Badge tone={data.summary.toUpdate ? "info" : "neutral"}>{t.toUpdate}: <bdi dir="ltr">{data.summary.toUpdate}</bdi></Badge>
          {data.summary.starting ? <Badge tone="neutral">{t.starting}: <bdi dir="ltr">{data.summary.starting}</bdi></Badge> : null}
          {data.summary.completing ? <Badge tone="success">{t.completing}: <bdi dir="ltr">{data.summary.completing}</bdi></Badge> : null}
          {data.summary.lowered ? <span data-works-lowered><Badge tone="warning">{t.lowered}: <bdi dir="ltr">{data.summary.lowered}</bdi></Badge></span> : null}
          {(Object.keys(data.summary.notComputed) as Array<keyof typeof t.notComputed>).filter(key => data.summary.notComputed[key]).map(key => <span key={key} data-not-computed={key}><Badge tone="neutral">{t.notComputed[key]}: <bdi dir="ltr">{data.summary.notComputed[key]}</bdi></Badge></span>)}
        </div>
        {data.changes.length === 0 ? <p className="text-sm" data-works-none>{t.none}</p> : applicable.length === 0 ? <p className="text-sm" data-works-nothing>{t.nothing}</p> : null}
        {data.changes.length ? <TableScroll label={t.title}>
          <table className="w-full min-w-[760px] text-sm" data-works-rows>
            <thead><tr className="text-muted-foreground">
              <th className="p-2 text-start">{applicable.length ? <Checkbox checked={chosen.length === applicable.length} onCheckedChange={on => setExcluded(on ? new Set() : new Set(applicable.map(change => change.activityId)))} className="min-h-11 text-xs">{t.selectAll}</Checkbox> : t.include}</th>
              <th className="p-2 text-start">{t.activity}</th><th className="p-2 text-start">{t.current}</th><th className="p-2 text-start">{t.computed}</th><th className="p-2 text-start">{t.change}</th><th className="p-2 text-start">{t.status}</th><th className="p-2 text-start">{t.dates}</th>
            </tr></thead>
            <tbody>{data.changes.map(change => <tr key={change.activityId} className="border-t align-middle" data-works-activity={change.code} data-skip={change.skip ?? undefined}>
              <td className="p-2">{change.skip ? <span className="text-xs text-muted-foreground">{t.skip[change.skip as Skip]}</span>
                : <Checkbox aria-label={`${t.include} ${change.code}`} checked={!excluded.has(change.activityId)} className="min-h-11"
                  onCheckedChange={on => setExcluded(previous => { const next = new Set(previous); if (on) next.delete(change.activityId); else next.add(change.activityId); return next; })} />}</td>
              <td className="p-2"><bdi dir="ltr" className="font-medium">{change.code}</bdi> <span>{change.name}</span></td>
              <td className="p-2"><bdi dir="ltr">{pct(change.from)}</bdi></td>
              <td className="p-2"><bdi dir="ltr" className="font-semibold">{pct(change.to)}</bdi></td>
              <td className={`p-2 ${change.delta !== null && change.delta < 0 ? "text-destructive" : ""}`}><bdi dir="ltr">{change.delta === null ? "—" : `${change.delta > 0 ? "+" : ""}${formatPercent(change.delta)}`}</bdi></td>
              <td className="p-2">{change.statusFrom === change.statusTo ? statusLabel(change.statusTo) : <>{statusLabel(change.statusFrom)} {language === "en" ? "→" : "←"} {statusLabel(change.statusTo)}</>}</td>
              <td className="p-2 text-xs">
                {change.actualStartTo ? <div>{t.start}: <bdi dir="ltr">{change.actualStartTo}</bdi></div> : null}
                {change.actualFinishTo ? <div>{t.finish}: <bdi dir="ltr">{change.actualFinishTo}</bdi></div> : null}
                {change.startUndated || change.finishUndated ? <div className="text-muted-foreground" data-undated>{t.undated}</div> : null}
              </td>
            </tr>)}</tbody>
          </table>
        </TableScroll> : null}
        {applicable.length ? <div><Button className="min-h-11" disabled={!chosen.length || apply.isPending} data-apply-works
          onClick={() => apply.mutate({ tenantId, projectId, expected: chosen.map(change => ({ activityId: change.activityId, to: change.to })) })}>{t.apply} (<bdi dir="ltr">{chosen.length}</bdi>)</Button></div> : null}
      </> : null}
    </CardBody>
  </Card>;
}
