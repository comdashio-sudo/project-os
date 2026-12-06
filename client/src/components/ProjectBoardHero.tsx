import React from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCanPage } from "@/lib/permissions";
import { formatDate, formatNumber, formatPercent, formatWeekday } from "@/components/ds/format";

type Point = { month: string; planned: number | null; actual: number | null };

const text = {
  ar: { today: "اليوم", programmeDay: (n: number) => `اليوم ${formatNumber(n)} من البرنامج`, title: "الإنجاز الموزون", actual: "الفعلي", planned: "المخطط (P6)", deviation: "الانحراف", ahead: "متقدم", behind: "متأخر", onPlan: "على الخطة", noPlan: "لا جدول P6 مستورد، فلا خط مخطط.", noData: "لا قيم بعد: يظهر الإنجاز من اليوميات المعتمدة وأوزان الأنشطة.", curve: "منحنى الإنجاز: الفعلي مقابل المخطط", loading: "جارٍ تحميل الإنجاز…", failed: "تعذّر تحميل الإنجاز الآن.", dataDate: "تاريخ البيانات", open: "افتح التقرير الشهري لهذا الشهر" },
  en: { today: "Today", programmeDay: (n: number) => `Day ${formatNumber(n)} of the programme`, title: "Weighted progress", actual: "Actual", planned: "Planned (P6)", deviation: "Deviation", ahead: "Ahead", behind: "Behind", onPlan: "On plan", noPlan: "No P6 schedule imported, so no planned line.", noData: "No figures yet: progress comes from approved daily reports and activity weights.", curve: "Progress curve: actual against planned", loading: "Loading progress…", failed: "Progress could not be loaded right now.", dataDate: "Data date", open: "Open the monthly report of this month" },
  ur: { today: "آج", programmeDay: (n: number) => `پروگرام کا دن ${formatNumber(n)}`, title: "وزنی پیش رفت", actual: "اصل", planned: "منصوبہ (P6)", deviation: "فرق", ahead: "آگے", behind: "پیچھے", onPlan: "منصوبے پر", noPlan: "P6 شیڈول درآمد نہیں ہوا، اس لیے منصوبے کی لکیر نہیں۔", noData: "ابھی اعداد نہیں: پیش رفت منظور شدہ روزانہ رپورٹوں اور سرگرمیوں کے وزن سے آتی ہے۔", curve: "پیش رفت کا منحنی: اصل بمقابلہ منصوبہ", loading: "پیش رفت لوڈ ہو رہی ہے…", failed: "پیش رفت ابھی لوڈ نہیں ہو سکی۔", dataDate: "ڈیٹا کی تاریخ", open: "اس مہینے کی ماہانہ رپورٹ کھولیں" },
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

function Curve({ points, label }: { points: readonly Point[]; label: string }) {
  if (points.length < 2) return null;
  const w = 240, h = 72, x = (i: number) => (i / (points.length - 1)) * w, y = (v: number) => h - (Math.max(0, Math.min(100, v)) / 100) * h;
  const line = (key: "planned" | "actual") => points.map((point, i) => point[key] === null ? null : `${x(i)},${y(point[key]!)}`).filter(Boolean).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="h-20 w-full max-w-xs" preserveAspectRatio="none" data-hero-curve>
      <polyline points={line("planned")} fill="none" stroke="currentColor" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      <polyline points={line("actual")} fill="none" stroke="var(--primary)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Q-19 (3): the head of the project board — the date and the day of the programme, then the hero card of weighted progress against the P6 plan
 * (the monthly report's S-curve, read for whoever may open that report). Nothing is computed here.
 * Q-19 (D): the card is light (a card on the near-white page), carries the data date (the latest counted daily report), says «البيانات غير متاحة»
 * where there is no plan or no actual (never 0), and opens the monthly report of the data month.
 */
export function ProjectBoardHero({ tenantId, projectId, starts }: { tenantId: string; projectId: string; starts: ReadonlyArray<Date | string | null | undefined> }) {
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
  const cells = cellsProgress(board.data as BoardData | undefined);
  const settled = !canProgress || !board.isLoading;
  const report = trpc.reportPeriods.monthly.useQuery({ tenantId, projectId, month: today.slice(0, 7) }, { enabled: canRead && settled && !cells });
  const data = report.data as { dataDate?: string | null; sCurve?: { plannedSource: string | null; points: Point[] } } | undefined;
  const curve = cells ? { plannedSource: cells.hasPlan ? "p6" : null, points: cells.points } : data?.sCurve;
  const latest = cells ? cells.latest : boardProgress(data);
  const dataDate = cells ? cells.dataDate : data?.dataDate ?? null;
  const loading = cells ? false : !settled || report.isLoading;
  const failed = cells ? false : Boolean(report.error);
  const deviation = latest && latest.planned !== null ? latest.actual - latest.planned : null;
  const state = deviation === null ? null : Math.abs(deviation) < 0.5 ? t.onPlan : deviation > 0 ? t.ahead : t.behind;
  const href = monthlyReportHref(tenantId, projectId, (dataDate ?? today).slice(0, 7));
  return (
    <div className="flex flex-col gap-3" data-board-hero>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground" data-board-date>
        <span>{t.today}: <bdi>{formatWeekday(today, language)} {formatDate(today, language)}</bdi></span>
        {day !== null ? <span aria-hidden="true">·</span> : null}
        {day !== null ? <span data-programme-day>{t.programmeDay(day)}</span> : null}
      </p>
      {canRead || cells ? (
        <section className="flex flex-col gap-4 rounded-[var(--radius-card,var(--radius))] border border-border bg-card p-5 text-foreground shadow-sm md:flex-row md:items-center md:justify-between md:p-6" aria-label={t.title}>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-base font-semibold text-foreground" data-data-date>{t.dataDate}: <bdi>{loading || failed ? "…" : dataDate ? formatDate(dataDate, language) : na}</bdi></p>
            <p className="text-sm text-muted-foreground">{t.title}</p>
            {loading ? <p className="text-sm">{t.loading}</p> : failed ? <p className="text-sm">{t.failed}</p> : latest ? (
              <>
                <Link href={href} aria-label={t.open} className="w-fit rounded-md text-5xl font-bold leading-none tracking-tight text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-6xl" data-hero-actual data-hero-link><bdi dir="ltr">{formatPercent(latest.actual, 1)}</bdi></Link>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span>{t.planned}: <bdi dir={latest.planned === null ? undefined : "ltr"} data-hero-planned className="font-semibold text-foreground">{latest.planned === null ? na : formatPercent(latest.planned, 1)}</bdi></span>
                  {deviation !== null ? <span>{t.deviation}: <bdi dir="ltr" className="font-semibold text-foreground">{`${deviation > 0 ? "+" : ""}${formatNumber(Math.round(deviation * 10) / 10, 1)}`}</bdi> · <span className={deviation < -0.5 ? "font-semibold text-status-late" : "font-semibold text-foreground"}>{state}</span></span> : null}
                </p>
                <div className="relative mt-2 h-3 w-full max-w-md overflow-hidden rounded-full bg-muted" role="img" aria-label={`${t.actual} ${formatPercent(latest.actual, 1)}${latest.planned === null ? "" : ` · ${t.planned} ${formatPercent(latest.planned, 1)}`}`} data-hero-bar>
                  <div className="absolute inset-y-0 start-0 rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, latest.actual))}%` }} />
                  {latest.planned !== null ? <div aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-foreground" style={{ insetInlineStart: `${Math.max(0, Math.min(100, latest.planned))}%` }} /> : null}
                </div>
                {curve?.plannedSource ? null : <p className="text-xs text-muted-foreground">{t.noPlan}</p>}
              </>
            ) : <><p className="text-3xl font-bold text-muted-foreground" data-hero-actual data-not-available>{na}</p><p className="max-w-md text-sm text-muted-foreground">{t.noData}</p></>}
          </div>
          {curve && latest ? <Curve points={curve.points} label={t.curve} /> : null}
        </section>
      ) : null}
    </div>
  );
}
