// I4 04-12 15:45 (4 د): the four answers a page owes on first view — the data date, planned against actual, where the delay is, and which villas and
// activities explain it. Every figure is pmc.progressBoard's (the board's one rule for «planned today»); nothing is computed here but the ranking.
// No plan or no actual is «البيانات غير متاحة», never a zero. Each villa and activity is a link to the update log filtered to it (the filters live in
// the URL, so going back returns to the same view).
import React from "react";
import { Link } from "wouter";
import { formatDateTime, formatPercent } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";

const TOP = 5;
const text = {
  ar: { title: "أين المشروع الآن", dataDate: "تاريخ البيانات", planned: "المخطط حتى اليوم", actual: "الفعلي", variance: "الفرق", unavailable: "البيانات غير متاحة", lateVillas: "الفلل الأبعد عن خطتها", lateActivities: "البنود المتأخرة هذا الشهر (الفعلي / مخطط نهاية الشهر)", noLate: "لا تأخر عن الخطة.", loading: "جارٍ قراءة الخطة والفعلي…", failed: "تعذّرت قراءة الخطة والفعلي.", villa: "فيلا", log: "كل سجل الإنجاز" },
  en: { title: "Where the project stands", dataDate: "Data date", planned: "Planned to date", actual: "Actual", variance: "Variance", unavailable: "Data not available", lateVillas: "Villas furthest behind their plan", lateActivities: "Activities behind this month (actual / month-end plan)", noLate: "Nothing behind the plan.", loading: "Reading plan and actual…", failed: "Plan and actual could not be read.", villa: "Villa", log: "Whole progress log" },
  ur: { title: "منصوبہ اب کہاں ہے", dataDate: "ڈیٹا کی تاریخ", planned: "آج تک منصوبہ بند", actual: "اصل", variance: "فرق", unavailable: "ڈیٹا دستیاب نہیں", lateVillas: "اپنے منصوبے سے سب سے پیچھے ولاز", lateActivities: "اس مہینے پیچھے سرگرمیاں (اصل / مہینے کے آخر کا منصوبہ)", noLate: "منصوبے سے کوئی تاخیر نہیں۔", loading: "منصوبہ اور اصل پڑھے جا رہے ہیں…", failed: "منصوبہ اور اصل نہیں پڑھے جا سکے۔", villa: "ولا", log: "پورا پیش رفت لاگ" },
};

/** The update log's address for one villa or one activity, over all dates (an old delay is not hidden by the default 30 days). */
export function progressLogHref(tenantId: string, projectId: string, filter: { villa?: string; activity?: string }) {
  const params = new URLSearchParams({ from: "" });
  if (filter.villa) params.set("villa", filter.villa);
  if (filter.activity) params.set("activity", filter.activity);
  return `/projects/${tenantId}/${projectId}/progress-log?${params.toString()}`;
}

type Board = { dataDate: Date | string | null; kpi: { actual: number; plannedToday: number | null; variance: number | null }; counts: { villas: number; unknown: number }; units: Array<{ unitNumber: number; blockCode: string; progressPercent: number | null; plannedPercent: number | null; variancePercent: number | null }>; monthWorks: Array<{ code: string; name: string; model: string; actual: number; planned: number | null; behind: boolean }> };

/** The ranking the strip shows: the villas furthest under their own plan today and the activities furthest under this month's plan (pure, tested). */
export function delayRanking(board: Board) {
  const villas = board.units.filter(u => u.variancePercent !== null && u.variancePercent < -0.0001).sort((a, b) => a.variancePercent! - b.variancePercent! || a.unitNumber - b.unitNumber).slice(0, TOP);
  const activities = board.monthWorks.filter(w => w.behind && w.planned !== null).map(w => ({ ...w, gap: w.actual - (w.planned ?? 0) })).sort((a, b) => a.gap - b.gap || a.code.localeCompare(b.code)).slice(0, TOP);
  // with no villa known at all the actual is unknown, not 0
  const actualKnown = board.counts.villas > board.counts.unknown;
  return { villas, activities, actualKnown };
}

