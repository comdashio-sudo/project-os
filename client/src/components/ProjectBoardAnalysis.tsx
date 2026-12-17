import React from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCanPage } from "@/lib/permissions";
import { formatDate, formatNumber, formatPercent, pointsDeviation } from "@/components/ds/format";

/**
 * Owner's order 07-12 20:27/20:30 (the command-centre concept the owner drew): under the S-curve, the sections against their plan, the zone × section matrix,
 * when the project finishes at its current pace and how far behind its plan it is. Every figure comes from pmc.progressBoard (the completion report's
 * rule); where the project lacks what a figure needs, the card says what is missing — never a 0 or an invented value.
 */
type Section = { code: string; name: string; nameEn: string | null; actual: number | null; planned: number | null };
type ItemRow = { code: string; name: string; model: string; villas: number; actual: number; planned: number | null; plannedIn14Days: number | null; starting?: boolean };
type Breakdown = { sections: Section[]; rowKind: "zone" | "block"; rows: Array<{ key: string; villas: number; actual?: number | null; cells: Array<{ code: string; actual: number | null }> }>; hasItemPlan?: boolean; itemsBehind?: ItemRow[]; nextTwoWeeks?: ItemRow[] };
type Forecast = { pacePerMonth: number | null; forecastFinish: string | null; reason: "too-early" | "no-progress" | null; planFinish: string | null; daysLate: number | null; slipDays: number | null; neededPerMonth: number | null };
type Board = { kpi?: { actual: number; plannedToday: number | null; variance: number | null; spi: number | null }; breakdown?: Breakdown; forecast?: Forecast; units?: unknown[]; signals?: { qcDue: number | null; critical: number | null } };

