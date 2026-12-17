import React from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCan, useCanPage } from "@/lib/permissions";
import { formatDate, formatNumber, formatPercent, formatWeekday, pointsDeviation } from "@/components/ds/format";

type Point = { month: string; planned: number | null; actual: number | null };

const text = {
  ar: { points: "نقطة مئوية", update: "تحديث الإنجاز", report: "تقرير الإنجاز", forecastLine: "متوقع بالوتيرة الحالية", today: "اليوم", programmeDay: (n: number) => `اليوم ${formatNumber(n)} من البرنامج`, title: "الإنجاز الموزون", actual: "الفعلي", planned: "المخطط (P6)", deviation: "الانحراف", ahead: "متقدم", behind: "متأخر", onPlan: "على الخطة", noPlan: "منحنى الإنجاز المخطط غير متاح. يحتاج منحنى شهريًا معتمدًا أو خطة مرتبطة بأوزان البنود.", noData: "لا قيم بعد: يظهر الإنجاز من اليوميات المعتمدة وأوزان الأنشطة.", curve: "منحنى الإنجاز: الفعلي مقابل المخطط", loading: "جارٍ تحميل الإنجاز…", failed: "تعذّر تحميل الإنجاز الآن.", dataDate: "تاريخ البيانات", open: "افتح التقرير الشهري لهذا الشهر" },
  en: { points: "pp", update: "Update progress", report: "Completion report", forecastLine: "Forecast at the current pace", today: "Today", programmeDay: (n: number) => `Day ${formatNumber(n)} of the programme`, title: "Weighted progress", actual: "Actual", planned: "Planned (P6)", deviation: "Deviation", ahead: "Ahead", behind: "Behind", onPlan: "On plan", noPlan: "The planned progress curve needs an approved monthly curve or a baseline linked to item weights.", noData: "No figures yet: progress comes from approved daily reports and activity weights.", curve: "Progress curve: actual against planned", loading: "Loading progress…", failed: "Progress could not be loaded right now.", dataDate: "Data date", open: "Open the monthly report of this month" },
  ur: { points: "فیصدی پوائنٹ", update: "پیش رفت اپ ڈیٹ کریں", report: "تکمیل کی رپورٹ", forecastLine: "موجودہ رفتار سے متوقع", today: "آج", programmeDay: (n: number) => `پروگرام کا دن ${formatNumber(n)}`, title: "وزنی پیش رفت", actual: "اصل", planned: "منصوبہ (P6)", deviation: "فرق", ahead: "آگے", behind: "پیچھے", onPlan: "منصوبے پر", noPlan: "منصوبہ بند پیش رفت کے لیے منظور شدہ ماہانہ منحنی یا آئٹم وزن سے منسلک بنیادی منصوبہ درکار ہے۔", noData: "ابھی اعداد نہیں: پیش رفت منظور شدہ روزانہ رپورٹوں اور سرگرمیوں کے وزن سے آتی ہے۔", curve: "پیش رفت کا منحنی: اصل بمقابلہ منصوبہ", loading: "پیش رفت لوڈ ہو رہی ہے…", failed: "پیش رفت ابھی لوڈ نہیں ہو سکی۔", dataDate: "ڈیٹا کی تاریخ", open: "اس مہینے کی ماہانہ رپورٹ کھولیں" },
};

/** Q-19 (D): what a figure with no approved plan or no actual says — never 0 or a bare dash. */
export const NOT_AVAILABLE = { ar: "البيانات غير متاحة", en: "Data not available", ur: "ڈیٹا دستیاب نہیں" } as const;

/** The monthly report the board's progress figures explain, on the month of the data date; the month stays in the address so going back keeps it. */
export const monthlyReportHref = (tenantId: string, projectId: string, month: string) => `/projects/${tenantId}/${projectId}/monthly-report?month=${month}#month-curve`;

/** The latest progress the board may show: none when the report says there is no counted daily report yet (dataDate null) — never a 0. */
export function boardProgress(data: { dataDate?: string | null; sCurve?: { points: Point[] } } | undefined): { actual: number; planned: number | null } | null {
  if (!data?.sCurve || data.dataDate === null) return null;
  return latestProgress(data.sCurve.points);
}

