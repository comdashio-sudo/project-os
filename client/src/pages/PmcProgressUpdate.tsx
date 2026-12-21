// Q-4: the site engineer's progress update on the weights table (phone and computer). The activity is chosen from the weights table (its CSI section and weight
// shown), then the villas (a list, a range or a whole block), then the status and the date; one save. The server refuses the whole entry before writing anything
// when one villa is wrong and says which; after the save the villas' and the project's progress, computed from the weights, are shown at once, with the latest history.
import { ActivityNameToggle, hasEnglishNames, useActivityLabel, useActivityNameLanguage } from "@/lib/activityNames";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearch } from "wouter";
import { Button, Card, CardBody, CardHeader, CardTitle, Field, Segmented, SkeletonRows, TextInput, formatPercent, notify } from "@/components/ds";
import { SearchCombobox, type ComboOption } from "@/components/SearchCombobox";
import { itemOptions, sectionOptions } from "@/lib/pmcItemOptions";
import { activityItemLabel, visibleActivityCode } from "@shared/activityCodes";
import { SelectionSummaryNote, emptyChoice } from "@/components/VillaPicker";
import { StableVillaPicker } from "@/components/StableVillaPicker";
import { readRecentActivities, rememberActivity, summarizeSelection, villasOf, type VillaChoice } from "@/lib/villaPicker";
import { ActionBarSpacer, StickyActionBar } from "@/components/layout/pageLayout";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import { formatDateTime, formatNumber } from "@/components/ds/format";
import { progressSaveColumns } from "@/lib/progressSaveLog";
import { FieldShell } from "@/components/FieldShell";
import { UndoLastSave } from "@/components/UndoLastSave";
import { OfflineQueuePanel } from "@/components/OfflineQueuePanel";
import { isNetworkError, type QueueItem, type SendResult } from "@/lib/offlineQueue";
import { issuesAsRejection, useOfflineQueue } from "@/lib/useOfflineQueue";
import { offlineReasons } from "@/lib/offlineReasons";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SiteMessageDraftCard } from "@/components/SiteMessageDraftCard";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { WriteGate } from "@/lib/permissions";
import { SourceNotice } from "@/components/SectionResilience";
import { trpc } from "@/lib/trpc";
import { wo22Text } from "@/lib/wo22Text";
import { issuesOf, siteTodayInBrowser } from "./PmcSiteUpdate";

const STATUSES = ["NOT_STARTED", "IN_PROGRESS", "COMPLETE"] as const;
type Status = (typeof STATUSES)[number];
type Issue = { code: string; villa?: string; detail?: string };

