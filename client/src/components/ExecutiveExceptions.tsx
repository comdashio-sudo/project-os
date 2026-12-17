// Q-102 (batch 4): «what waits on management» on the executive dashboard — the delay in days per project with its source and age, and the ranked items
// that need a decision (dashboards.executiveExceptions, server/executiveExceptions.ts). No figure without its source: a project without a baseline says
// «not available» and why; two sources that disagree show both and choose neither; a stale schedule is labelled with its age; a source that failed is
// named and the rest of the section still shows. Each line links to the project page that holds its data; the PMO board keeps the detail.
import React from "react";
import { Link } from "wouter";
import { formatAmount, formatDate } from "@/components/ds/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionMessage } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

const COPY = {
  ar: {
    title: "ما ينتظر قرار الإدارة", asOf: "محسوب في", delayTitle: "التأخير بالأيام (النهاية المتوقعة − نهاية خط الأساس)", itemsTitle: "مرتّبة بالأثر ثم الموعد",
    late: (days: number) => `متأخر ${days} يومًا`, onTime: (days: number) => (days < 0 ? `متقدّم ${-days} يومًا` : "في الموعد"), finished: (days: number) => `انتهى (فرق ${days} يومًا)`,
    conflict: (a: string, b: string) => `تعارض لا يُحسم هنا: توقع المشروع ${a} يومًا، الجدول الحالي ${b} يومًا`,
    na: "غير متاح", reasons: { no_schedule: "لا جدول زمني", no_baseline: "لا خط أساس معتمد", no_forecast: "لا نهاية متوقعة" },
    source: { project_forecast: "من توقع المشروع", current_schedule: "من الجدول الحالي" }, baseline: "خط الأساس", forecast: "المتوقعة",
    stale: (days: number) => `قديمة: عمرها ${days} يومًا`, dataDate: "تاريخ البيانات",
    failed: "تعذّرت قراءة", rest: "وبقية القسم معروضة", sources: { schedule: "الجدول الزمني", decisions: "القرارات", controls: "سجلات الضبط (المخاطر والقضايا والإجراءات والتغييرات)" },
    none: "لا شيء ينتظر قرارًا ضمن نطاقك.", noProjects: "لا مشاريع ضمن نطاق صلاحيتك التنفيذية.",
    critical: "حرج", warning: "تنبيه", days: (n: number) => `${n} يومًا`, due: "الموعد", since: "منذ", cost: "أثر مالي مسجَّل",
    labels: { forecast_finish_delayed: "تأخر النهاية المتوقعة", forecast_conflict: "مصدران متعارضان للنهاية", open_decision: "قرار مفتوح", health_red: "صحة حمراء", health_amber: "صحة صفراء", high_risk: "مخاطرة عالية", critical_issue: "قضية حرجة", overdue_action: "إجراء متأخر", open_change: "طلب تغيير ينتظر البت" } as Record<string, string>,
    open: "افتح",
  },
  en: {
    title: "Waiting on management", asOf: "Computed at", delayTitle: "Delay in days (forecast finish − baseline finish)", itemsTitle: "Ranked by impact, then date",
    late: (days: number) => `${days} days late`, onTime: (days: number) => (days < 0 ? `${-days} days ahead` : "On time"), finished: (days: number) => `Finished (${days} days variance)`,
    conflict: (a: string, b: string) => `Unresolved conflict: project forecast ${a} days, current schedule ${b} days`,
    na: "Not available", reasons: { no_schedule: "no schedule", no_baseline: "no approved baseline", no_forecast: "no forecast finish" },
    source: { project_forecast: "from the project forecast", current_schedule: "from the current schedule" }, baseline: "Baseline", forecast: "Forecast",
    stale: (days: number) => `Stale: ${days} days old`, dataDate: "Data date",
    failed: "Could not read", rest: "the rest of the section is shown", sources: { schedule: "the schedule", decisions: "decisions", controls: "control records (risks, issues, actions, changes)" },
    none: "Nothing in your scope is waiting on a decision.", noProjects: "No projects in your executive scope.",
    critical: "Critical", warning: "Warning", days: (n: number) => `${n} days`, due: "Due", since: "Since", cost: "Recorded cost impact",
    labels: { forecast_finish_delayed: "Forecast finish delayed", forecast_conflict: "Conflicting finish sources", open_decision: "Open decision", health_red: "Red health", health_amber: "Amber health", high_risk: "High risk", critical_issue: "Critical issue", overdue_action: "Overdue action", open_change: "Change request awaiting a ruling" } as Record<string, string>,
    open: "Open",
  },
  ur: {
    title: "انتظامیہ کے فیصلے کے منتظر امور", asOf: "حساب کا وقت", delayTitle: "تاخیر دنوں میں (متوقع تکمیل − بنیادی تکمیل)", itemsTitle: "اثر اور پھر تاریخ کے لحاظ سے",
    late: (days: number) => `${days} دن تاخیر`, onTime: (days: number) => (days < 0 ? `${-days} دن آگے` : "وقت پر"), finished: (days: number) => `مکمل (${days} دن فرق)`,
    conflict: (a: string, b: string) => `غیر حل شدہ تضاد: منصوبے کی پیش گوئی ${a} دن، موجودہ شیڈول ${b} دن`,
    na: "دستیاب نہیں", reasons: { no_schedule: "کوئی شیڈول نہیں", no_baseline: "کوئی منظور شدہ بنیادی شیڈول نہیں", no_forecast: "کوئی متوقع تکمیل نہیں" },
    source: { project_forecast: "منصوبے کی پیش گوئی سے", current_schedule: "موجودہ شیڈول سے" }, baseline: "بنیادی", forecast: "متوقع",
    stale: (days: number) => `پرانا: ${days} دن پرانا`, dataDate: "ڈیٹا کی تاریخ",
    failed: "پڑھا نہیں جا سکا", rest: "باقی حصہ دکھایا گیا ہے", sources: { schedule: "شیڈول", decisions: "فیصلے", controls: "کنٹرول ریکارڈ (خطرات، مسائل، اقدامات، تبدیلیاں)" },
    none: "آپ کے دائرے میں کوئی چیز فیصلے کی منتظر نہیں۔", noProjects: "آپ کے انتظامی دائرے میں کوئی منصوبہ نہیں۔",
    critical: "سنگین", warning: "انتباہ", days: (n: number) => `${n} دن`, due: "مقررہ تاریخ", since: "سے", cost: "درج شدہ مالی اثر",
    labels: { forecast_finish_delayed: "متوقع تکمیل میں تاخیر", forecast_conflict: "تکمیل کے متضاد ذرائع", open_decision: "کھلا فیصلہ", health_red: "سرخ صحت", health_amber: "پیلی صحت", high_risk: "زیادہ خطرہ", critical_issue: "سنگین مسئلہ", overdue_action: "تاخیر شدہ اقدام", open_change: "فیصلے کی منتظر تبدیلی کی درخواست" } as Record<string, string>,
    open: "کھولیں",
  },
};

