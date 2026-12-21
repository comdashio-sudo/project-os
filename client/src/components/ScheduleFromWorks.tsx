// The owner's order 17-12: «update the schedule from the works». On the live schedule, the planning engineer previews what the works say each linked P6
// activity stands at (schedule.worksUpdatePreview: current %, computed %, change, status, the actual dates the works give — nothing written), unticks what
// should not move, decides each missing actual date (accept the suggestion, enter another, or leave it empty — owner's decision 18-12; nothing is written
// without a decision) and confirms (schedule.applyWorksUpdate, audited; refused whole if the works changed since the preview). Below, the recent updates
// (schedule.worksUpdates), each restorable once: «restore the previous values» previews what goes back (schedule.revertWorksUpdatePreview) and confirms
// (schedule.revertWorksUpdate). The links themselves are Q-88's
// (schedule.saveActivityLinks); «accept every suggestion» (schedule.acceptActivitySuggestions) saves, on the server, the platform's proposals for the activities
// not linked yet whose block scope was verified against the register; the others are listed with their reason for a person to review (owner's order 18-12). Hidden for someone
// who cannot manage the schedule. Nothing is computed here that the server did not return; an activity not computed says why, never 0.
import { visibleActivityCode } from "@shared/activityCodes";
import React, { useMemo, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Checkbox, Segmented, TableScroll, TextInput } from "@/components/ds";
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
type Mode = "suggested" | "entered" | "empty";
type RefuseReason = "ACTIVITY_GONE" | "CHANGED_SINCE" | "REMAINING_NOT_RECORDED";
const text = {
  ar: {
    title: "تحديث الجدول من الأعمال", intro: "يحسب لكل نشاط مربوط ببنود الأوزان نسبة إنجازه من حالة البنود في كل فلل نطاقه (وزن الفيلا × وزن البند × معامل الحالة)، ثم يكتبها في الجدول بعد معاينتك وتأكيدك. الحالة: 0 لم يبدأ، 100 مكتمل، وغيرها جارٍ. التواريخ الفعلية الموجودة في الجدول تبقى كما هي؛ وحين يغيب تاريخ تعرض المعاينة دليله (أول أو آخر تغيير مؤرَّخ وعلى أي فيلا وبند، وعدد الخلايا وكم منها بلا تاريخ) وتقرر أنت: اعتماد المقترح، أو إدخال تاريخ آخر، أو تركه فارغًا. لا يُكتب تاريخ لم تقرره.",
    linked: "أنشطة مربوطة", suggestions: "اقتراحات ربط لم تُعتمد", acceptAll: "اعتمد كل الاقتراحات", accepted: "اعتُمدت الاقتراحات", toReview: "اقتراحات تحتاج مراجعة (لا تدخل في «اعتمد كل الاقتراحات»)", reviewReasons: { BLOCK_NOT_IN_REGISTER: "بلوك غير موجود في سجل بلوكات المشروع", BLOCK_SCOPE_AMBIGUOUS: "نطاق البلوكات ملتبس" }, preview: "معاينة التحديث", refresh: "أعد المعاينة", apply: "حدّث الجدول", applied: "حُدّث الجدول", activitiesWord: "نشاط",
    activity: "النشاط", current: "الحالي", computed: "من الأعمال", change: "التغيير", status: "الحالة", dates: "التواريخ الفعلية", include: "يُحدَّث", start: "بداية", finish: "نهاية",
    toUpdate: "سيُحدَّث", completing: "يكتمل", starting: "يبدأ", lowered: "تنخفض نسبته", datesToDecide: "تواريخ تنتظر قرارك", none: "لا نشاط محسوب من الأعمال: اربط الأنشطة ببنود الأوزان أولًا.", nothing: "الجدول مطابق للأعمال: لا شيء يُحدَّث.", selectAll: "حدّد الكل",
    kept: "في الجدول، يبقى", suggested: "المقترح", noDated: "لا تغيير مؤرَّخ لبنود النطاق", villa: "فيلا", block: "بلوك", item: "بند", cells: "خلية", started: "بدأت", undatedCells: "بلا تاريخ",
    modes: { suggested: "اعتمد المقترح", entered: "أدخل تاريخًا", empty: "اتركه فارغًا" }, enterDate: "التاريخ", datesOnly: "التواريخ فقط",
    bounds: "يُقبل تاريخ من", boundsTo: "إلى اليوم", dateMissing: "أدخل التاريخ أو اختر «اتركه فارغًا».", dateFuture: "التاريخ بعد اليوم.", dateEarly: "التاريخ أسبق من بداية المشروع المخططة بأكثر من 90 يومًا.", finishBeforeStart: "النهاية قبل البداية، أو نهاية بلا بداية.",
    skip: { FINISHED_IN_SCHEDULE: "منتهٍ في الجدول والأعمال دون 100: لا يُعاد فتحه", UNCHANGED: "بلا تغيير" },
    notComputed: { NOT_LINKED: "غير مربوط", NO_UNITS: "لا فلل في النطاق", NO_WEIGHT: "بنوده بلا وزن في نماذج فلله" },
    statuses: { not_started: "لم يبدأ", in_progress: "جارٍ", completed: "مكتمل", blocked: "متوقف" },
    history: "تحديثات الأعمال الأخيرة", historyNone: "لا تحديث من الأعمال بعد.", appliedAt: "طُبّق في", revert: "استعادة القيم السابقة", reverted: "استُعيد", revertTitle: "ما سيُستعاد", revertConfirm: "أكّد الاستعادة", revertDone: "استُعيدت القيم السابقة", revertCancel: "إغلاق",
    restoreTo: "يعود إلى", now: "الآن", restorable: "يُستعاد", refusedCount: "مرفوض",
    refused: { ACTIVITY_GONE: "لم يعد النشاط في الجدول", CHANGED_SINCE: "تغيّر بعد التحديث", REMAINING_NOT_RECORDED: "المدة المتبقية قبل التحديث غير مسجلة (تحديث قديم)" },
    fields: { percentComplete: "النسبة", status: "الحالة", actualStart: "البداية", actualFinish: "النهاية", remainingHours: "المتبقي" },
  },
  en: {
    title: "Update the schedule from the works", intro: "For each activity linked to weight items, its percent complete is computed from the items' status in every villa of its scope (villa weight × item weight × status factor), then written into the schedule after your preview and confirmation. Status: 0 not started, 100 completed, otherwise in progress. Actual dates the schedule holds are kept; where one is missing, the preview shows its evidence (the earliest or latest dated change, on which villa and item, the cells counted and how many have no date) and you decide: accept the suggestion, enter another date, or leave it empty. No date you did not decide is written.",
    linked: "Linked activities", suggestions: "Link suggestions not accepted", acceptAll: "Accept every suggestion", accepted: "Suggestions accepted", toReview: "Suggestions to review (left out of «Accept every suggestion»)", reviewReasons: { BLOCK_NOT_IN_REGISTER: "A block not in the project's block register", BLOCK_SCOPE_AMBIGUOUS: "The block scope is ambiguous" }, preview: "Preview the update", refresh: "Preview again", apply: "Update the schedule", applied: "Schedule updated", activitiesWord: "activities",
    activity: "Activity", current: "Current", computed: "From the works", change: "Change", status: "Status", dates: "Actual dates", include: "Update", start: "Start", finish: "Finish",
    toUpdate: "To update", completing: "Completing", starting: "Starting", lowered: "Percent goes down", datesToDecide: "Dates awaiting your decision", none: "No activity is computed from the works: link the activities to weight items first.", nothing: "The schedule matches the works: nothing to update.", selectAll: "Select all",
    kept: "In the schedule, kept", suggested: "Suggested", noDated: "No dated change on the scope's items", villa: "villa", block: "block", item: "item", cells: "cells", started: "started", undatedCells: "without a date",
    modes: { suggested: "Accept the suggestion", entered: "Enter a date", empty: "Leave empty" }, enterDate: "Date", datesOnly: "Dates only",
    bounds: "A date is accepted from", boundsTo: "to today", dateMissing: "Enter the date or choose «Leave empty».", dateFuture: "The date is after today.", dateEarly: "The date is more than 90 days before the project's planned start.", finishBeforeStart: "The finish is before the start, or a finish has no start.",
    skip: { FINISHED_IN_SCHEDULE: "Finished in the schedule, works below 100: not reopened", UNCHANGED: "No change" },
    notComputed: { NOT_LINKED: "Not linked", NO_UNITS: "No villa in scope", NO_WEIGHT: "Its items weigh nothing in its villas' models" },
    statuses: { not_started: "Not started", in_progress: "In progress", completed: "Completed", blocked: "Blocked" },
    history: "Recent updates from the works", historyNone: "No update from the works yet.", appliedAt: "Applied", revert: "Restore the previous values", reverted: "Restored", revertTitle: "What will be restored", revertConfirm: "Confirm the restore", revertDone: "Previous values restored", revertCancel: "Close",
    restoreTo: "Back to", now: "Now", restorable: "Restored", refusedCount: "Refused",
    refused: { ACTIVITY_GONE: "The activity is no longer in the schedule", CHANGED_SINCE: "Changed after the update", REMAINING_NOT_RECORDED: "Remaining duration before the update not recorded (older update)" },
    fields: { percentComplete: "percent", status: "status", actualStart: "start", actualFinish: "finish", remainingHours: "remaining" },
  },
  ur: {
    title: "کام سے شیڈول کی تازہ کاری", intro: "وزن آئٹمز سے جڑی ہر سرگرمی کی تکمیل کا فیصد اس کے دائرے کی ہر ولا میں آئٹمز کی حالت سے نکالا جاتا ہے (ولا کا وزن × آئٹم کا وزن × حالت کا ضارب)، پھر آپ کے پیش نظارہ اور تصدیق کے بعد شیڈول میں لکھا جاتا ہے۔ حالت: 0 شروع نہیں ہوئی، 100 مکمل، ورنہ جاری۔ شیڈول میں موجود اصل تاریخیں برقرار رہتی ہیں؛ جہاں تاریخ نہ ہو وہاں پیش نظارہ اس کا ثبوت دکھاتا ہے (پہلی یا آخری تاریخ والی تبدیلی، کس ولا اور آئٹم پر، گنے گئے خانے اور ان میں کتنے بغیر تاریخ) اور فیصلہ آپ کرتے ہیں: تجویز منظور کریں، دوسری تاریخ درج کریں، یا خالی چھوڑیں۔ آپ کے فیصلے کے بغیر کوئی تاریخ نہیں لکھی جاتی۔",
    linked: "جڑی ہوئی سرگرمیاں", suggestions: "ربط کی غیر منظور شدہ تجاویز", acceptAll: "تمام تجاویز منظور کریں", accepted: "تجاویز منظور ہو گئیں", toReview: "جائزے کی منتظر تجاویز («تمام تجاویز منظور کریں» میں شامل نہیں)", reviewReasons: { BLOCK_NOT_IN_REGISTER: "ایسا بلاک جو منصوبے کے بلاک رجسٹر میں نہیں", BLOCK_SCOPE_AMBIGUOUS: "بلاکس کا دائرہ مبہم ہے" }, preview: "تازہ کاری کا پیش نظارہ", refresh: "دوبارہ پیش نظارہ", apply: "شیڈول تازہ کریں", applied: "شیڈول تازہ ہو گیا", activitiesWord: "سرگرمیاں",
    activity: "سرگرمی", current: "موجودہ", computed: "کام سے", change: "تبدیلی", status: "حالت", dates: "اصل تاریخیں", include: "تازہ کریں", start: "آغاز", finish: "اختتام",
    toUpdate: "تازہ ہوں گی", completing: "مکمل ہوں گی", starting: "شروع ہوں گی", lowered: "فیصد کم ہوگا", datesToDecide: "آپ کے فیصلے کی منتظر تاریخیں", none: "کام سے کوئی سرگرمی نہیں نکلی: پہلے سرگرمیوں کو وزن آئٹمز سے جوڑیں۔", nothing: "شیڈول کام کے مطابق ہے: تازہ کرنے کو کچھ نہیں۔", selectAll: "سب منتخب کریں",
    kept: "شیڈول میں، برقرار", suggested: "تجویز", noDated: "دائرے کے آئٹمز پر تاریخ والی کوئی تبدیلی نہیں", villa: "ولا", block: "بلاک", item: "آئٹم", cells: "خانے", started: "شروع", undatedCells: "بغیر تاریخ",
    modes: { suggested: "تجویز منظور کریں", entered: "تاریخ درج کریں", empty: "خالی چھوڑیں" }, enterDate: "تاریخ", datesOnly: "صرف تاریخیں",
    bounds: "قابل قبول تاریخ", boundsTo: "سے آج تک", dateMissing: "تاریخ درج کریں یا «خالی چھوڑیں» چنیں۔", dateFuture: "تاریخ آج کے بعد کی ہے۔", dateEarly: "تاریخ منصوبے کے طے شدہ آغاز سے 90 دن سے زیادہ پہلے ہے۔", finishBeforeStart: "اختتام آغاز سے پہلے ہے، یا آغاز کے بغیر اختتام۔",
    skip: { FINISHED_IN_SCHEDULE: "شیڈول میں ختم، کام 100 سے کم: دوبارہ نہیں کھولی جائے گی", UNCHANGED: "کوئی تبدیلی نہیں" },
    notComputed: { NOT_LINKED: "ربط نہیں", NO_UNITS: "دائرے میں کوئی ولا نہیں", NO_WEIGHT: "اس کے آئٹمز کا اس کی ولاز کے ماڈلز میں وزن نہیں" },
    statuses: { not_started: "شروع نہیں ہوئی", in_progress: "جاری", completed: "مکمل", blocked: "رکی ہوئی" },
    history: "کام سے حالیہ تازہ کاریاں", historyNone: "کام سے ابھی کوئی تازہ کاری نہیں۔", appliedAt: "لاگو ہوئی", revert: "پچھلی قدریں بحال کریں", reverted: "بحال ہو چکی", revertTitle: "کیا بحال ہوگا", revertConfirm: "بحالی کی تصدیق کریں", revertDone: "پچھلی قدریں بحال ہو گئیں", revertCancel: "بند کریں",
    restoreTo: "واپس", now: "ابھی", restorable: "بحال", refusedCount: "مسترد",
    refused: { ACTIVITY_GONE: "سرگرمی اب شیڈول میں نہیں", CHANGED_SINCE: "تازہ کاری کے بعد بدل گئی", REMAINING_NOT_RECORDED: "تازہ کاری سے پہلے باقی مدت درج نہیں (پرانی تازہ کاری)" },
    fields: { percentComplete: "فیصد", status: "حالت", actualStart: "آغاز", actualFinish: "اختتام", remainingHours: "باقی" },
  },
};