export function DelayAnswer({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const board = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId) });
  if (board.isLoading) return <p role="status" className="rounded-[var(--radius)] border border-border bg-card p-4 text-sm text-muted-foreground" data-delay-answer="loading">{t.loading}</p>;
  if (board.error || !board.data) return <p role="alert" className="rounded-[var(--radius)] border border-border bg-card p-4 text-sm" data-delay-answer="error">{t.failed}</p>;
  const data = board.data as unknown as Board;
  const { villas, activities, actualKnown } = delayRanking(data);
  const pct = (value: number | null, known = true) => (value === null || !known ? <span data-unavailable="">{t.unavailable}</span> : <bdi dir="ltr">{formatPercent(value, 1)}</bdi>);
  const variance = data.kpi.variance === null || !actualKnown ? null : data.kpi.variance;
  const tiles: Array<[string, React.ReactNode, string, string?]> = [
    [t.dataDate, data.dataDate ? <bdi>{formatDateTime(data.dataDate, language)}</bdi> : <span data-unavailable="">{t.unavailable}</span>, "date"],
    [t.planned, pct(data.kpi.plannedToday), "planned"],
    [t.actual, pct(data.kpi.actual, actualKnown), "actual"],
    [t.variance, variance === null ? <span data-unavailable="">{t.unavailable}</span> : <bdi dir="ltr">{`${variance > 0 ? "+" : ""}${formatPercent(variance, 1)}`}</bdi>, "variance", variance === null ? undefined : variance < 0 ? "text-destructive" : "text-success"],
  ];
  const chip = "inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium text-primary hover:bg-muted";
  return (
    <section aria-label={t.title} className="flex min-w-0 flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-4" data-delay-answer="ready">
      <h2 className="text-base font-semibold">{t.title}</h2>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value, key, tone]) => (
          <div key={key} className="min-w-0" data-answer={key}><dt className="text-xs text-muted-foreground">{label}</dt><dd className={`mt-1 break-words text-lg font-semibold ${tone ?? ""}`}>{value}</dd></div>
        ))}
      </dl>
      <div className="grid min-w-0 gap-3 md:grid-cols-2">
        <div className="min-w-0" data-late-villas="">
          <h3 className="text-sm font-medium text-muted-foreground">{t.lateVillas}</h3>
          {data.kpi.plannedToday === null ? <p className="mt-1 text-sm">{t.unavailable}</p> : villas.length === 0 ? <p className="mt-1 text-sm">{t.noLate}</p> : (
            <ul className="mt-1 flex flex-wrap gap-2">
              {villas.map(v => <li key={v.unitNumber}><Link href={progressLogHref(tenantId, projectId, { villa: String(v.unitNumber) })} className={chip} data-late-villa={v.unitNumber}>{t.villa} <bdi dir="ltr">{v.unitNumber}</bdi> · <bdi dir="ltr">{v.blockCode}</bdi> · <bdi dir="ltr" className="text-destructive">{formatPercent(v.variancePercent!, 1)}</bdi></Link></li>)}
            </ul>
          )}
        </div>
        <div className="min-w-0" data-late-activities="">
          <h3 className="text-sm font-medium text-muted-foreground">{t.lateActivities}</h3>
          {data.kpi.plannedToday === null ? <p className="mt-1 text-sm">{t.unavailable}</p> : activities.length === 0 ? <p className="mt-1 text-sm">{t.noLate}</p> : (
            <ul className="mt-1 flex flex-wrap gap-2">
              {activities.map(a => <li key={`${a.code}|${a.model}`} className="min-w-0"><Link href={progressLogHref(tenantId, projectId, { activity: a.code })} className={`${chip} max-w-full`} data-late-activity={a.code}><span className="truncate">{a.code} — {a.name}</span> · <bdi dir="ltr">{formatPercent(a.actual, 1)} / {formatPercent(a.planned ?? 0, 1)}</bdi></Link></li>)}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