const text = {
  ar: {
    sections: "الأقسام: فعلي مقابل مخطط", sectionsNoPlan: "لا خطة على مستوى البنود، فلا خط للمخطط في الأقسام: يحتاج كل بند خط أساس (برنامج مرتبط بالبنود).", plannedMark: "المخطط",
    matrix: "مصفوفة الإنجاز: المنطقة × القسم", matrixHint: (kind: "zone" | "block") => `كلما غمق اللون ارتفع الإنجاز. الصفوف ${kind === "zone" ? "المناطق" : "البلوكات (للمشروع منطقة واحدة)"}.`, zone: "المنطقة", block: "البلوك", villas: (n: number) => `${formatNumber(n)} فيلا`,
    forecast: "فرق الإنهاء المتوقع", days: "يومًا", forecastHow: "تاريخ الإنهاء إن استمرت وتيرة آخر ثلاثة أشهر، ناقص نهاية خطة P6.", tooEarly: "لا يكفي التاريخ للتوقع بعد: يحتاج ثلاثة أشهر كاملة من الإنجاز الفعلي.", noProgress: "لا تقدم في آخر ثلاثة أشهر، فلا تاريخ إنهاء بالوتيرة الحالية.",
    afterPlan: (d: number) => (d > 0 ? `بعد نهاية خطة P6 بـ ${formatNumber(d)} يومًا` : d < 0 ? `قبل نهاية خطة P6 بـ ${formatNumber(-d)} يومًا` : "في نهاية خطة P6"), planFinish: "نهاية خطة P6", noPlanFinish: "لا خطة P6 بنهاية مسجلة.",
    pace: "الوتيرة الحالية", needed: "المطلوب للحاق بالخطة", perMonth: "نقطة/شهر",
    delay: "التأخر الحالي", delayHow: "الأيام بين اليوم واليوم الذي بلغ فيه منحنى خطة P6 نسبة الإنجاز الفعلية الحالية.", delayDays: (d: number) => (d > 0 ? `${formatNumber(d)} يومًا` : "لا تأخر"), slip: (d: number) => (d > 0 ? `الفعلي اليوم هو ما كانت الخطة تبلغه قبل ${formatNumber(d)} يومًا` : "الفعلي عند الخطة أو أمامها"), noSlip: "لا خطة P6، فلا يُقاس التأخر.", spi: "مؤشر أداء الجدول (SPI)",
    lowest: "أقل الأقسام إنجازًا", behindPlan: "أكثر الأقسام تأخرًا عن خطتها", lowestNote: "تفسير التأخر بالبند يحتاج خطة لكل بند؛ المعروض أقل الأقسام إنجازًا.", openReport: "افتح تقرير الإنجاز",
    summary: "ملخص من أرقام اللوحة", source: "المصدر",
    sActual: (a: string, p: string, d: string) => `الإنجاز الفعلي ${a} مقابل مخطط ${p}، انحراف ${d} نقطة مئوية.`, sActualNoPlan: (a: string) => `الإنجاز الفعلي ${a}؛ لا خطة P6 للمقارنة.`,
    sSlip: (days: number) => `التأخر الحالي ${formatNumber(days)} يومًا عن خطة P6.`, sFinish: (days: number, finish: string) => `فرق الإنهاء المتوقع ${days > 0 ? "+" : ""}${formatNumber(days)} يومًا عن نهاية P6: بالوتيرة الحالية ينتهي في ${finish}.`, sOnPlan: "الفعلي عند خطة P6 أو أمامها.",
    sLowest: (kind: "zone" | "block", key: string, v: string, all: string) => `أقل ${kind === "zone" ? "منطقة" : "بلوك"} إنجازًا ${key}: ${v} مقابل ${all} للمشروع.`,
    sItem: (code: string, a: string, p: string) => `أكثر البنود تأخرًا ${code}: ${a} مقابل مخطط ${p}.`, sStalled: (n: number) => `${formatNumber(n)} وحدة متوقفة.`,
    items: "البنود: فعلي مقابل مخطط البرنامج التفصيلي", itemsNone: "كل البنود عند خطتها أو أمامها.", itemsMissing: "لا برنامج تفصيلي للبنود (خط أساس لكل بند)، فلا مقارنة على مستوى البند؛ المؤشرات الإجمالية أعلاه تقرأ خطة P6 للمشروع.",
    starting: "يبدأ", moves: (from: string, to: string) => `${from} ← ${to}`, twoWeeksNone: "لا بند تتحرك خطته في الأسبوعين القادمين.",
    twoWeeks: "الأسبوعان القادمان", twoWeeksMissing: "يحتاج جدولًا زمنيًا للأنشطة بتواريخ بدء.",
    na: "البيانات غير متاحة",
  },
  en: {
    sections: "Sections: actual against plan", sectionsNoPlan: "No item-level plan, so the sections have no plan line: each item needs a baseline (a programme linked to the items).", plannedMark: "Planned",
    matrix: "Progress matrix: zone × section", matrixHint: (kind: "zone" | "block") => `Darker means further along. Rows are the ${kind === "zone" ? "zones" : "blocks (the project has one zone)"}.`, zone: "Zone", block: "Block", villas: (n: number) => `${formatNumber(n)} villas`,
    forecast: "Expected finish difference", days: "days", forecastHow: "The finish date if the pace of the last three months goes on, minus the P6 finish.", tooEarly: "Too early to forecast: needs three whole months of actual progress.", noProgress: "No progress in the last three months, so no finish date at the current pace.",
    afterPlan: (d: number) => (d > 0 ? `${formatNumber(d)} days after the P6 finish` : d < 0 ? `${formatNumber(-d)} days before the P6 finish` : "On the P6 finish"), planFinish: "P6 finish", noPlanFinish: "No P6 plan with a finish.",
    pace: "Current pace", needed: "Needed to meet the plan", perMonth: "points/month",
    delay: "Current delay", delayHow: "The days between today and the day the P6 curve reached today's actual progress.", delayDays: (d: number) => (d > 0 ? `${formatNumber(d)} days` : "No delay"), slip: (d: number) => (d > 0 ? `Today's actual is where the plan was ${formatNumber(d)} days ago` : "Actual is on or ahead of the plan"), noSlip: "No P6 plan, so the delay is not measured.", spi: "Schedule performance (SPI)",
    lowest: "Least advanced sections", behindPlan: "Sections furthest behind their plan", lowestNote: "Explaining the delay per item needs a plan per item; shown are the least advanced sections.", openReport: "Open the completion report",
    summary: "Summary from the board's figures", source: "Source",
    sActual: (a: string, p: string, d: string) => `Actual ${a} against a plan of ${p}, a deviation of ${d} percentage points.`, sActualNoPlan: (a: string) => `Actual ${a}; no P6 plan to compare.`,
    sSlip: (days: number) => `Current delay: ${formatNumber(days)} days behind the P6 plan.`, sFinish: (days: number, finish: string) => `Expected finish difference: ${days > 0 ? "+" : ""}${formatNumber(days)} days against the P6 finish; at the current pace it finishes on ${finish}.`, sOnPlan: "Actual is on or ahead of the P6 plan.",
    sLowest: (kind: "zone" | "block", key: string, v: string, all: string) => `Least advanced ${kind} ${key}: ${v} against ${all} for the project.`,
    sItem: (code: string, a: string, p: string) => `Item furthest behind ${code}: ${a} against a plan of ${p}.`, sStalled: (n: number) => `${formatNumber(n)} stalled units.`,
    items: "Items: actual against the detailed programme", itemsNone: "Every item is on or ahead of its plan.", itemsMissing: "No detailed programme for the items (a baseline per item), so no item comparison; the totals above read the project's P6 plan.",
    starting: "Starts", moves: (from: string, to: string) => `${from} → ${to}`, twoWeeksNone: "No item's plan moves in the next two weeks.",
    twoWeeks: "The next two weeks", twoWeeksMissing: "An activity schedule with start dates is needed.",
    na: "Data not available",
  },
  ur: {
    sections: "حصے: اصل بمقابلہ منصوبہ", sectionsNoPlan: "آئٹم کی سطح پر منصوبہ نہیں، اس لیے حصوں میں منصوبے کی لکیر نہیں: ہر آئٹم کو بیس لائن چاہیے۔", plannedMark: "منصوبہ",
    matrix: "پیش رفت کا جدول: زون × حصہ", matrixHint: (kind: "zone" | "block") => `گہرا رنگ زیادہ پیش رفت۔ قطاریں ${kind === "zone" ? "زون" : "بلاک (پروجیکٹ کا ایک زون)"}۔`, zone: "زون", block: "بلاک", villas: (n: number) => `${formatNumber(n)} ولا`,
    forecast: "متوقع تکمیل کا فرق", days: "دن", forecastHow: "پچھلے تین مہینوں کی رفتار جاری رہے تو تکمیل کی تاریخ، منفی P6 کا اختتام۔", tooEarly: "پیش گوئی ابھی ممکن نہیں: اصل پیش رفت کے تین مکمل مہینے چاہییں۔", noProgress: "پچھلے تین مہینوں میں پیش رفت نہیں، اس لیے تکمیل کی تاریخ نہیں۔",
    afterPlan: (d: number) => (d > 0 ? `P6 کے اختتام سے ${formatNumber(d)} دن بعد` : d < 0 ? `P6 کے اختتام سے ${formatNumber(-d)} دن پہلے` : "P6 کے اختتام پر"), planFinish: "P6 کا اختتام", noPlanFinish: "اختتام والا P6 منصوبہ نہیں۔",
    pace: "موجودہ رفتار", needed: "منصوبے تک پہنچنے کے لیے", perMonth: "پوائنٹ/مہینہ",
    delay: "موجودہ تاخیر", delayHow: "آج اور اس دن کے درمیان دن جب P6 کا منحنی آج کی اصل پیش رفت تک پہنچا۔", delayDays: (d: number) => (d > 0 ? `${formatNumber(d)} دن` : "کوئی تاخیر نہیں"), slip: (d: number) => (d > 0 ? `آج کی اصل وہاں ہے جہاں منصوبہ ${formatNumber(d)} دن پہلے تھا` : "اصل منصوبے پر یا آگے"), noSlip: "P6 منصوبہ نہیں، اس لیے تاخیر نہیں ناپی جاتی۔", spi: "شیڈول کارکردگی (SPI)",
    lowest: "سب سے کم پیش رفت والے حصے", behindPlan: "منصوبے سے سب سے پیچھے حصے", lowestNote: "آئٹم کی سطح پر تاخیر کی وضاحت کے لیے ہر آئٹم کا منصوبہ چاہیے؛ یہاں سب سے کم پیش رفت والے حصے ہیں۔", openReport: "تکمیل کی رپورٹ کھولیں",
    summary: "بورڈ کے اعداد سے خلاصہ", source: "ماخذ",
    sActual: (a: string, p: string, d: string) => `اصل ${a} بمقابلہ منصوبہ ${p}، فرق ${d} پوائنٹ۔`, sActualNoPlan: (a: string) => `اصل ${a}؛ موازنے کے لیے P6 منصوبہ نہیں۔`,
    sSlip: (days: number) => `موجودہ تاخیر: P6 منصوبے سے ${formatNumber(days)} دن۔`, sFinish: (days: number, finish: string) => `متوقع تکمیل کا فرق: P6 کے اختتام سے ${days > 0 ? "+" : ""}${formatNumber(days)} دن؛ موجودہ رفتار سے تکمیل ${finish}۔`, sOnPlan: "اصل P6 منصوبے پر یا آگے۔",
    sLowest: (kind: "zone" | "block", key: string, v: string, all: string) => `سب سے کم پیش رفت والا ${kind === "zone" ? "زون" : "بلاک"} ${key}: ${v} بمقابلہ پروجیکٹ ${all}۔`,
    sItem: (code: string, a: string, p: string) => `منصوبے سے سب سے پیچھے آئٹم ${code}: ${a} بمقابلہ ${p}۔`, sStalled: (n: number) => `${formatNumber(n)} رکے ہوئے یونٹ۔`,
    items: "آئٹم: اصل بمقابلہ تفصیلی پروگرام", itemsNone: "ہر آئٹم اپنے منصوبے پر یا آگے ہے۔", itemsMissing: "آئٹم کا تفصیلی پروگرام نہیں، اس لیے آئٹم کی سطح پر موازنہ نہیں؛ اوپر کے مجموعی اشارے پروجیکٹ کا P6 منصوبہ پڑھتے ہیں۔",
    starting: "شروع", moves: (from: string, to: string) => `${from} ← ${to}`, twoWeeksNone: "اگلے دو ہفتوں میں کسی آئٹم کا منصوبہ نہیں بدلتا۔",
    twoWeeks: "اگلے دو ہفتے", twoWeeksMissing: "شروع کی تاریخوں والا سرگرمیوں کا شیڈول چاہیے۔",
    na: "ڈیٹا دستیاب نہیں",
  },
};