const pct = (value: number | null) => (value === null ? "—" : formatPercent(value));
type Field = "start" | "finish";
type Decision = { mode: Mode; date: string };
type Evidence = { suggested: string | null; at: { unitNumber: number; blockCode: string; zoneCode: string; itemCode: string; itemName?: string | null } | null; cells: number; startedCells: number; undatedCells: number };
type Bounds = { today: string; earliest: string | null };
type DateIssue = "dateMissing" | "dateFuture" | "dateEarly" | "finishBeforeStart";

/** The client's copy of the server's date rules (server/domain/scheduleFromWorks.ts resolveDateDecisions), so the reviewer sees a problem before confirming. */
function dateIssues(change: { start: Evidence | null; finish: Evidence | null; actualStart: string | null }, decided: Partial<Record<Field, Decision>>, bounds: Bounds | undefined) {
  const issues: Partial<Record<Field, DateIssue>> = {}; const chosen: Partial<Record<Field, string>> = {};
  for (const field of ["start", "finish"] as const) {
    const decision = decided[field];
    if (!change[field] || !decision || decision.mode === "empty") continue;
    const date = decision.mode === "suggested" ? change[field]!.suggested ?? "" : decision.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { issues[field] = "dateMissing"; continue; }
    if (bounds && date > bounds.today) { issues[field] = "dateFuture"; continue; }
    if (bounds?.earliest && date < bounds.earliest) { issues[field] = "dateEarly"; continue; }
    chosen[field] = date;
  }
  if (chosen.finish && !issues.finish) { const start = chosen.start ?? change.actualStart; if (!start || chosen.finish < start) issues.finish = "finishBeforeStart"; }
  return { issues, chosen };
}

