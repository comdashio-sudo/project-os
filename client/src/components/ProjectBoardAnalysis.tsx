import React from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCanPage } from "@/lib/permissions";
import { formatDate, formatNumber, formatPercent } from "@/components/ds/format";

/**
 * Owner's order 07-12 20:27/20:30 (the command-centre concept the owner drew): under the S-curve, the sections against their plan, the zone × section matrix,
 * when the project finishes at its current pace and how far behind its plan it is. Every figure comes from pmc.progressBoard (the completion report's
 * rule); where the project lacks what a figure needs, the card says what is missing — never a 0 or an invented value.
 */
type Section = { code: string; name: string; nameEn: string | null; actual: number | null; planned: number | null };
type Breakdown = { sections: Section[]; rowKind: "zone" | "block"; rows: Array<{ key: string; villas: number; cells: Array<{ code: string; actual: number | null }> }> };
type Forecast = { pacePerMonth: number | null; forecastFinish: string | null; reason: "too-early" | "no-progress" | null; planFinish: string | null; daysLate: number | null; slipDays: number | null; neededPerMonth: number | null };
type Board = { kpi?: { actual: number; spi: number | null }; breakdown?: Breakdown; forecast?: Forecast; units?: unknown[] };

const text = {
  ar: {
    sections: "الأقسام: فعلي مقابل مخطط", sectionsNoPlan: "لا خطة على مستوى البنود، فلا خط للمخطط في الأقسام: يحتاج كل بند خط أساس (برنامج مرتبط بالبنود).", plannedMark: "المخطط",
    matrix: "مصفوفة الإنجاز: المنطقة × القسم", matrixHint: (kind: "zone" | "block") => `كلما غمق اللون ارتفع الإنجاز. الصفوف ${kind === "zone" ? "المناطق" : "البلوكات (للمشروع منطقة واحدة)"}.`, zone: "المنطقة", block: "البلوك", villas: (n: number) => `${formatNumber(n)} فيلا`,
    forecast: "توقع الإنهاء بالوتيرة الحالية", tooEarly: "لا يكفي التاريخ للتوقع بعد: يحتاج ثلاثة أشهر كاملة من الإنجاز الفعلي.", noProgress: "لا تقدم في آخر ثلاثة أشهر، فلا تاريخ إنهاء بالوتيرة الحالية.",
    afterPlan: (d: number) => (d > 0 ? `بعد نهاية خطة P6 بـ ${formatNumber(d)} يومًا` : d < 0 ? `قبل نهاية خطة P6 بـ ${formatNumber(-d)} يومًا` : "في نهاية خطة P6"), planFinish: "نهاية خطة P6", noPlanFinish: "لا خطة P6 بنهاية مسجلة.",
    pace: "الوتيرة الحالية", needed: "المطلوب للحاق بالخطة", perMonth: "نقطة/شهر",
    delay: "التأخر عن الخطة", slip: (d: number) => (d > 0 ? `الفعلي اليوم هو ما كانت الخطة تبلغه قبل ${formatNumber(d)} يومًا` : "الفعلي عند الخطة أو أمامها"), noSlip: "لا خطة P6، فلا يُقاس التأخر.", spi: "مؤشر أداء الجدول (SPI)",
    lowest: "أقل الأقسام إنجازًا", behindPlan: "أكثر الأقسام تأخرًا عن خطتها", lowestNote: "تفسير التأخر بالبند يحتاج خطة لكل بند؛ المعروض أقل الأقسام إنجازًا.", openReport: "افتح تقرير الإنجاز",
    twoWeeks: "الأسبوعان القادمان", twoWeeksMissing: "يحتاج جدولًا زمنيًا للأنشطة بتواريخ بدء.",
    na: "البيانات غير متاحة",
  },
  en: {
    sections: "Sections: actual against plan", sectionsNoPlan: "No item-level plan, so the sections have no plan line: each item needs a baseline (a programme linked to the items).", plannedMark: "Planned",
    matrix: "Progress matrix: zone × section", matrixHint: (kind: "zone" | "block") => `Darker means further along. Rows are the ${kind === "zone" ? "zones" : "blocks (the project has one zone)"}.`, zone: "Zone", block: "Block", villas: (n: number) => `${formatNumber(n)} villas`,
    forecast: "Finish at the current pace", tooEarly: "Too early to forecast: needs three whole months of actual progress.", noProgress: "No progress in the last three months, so no finish date at the current pace.",
    afterPlan: (d: number) => (d > 0 ? `${formatNumber(d)} days after the P6 finish` : d < 0 ? `${formatNumber(-d)} days before the P6 finish` : "On the P6 finish"), planFinish: "P6 finish", noPlanFinish: "No P6 plan with a finish.",
    pace: "Current pace", needed: "Needed to meet the plan", perMonth: "points/month",
    delay: "Behind the plan", slip: (d: number) => (d > 0 ? `Today's actual is where the plan was ${formatNumber(d)} days ago` : "Actual is on or ahead of the plan"), noSlip: "No P6 plan, so the delay is not measured.", spi: "Schedule performance (SPI)",
    lowest: "Least advanced sections", behindPlan: "Sections furthest behind their plan", lowestNote: "Explaining the delay per item needs a plan per item; shown are the least advanced sections.", openReport: "Open the completion report",
    twoWeeks: "The next two weeks", twoWeeksMissing: "An activity schedule with start dates is needed.",
    na: "Data not available",
  },
  ur: {
    sections: "حصے: اصل بمقابلہ منصوبہ", sectionsNoPlan: "آئٹم کی سطح پر منصوبہ نہیں، اس لیے حصوں میں منصوبے کی لکیر نہیں: ہر آئٹم کو بیس لائن چاہیے۔", plannedMark: "منصوبہ",
    matrix: "پیش رفت کا جدول: زون × حصہ", matrixHint: (kind: "zone" | "block") => `گہرا رنگ زیادہ پیش رفت۔ قطاریں ${kind === "zone" ? "زون" : "بلاک (پروجیکٹ کا ایک زون)"}۔`, zone: "زون", block: "بلاک", villas: (n: number) => `${formatNumber(n)} ولا`,
    forecast: "موجودہ رفتار سے تکمیل", tooEarly: "پیش گوئی ابھی ممکن نہیں: اصل پیش رفت کے تین مکمل مہینے چاہییں۔", noProgress: "پچھلے تین مہینوں میں پیش رفت نہیں، اس لیے تکمیل کی تاریخ نہیں۔",
    afterPlan: (d: number) => (d > 0 ? `P6 کے اختتام سے ${formatNumber(d)} دن بعد` : d < 0 ? `P6 کے اختتام سے ${formatNumber(-d)} دن پہلے` : "P6 کے اختتام پر"), planFinish: "P6 کا اختتام", noPlanFinish: "اختتام والا P6 منصوبہ نہیں۔",
    pace: "موجودہ رفتار", needed: "منصوبے تک پہنچنے کے لیے", perMonth: "پوائنٹ/مہینہ",
    delay: "منصوبے سے تاخیر", slip: (d: number) => (d > 0 ? `آج کی اصل وہاں ہے جہاں منصوبہ ${formatNumber(d)} دن پہلے تھا` : "اصل منصوبے پر یا آگے"), noSlip: "P6 منصوبہ نہیں، اس لیے تاخیر نہیں ناپی جاتی۔", spi: "شیڈول کارکردگی (SPI)",
    lowest: "سب سے کم پیش رفت والے حصے", behindPlan: "منصوبے سے سب سے پیچھے حصے", lowestNote: "آئٹم کی سطح پر تاخیر کی وضاحت کے لیے ہر آئٹم کا منصوبہ چاہیے؛ یہاں سب سے کم پیش رفت والے حصے ہیں۔", openReport: "تکمیل کی رپورٹ کھولیں",
    twoWeeks: "اگلے دو ہفتے", twoWeeksMissing: "شروع کی تاریخوں والا سرگرمیوں کا شیڈول چاہیے۔",
    na: "ڈیٹا دستیاب نہیں",
  },
};