type BoardData = { hasBaseline?: boolean; dataDate?: string | Date | null; kpi?: { actual: number; plannedToday: number | null }; curve?: Point[]; units?: unknown[] };

/**
 * The board's figures from the villa-item cells (pmc.progressBoard), or null when the project has no villas (then the monthly report speaks).
 * actual = the weighted progress of the cells; planned = the P6 plan today (null without a plan, never 0); the data date = the latest cell change.
 */
export function cellsProgress(data: BoardData | undefined): { latest: { actual: number; planned: number | null } | null; dataDate: string | null; hasPlan: boolean; points: Point[] } | null {
  if (!data?.kpi || !data.units?.length) return null;
  const dataDate = data.dataDate ? new Date(data.dataDate).toISOString().slice(0, 10) : null;
  return { latest: dataDate ? { actual: data.kpi.actual, planned: data.kpi.plannedToday } : null, dataDate, hasPlan: Boolean(data.hasBaseline), points: data.curve ?? [] };
}

/** The site's calendar day (Riyadh, UTC+3) as YYYY-MM-DD, the same day the daily report uses. */
export function siteDay(now = new Date()): string {
  return new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
}

/** Day N of the programme: today counted from the earliest planned start (day 1 is that day); null before it or without a start. */
export function programmeDay(starts: ReadonlyArray<Date | string | null | undefined>, today: string): number | null {
  const days = starts.filter(Boolean).map(value => new Date(value as Date | string).getTime()).filter(Number.isFinite);
  if (!days.length) return null;
  const first = new Date(Math.min(...days) + 3 * 3600_000).toISOString().slice(0, 10);
  const n = Math.round((Date.parse(today) - Date.parse(first)) / 86_400_000) + 1;
  return n >= 1 ? n : null;
}


/** The latest month with an actual, and the planned value of that month (null when there is no plan). */
export function latestProgress(points: readonly Point[]): { actual: number; planned: number | null } | null {
  for (let i = points.length - 1; i >= 0; i--) if (points[i]!.actual !== null) return { actual: points[i]!.actual!, planned: points[i]!.planned };
  return null;
}

/** The S-curve under the command centre: planned (dashed) against actual (solid), cumulative 0–100, with today's month marked. Labels are text, not
 * drawn, so they stay legible at any width (the drawing stretches to the box). */