const card = "rounded-[var(--radius-card,var(--radius))] border border-border bg-card p-5 shadow-sm md:p-6";
// a cell's shade: the identity's indigo over the card, at most half strength so the dark figure on it always reads (≥ 4.5:1)
const shade = (value: number | null) => (value === null ? "var(--muted)" : `color-mix(in srgb, var(--primary) ${Math.round(6 + Math.max(0, Math.min(100, value)) * 0.46)}%, var(--card))`);

type ScheduleActivity = { id: string; code: string; name: string; status: string; plannedStartAt: Date | string | null; plannedFinishAt: Date | string | null };

/** Owner's order 09-12 17:32 (the approved concept): the board places these cards in three rows — «side» beside the map (forecast, summary), «sections» beside the
 *  S-curve, «rest» under them (matrix beside delay and the next two weeks, then the items). With no part, every card in one column as before. */
export type BoardAnalysisPart = "side" | "sections" | "rest";
export function ProjectBoardAnalysis({ tenantId, projectId, activities, part }: { tenantId: string; projectId: string; activities?: ScheduleActivity[]; part?: BoardAnalysisPart }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const canProgress = useCanPage("progress", projectId);
  const board = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { enabled: canProgress, retry: false });
  const canStalled = useCanPage("stalled", projectId);
  const stalled = trpc.pmc.stalledUnits.useQuery({ tenantId, projectId }, { enabled: canStalled && canProgress, retry: false });
  const data = board.data as Board | undefined;
  // the two weeks run from the board's data date (the last day the site moved a cell), today only when nothing was recorded
  const now = (data as { dataDate?: string | null } | undefined)?.dataDate ? new Date((data as { dataDate: string }).dataDate) : new Date();
  now.setHours(0, 0, 0, 0);
  const end = now.getTime() + 14 * 86_400_000;
  const upcoming = (activities ?? []).flatMap(activity => {
    if (activity.status === "completed") return [];
    const dates = [activity.status === "not_started" ? activity.plannedStartAt : null, activity.plannedFinishAt]
      .map(value => value ? new Date(value).getTime() : NaN)
      .filter(at => at >= now.getTime() && at < end);
    return dates.length ? [{ activity, at: Math.min(...dates) }] : [];
  }).sort((a, b) => a.at - b.at);
  const signalText = pickLanguage(language, {
    ar: { qcDue: "بند مكتمل بانتظار استلام الجودة", critical: "نشاطًا على المسار الحرج (فائض ≤ 0)", qcNone: "لا بند مكتمل في المشروع بعد.", criticalNone: "لا فائض محسوب في الجدول (يُستورد من P6)." },
    en: { qcDue: "complete items awaiting QC receipt", critical: "activities on the critical path (float ≤ 0)", qcNone: "No item is complete on the project yet.", criticalNone: "The schedule carries no computed float (it comes from P6)." },
    ur: { qcDue: "مکمل آئٹم QC وصولی کے منتظر", critical: "کریٹیکل پاتھ پر سرگرمیاں (فلوٹ ≤ 0)", qcNone: "پروجیکٹ پر ابھی کوئی آئٹم مکمل نہیں۔", criticalNone: "شیڈول میں حساب شدہ فلوٹ نہیں (P6 سے آتا ہے)۔" },
  });
  const scheduleCopy = pickLanguage(language, {
    ar: { count: (_n: number) => "نشاطًا في الجدول الزمني", due: "تبدأ أو تنتهي في الأسبوعين", empty: "لا أنشطة مجدولة للبدء أو الانتهاء خلال الأسبوعين القادمين.", open: "افتح الجدول الزمني الحي" },
    en: { count: (_n: number) => "schedule activities", due: "start or finish in the two weeks", empty: "No activities are scheduled to start or finish in the next two weeks.", open: "Open live schedule" },
    ur: { count: (_n: number) => "شیڈول کی سرگرمیاں", due: "دو ہفتوں میں شروع یا ختم", empty: "اگلے دو ہفتوں میں کسی سرگرمی کا آغاز یا اختتام طے نہیں۔", open: "لائیو شیڈول کھولیں" },
  });
  // a board that failed to answer is said once, by the figures strip above (ProjectBoardHero): these cards then draw nothing rather than zeros
  if (board.error || !canProgress || !data?.units?.length || !data.breakdown || !data.forecast) return null;
  const { breakdown, forecast } = data;
  const name = (s: Section) => (language === "en" && s.nameEn ? s.nameEn : s.name);
  const anyPlan = breakdown.sections.some(s => s.planned !== null);
  const reportHref = `/projects/${tenantId}/${projectId}/completion-report`;
  const ranked = anyPlan
    ? breakdown.sections.filter(s => s.planned !== null && s.actual !== null).sort((a, b) => (b.planned! - b.actual!) - (a.planned! - a.actual!)).slice(0, 3)
    : breakdown.sections.filter(s => s.actual !== null).sort((a, b) => a.actual! - b.actual!).slice(0, 3);
  // owner's order 07-12 22:54: a short summary from the board's own figures; each sentence that names a delay or a deviation links its source
  const base = `/projects/${tenantId}/${projectId}`;
  // each value isolated left-to-right (LRI … PDI) so a code like «PH1» or a signed figure keeps its place in the Arabic sentence
  const iso = (v: string) => `\u2066${v}\u2069`;
  const pct = (v: number) => iso(formatPercent(v, 1));
  const signed = (v: number) => `${v > 0 ? "+" : ""}${formatNumber(v, 1)}`;
  const kpi = data.kpi;
  const summary: Array<{ key: string; text: string; href?: string }> = [];
  if (kpi) summary.push(kpi.plannedToday === null || kpi.variance === null
    ? { key: "actual", text: t.sActualNoPlan(pct(kpi.actual)), href: reportHref }
    : { key: "actual", text: t.sActual(pct(kpi.actual), pct(kpi.plannedToday), iso(signed(pointsDeviation(kpi.actual, kpi.plannedToday)!))), href: reportHref });
  // owner's order 09-12 18:59 (4): the delay today and the expected finish difference are two figures, said apart
  if (forecast.slipDays !== null) summary.push(forecast.slipDays > 0
    ? { key: "slip", text: t.sSlip(forecast.slipDays), href: `${base}/planning#planning-curve` }
    : { key: "slip", text: t.sOnPlan });
  if (forecast.forecastFinish && forecast.daysLate !== null) summary.push({ key: "finish", text: t.sFinish(forecast.daysLate, formatDate(forecast.forecastFinish, language)), href: `${base}/planning#planning-curve` });
  const lowest = breakdown.rows.filter(r => typeof r.actual === "number").sort((a, b) => a.actual! - b.actual!)[0];
  if (lowest && kpi && breakdown.rows.length > 1) summary.push({ key: "lowest", text: t.sLowest(breakdown.rowKind, iso(lowest.key), pct(lowest.actual!), pct(kpi.actual)), href: breakdown.rowKind === "block" ? `${reportHref}?block=${encodeURIComponent(lowest.key)}` : reportHref });
  const worstItem = breakdown.itemsBehind?.[0];
  if (worstItem && worstItem.planned !== null) summary.push({ key: "item", text: t.sItem(iso(worstItem.code), pct(worstItem.actual), pct(worstItem.planned)), href: reportHref });
  const stalledCounts = stalled.error ? null : (stalled.data as { counts?: { stalled: number; long: number } } | undefined)?.counts;
  if (stalledCounts && stalledCounts.stalled + stalledCounts.long > 0) summary.push({ key: "stalled", text: t.sStalled(stalledCounts.stalled + stalledCounts.long), href: `${base}/stalled` });
  const summaryCard = <>
      {summary.length ? <section className={card} aria-label={t.summary} data-board-summary>
        <h2 className="text-base font-semibold"><span className="me-2 inline-block h-2.5 w-2.5 rounded-full bg-sidebar-mark align-middle" aria-hidden="true" />{t.summary}</h2>
        <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed">
          {summary.map(line => <li key={line.key} data-summary-line={line.key}>{line.text}{line.href ? <> <Link href={line.href} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline sm:min-h-0" data-summary-source>{t.source}</Link></> : null}</li>)}
        </ul>
      </section> : null}
  </>;
  const sectionsCard = <>
        <section className={card} aria-label={t.sections} data-board-sections>
          <h2 className="mb-4 text-base font-semibold">{t.sections}</h2>
          <ul className="flex flex-col gap-3">
            {breakdown.sections.map(section => {
              const behind = section.planned !== null && section.actual !== null && section.planned - section.actual > 15;
              return (
                <li key={section.code} data-section={section.code}>
                  <div className="flex items-baseline justify-between gap-3 text-sm"><bdi className="min-w-0 truncate">{name(section)}</bdi>
                    <span className="shrink-0 tabular-nums text-muted-foreground" dir="ltr">{section.actual === null ? t.na : formatPercent(section.actual, 1)}{section.planned === null ? "" : ` / ${formatPercent(section.planned, 1)}`}</span></div>
                  <div className="relative mt-1.5 h-2.5 rounded-full bg-muted" role="img" aria-label={`${name(section)} ${section.actual === null ? t.na : formatPercent(section.actual, 1)}${section.planned === null ? "" : ` · ${t.plannedMark} ${formatPercent(section.planned, 1)}`}`}>
                    <div className={`absolute inset-y-0 start-0 rounded-full ${behind ? "bg-warning" : "bg-primary"}`} style={{ width: `${Math.max(0, Math.min(100, section.actual ?? 0))}%` }} />
                    {section.planned !== null ? <div aria-hidden="true" className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ insetInlineStart: `${Math.max(0, Math.min(100, section.planned))}%` }} data-section-plan /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {anyPlan ? null : <p className="mt-4 text-xs text-muted-foreground" data-sections-no-plan>{t.sectionsNoPlan}</p>}
        </section>

  </>;
  const forecastCard = <>
          <section className={card} aria-label={t.forecast} data-board-forecast>
            <h2 className="text-sm font-medium text-muted-foreground">{t.forecast}</h2>
            {forecast.forecastFinish ? <>
              {forecast.daysLate !== null ? <>
                <p className={`mt-1 text-2xl font-bold tabular-nums ${forecast.daysLate > 0 ? "text-warning" : "text-success"}`} data-forecast-days><bdi dir="ltr">{`${forecast.daysLate > 0 ? "+" : forecast.daysLate < 0 ? "−" : ""}${formatNumber(Math.abs(forecast.daysLate))}`}</bdi> {t.days}</p>
                <p className="text-sm font-semibold" data-forecast-late>{t.afterPlan(forecast.daysLate)}</p>
              </> : null}
              <p className="mt-1 text-base font-semibold" data-forecast-finish><bdi>{formatDate(forecast.forecastFinish, language)}</bdi></p>
            </> : <p className="mt-2 text-sm" data-forecast-missing>{forecast.reason === "no-progress" ? t.noProgress : t.tooEarly}</p>}
            <p className="mt-2 text-xs text-muted-foreground" data-forecast-how>{t.forecastHow}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">{t.planFinish}</dt><dd className="font-semibold">{forecast.planFinish ? <bdi>{formatDate(forecast.planFinish, language)}</bdi> : <span className="text-muted-foreground">{t.na}</span>}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t.pace}</dt><dd className="font-semibold tabular-nums">{forecast.pacePerMonth === null ? <span className="text-muted-foreground">{t.na}</span> : <><bdi dir="ltr">{formatNumber(forecast.pacePerMonth, 2)}</bdi> {t.perMonth}</>}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-muted-foreground">{t.needed}</dt><dd className="font-semibold tabular-nums" data-forecast-needed>{forecast.neededPerMonth === null ? <span className="text-muted-foreground">{t.na}</span> : <><bdi dir="ltr">{formatNumber(forecast.neededPerMonth, 2)}</bdi> {t.perMonth}</>}</dd></div>
            </dl>
          </section>
  </>;
  const delayCard = <>
          <section className={card} aria-label={t.delay} data-board-delay>
            <h2 className="text-sm font-medium text-muted-foreground">{t.delay}</h2>
            {forecast.slipDays === null ? <p className="mt-1 text-base font-semibold" data-delay-slip>{t.noSlip}</p> : <>
              <p className={`mt-1 text-2xl font-bold ${forecast.slipDays > 0 ? "text-warning" : ""}`} data-delay-days>{t.delayDays(forecast.slipDays)}</p>
              <p className="mt-1 text-sm" data-delay-slip>{t.slip(forecast.slipDays)}</p>
            </>}
            <p className="mt-2 text-xs text-muted-foreground" data-delay-how>{t.delayHow}</p>
            <p className="mt-2 text-sm">{t.spi}: <bdi dir="ltr" className={`font-bold tabular-nums ${data.kpi?.spi !== null && data.kpi?.spi !== undefined && data.kpi.spi < 1 ? "text-warning" : ""}`}>{data.kpi?.spi === null || data.kpi?.spi === undefined ? t.na : formatNumber(data.kpi.spi, 2)}</bdi></p>
            <h3 className="mt-4 text-sm font-semibold">{anyPlan ? t.behindPlan : t.lowest}</h3>
            <ul className="mt-2 flex flex-col divide-y divide-border text-sm" data-delay-sections>
              {ranked.map(s => <li key={s.code} className="flex items-baseline justify-between gap-3 py-2"><bdi className="min-w-0 truncate">{name(s)}</bdi><span className="shrink-0 tabular-nums" dir="ltr">{formatPercent(s.actual!, 1)}{s.planned === null ? "" : ` / ${formatPercent(s.planned, 1)}`}</span></li>)}
            </ul>
            {anyPlan ? null : <p className="mt-2 text-xs text-muted-foreground">{t.lowestNote}</p>}
            <Link href={reportHref} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">{t.openReport}</Link>
          </section>
  </>;
  const itemsCard = <>
      <section className={card} aria-label={t.items} data-board-items>
        <h2 className="text-base font-semibold">{t.items}</h2>
        {!breakdown.hasItemPlan ? <p className="mt-2 text-sm text-muted-foreground" data-items-missing>{t.itemsMissing}</p>
          : !breakdown.itemsBehind?.length ? <p className="mt-2 text-sm" data-items-none>{t.itemsNone}</p>
          : <ul className="mt-3 grid gap-x-6 gap-y-3 md:grid-cols-2" data-items-behind>{breakdown.itemsBehind.map(item => <li key={`${item.code}:${item.model}`} data-item={item.code}>
              <div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate"><bdi className="font-semibold">{item.code}</bdi> <bdi className="text-muted-foreground">{item.name}</bdi></span><span className="shrink-0 tabular-nums" dir="ltr">{pct(item.actual)} / {pct(item.planned!)}</span></div>
              <div className="relative mt-1.5 h-2.5 rounded-full bg-muted" aria-hidden="true"><div className="absolute inset-y-0 start-0 rounded-full bg-warning" style={{ width: `${Math.max(0, Math.min(100, item.actual))}%` }} /><div className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ insetInlineStart: `${Math.max(0, Math.min(100, item.planned!))}%` }} /></div>
            </li>)}</ul>}
      </section>

  </>;
  const matrixCard = <>
        <section className={card} aria-label={t.matrix} data-board-matrix>
          <h2 className="text-base font-semibold">{t.matrix}</h2>
          <p className="mb-3 mt-1 text-xs text-muted-foreground">{t.matrixHint(breakdown.rowKind)}</p>
          <div className="overflow-x-auto" data-matrix-scroller>
            <table className="w-full min-w-[36rem] border-separate border-spacing-1 text-xs">
              <thead><tr><th scope="col" className="w-24 text-start font-medium text-muted-foreground">{breakdown.rowKind === "zone" ? t.zone : t.block}</th>
                {breakdown.sections.map(s => <th key={s.code} scope="col" className="px-1 text-center font-medium text-muted-foreground"><bdi title={name(s)}>{s.code}</bdi></th>)}</tr></thead>
              <tbody>
                {breakdown.rows.map(row => <tr key={row.key} data-matrix-row={row.key}>
                  <th scope="row" className="text-start font-semibold"><bdi>{row.key}</bdi><span className="block text-[11px] font-normal text-muted-foreground">{t.villas(row.villas)}</span></th>
                  {row.cells.map(cell => <td key={cell.code} className="h-8 rounded-md text-center font-semibold tabular-nums text-foreground" style={{ background: shade(cell.actual) }} data-matrix-cell={cell.code}>{cell.actual === null ? "—" : formatNumber(cell.actual, 0)}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground" aria-hidden="true">{breakdown.sections.map(s => <li key={s.code}><bdi>{s.code}</bdi>: <bdi>{name(s)}</bdi></li>)}</ul>
        </section>
  </>;
  const twoWeeksCard = <>
        <section className={card} aria-label={t.twoWeeks} data-board-two-weeks>
          <h2 className="text-base font-semibold">{t.twoWeeks}</h2>
          {/* owner's order 09-12 18:59 (4): QC due and the critical path, each opening its source; «not available» (never 0) where the project has no such data */}
          <div className="mt-3 grid grid-cols-2 gap-3" data-board-signals>
            {([["qcDue", signalText.qcDue, `/m/${tenantId}/${projectId}/qc`, signalText.qcNone], ["critical", signalText.critical, `/projects/${tenantId}/${projectId}/schedule`, signalText.criticalNone]] as const).map(([key, label, href, none]) => {
              const value = data.signals?.[key] ?? null;
              return <div key={key} className="rounded-[var(--radius)] bg-muted p-3" data-board-signal={key}>
                {value === null ? <p className="text-sm font-semibold text-muted-foreground" data-signal-none>{t.na}</p> : <p className={`text-2xl font-bold tabular-nums ${key === "critical" && value > 0 ? "text-warning" : ""}`}><bdi dir="ltr">{formatNumber(value)}</bdi></p>}
                <p className="text-xs text-muted-foreground">{label}</p>
                {value === null ? <p className="mt-1 text-[11px] text-muted-foreground">{none}</p> : <Link href={href} className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:underline sm:min-h-0" data-signal-source>{t.source}</Link>}
              </div>;
            })}
          </div>
          {activities?.length ? <>
            <div className="mt-3 flex gap-3">
              <div className="flex-1 rounded-[var(--radius)] bg-muted p-3"><p className="text-2xl font-bold tabular-nums" data-two-weeks-count><bdi dir="ltr">{formatNumber(upcoming.length)}</bdi></p><p className="text-xs text-muted-foreground">{scheduleCopy.due}</p></div>
              <div className="flex-1 rounded-[var(--radius)] bg-muted p-3" data-board-schedule-count><p className="text-2xl font-bold tabular-nums"><bdi dir="ltr">{formatNumber(activities.length)}</bdi></p><p className="text-xs text-muted-foreground">{scheduleCopy.count(activities.length)}</p></div>
            </div>
            {upcoming.length ? <ul className="mt-2 space-y-1 text-sm">
              {upcoming.slice(0, 5).map(({ activity, at }) => <li key={activity.id}><bdi>{activity.code} · {activity.name}</bdi> · {formatDate(new Date(at), language)}</li>)}
            </ul> : <p className="mt-2 text-sm text-muted-foreground">{scheduleCopy.empty}</p>}
            <Link href={`/projects/${tenantId}/${projectId}/schedule`} className="mt-2 inline-block text-sm text-primary hover:underline">{scheduleCopy.open}</Link>
          </> : !breakdown.hasItemPlan ? <p className="mt-2 text-sm text-muted-foreground" data-two-weeks-missing>{t.twoWeeksMissing}</p>
            : !breakdown.nextTwoWeeks?.length ? <p className="mt-2 text-sm text-muted-foreground" data-two-weeks-none>{t.twoWeeksNone}</p>
            : <ul className="mt-2 flex flex-col divide-y divide-border text-sm" data-two-weeks-items>{breakdown.nextTwoWeeks.map(item => <li key={`${item.code}:${item.model}`} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0"><bdi className="font-semibold">{item.code}</bdi> <bdi className="text-muted-foreground">{item.model}</bdi>{item.starting ? <span className="ms-2 rounded-full bg-sidebar-mark px-2 py-0.5 text-[11px] font-semibold text-foreground">{t.starting}</span> : null}</span>
                <span className="shrink-0 tabular-nums" dir="ltr">{t.moves(pct(item.planned!), pct(item.plannedIn14Days!))}</span></li>)}</ul>}
        </section>
  </>;
  if (part === "side") return <div className="flex h-full flex-col gap-4 [&>*]:min-w-0" data-board-analysis="side">{forecastCard}{summaryCard}</div>;
  if (part === "sections") return <div className="flex h-full flex-col [&>*]:min-w-0 [&>section]:flex-1" data-board-analysis="sections">{sectionsCard}</div>;
  if (part === "rest") return (
    <div className="flex flex-col gap-4" data-board-analysis="rest">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] [&>*]:min-w-0">
        {matrixCard}
        <div className="flex flex-col gap-4 [&>*]:min-w-0">{delayCard}{twoWeeksCard}</div>
      </div>
      {itemsCard}
    </div>
  );
  return (
    <div className="flex flex-col gap-4" data-board-analysis>
      {summaryCard}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
        {sectionsCard}
        <div className="flex flex-col gap-4 [&>*]:min-w-0">{forecastCard}{delayCard}</div>
      </div>
      {itemsCard}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] [&>*]:min-w-0">
        {matrixCard}
        {twoWeeksCard}
      </div>
    </div>
  );
}