const card = "rounded-[var(--radius-card,var(--radius))] border border-border bg-card p-5 shadow-sm md:p-6";
// a cell's shade: the identity's indigo over the card, at most half strength so the dark figure on it always reads (≥ 4.5:1)
const shade = (value: number | null) => (value === null ? "var(--muted)" : `color-mix(in srgb, var(--primary) ${Math.round(6 + Math.max(0, Math.min(100, value)) * 0.46)}%, var(--card))`);

type ScheduleActivity = { id: string; code: string; name: string; status: string; plannedStartAt: Date | string | null; plannedFinishAt: Date | string | null };

export function ProjectBoardAnalysis({ tenantId, projectId, activities }: { tenantId: string; projectId: string; activities?: ScheduleActivity[] }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const canProgress = useCanPage("progress", projectId);
  const board = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { enabled: canProgress, retry: false });
  const data = board.data as Board | undefined;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const end = now.getTime() + 14 * 86_400_000;
  const upcoming = (activities ?? []).flatMap(activity => {
    if (activity.status === "completed") return [];
    const dates = [activity.status === "not_started" ? activity.plannedStartAt : null, activity.plannedFinishAt]
      .map(value => value ? new Date(value).getTime() : NaN)
      .filter(at => at >= now.getTime() && at < end);
    return dates.length ? [{ activity, at: Math.min(...dates) }] : [];
  }).sort((a, b) => a.at - b.at);
  const scheduleCopy = pickLanguage(language, {
    ar: { count: (n: number) => `أنشطة الجدول الزمني: ${formatNumber(n)}`, empty: "لا أنشطة مجدولة للبدء أو الانتهاء خلال الأسبوعين القادمين.", open: "افتح الجدول الزمني الحي" },
    en: { count: (n: number) => `Schedule activities: ${formatNumber(n)}`, empty: "No activities are scheduled to start or finish in the next two weeks.", open: "Open live schedule" },
    ur: { count: (n: number) => `شیڈول کی سرگرمیاں: ${formatNumber(n)}`, empty: "اگلے دو ہفتوں میں کسی سرگرمی کا آغاز یا اختتام طے نہیں۔", open: "لائیو شیڈول کھولیں" },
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
  return (
    <div className="flex flex-col gap-4" data-board-analysis>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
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

        <div className="flex flex-col gap-4 [&>*]:min-w-0">
          <section className={card} aria-label={t.forecast} data-board-forecast>
            <h2 className="text-sm font-medium text-muted-foreground">{t.forecast}</h2>
            {forecast.forecastFinish ? <>
              <p className="mt-1 text-2xl font-bold" data-forecast-finish><bdi>{formatDate(forecast.forecastFinish, language)}</bdi></p>
              {forecast.daysLate !== null ? <p className={`mt-1 text-sm font-semibold ${forecast.daysLate > 0 ? "text-warning" : "text-success"}`} data-forecast-late>{t.afterPlan(forecast.daysLate)}</p> : null}
            </> : <p className="mt-2 text-sm" data-forecast-missing>{forecast.reason === "no-progress" ? t.noProgress : t.tooEarly}</p>}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">{t.planFinish}</dt><dd className="font-semibold">{forecast.planFinish ? <bdi>{formatDate(forecast.planFinish, language)}</bdi> : <span className="text-muted-foreground">{t.na}</span>}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t.pace}</dt><dd className="font-semibold tabular-nums">{forecast.pacePerMonth === null ? <span className="text-muted-foreground">{t.na}</span> : <><bdi dir="ltr">{formatNumber(forecast.pacePerMonth, 2)}</bdi> {t.perMonth}</>}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-muted-foreground">{t.needed}</dt><dd className="font-semibold tabular-nums" data-forecast-needed>{forecast.neededPerMonth === null ? <span className="text-muted-foreground">{t.na}</span> : <><bdi dir="ltr">{formatNumber(forecast.neededPerMonth, 2)}</bdi> {t.perMonth}</>}</dd></div>
            </dl>
          </section>
          <section className={card} aria-label={t.delay} data-board-delay>
            <h2 className="text-sm font-medium text-muted-foreground">{t.delay}</h2>
            <p className={`mt-1 text-base font-semibold ${forecast.slipDays !== null && forecast.slipDays > 0 ? "text-warning" : ""}`} data-delay-slip>{forecast.slipDays === null ? t.noSlip : t.slip(forecast.slipDays)}</p>
            <p className="mt-2 text-sm">{t.spi}: <bdi dir="ltr" className={`font-bold tabular-nums ${data.kpi?.spi !== null && data.kpi?.spi !== undefined && data.kpi.spi < 1 ? "text-warning" : ""}`}>{data.kpi?.spi === null || data.kpi?.spi === undefined ? t.na : formatNumber(data.kpi.spi, 2)}</bdi></p>
            <h3 className="mt-4 text-sm font-semibold">{anyPlan ? t.behindPlan : t.lowest}</h3>
            <ul className="mt-2 flex flex-col divide-y divide-border text-sm" data-delay-sections>
              {ranked.map(s => <li key={s.code} className="flex items-baseline justify-between gap-3 py-2"><bdi className="min-w-0 truncate">{name(s)}</bdi><span className="shrink-0 tabular-nums" dir="ltr">{formatPercent(s.actual!, 1)}{s.planned === null ? "" : ` / ${formatPercent(s.planned, 1)}`}</span></li>)}
            </ul>
            {anyPlan ? null : <p className="mt-2 text-xs text-muted-foreground">{t.lowestNote}</p>}
            <Link href={reportHref} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">{t.openReport}</Link>
          </section>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] [&>*]:min-w-0">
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
        <section className={card} aria-label={t.twoWeeks} data-board-two-weeks>
          <h2 className="text-base font-semibold">{t.twoWeeks}</h2>
          {activities?.length ? <>
            <p className="mt-2 text-sm" data-board-schedule-count>{scheduleCopy.count(activities.length)}</p>
            {upcoming.length ? <ul className="mt-2 space-y-1 text-sm">
              {upcoming.slice(0, 5).map(({ activity, at }) => <li key={activity.id}><bdi>{activity.code} · {activity.name}</bdi> · {formatDate(new Date(at), language)}</li>)}
            </ul> : <p className="mt-2 text-sm text-muted-foreground">{scheduleCopy.empty}</p>}
            <Link href={`/projects/${tenantId}/${projectId}/schedule`} className="mt-2 inline-block text-sm text-primary hover:underline">{scheduleCopy.open}</Link>
          </> : <p className="mt-2 text-sm text-muted-foreground" data-two-weeks-missing>{t.twoWeeksMissing}</p>}
        </section>
      </div>
    </div>
  );
}
