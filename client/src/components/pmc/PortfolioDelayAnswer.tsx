// I4 04-12 15:45 (4 د): the company dashboards' (senior management, PMO) first-view answer — for each project the caller may read progress on:
// the data date, planned to date against actual, how far behind, and the villa and the activity that explain it. Every figure is the project's own
// progress board (dashboards.portfolioDelay → pmc.progressBoard, the same as the project's «where the project stands» strip).
// No plan, no actual or no date is «البيانات غير متاحة», never a zero. The villa and the activity open the update log filtered to them; the list's
// own filter (behind only / every project) lives in the address (?delay=all), so «back» from the log returns to the same view.
import React, { useMemo } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { formatDateTime, formatPercent } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { progressLogHref } from "./DelayAnswer";

const text = {
  ar: { title: "أين المشاريع الآن", sub: "لكل مشروع: تاريخ البيانات، والمخطط حتى اليوم مقابل الفعلي، والفيلا والبند الأبعد عن الخطة. انقر فيلا أو بندًا لفتح سجل التحديثات مصفّى.", dataDate: "تاريخ البيانات", planned: "المخطط حتى اليوم", actual: "الفعلي", variance: "الفرق", unavailable: "البيانات غير متاحة", villa: "الفيلا الأبعد عن خطتها", activity: "البند الأكثر تأخرًا هذا الشهر", none: "لا تأخر عن الخطة", lateCount: (villas: number, activities: number) => `${villas} فيلا و${activities} بند خلف الخطة`, behindOnly: "المتأخرة فقط", all: "كل المشاريع", behindSummary: (behind: number, total: number) => `${behind} من ${total} مشروع خلف خطته`, latest: "أحدث تاريخ بيانات", noProjects: "لا مشروع فيه فلل مسجّلة ضمن صلاحيتك.", noneBehind: "لا مشروع خلف خطته.", loading: "جارٍ قراءة الخطة والفعلي لكل مشروع…", failed: "تعذّرت قراءة الخطة والفعلي.", forbidden: "لا تملك صلاحية عرض الإنجاز (PMC) في أي مشروع.", villaWord: "فيلا", log: "سجل التحديثات", noLog: "فتح سجل التحديثات يحتاج صلاحية عرض الإنجاز في هذا المشروع.", retry: "إعادة المحاولة" },
  en: { title: "Where the projects stand", sub: "For each project: the data date, planned to date against actual, and the villa and activity furthest behind the plan. Click a villa or activity to open the update log filtered to it.", dataDate: "Data date", planned: "Planned to date", actual: "Actual", variance: "Variance", unavailable: "Data not available", villa: "Villa furthest behind its plan", activity: "Activity most behind this month", none: "Nothing behind the plan", lateCount: (villas: number, activities: number) => `${villas} villas and ${activities} activities behind the plan`, behindOnly: "Behind only", all: "All projects", behindSummary: (behind: number, total: number) => `${behind} of ${total} projects behind their plan`, latest: "Latest data date", noProjects: "No project with recorded villas within your access.", noneBehind: "No project is behind its plan.", loading: "Reading plan and actual for each project…", failed: "Plan and actual could not be read.", forbidden: "You may not view progress (PMC) on any project.", villaWord: "Villa", log: "Update log", noLog: "Opening the update log needs progress view access on this project.", retry: "Retry" },
  ur: { title: "منصوبے اب کہاں ہیں", sub: "ہر منصوبے کے لیے: ڈیٹا کی تاریخ، آج تک منصوبہ بند بمقابلہ اصل، اور منصوبے سے سب سے پیچھے ولا اور سرگرمی۔ فلٹر شدہ لاگ کھولنے کے لیے ولا یا سرگرمی پر کلک کریں۔", dataDate: "ڈیٹا کی تاریخ", planned: "آج تک منصوبہ بند", actual: "اصل", variance: "فرق", unavailable: "ڈیٹا دستیاب نہیں", villa: "منصوبے سے سب سے پیچھے ولا", activity: "اس مہینے سب سے پیچھے سرگرمی", none: "منصوبے سے کوئی تاخیر نہیں", lateCount: (villas: number, activities: number) => `${villas} ولاز اور ${activities} سرگرمیاں منصوبے سے پیچھے`, behindOnly: "صرف پیچھے", all: "تمام منصوبے", behindSummary: (behind: number, total: number) => `${total} میں سے ${behind} منصوبے پیچھے`, latest: "تازہ ترین ڈیٹا تاریخ", noProjects: "آپ کی رسائی میں ولاز والا کوئی منصوبہ نہیں۔", noneBehind: "کوئی منصوبہ پیچھے نہیں۔", loading: "ہر منصوبے کا منصوبہ اور اصل پڑھا جا رہا ہے…", failed: "منصوبہ اور اصل نہیں پڑھے جا سکے۔", forbidden: "آپ کو کسی منصوبے میں پیش رفت (PMC) دیکھنے کی اجازت نہیں۔", villaWord: "ولا", log: "اپ ڈیٹ لاگ", noLog: "اپ ڈیٹ لاگ کھولنے کے لیے اس منصوبے میں پیش رفت دیکھنے کی اجازت درکار ہے۔", retry: "دوبارہ کوشش" },
};