function Curve({ points, label, legend, today, pacePerMonth }: { points: readonly Point[]; label: string; legend: { actual: string; planned: string; forecast?: string }; today: string; /** owner's order 07-12 20:30: the concept's «متوقع» — the actual carried on at its current pace (points a month), from today */ pacePerMonth?: number | null }) {
  if (points.length < 2) return null;
  const w = 1000, h = 300;
  const x = (i: number) => (i / (points.length - 1)) * w;
  const y = (v: number) => (1 - Math.max(0, Math.min(100, v)) / 100) * h;
  const line = (key: "planned" | "actual") => points.map((point, i) => point[key] === null ? null : `${x(i)},${y(point[key]!)}`).filter(Boolean).join(" ");
  const month = (value: string) => value.slice(0, 7);
  const now = points.findIndex(point => month(point.month) === today.slice(0, 7));
  const ticks = Array.from(new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]));
  // the forecast: from the latest actual on, the current pace each month, until 100% or the end of the plan's months
  const lastActual = (() => { for (let i = points.length - 1; i >= 0; i--) if (points[i]!.actual !== null) return i; return -1; })();
  const forecastLine = pacePerMonth && pacePerMonth > 0 && lastActual >= 0 && lastActual < points.length - 1 ? (() => {
    const start = points[lastActual]!.actual!; const months = (100 - start) / pacePerMonth; const endIndex = Math.min(points.length - 1, lastActual + months);
    return `${x(lastActual)},${y(start)} ${x(endIndex)},${y(start + (endIndex - lastActual) * pacePerMonth)}`;
  })() : null;
  return (
    <div className="flex flex-col gap-2" dir="ltr">
      <div className="relative h-56 ps-12 md:h-72">
        {[0, 25, 50, 75, 100].map(v => <span key={v} className="absolute start-0 w-10 -translate-y-1/2 whitespace-nowrap text-end text-xs tabular-nums text-muted-foreground" style={{ top: `${100 - v}%` }}>{v}%</span>)}
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="h-full w-full overflow-visible" preserveAspectRatio="none" data-hero-curve>
          {[0, 25, 50, 75, 100].map(v => <line key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
          {now >= 0 ? <line x1={x(now)} x2={x(now)} y1={0} y2={h} stroke="var(--muted-foreground)" strokeDasharray="2 3" strokeWidth={1} vectorEffect="non-scaling-stroke" data-curve-today /> : null}
          <polyline points={line("planned")} fill="none" stroke="var(--foreground)" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
          <polyline points={line("actual")} fill="none" stroke="var(--primary)" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          {forecastLine ? <polyline points={forecastLine} fill="none" stroke="var(--warning)" strokeWidth={2.5} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" data-curve-forecast /> : null}
        </svg>
      </div>
      <div className="flex justify-between ps-12 text-xs tabular-nums text-muted-foreground">{ticks.map(i => <span key={i}>{month(points[i]!.month)}</span>)}</div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 ps-12 text-xs text-muted-foreground" aria-hidden="true">
        <span className="inline-flex items-center gap-2"><span className="inline-block h-0.5 w-6 bg-primary" />{legend.actual}</span>
        <span className="inline-flex items-center gap-2"><span className="inline-block w-6 border-t-2 border-dashed border-foreground/60" />{legend.planned}</span>
        {forecastLine && legend.forecast ? <span className="inline-flex items-center gap-2"><span className="inline-block w-6 border-t-2 border-dotted border-warning" />{legend.forecast}</span> : null}
      </p>
    </div>
  );
}

/**
 * Q-19 (3): the head of the project board — the date and the day of the programme, then the hero card of weighted progress against the P6 plan
 * (the monthly report's S-curve, read for whoever may open that report). Nothing is computed here.
 * Q-19 (D): the card is light (a card on the near-white page), carries the data date (the latest counted daily report), says «البيانات غير متاحة»
 * where there is no plan or no actual (never 0), and opens the monthly report of the data month.
 */
/** The concept's ring: the actual as a thick arc, the plan as a thin one on the same circle (drawn only with a plan). */
function Ring({ actual, planned, label, caption }: { actual: number; planned: number | null; label: string; caption: string }) {
  const r = 66, c = 2 * Math.PI * r;
  const arc = (v: number) => `${(Math.max(0, Math.min(100, v)) / 100) * c} ${c}`;
  return (
    <svg width="150" height="150" viewBox="0 0 160 160" role="img" aria-label={label} className="hidden shrink-0 xl:block" data-hero-ring>
      <circle cx="80" cy="80" r={r} fill="none" stroke="var(--muted)" strokeWidth="14" />
      {planned !== null ? <circle cx="80" cy="80" r={r} transform="rotate(-90 80 80)" fill="none" stroke="var(--muted-foreground)" strokeWidth="3" strokeDasharray={arc(planned)} data-ring-planned /> : null}
      <circle cx="80" cy="80" r={r} transform="rotate(-90 80 80)" fill="none" stroke="var(--primary)" strokeWidth="14" strokeLinecap="round" strokeDasharray={arc(actual)} />
      <text x="80" y="78" textAnchor="middle" fill="var(--foreground)" fontSize="30" fontWeight="700" direction="ltr">{formatPercent(actual, 1)}</text>
      <text x="80" y="100" textAnchor="middle" fill="var(--muted-foreground)" fontSize="11">{caption}</text>
    </svg>
  );
}

export function ProjectBoardHero({ tenantId, projectId, starts, map, side, curveSide }: { tenantId: string; projectId: string; starts: ReadonlyArray<Date | string | null | undefined>; map?: React.ReactNode; /** owner's order 09-12 17:32: the cards beside the map on a wide screen (forecast, summary) */ side?: React.ReactNode; /** the card beside the S-curve (sections) */ curveSide?: React.ReactNode }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const na = pickLanguage(language, NOT_AVAILABLE);
  const today = siteDay();
  const day = programmeDay(starts, today);
  const canRead = useCanPage("monthlyReport", projectId);
  // owner's order 06-12 20:27: on a villas project the weighted progress is the villa-item cells — the same calc as the completion report and the
  // Excel (decision 05-12) — with the project's P6 curve as the plan; the monthly report (daily reports) stays the source only where there are no villas
  const canProgress = useCanPage("progress", projectId);
  const board = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { enabled: canProgress });
  const mayUpdate = useCan("project.pmc.update", projectId);
  // a board that failed to answer is not read as «no villas»: the card says it failed, as the monthly report's failure does
  const cells = board.error ? null : cellsProgress(board.data as BoardData | undefined);
  const settled = !canProgress || !board.isLoading;
  const report = trpc.reportPeriods.monthly.useQuery({ tenantId, projectId, month: today.slice(0, 7) }, { enabled: canRead && settled && !cells && !board.error });
  const data = report.data as { dataDate?: string | null; sCurve?: { plannedSource: string | null; points: Point[] } } | undefined;
  const curve = cells ? { plannedSource: cells.hasPlan ? "p6" : null, points: cells.points } : data?.sCurve;
  const latest = cells ? cells.latest : boardProgress(data);
  const dataDate = cells ? cells.dataDate : data?.dataDate ?? null;
  const loading = cells ? false : !settled || report.isLoading;
  const failed = cells ? false : Boolean(board.error ?? report.error);
  // owner's order 09-12 18:59 (4): the deviation is the difference of the two figures as shown (one decimal each), in percentage points
  const deviation = latest ? pointsDeviation(latest.actual, latest.planned) : null;
  const state = deviation === null ? null : Math.abs(deviation) < 0.5 ? t.onPlan : deviation > 0 ? t.ahead : t.behind;
  // a villas project's figure is the completion report's: the number opens that report; elsewhere the monthly report of the data month
  const href = cells ? `/projects/${tenantId}/${projectId}/completion-report` : monthlyReportHref(tenantId, projectId, (dataDate ?? today).slice(0, 7));
  return (
    <div className="flex flex-col gap-3" data-board-hero>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground" data-board-date>
        <span>{t.today}: <bdi>{formatWeekday(today, language)} {formatDate(today, language)}</bdi></span>
        {day !== null ? <span aria-hidden="true">·</span> : null}
        {day !== null ? <span data-programme-day>{t.programmeDay(day)}</span> : null}
      </p>
      {/* owner's order 07-12: the map is the main element — a short strip of the figures over it (actual, plan, deviation, data date), the map with its
          lenses under the strip, the S-curve under the map. The strip is in the page's flow, so the sticky header never covers it */}
      {/* owner's order 09-12 17:32 (the approved concept): from 1280 px the map takes the wide column and the figures (as a ring), the forecast and the summary stand
          beside it; below that width the same cards stack in the same order — figures, map, then the side cards */}
      <div className={side ? "grid gap-4 xl:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] [&>*]:min-w-0" : "flex flex-col gap-4"} data-command-centre>
      {canRead || cells ? (
        <section className={`rounded-[var(--radius-card,var(--radius))] border border-border bg-card px-4 py-3 text-foreground shadow-sm md:px-6 ${side ? "xl:col-start-2 xl:row-start-1 xl:py-5" : ""}`} aria-label={t.title} data-command-figures>
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
            <div className="min-w-0"><h2 className="text-sm font-semibold text-foreground">{t.title}</h2>
            <p className="text-xs text-muted-foreground" data-data-date>{t.dataDate}: <bdi className="font-semibold text-foreground">{loading || failed ? "…" : dataDate ? formatDate(dataDate, language) : na}</bdi></p></div>
            {loading ? <p className="text-sm">{t.loading}</p> : failed ? <p className="text-sm">{t.failed}</p> : latest ? (
              <>
                {side ? <Ring actual={latest.actual} planned={latest.planned} label={`${t.actual} ${formatPercent(latest.actual, 1)}${latest.planned === null ? "" : ` · ${t.planned} ${formatPercent(latest.planned, 1)}`}`} caption={t.actual} /> : null}
                <p className={`text-xs text-muted-foreground ${side ? "xl:hidden" : ""}`}>{t.actual}</p>
                <Link href={href} aria-label={t.open} className={`w-fit rounded-md text-4xl font-bold leading-none tracking-tight text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-5xl ${side ? "xl:sr-only" : ""}`} data-hero-actual data-hero-link><bdi dir="ltr">{formatPercent(latest.actual, 1)}</bdi></Link>
                <div className={`relative h-3 min-w-[8rem] flex-1 overflow-hidden rounded-full bg-muted ${side ? "xl:hidden" : ""}`} role="img" aria-label={`${t.actual} ${formatPercent(latest.actual, 1)}${latest.planned === null ? "" : ` · ${t.planned} ${formatPercent(latest.planned, 1)}`}`} data-hero-bar>
                  <div className="absolute inset-y-0 start-0 rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, latest.actual))}%` }} />
                  {latest.planned !== null ? <div aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-foreground" style={{ insetInlineStart: `${Math.max(0, Math.min(100, latest.planned))}%` }} /> : null}
                </div>
                <dl className="flex flex-wrap gap-2 text-sm">
                  <div className="rounded-[var(--radius)] border border-border px-3 py-1.5"><dt className="text-xs text-muted-foreground">{t.planned}</dt><dd className="text-lg font-semibold"><bdi dir={latest.planned === null ? undefined : "ltr"} data-hero-planned>{latest.planned === null ? na : formatPercent(latest.planned, 1)}</bdi></dd></div>
                  <div className="rounded-[var(--radius)] border border-border px-3 py-1.5"><dt className="text-xs text-muted-foreground">{t.deviation}</dt><dd className="text-lg font-semibold" data-hero-deviation>{deviation === null ? <span className="text-base text-muted-foreground">{na}</span> : <><bdi dir="ltr">{`${deviation > 0 ? "+" : ""}${formatNumber(deviation, 1)}`}</bdi> <span className="text-xs font-normal text-muted-foreground">{t.points}</span> <span className={`text-sm ${deviation < -0.5 ? "text-status-late" : "text-foreground"}`}>{state}</span></>}</dd></div>
                </dl>
                {/* owner's order 07-12 20:27 (item 3): «تحديث الإنجاز» and «تقرير الإنجاز» on the first screen, beside the figures */}
                {cells ? <div className="flex flex-wrap gap-2 ms-auto" data-hero-actions>
                  {mayUpdate ? <Link href={`/m/${tenantId}/${projectId}/progress`} className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90" data-hero-update>{t.update}</Link> : null}
                  <Link href={`/projects/${tenantId}/${projectId}/completion-report`} className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-primary px-4 text-sm font-semibold text-primary hover:bg-accent" data-hero-report>{t.report}</Link>
                </div> : null}
                {curve?.plannedSource ? null : <p className="w-full text-xs text-muted-foreground">{t.noPlan}</p>}
              </>
            ) : <><p className="text-3xl font-bold text-muted-foreground" data-hero-actual data-not-available>{na}</p><p className="max-w-md text-sm text-muted-foreground">{t.noData}</p></>}
          </div>
        </section>
      ) : null}
      {/* the map draws nothing on a project without villas: its place collapses */}
      {map ? <div id="villa-progress-map" className={`min-w-0 scroll-mt-24 empty:hidden [&>*]:mt-0 ${side ? "xl:col-start-1 xl:row-span-2 xl:row-start-1" : ""}`} data-command-map>{map}</div> : null}
      {side ? <div className="min-w-0 empty:hidden xl:col-start-2 xl:row-start-2" data-command-side>{side}</div> : null}
      </div>
      <div className={curveSide ? "grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] [&>*]:min-w-0" : "contents"} data-command-row-2>
      {(canRead || cells) && curve && latest && curve.points.length >= 2 ? (
        <section className="rounded-[var(--radius-card,var(--radius))] border border-border bg-card p-5 shadow-sm md:p-6" aria-label={t.curve} data-command-curve>
          <h2 className="mb-3 text-base font-semibold">{t.curve}</h2>
          <Curve points={curve.points} label={t.curve} legend={{ actual: t.actual, planned: t.planned, forecast: t.forecastLine }} today={today} pacePerMonth={cells ? (board.data as { forecast?: { pacePerMonth: number | null } } | undefined)?.forecast?.pacePerMonth ?? null : null} />
        </section>
      ) : null}
      {curveSide ? <div className="min-w-0 empty:hidden" data-command-curve-side>{curveSide}</div> : null}
      </div>
    </div>
  );
}