/** Which project page holds the data behind each kind of item. */
const PAGE: Record<string, string> = { delay: "schedule", forecast_conflict: "schedule", risk: "risks", decision: "controls", health: "controls", issue: "controls", action: "controls", change: "controls" };
const signed = (days: number | null | undefined) => (days === null || days === undefined ? "—" : days > 0 ? `+${days}` : String(days));

export function ExecutiveExceptions({ tenantId }: { tenantId: string }) {
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, COPY);
  const query = trpc.dashboards.executiveExceptions.useQuery({ tenantId });
  if (query.isLoading) return <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="loading" /></div>;
  if (query.error || !query.data) return <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="error" error={query.error} detail={query.error ? getLocalizedProjectError(query.error, isArabic) : undefined} onRetry={() => void query.refetch()} /></div>;
  const data = query.data;
  const href = (kind: string, projectId: string) => `/projects/${tenantId}/${projectId}/${PAGE[kind] ?? "controls"}`;
  return (
    <Card className="mt-6" data-testid="executive-exceptions">
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <p className="text-xs text-muted-foreground" data-as-of>{t.asOf}: {formatDate(data.asOf, language)}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {data.failed.length ? (
          <p role="status" className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground" data-exceptions-failed={data.failed.join(",")}>
            {t.failed}: {data.failed.map(name => t.sources[name]).join("، ")} — {t.rest}
          </p>
        ) : null}
        {!data.projectCount ? <p className="text-sm text-muted-foreground">{t.noProjects}</p> : null}
        {data.delays && data.delays.length ? (
          <div>
            <p className="text-sm font-semibold">{t.delayTitle}</p>
            <ul className="mt-2 space-y-2">
              {data.delays.map(delay => (
                <li key={delay.projectId} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm" data-delay-project={delay.code} data-delay-state={delay.state} data-delay-days={delay.days ?? ""}>
                  <div className="min-w-0">
                    <p className="font-semibold">{delay.code} · {delay.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {delay.state === "unavailable" ? `${t.na}: ${t.reasons[delay.reason ?? "no_forecast"]}`
                        : delay.state === "conflict" ? t.conflict(signed(delay.conflict?.projectForecastDays), signed(delay.conflict?.scheduleDays))
                        : `${t.baseline} ${delay.baselineAt ? formatDate(delay.baselineAt, language) : "—"} · ${t.forecast} ${delay.forecastAt ? formatDate(delay.forecastAt, language) : delay.actualAt ? formatDate(delay.actualAt, language) : "—"}${delay.forecastSource ? ` (${t.source[delay.forecastSource]})` : ""}`}
                    </p>
                    {delay.dataDate ? <p className="mt-1 text-xs text-muted-foreground">{t.dataDate}: {formatDate(delay.dataDate, language)}{delay.stale && delay.dataAgeDays !== null ? <span className="ms-2 font-semibold text-warning-soft-foreground" data-stale>{t.stale(delay.dataAgeDays)}</span> : null}</p> : null}
                  </div>
                  <div className="text-end">
                    <p className="font-semibold">{delay.days === null ? (delay.state === "conflict" ? "⚠" : t.na) : delay.state === "finished" ? t.finished(delay.days) : delay.days > 0 ? t.late(delay.days) : t.onTime(delay.days)}</p>
                    <Link href={href("delay", delay.projectId)} className="text-xs font-semibold text-primary">{t.open}</Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div>
          <p className="text-sm font-semibold">{t.itemsTitle}</p>
          {data.items.length ? (
            <ol className="mt-2 space-y-2">
              {data.items.map(item => (
                <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm" data-item-kind={item.kind} data-item-severity={item.severity} data-item-project={item.projectCode}>
                  <div className="min-w-0">
                    <p><span className={item.severity === "critical" ? "font-semibold text-danger-soft-foreground" : "font-semibold text-warning-soft-foreground"}>{item.severity === "critical" ? t.critical : t.warning}</span> · {t.labels[item.label] ?? item.label} · {item.projectCode}</p>
                    {item.kind === "health" ? null : <p className="mt-1 break-words text-xs text-muted-foreground">{item.kind === "delay" ? t.late(Number(item.detail)) : item.kind === "forecast_conflict" ? t.conflict(...(item.detail.split("/").map(part => signed(part === "?" ? null : Number(part))) as [string, string])) : item.detail}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.impactDays !== null && item.kind !== "delay" ? <span className="me-2">{t.days(item.impactDays)}</span> : null}
                      {item.impactCost !== null ? <span className="me-2">{t.cost}: {formatAmount(item.impactCost, 0)}</span> : null}
                      {item.dueAt ? <span className="me-2">{t.due}: {formatDate(item.dueAt, language)}</span> : null}
                      {item.since ? <span>{t.since}: {formatDate(item.since, language)}</span> : null}
                    </p>
                  </div>
                  <Link href={href(item.kind, item.projectId)} className="text-xs font-semibold text-primary">{t.open}</Link>
                </li>
              ))}
            </ol>
          ) : data.projectCount ? <p className="mt-2 text-sm text-muted-foreground">{t.none}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}