const copy = {
  ar: { backToVilla: (n: string) => `العودة إلى الفيلا ${n}`, modePhase: "مرحلة كاملة", phase: "المرحلة (مثل PH1)", modeModel: "نموذج كامل", model: "النموذج (مثل C أو A-End)", confirmMany: (n: number) => `سيُحدَّث ${n} فيلا دفعة واحدة. راجع النشاط والحالة والتاريخ ثم أكّد.`, confirmSave: (n: number) => `أكّد حفظ ${n} فيلا`, cancel: "إلغاء", keptOffline: "حُفظ على هذا الهاتف وسيُرسل عند عودة الاتصال.", notKept: "تعذّر الحفظ على الهاتف (مساحة ممتلئة أو محظورة). أعد الحفظ عند الاتصال.", title: "تحديث الإنجاز", back: "الإدخال الميداني", summary: "اختر النشاط من جدول الأوزان، ثم الفلل، ثم الحالة والتاريخ، واحفظ مرة واحدة.", statuses: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", COMPLETE: "مكتمل", UNDER_REVIEW: "مكتمل · بانتظار المراجعة" } as Record<string, string>, weight: "الوزن", result: "بعد الحفظ", villa: "فيلا", project: "نسبة المشروع", history: "آخر التحديثات", noHistory: "لا تحديثات بعد.", by: "بواسطة", tooMany: (max?: string) => `اختر ${max ?? ""} فيلا على الأكثر في المرة الواحدة.`, steps: ["البند", "الفلل", "الحالة"], ask: ["ما البند الذي تحدّثه؟", "أي الفلل؟", "ما الحالة؟"], stepsLabel: "خطوات التحديث" },
  en: { backToVilla: (n: string) => `Back to villa ${n}`, modePhase: "Whole phase", phase: "Phase (e.g. PH1)", modeModel: "Whole model", model: "Model (e.g. C or A-End)", confirmMany: (n: number) => `${n} villas will be updated at once. Check the activity, the status and the date, then confirm.`, confirmSave: (n: number) => `Confirm saving ${n} villas`, cancel: "Cancel", keptOffline: "Kept on this phone; it will be sent when the connection returns.", notKept: "Could not keep it on this phone (storage full or blocked). Save again when online.", title: "Progress update", back: "Field entry", summary: "Choose the activity from the weights table, then the villas, then the status and the date, and save once.", statuses: { NOT_STARTED: "Not Started", IN_PROGRESS: "On Progress", COMPLETE: "Done", UNDER_REVIEW: "Done · awaiting review" } as Record<string, string>, weight: "Weight", result: "After the save", villa: "Villa", project: "Project progress", history: "Latest updates", noHistory: "No updates yet.", by: "by", tooMany: (max?: string) => `Choose at most ${max ?? ""} villas at a time.`, steps: ["Item", "Villas", "Status"], ask: ["Which item are you updating?", "Which villas?", "What is the status?"], stepsLabel: "Update steps" },
  ur: { backToVilla: (n: string) => `ولا ${n} پر واپس جائیں`, modePhase: "پورا مرحلہ", phase: "مرحلہ (مثلاً PH1)", modeModel: "پورا ماڈل", model: "ماڈل (مثلاً C یا A-End)", confirmMany: (n: number) => `${n} ولاز ایک ساتھ اپ ڈیٹ ہوں گے۔ سرگرمی، حالت اور تاریخ دیکھ کر تصدیق کریں۔`, confirmSave: (n: number) => `${n} ولاز محفوظ کرنے کی تصدیق کریں`, cancel: "منسوخ", keptOffline: "اس فون پر محفوظ ہو گیا؛ کنکشن واپس آنے پر بھیجا جائے گا۔", notKept: "فون پر محفوظ نہ ہو سکا (اسٹوریج بھرا یا بند)۔ کنکشن پر دوبارہ محفوظ کریں۔", title: "پیش رفت کی تازہ کاری", back: "فیلڈ اندراج", summary: "وزن کی جدول سے سرگرمی منتخب کریں، پھر ولاز، پھر حالت اور تاریخ، اور ایک بار محفوظ کریں۔", statuses: { NOT_STARTED: "شروع نہیں ہوا", IN_PROGRESS: "جاری", COMPLETE: "مکمل", UNDER_REVIEW: "زیر جائزہ" } as Record<string, string>, weight: "وزن", result: "محفوظ کرنے کے بعد", villa: "ولا", project: "منصوبے کی پیش رفت", history: "تازہ ترین اپڈیٹس", noHistory: "ابھی کوئی اپڈیٹ نہیں۔", by: "از", tooMany: (max?: string) => `ایک وقت میں زیادہ سے زیادہ ${max ?? ""} ولاز منتخب کریں۔`, steps: ["آئٹم", "ولاز", "حالت"], ask: ["آپ کون سا آئٹم اپڈیٹ کر رہے ہیں؟", "کون سے ولاز؟", "حالت کیا ہے؟"], stepsLabel: "اپڈیٹ کے مراحل" },
};

export default function PmcProgressUpdate() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language } = useLanguage();
  const t = pickLanguage(language, wo22Text);
  const c = pickLanguage(language, copy);
  const scope = { tenantId, projectId };
  const enabled = Boolean(tenantId && projectId);
  const activities = trpc.pmc.progressActivities.useQuery(scope, { enabled });
  const [nameLanguage, setNameLanguage] = useActivityNameLanguage();
  const withEnglish = hasEnglishNames(activities.data);
  const activityLabel = useActivityLabel(nameLanguage, withEnglish);
  const saves = trpc.pmc.recentProgressSaves.useQuery(scope, { enabled, refetchOnMount: "always", refetchInterval: 30000 });
  const saveCopy = pickLanguage(language, {
    ar: { title: "آخر عمليات الحفظ", at: "تاريخ ووقت الحفظ", actor: "حدّث بواسطة", activity: "البند", code: "كود البند", date: "تاريخ التنفيذ", changed: "الفلل التي تغيّرت", villas: "الفلل المختارة", empty: "لا توجد عمليات حفظ مسجّلة بعد.", hint: "أحدث 100 عملية حفظ. ملف Excel يحتوي السجل المعروض." },
    en: { title: "Recent saves", at: "Saved at", actor: "Updated by", activity: "Activity", code: "Activity code", date: "Work date", changed: "Villas changed", villas: "Villas selected", empty: "No saves recorded yet.", hint: "Latest 100 saves. Excel includes the displayed log." },
    ur: { title: "حالیہ محفوظ کارروائیاں", at: "محفوظ کرنے کا وقت", actor: "اپ ڈیٹ کرنے والا", activity: "سرگرمی", code: "سرگرمی کا کوڈ", date: "کام کی تاریخ", changed: "تبدیل شدہ ولاز", villas: "منتخب ولاز", empty: "ابھی کوئی ریکارڈ دستیاب نہیں۔", hint: "تازہ ترین 100 ریکارڈ Excel میں دستیاب ہیں۔" },
  });
  const history = trpc.pmc.progressHistory.useQuery({ ...scope, limit: 10 }, { enabled, refetchOnMount: "always", refetchOnWindowFocus: true, refetchInterval: 30000 });
  // asala video path (04-12): opened from a villa's card (?villa=&activity=), the screen starts on that villa and that item, and leads back to the card
  const search = useSearch();
  const opened = useMemo(() => { const params = new URLSearchParams(search); return { villa: params.get("villa")?.trim() || null, activity: params.get("activity")?.trim() || null, fromMap: params.get("return") === "map", status: params.get("status")?.trim() || null }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [sectionCode, setSectionCode] = useState<string | null>(null);
  const [activityCode, setActivityCode] = useState(opened.activity ?? "");
  // Q-67 (2): the villas are chosen from the project's own phases, blocks, models and villas (pmc.progressPicker), with the chosen activity's status of each
  // Q-95: a reviewed WhatsApp draft opens the screen on its villas (comma-separated) and status; the person still chooses to save
  const [choice, setChoice] = useState<VillaChoice>(opened.villa ? { mode: "list", villas: opened.villa.split(",").map(villa => villa.trim()).filter(Boolean) } : emptyChoice("block"));
  // Q-67 (6): the project's master plan, when its drawing is linked to the villas, as a second way to choose them
  const mapShapes = trpc.pmc.progressMapShapes.useQuery(scope, { enabled, retry: false, staleTime: 60_000 });
  const picker = trpc.pmc.progressPicker.useQuery({ ...scope, ...(activityCode ? { activityCode } : {}) }, { enabled, placeholderData: previous => previous });
  useEffect(() => { if (picker.data?.phases.length && choice.mode === "block" && !choice.blocks.length) setChoice(emptyChoice("phase")); }, [picker.data?.phases.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [recent, setRecent] = useState<string[]>(() => readRecentActivities(projectId));
  // Q-60: above 100 villas the server asks for the count first; the screen shows it and the save is sent again carrying it
  const [confirmCount, setConfirmCount] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>((STATUSES as readonly string[]).includes(opened.status ?? "") ? (opened.status as Status) : "COMPLETE");
  const [date, setDate] = useState(siteTodayInBrowser());
  const [issues, setIssues] = useState<Issue[]>([]);

  const weightOf = (item: { minWeight: number; maxWeight: number }) => item.minWeight === item.maxWeight ? formatPercent(item.minWeight, 2) : `${formatPercent(item.minWeight, 2)}–${formatPercent(item.maxWeight, 2)}`;
  // Q-67 (1): one searchable list — by either name (Q-49), the item's own code or part of a word — grouped by its section, its weight shown, last used first
  const catalog = useMemo(() => activities.data ?? [], [activities.data]);
  const selectedActivity = catalog.find(item => item.code === activityCode);
  const activeSection = sectionCode ?? (opened.activity ? selectedActivity?.sectionCode : "") ?? "";
  const sectionLabel = pickLanguage(language, { ar: "القسم", en: "Section", ur: "سیکشن" });
  const allSections = pickLanguage(language, { ar: "كل الأقسام", en: "All sections", ur: "تمام سیکشن" });
  // owner's note 2026-12-20: the section once, by its name in the reader's language (no code); the item by its weights-table name (no generated «ACT-» key)
  // owner's note 2026-12-21 (after a section the activity list was not usable at once): the lists are built once from the loaded catalogue; a section
  // only filters them on this phone (no read is sent), and the villas side is not drawn again for it
  const sectionList = useMemo(() => sectionOptions(catalog, nameLanguage), [catalog, nameLanguage]);
  const sectionByCode = useMemo(() => new Map(sectionList.map(option => [option.value, option])), [sectionList]);
  const sectionOptionsShown = useMemo(() => [{ value: "__all__", label: allSections }, ...sectionList], [allSections, sectionList]);
  const chooseSection = (code: string) => {
    setSectionCode(code);
    setConfirmCount(null);
    setIssues([]);
    if (code && selectedActivity?.sectionCode !== code) setActivityCode("");
  };
  const options: ComboOption[] = useMemo(() => itemOptions(catalog.filter(item => !activeSection || item.sectionCode === activeSection), item => activityLabel(item), nameLanguage, item => ({
    group: activeSection ? undefined : sectionByCode.get(item.sectionCode)?.label,
    description: `${c.weight} ${weightOf(item)}`,
    keywords: [item.name, item.nameEn, item.section, item.sectionEn, item.wirCode].filter(Boolean).join(" "),
  })), [catalog, activeSection, activityLabel, nameLanguage, sectionByCode, c.weight]); // eslint-disable-line react-hooks/exhaustive-deps
  const activityModels = useMemo(() => (activities.data ?? []).find(item => item.code === activityCode)?.models ?? null, [activities.data, activityCode]);
  // Q-67 (3): before the save — how many villas, which the item does not apply to (their model), which would move back
  const summary = useMemo(() => summarizeSelection(villasOf(picker.data?.villas ?? [], choice), activityCode ? activityModels : null, status), [picker.data?.villas, choice, activityCode, activityModels, status]);
  const chooseVillas = useCallback((next: VillaChoice) => { setConfirmCount(null); setChoice(next); }, []);
  const chooseActivity = (code: string) => { setConfirmCount(null); setActivityCode(code); setRecent(rememberActivity(projectId, code)); };

  const [lastSave, setLastSave] = useState<{ batchId: string; at: number; undone: boolean } | null>(null);
  // Q-24 (P-120): a save that cannot reach the server is kept on this phone (with the moment it was kept) and sent when the connection returns; the server
  // answers a resend of the same identifier with its first answer, and refuses — naming the villas — an entry kept before a newer save of the same villa
  const me = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const client = trpc.useUtils().client;
  const send = useCallback(async (item: QueueItem): Promise<SendResult> => {
    try { await client.pmc.updateProgress.mutate({ ...item.payload, clientRequestId: item.id } as never); }
    catch (error) { const rejected = issuesAsRejection(error); if (rejected) return rejected; throw error; }
  }, [client]);
  const queue = useOfflineQueue(me.data?.id ? `${me.data.id}:${tenantId}:${projectId}:pmcProgress` : null, send);
  // owner's order 07-12 13:47: opened from the board's map, a save (or «back to the map») returns to the map, which reopens the same villa, lens,
  // filters and zoom and reads the villa, block and board figures again from their source
  const [, navigate] = useLocation();
  const mapHref = `/projects/${tenantId}/${projectId}/controls`;
  const update = trpc.pmc.updateProgress.useMutation({
    onSuccess: result => { if (opened.fromMap) navigate(mapHref); setIssues([]); setConfirmCount(null); setLastSave({ batchId: result.batchId, at: Date.now(), undone: false }); notify.success(t.update.saved(result.changed, result.unchanged)); setChoice(emptyChoice(choice.mode)); void saves.refetch(); void history.refetch(); void picker.refetch(); },
    onError: (error, variables) => {
      if (isNetworkError(error) && variables.clientRequestId) {
        const kept = queue.keep({ id: variables.clientRequestId, kind: "pmcProgress", payload: { ...variables, queuedAt: new Date().toISOString() }, summary: `${activityItemLabel(variables.activityCode, catalog.find(item => item.code === variables.activityCode)?.name)} · ${c.statuses[variables.status] ?? variables.status} · ${describeVillas(variables.villas ?? [])}` });
        if (kept) { setIssues([]); notify.success(c.keptOffline); setChoice(emptyChoice(choice.mode)); } else notify.error(c.notKept);
        return;
      }
      const found = issuesOf(error); const ask = found.find(issue => issue.code === "SITE_CONFIRM_COUNT"); if (ask) { setIssues([]); setConfirmCount(Number(ask.detail)); return; } setIssues(found); if (!found.length) notify.error(getLocalizedProjectError(error, language));
    },
  });
  const undo = trpc.pmc.undoProgressBatch.useMutation({ onSuccess: () => { setLastSave(current => current ? { ...current, undone: true } : current); void history.refetch(); void picker.refetch(); } });
  // the save carries the villas the item applies to; the server checks each of them again (unknown villa, model without the item) and refuses the whole entry
  const submit = (confirmed?: number) => update.mutate({ ...scope, clientRequestId: crypto.randomUUID(), activityCode, status, date, ...(confirmed ? { confirmCount: confirmed } : {}), villas: summary.applicable });
  const villasGiven = summary.applicable.length > 0;
  const describeVillas = (villas: string[]) => villas.length > 6 ? `${villas.slice(0, 6).join(", ")} … (${villas.length})` : villas.join(", ");
  const stepsDone = !activityCode ? 0 : !villasGiven ? 1 : 2;
  const ask = (index: number) => <h2 className="text-base font-bold">{c.ask[index]}</h2>;
  const reason = (issue: Issue) => issue.code === "SITE_TOO_MANY_VILLAS" ? c.tooMany(issue.detail) : (t.issues[issue.code] ?? (() => issue.code))(issue.villa, issue.detail);

  // the log of the latest 100 saves is drawn again only when it changes, not on every choice above it (owner's note 2026-12-21, speed)
  const savesList = useMemo(() => saves.data?.length ? (
    <ul className="max-h-96 space-y-2 overflow-auto">{saves.data.map((row, index) => (
      <li key={index} className="space-y-1 rounded-lg border p-3 text-sm">
        <p className="font-semibold">{row.activityName}{visibleActivityCode(row.activity) ? <bdi className="ms-1 text-xs text-muted-foreground" dir="ltr">{visibleActivityCode(row.activity)}</bdi> : null}</p>
        <p>{saveCopy.actor} <bdi>{row.actor}</bdi> · <bdi>{formatDateTime(row.at, language)}</bdi></p>
        <p className="text-muted-foreground">{saveCopy.date} <bdi>{row.date}</bdi> · {saveCopy.changed} <bdi>{formatNumber(row.changed)}</bdi> · {saveCopy.villas} <bdi>{formatNumber(row.villas)}</bdi></p>
      </li>
    ))}</ul>
  ) : null, [saves.data, language]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FieldShell title={c.title} backHref={`/m/${tenantId}/${projectId}`} backLabel={c.back} tenantId={tenantId} projectId={projectId} current="progress" header={<>
      <a className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-white/50 bg-white/10 px-4 font-semibold hover:bg-white/20" href={`/projects/${tenantId}/${projectId}/controls`}>{pickLanguage(language, {ar:"العودة إلى لوحة المشروع",en:"Return to project dashboard",ur:"پروجیکٹ ڈیش بورڈ پر واپس جائیں"})}</a>
      {opened.fromMap ? <Link href={mapHref} className="ms-2 mt-2 inline-flex min-h-11 items-center rounded-lg border border-white/50 bg-white/10 px-4 font-semibold hover:bg-white/20" data-back-to-map>{pickLanguage(language, { ar: "العودة إلى الخريطة", en: "Back to the map", ur: "نقشے پر واپس" })}</Link> : null}
      {opened.villa && !opened.villa.includes(",") ? <Link href={`/m/${tenantId}/${projectId}/unit/${encodeURIComponent(opened.villa)}${activityCode ? `?activity=${encodeURIComponent(activityCode)}` : ""}`} className="ms-2 mt-2 inline-flex min-h-11 items-center rounded-lg border border-white/50 bg-white/10 px-4 font-semibold hover:bg-white/20" data-back-to-villa>{c.backToVilla(opened.villa)}</Link> : null}
      {/* Q-54: the dark band and three steps of the reference «تحديث الإنجاز 390»; the steps fill as the form is filled, nothing is hidden */}
      <div data-progress-steps className="mt-2">
        <p className="text-sm text-hero-foreground/75">{c.summary}</p>
        <ol aria-label={c.stepsLabel} className="mt-3 grid grid-cols-3 gap-2">{c.steps.map((label, index) => { const done = stepsDone > index; const current = stepsDone === index; return <li key={label} aria-current={current ? "step" : undefined} className="flex flex-col gap-1.5"><span className={`h-1 rounded-full ${done || current ? "bg-sidebar-mark" : "bg-hero-foreground/20"}`} /><span className={`text-xs ${current ? "font-bold text-hero-foreground" : "text-hero-foreground/75"}`}>{label}</span></li>; })}</ol>
      </div>
      </>}>
      <div className="mx-auto flex w-full min-w-0 flex-col gap-4 pb-24">
        <SiteMessageDraftCard tenantId={tenantId} projectId={projectId} language={language} />
      <OfflineQueuePanel identityError={me.error} items={queue.items} online={queue.online} flushing={queue.flushing} onFlush={() => void queue.flush()} onDiscard={queue.discard} reason={item => offlineReasons(item.error, t.issues, language)} language={language} />
      <WriteGate permission="project.pmc.update" projectId={projectId} reason={{ ar: wo22Text.ar.noUpdatePermission, en: wo22Text.en.noUpdatePermission, ur: wo22Text.ur.noUpdatePermission }}>
        <Card>
          <CardBody className="grid gap-5 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,3fr)] lg:items-start">
            <div className="grid min-w-0 gap-4 lg:col-start-1 lg:row-start-1">
            {ask(0)}
            <SourceNotice query={activities} isArabic={language === "ar"} title={t.update.activity} />
            {activities.isLoading ? <SkeletonRows rows={3} /> : (
              <>
                {withEnglish && <ActivityNameToggle value={nameLanguage} onChange={setNameLanguage} />}
                {sectionByCode.size > 0 && <Field label={sectionLabel}>{props => (
                  <SearchCombobox id={props.id} data-combobox="section" options={sectionOptionsShown}
                    value={activeSection || "__all__"} onChange={value => chooseSection(value === "__all__" ? "" : value)}
                    placeholder={allSections} />
                )}</Field>}
                <Field label={t.update.activity} required hint={activities.data && activities.data.length === 0 ? t.noActivities : undefined}>{props => <SearchCombobox id={props.id} data-combobox="activity" aria-describedby={props["aria-describedby"]} options={options} value={activityCode} onChange={chooseActivity} recent={recent} placeholder={pickLanguage(language, { ar: "ابحث باسم البند أو القسم", en: "Search by item name or section", ur: "آئٹم کے نام یا سیکشن سے تلاش کریں" })} disabled={!options.length} />}</Field>
              </>
            )}
            </div><div className="grid min-w-0 gap-3 border-t border-border pt-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:border-t-0 lg:ps-5 lg:pt-0 [&_svg[viewBox]]:lg:max-h-[72vh]">{ask(1)}
            <SourceNotice query={picker} isArabic={language === "ar"} title={t.update.villas} />
            {picker.isLoading ? <SkeletonRows rows={2} /> : picker.data ? <StableVillaPicker data={picker.data} choice={choice} onChoice={chooseVillas} models={activityCode ? activityModels : null} map={mapShapes.isError ? null : mapShapes.data ?? null} /> : null}
            </div><div className="grid min-w-0 gap-4 border-t border-border pt-4 lg:col-start-1 lg:row-start-2">{ask(2)}
            <Segmented label={t.update.status} value={status} onValueChange={value => setStatus(value as Status)} options={STATUSES.map(value => ({ value, label: c.statuses[value] }))} />
            <Field label={t.update.date} required>{props => <TextInput {...props} type="date" dir="ltr" max={siteTodayInBrowser()} value={date} onChange={event => setDate(event.target.value)} />}</Field>
            <SelectionSummaryNote summary={summary} />
            {issues.length > 0 && (
              <div role="alert" className="rounded-md border border-destructive p-3 text-sm">
                <p className="font-semibold text-destructive">{t.update.issuesTitle}</p>
                <ul className="mt-2 list-disc ps-5">{issues.map((issue, index) => <li key={`${issue.code}-${issue.villa ?? ""}-${index}`}>{reason(issue)}</li>)}</ul>
              </div>
            )}
            </div>
          </CardBody>
          {/* the save stays at the bottom of the screen on a phone, as in the owner's own tool (Q-69: the shared action bar) */}
          <StickyActionBar label={t.update.save} spacer={false}>
            <a className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-border px-3 text-sm font-semibold" href={`/projects/${tenantId}/${projectId}/controls`}>{pickLanguage(language,{ar:"خروج إلى لوحة المشروع",en:"Exit to dashboard",ur:"ڈیش بورڈ پر جائیں"})}</a>
            {confirmCount !== null ? (
              <div role="alertdialog" aria-label={c.confirmSave(confirmCount)} data-confirm-count={confirmCount} className="flex w-full flex-col gap-2 rounded-md border border-warning bg-warning-soft p-3 text-sm text-warning-soft-foreground">
                <p>{c.confirmMany(confirmCount)}</p>
                <div className="flex gap-2"><Button size="lg" className="min-h-12 flex-1" loading={update.isPending} onClick={() => submit(confirmCount)}>{c.confirmSave(confirmCount)}</Button><Button size="lg" variant="secondary" className="min-h-12" onClick={() => setConfirmCount(null)}>{c.cancel}</Button></div>
              </div>
            ) : <Button size="lg" className="min-h-14 w-full rounded-[14px] sm:ms-auto sm:w-auto sm:min-w-64 bg-hero text-hero-foreground hover:bg-hero/90" loading={update.isPending} disabled={!activityCode || !villasGiven} onClick={() => submit()}>{t.update.save}</Button>}
          </StickyActionBar>
        </Card>
      </WriteGate>
      {lastSave && <UndoLastSave savedAt={lastSave.at} undone={lastSave.undone} pending={undo.isPending} error={undo.error ? getLocalizedProjectError(undo.error, language) : null} onUndo={() => undo.mutate({ ...scope, batchId: lastSave.batchId })} />}
      {update.data && (
        <Card data-progress-result>
          <CardHeader><CardTitle>{c.result}</CardTitle></CardHeader>
          <CardBody className="flex flex-col gap-2 text-sm">
            <p className="font-semibold">{c.project}: <bdi dir="ltr">{update.data.projectProgressPercent === null ? "—" : formatPercent(update.data.projectProgressPercent, 2)}</bdi></p>
            <ul className="flex flex-wrap gap-2">{update.data.villas.map(item => <li key={item.villa} className="rounded-md border border-border px-2 py-1">{c.villa} <bdi dir="ltr">{item.villa}</bdi>: <bdi dir="ltr">{item.progressPercent === null ? "—" : formatPercent(item.progressPercent, 2)}</bdi></li>)}</ul>
          </CardBody>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>{saveCopy.title}</CardTitle></CardHeader>
        <CardBody className="space-y-3">
          <SourceNotice query={saves} isArabic={language === "ar"} title={saveCopy.title} />
          {saves.data?.length ? <>
            <p className="text-sm text-muted-foreground">{saveCopy.hint}</p>
            <ExportExcelButton fileName="progress-save-log" sheetName={saveCopy.title} title={saveCopy.title} rows={saves.data} columns={progressSaveColumns(saveCopy, language)} />
            {savesList}
          </> : saves.data ? <p className="text-sm text-muted-foreground">{saveCopy.empty}</p> : null}
        </CardBody>
      </Card>
      <Card>
        <CardHeader><CardTitle>{c.history}</CardTitle></CardHeader>
        <CardBody>
          <SourceNotice query={history} isArabic={language === "ar"} title={c.history} />
          {history.data && history.data.length === 0 ? <p className="text-sm text-muted-foreground">{c.noHistory}</p> : (
            <ul className="flex flex-col gap-2 text-sm" data-progress-history>{(history.data ?? []).map((row, index) => (
              <li key={index}><span className="font-medium">{c.villa} <bdi dir="ltr">{row.villaLabel ?? row.unitNumber}</bdi></span> · {row.activityName} · {row.from ? c.statuses[row.from] ?? row.from : "—"} {language === "en" ? "→" : "←"} {c.statuses[row.to] ?? row.to} · <bdi dir="ltr">{new Date(row.at).toISOString().slice(0, 10)}</bdi>{row.by ? <> · {c.by} {row.by}</> : null}</li>
            ))}</ul>
          )}
        </CardBody>
      </Card>
      </div>
      <ActionBarSpacer />
    </FieldShell>
  );
}