export type PortfolioDelayRow = {
  projectId: string; code: string; name: string; dataDate: Date | string | null; planned: number | null; actual: number | null; variance: number | null;
  villas: number; lateVillas: number; lateActivities: number; canOpenLog: boolean;
  worstVilla: { unitNumber: number; blockCode: string; variancePercent: number } | null;
  worstActivity: { code: string; name: string; actual: number; planned: number } | null;
};

/** A project is behind when its actual is known and under its plan today. */
export const isBehind = (row: PortfolioDelayRow) => row.variance !== null && row.variance < -0.0001;

/**
 * @param enabled false holds the read back until the dashboard's own first section has answered: tRPC batches the queries a render starts together,
 *   and this one reads every project's progress (the heavy read), so it never rides in the same request as the dashboard's headline.
 */
export function PortfolioDelayAnswer({ tenantId, enabled = true }: { tenantId: string; enabled?: boolean }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const search = useSearch(); const [location, navigate] = useLocation();
  const showAll = useMemo(() => new URLSearchParams(search).get("delay") === "all", [search]);
  const setShowAll = (all: boolean) => {
    const next = new URLSearchParams(search);
    if (all) next.set("delay", "all"); else next.delete("delay");
    const query = next.toString();
    navigate(query ? `${location}?${query}` : location, { replace: true });
  };
  const result = trpc.dashboards.portfolioDelay.useQuery({ tenantId }, { enabled: Boolean(tenantId) && enabled });
  const frame = "mt-6 flex min-w-0 flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-4 text-card-foreground";
  if (!enabled || result.isLoading) return <section aria-label={t.title} className={frame} data-portfolio-delay="loading"><h2 className="text-lg font-semibold">{t.title}</h2><p role="status" className="text-sm text-muted-foreground">{t.loading}</p></section>;
  if (result.error || !result.data) {
    const forbidden = (result.error as { data?: { code?: string } } | null)?.data?.code === "FORBIDDEN";
    return (
      <section aria-label={t.title} className={frame} data-portfolio-delay={forbidden ? "forbidden" : "error"}>
        <h2 className="text-lg font-semibold">{t.title}</h2>
        <p role={forbidden ? "status" : "alert"} className="text-sm">{forbidden ? t.forbidden : t.failed}</p>
        {!forbidden && <button type="button" className="inline-flex min-h-11 items-center self-start rounded-lg border border-border px-4 text-sm font-medium text-primary" onClick={() => void result.refetch()}>{t.retry}</button>}
      </section>
    );
  }
  const rows = result.data.projects as unknown as PortfolioDelayRow[];
  const behind = rows.filter(isBehind);
  const shown = showAll ? rows : behind;
  let latest: Date | null = null;
  for (const row of rows) if (row.dataDate) { const at = new Date(row.dataDate); if (!latest || at > latest) latest = at; }
  const unavailable = <span data-unavailable="">{t.unavailable}</span>;
  const pct = (value: number | null) => (value === null ? unavailable : <bdi dir="ltr">{formatPercent(value, 1)}</bdi>);
  const chip = "inline-flex min-h-11 max-w-full items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium text-primary hover:bg-muted";
  // a villa or activity opens the log only where the caller may open it (project.pmc.read there); elsewhere it is the same chip, not a link
  const target = (row: PortfolioDelayRow, href: string, props: Record<string, string | number>, children: React.ReactNode) => (row.canOpenLog
    ? <Link href={href} className={`${chip} mt-1`} {...props}>{children}</Link>
    : <span className={`${chip} mt-1 text-foreground hover:bg-transparent`} {...props}>{children}</span>);
  const toggle = (active: boolean) => `inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium ${active ? "border-primary bg-primary text-primary-foreground" : "border-border text-primary hover:bg-muted"}`;
  return (
    <section aria-label={t.title} className={frame} data-portfolio-delay="ready">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{t.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t.sub}</p>
        </div>
        <div className="flex gap-2" role="group" aria-label={t.title}>
          <button type="button" aria-pressed={!showAll} className={toggle(!showAll)} onClick={() => setShowAll(false)} data-delay-filter="behind">{t.behindOnly}</button>
          <button type="button" aria-pressed={showAll} className={toggle(showAll)} onClick={() => setShowAll(true)} data-delay-filter="all">{t.all}</button>
        </div>
      </div>
      {rows.length > 0 && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-portfolio-summary="">
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">{t.latest}</dt><dd className="mt-1 text-base font-semibold" data-summary="date">{latest ? <bdi>{formatDateTime(latest, language)}</bdi> : unavailable}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">{t.variance}</dt><dd className="mt-1 text-base font-semibold" data-summary="behind">{t.behindSummary(behind.length, rows.length)}</dd></div>
        </dl>
      )}
      {rows.length === 0 ? <p className="text-sm" data-portfolio-empty="">{t.noProjects}</p> : shown.length === 0 ? <p className="text-sm" data-portfolio-empty="">{t.noneBehind}</p> : (
        <ul className="flex min-w-0 flex-col gap-3">
          {shown.map(row => {
            const variance = row.variance;
            return (
              <li key={row.projectId} className="min-w-0 rounded-lg border border-border p-3" data-portfolio-project={row.projectId}>
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                  <h3 className="min-w-0 break-words text-base font-semibold"><bdi dir="ltr" className="text-muted-foreground">{row.code}</bdi> · {row.name}</h3>
                  {row.canOpenLog ? <Link href={progressLogHref(tenantId, row.projectId, {})} className="text-sm font-medium text-primary underline-offset-4 hover:underline" data-project-log="">{t.log}</Link> : <span className="text-xs text-muted-foreground" data-no-log="">{t.noLog}</span>}
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
                  <div className="min-w-0" data-answer="date"><dt className="text-xs text-muted-foreground">{t.dataDate}</dt><dd className="mt-1 break-words text-sm font-semibold">{row.dataDate ? <bdi>{formatDateTime(row.dataDate, language)}</bdi> : unavailable}</dd></div>
                  <div className="min-w-0" data-answer="planned"><dt className="text-xs text-muted-foreground">{t.planned}</dt><dd className="mt-1 text-sm font-semibold">{pct(row.planned)}</dd></div>
                  <div className="min-w-0" data-answer="actual"><dt className="text-xs text-muted-foreground">{t.actual}</dt><dd className="mt-1 text-sm font-semibold">{pct(row.actual)}</dd></div>
                  <div className="min-w-0" data-answer="variance"><dt className="text-xs text-muted-foreground">{t.variance}</dt><dd className={`mt-1 text-sm font-semibold ${variance === null ? "" : variance < 0 ? "text-destructive" : "text-success"}`}>{variance === null ? unavailable : <bdi dir="ltr">{`${variance > 0 ? "+" : ""}${formatPercent(variance, 1)}`}</bdi>}</dd></div>
                </dl>
                <div className="mt-2 grid min-w-0 gap-3 md:grid-cols-2">
                  <div className="min-w-0" data-worst-villa="">
                    <p className="text-xs text-muted-foreground">{t.villa}</p>
                    {row.planned === null ? <p className="mt-1 text-sm">{unavailable}</p> : row.worstVilla ? (
                      target(row, progressLogHref(tenantId, row.projectId, { villa: String(row.worstVilla.unitNumber) }), { "data-late-villa": row.worstVilla.unitNumber }, <>{t.villaWord} <bdi dir="ltr">{row.worstVilla.unitNumber}</bdi> · <bdi dir="ltr">{row.worstVilla.blockCode}</bdi> · <bdi dir="ltr" className="text-destructive">{formatPercent(row.worstVilla.variancePercent, 1)}</bdi></>)
                    ) : <p className="mt-1 text-sm">{t.none}</p>}
                  </div>
                  <div className="min-w-0" data-worst-activity="">
                    <p className="text-xs text-muted-foreground">{t.activity}</p>
                    {row.planned === null ? <p className="mt-1 text-sm">{unavailable}</p> : row.worstActivity ? (
                      target(row, progressLogHref(tenantId, row.projectId, { activity: row.worstActivity.code }), { "data-late-activity": row.worstActivity.code }, <><span className="truncate">{row.worstActivity.code} — {row.worstActivity.name}</span> · <bdi dir="ltr">{formatPercent(row.worstActivity.actual, 1)} / {formatPercent(row.worstActivity.planned, 1)}</bdi></>)
                    ) : <p className="mt-1 text-sm">{t.none}</p>}
                  </div>
                </div>
                {row.planned !== null && (row.lateVillas > 0 || row.lateActivities > 0) && <p className="mt-2 text-xs text-muted-foreground" data-late-count="">{t.lateCount(row.lateVillas, row.lateActivities)}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