export function ScheduleFromWorks({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const canWrite = useCan(["project.schedule.manage", "project.manage"], projectId);
  const canLink = useCan("project.pmc.manage", projectId);
  const utils = trpc.useUtils();
  const [requested, setRequested] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [decisions, setDecisions] = useState<Record<string, Partial<Record<Field, Decision>>>>({});
  const [result, setResult] = useState<number | null>(null);
  const [acceptedAll, setAcceptedAll] = useState<number | null>(null);
  const [revertOf, setRevertOf] = useState<string | null>(null);
  const [revertResult, setRevertResult] = useState<{ restored: number; refused: number } | null>(null);
  const plan = trpc.schedule.activityPlan.useQuery({ tenantId, projectId }, { enabled: canWrite && canLink, retry: false });
  const preview = trpc.schedule.worksUpdatePreview.useQuery({ tenantId, projectId }, { enabled: canWrite && requested, retry: false });
  const history = trpc.schedule.worksUpdates.useQuery({ tenantId, projectId }, { enabled: canWrite, retry: false });
  const revertPreview = trpc.schedule.revertWorksUpdatePreview.useQuery({ tenantId, projectId, auditId: revertOf ?? "" }, { enabled: canWrite && revertOf !== null, retry: false });
  const refreshAll = async () => {
    await Promise.all([utils.schedule.live.invalidate({ tenantId, projectId }), utils.schedule.computedProgress.invalidate({ tenantId, projectId }), utils.schedule.activityPlan.invalidate({ tenantId, projectId }), utils.schedule.worksUpdatePreview.invalidate({ tenantId, projectId }), utils.schedule.worksUpdates.invalidate({ tenantId, projectId })]);
  };
  const apply = trpc.schedule.applyWorksUpdate.useMutation({ onSuccess: async done => { setResult(done.updated); setExcluded(new Set()); setDecisions({}); await refreshAll(); } });
  const accept = trpc.schedule.acceptActivitySuggestions.useMutation({ onSuccess: async done => { setAcceptedAll(done.saved); await refreshAll(); } });
  const revert = trpc.schedule.revertWorksUpdate.useMutation({ onSuccess: async done => { setRevertResult({ restored: done.restored, refused: done.refused }); setRevertOf(null); await refreshAll(); } });
  const pending = useMemo(() => (plan.data?.activities ?? []).filter(row => !row.link && row.suggestion), [plan.data]);
  const suggestions = pending.filter(row => !row.suggestion!.review).map(row => row.suggestion!);
  const toReview = pending.filter(row => row.suggestion!.review);
  const applicable = useMemo(() => (preview.data?.changes ?? []).filter(change => change.skip === null), [preview.data]);
  if (!canWrite) return null;
  const bounds = preview.data?.bounds;
  const checked = applicable.filter(change => !change.datesOnly);
  const decidedFor = (activityId: string) => decisions[activityId] ?? {};
  const rowState = applicable.map(change => ({ change, ...dateIssues(change, decidedFor(change.activityId), bounds) }));
  const chosen = rowState.filter(row => (row.change.datesOnly ? Boolean(row.chosen.start || row.chosen.finish) : !excluded.has(row.change.activityId)));
  const blocked = chosen.some(row => Object.keys(row.issues).length > 0);
  const setDecision = (activityId: string, field: Field, next: Partial<Decision>) => setDecisions(previous => ({ ...previous, [activityId]: { ...previous[activityId], [field]: { mode: "empty", date: "", ...previous[activityId]?.[field], ...next } } }));
  const errorOf = (error: unknown) => {
    if (!error) return null;
    const code = projectErrorCode(error as Parameters<typeof projectErrorCode>[0]);
    return code && code in projectErrorMessages ? projectErrorMessages[code as keyof typeof projectErrorMessages][language] : (error as { message?: string }).message ?? null;
  };
  const errorText = errorOf(apply.error) ?? errorOf(accept.error);
  const revertError = errorOf(revert.error) ?? errorOf(revertPreview.error);
  const data = preview.data;
  const statusLabel = (status: string) => t.statuses[status as Status] ?? status;
  const place = (evidence: Evidence) => evidence.at ? <> — {t.villa} <bdi dir="ltr">{evidence.at.unitNumber}</bdi> ({t.block} <bdi dir="ltr">{evidence.at.blockCode}</bdi>), {t.item} <bdi>{evidence.at.itemName ?? visibleActivityCode(evidence.at.itemCode) ?? "—"}</bdi></> : null;
  const counts = (evidence: Evidence) => <span className="text-muted-foreground"> · <bdi dir="ltr">{evidence.cells}</bdi> {t.cells}, <bdi dir="ltr">{evidence.startedCells}</bdi> {t.started}, <bdi dir="ltr">{evidence.undatedCells}</bdi> {t.undatedCells}</span>;
  const dateCell = (change: (typeof applicable)[number] | NonNullable<typeof data>["changes"][number], field: Field, issue: DateIssue | undefined) => {
    const evidence = change[field] as Evidence | null; const held = field === "start" ? change.actualStart : change.actualFinish;
    const label = field === "start" ? t.start : t.finish;
    if (held) return <div data-date-kept={field}>{label}: <bdi dir="ltr">{held}</bdi> <span className="text-muted-foreground">({t.kept})</span></div>;
    if (!evidence) return null;
    const decided = decidedFor(change.activityId)[field] ?? { mode: "empty" as Mode, date: "" };
    const modes = (evidence.suggested ? ["suggested", "entered", "empty"] : ["entered", "empty"]) as Mode[];
    const offered = change.skip === null;
    return <div className="flex flex-col gap-1" data-date-evidence={field}>
      <div>{label} — {evidence.suggested ? <>{t.suggested}: <bdi dir="ltr" className="font-medium">{evidence.suggested}</bdi>{place(evidence)}</> : <span className="text-muted-foreground">{t.noDated}</span>}{counts(evidence)}</div>
      {offered ? <Segmented label={`${label} ${change.code}`} value={decided.mode} onValueChange={mode => setDecision(change.activityId, field, { mode: mode as Mode })} options={modes.map(mode => ({ value: mode, label: t.modes[mode] }))} /> : null}
      {offered && decided.mode === "entered" ? <TextInput type="date" aria-label={`${t.enterDate} ${label} ${change.code}`} value={decided.date} min={bounds?.earliest ?? undefined} max={bounds?.today} invalid={Boolean(issue)} className="max-w-[12rem]"
        onChange={event => setDecision(change.activityId, field, { date: event.target.value })} /> : null}
      {issue ? <span className="text-destructive" role="alert" data-date-issue={issue}>{t[issue]}</span> : null}
    </div>;
  };

  return <Card data-schedule-from-works>
    <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
    <CardBody className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      <div className="flex flex-wrap items-center gap-2">
        {canLink && suggestions.length ? <>
          <span data-suggestions-count><Badge tone="info">{t.suggestions}: <bdi dir="ltr">{suggestions.length}</bdi></Badge></span>
          <Button variant="secondary" className="min-h-11" disabled={accept.isPending} data-accept-suggestions
            onClick={() => { setAcceptedAll(null); accept.mutate({ tenantId, projectId }); }}>{t.acceptAll} (<bdi dir="ltr">{suggestions.length}</bdi>)</Button>
        </> : null}
        {acceptedAll !== null ? <span className="text-sm text-success" role="status">{t.accepted}: <bdi dir="ltr">{acceptedAll}</bdi></span> : null}
        <Button className="min-h-11" data-preview-works onClick={() => { setResult(null); if (requested) void preview.refetch(); else setRequested(true); }}>{requested ? t.refresh : t.preview}</Button>
      </div>
      {canLink && toReview.length ? <div className="text-sm" data-suggestions-review>
        <Badge tone="warning">{t.toReview}: <bdi dir="ltr">{toReview.length}</bdi></Badge>
        <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">{toReview.map(row => <li key={row.id} data-review-activity={row.code}>
          <bdi dir="ltr" className="font-medium">{row.code}</bdi> {row.name} — {t.reviewReasons[row.suggestion!.review!.reason as keyof typeof t.reviewReasons]}: <bdi dir="ltr">{row.suggestion!.review!.values.join(", ")}</bdi>
        </li>)}</ul>
      </div> : null}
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
          {data.summary.datesToDecide ? <span data-works-dates-to-decide><Badge tone="info">{t.datesToDecide}: <bdi dir="ltr">{data.summary.datesToDecide}</bdi></Badge></span> : null}
          {(Object.keys(data.summary.notComputed) as Array<keyof typeof t.notComputed>).filter(key => data.summary.notComputed[key]).map(key => <span key={key} data-not-computed={key}><Badge tone="neutral">{t.notComputed[key]}: <bdi dir="ltr">{data.summary.notComputed[key]}</bdi></Badge></span>)}
        </div>
        {bounds && data.summary.datesToDecide ? <p className="text-xs text-muted-foreground" data-date-bounds>{t.bounds} <bdi dir="ltr">{bounds.earliest ?? "—"}</bdi> {t.boundsTo} (<bdi dir="ltr">{bounds.today}</bdi>)</p> : null}
        {data.changes.length === 0 ? <p className="text-sm" data-works-none>{t.none}</p> : applicable.length === 0 ? <p className="text-sm" data-works-nothing>{t.nothing}</p> : null}
        {data.changes.length ? <TableScroll label={t.title}>
          <table className="w-full min-w-[960px] text-sm" data-works-rows>
            <thead><tr className="text-muted-foreground">
              <th className="p-2 text-start">{checked.length ? <Checkbox checked={checked.every(change => !excluded.has(change.activityId))} onCheckedChange={on => setExcluded(on ? new Set() : new Set(checked.map(change => change.activityId)))} className="min-h-11 text-xs">{t.selectAll}</Checkbox> : t.include}</th>
              <th className="p-2 text-start">{t.activity}</th><th className="p-2 text-start">{t.current}</th><th className="p-2 text-start">{t.computed}</th><th className="p-2 text-start">{t.change}</th><th className="p-2 text-start">{t.status}</th><th className="p-2 text-start">{t.dates}</th>
            </tr></thead>
            <tbody>{data.changes.map(change => { const state = rowState.find(row => row.change.activityId === change.activityId); return <tr key={change.activityId} className="border-t align-top" data-works-activity={change.code} data-skip={change.skip ?? undefined}>
              <td className="p-2">{change.skip ? <span className="text-xs text-muted-foreground">{t.skip[change.skip as Skip]}</span>
                : change.datesOnly ? <span className="text-xs text-muted-foreground" data-dates-only>{t.datesOnly}</span>
                : <Checkbox aria-label={`${t.include} ${change.code}`} checked={!excluded.has(change.activityId)} className="min-h-11"
                  onCheckedChange={on => setExcluded(previous => { const next = new Set(previous); if (on) next.delete(change.activityId); else next.add(change.activityId); return next; })} />}</td>
              <td className="p-2"><bdi dir="ltr" className="font-medium">{change.code}</bdi> <span>{change.name}</span></td>
              <td className="p-2"><bdi dir="ltr">{pct(change.from)}</bdi></td>
              <td className="p-2"><bdi dir="ltr" className="font-semibold">{pct(change.to)}</bdi></td>
              <td className={`p-2 ${change.delta !== null && change.delta < 0 ? "text-destructive" : ""}`}><bdi dir="ltr">{change.delta === null ? "—" : `${change.delta > 0 ? "+" : ""}${formatPercent(change.delta)}`}</bdi></td>
              <td className="p-2">{change.statusFrom === change.statusTo ? statusLabel(change.statusTo) : <>{statusLabel(change.statusFrom)} {language === "en" ? "→" : "←"} {statusLabel(change.statusTo)}</>}</td>
              <td className="p-2 text-xs"><div className="flex flex-col gap-2">{dateCell(change, "start", state?.issues.start)}{dateCell(change, "finish", state?.issues.finish)}</div></td>
            </tr>; })}</tbody>
          </table>
        </TableScroll> : null}
        {applicable.length ? <div><Button className="min-h-11" disabled={!chosen.length || blocked || apply.isPending} data-apply-works
          onClick={() => apply.mutate({ tenantId, projectId, expected: chosen.map(row => {
            const decided = decidedFor(row.change.activityId);
            const one = (field: Field) => (row.chosen[field] ? { decision: decided[field]!.mode as "suggested" | "entered", date: row.chosen[field]! } : null);
            return { activityId: row.change.activityId, to: row.change.to, start: one("start"), finish: one("finish") };
          }) })}>{t.apply} (<bdi dir="ltr">{chosen.length}</bdi>)</Button></div> : null}
      </> : null}

      <section className="flex flex-col gap-2 border-t pt-4" data-works-history>
        <h3 className="text-sm font-semibold">{t.history}</h3>
        {revertResult ? <p className="text-sm text-success" role="status" data-revert-done>{t.revertDone}: <bdi dir="ltr">{revertResult.restored}</bdi> {t.activitiesWord}{revertResult.refused ? <> · {t.refusedCount}: <bdi dir="ltr">{revertResult.refused}</bdi></> : null}</p> : null}
        {revertError ? <p className="text-sm text-destructive" role="alert" data-revert-error>{revertError}</p> : null}
        {history.error ? <SourceNotice query={history} isArabic={language === "ar"} title={t.history} /> : null}
        {history.data && !history.data.updates.length ? <p className="text-sm text-muted-foreground" data-history-none>{t.historyNone}</p> : null}
        {(history.data?.updates ?? []).map(update => <div key={update.auditId} className="flex flex-wrap items-center gap-2 text-sm" data-works-update={update.auditId}>
          <span>{t.appliedAt} <bdi dir="ltr">{update.appliedAt.slice(0, 16).replace("T", " ")}</bdi> · <bdi dir="ltr">{update.activities}</bdi> {t.activitiesWord}</span>
          {update.revertedAt ? <Badge tone="neutral">{t.reverted} <bdi dir="ltr">{update.revertedAt.slice(0, 10)}</bdi></Badge>
            : <Button variant="secondary" className="min-h-11" data-revert-open={update.auditId} onClick={() => { setRevertResult(null); setRevertOf(update.auditId); }}>{t.revert}</Button>}
        </div>)}
        {revertOf && revertPreview.data ? <div className="flex flex-col gap-2 rounded-[var(--radius)] border p-3" data-revert-preview>
          <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{t.revertTitle}</strong>
            <Badge tone="info">{t.restorable}: <bdi dir="ltr">{revertPreview.data.restorable}</bdi></Badge>
            {revertPreview.data.refused ? <Badge tone="warning">{t.refusedCount}: <bdi dir="ltr">{revertPreview.data.refused}</bdi></Badge> : null}</div>
          <TableScroll label={t.revertTitle}><table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-muted-foreground"><th className="p-2 text-start">{t.activity}</th><th className="p-2 text-start">{t.now}</th><th className="p-2 text-start">{t.restoreTo}</th></tr></thead>
            <tbody>{revertPreview.data.activities.map(row => <tr key={row.activityId} className="border-t" data-revert-activity={row.code} data-refused={row.refused?.reason}>
              <td className="p-2"><bdi dir="ltr" className="font-medium">{row.code}</bdi> {row.name}</td>
              <td className="p-2">{row.current ? <><bdi dir="ltr">{pct(row.current.percentComplete)}</bdi> · {statusLabel(row.current.status)}</> : "—"}</td>
              <td className="p-2">{row.restoreTo ? <><bdi dir="ltr">{pct(row.restoreTo.percentComplete)}</bdi> · {statusLabel(row.restoreTo.status)}{row.restoreTo.actualStart ? <> · {t.start} <bdi dir="ltr">{row.restoreTo.actualStart}</bdi></> : null}{row.restoreTo.actualFinish ? <> · {t.finish} <bdi dir="ltr">{row.restoreTo.actualFinish}</bdi></> : null}</>
                : <span className="text-destructive">{t.refused[row.refused!.reason as RefuseReason]}{row.refused!.fields.length ? <> ({row.refused!.fields.map(field => t.fields[field as keyof typeof t.fields] ?? field).join(language === "ar" ? "، " : ", ")})</> : null}</span>}</td>
            </tr>)}</tbody>
          </table></TableScroll>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" data-revert-confirm disabled={revertPreview.data.alreadyReverted || !revertPreview.data.restorable || revert.isPending}
              onClick={() => revert.mutate({ tenantId, projectId, auditId: revertOf, expected: revertPreview.data!.activities.filter(row => row.restoreTo).map(row => row.activityId) })}>{t.revertConfirm} (<bdi dir="ltr">{revertPreview.data.restorable}</bdi>)</Button>
            <Button variant="secondary" className="min-h-11" onClick={() => setRevertOf(null)}>{t.revertCancel}</Button>
          </div>
        </div> : null}
      </section>
    </CardBody>
  </Card>;
}
