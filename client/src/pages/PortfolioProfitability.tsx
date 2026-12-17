import { ExportExcelButton } from "@/components/ExportExcelButton";
import { useLanguage } from "@/contexts/LanguageContext";
import { type ExportColumn } from "@/lib/excelExport";
import { formatMoney, trend } from "@/lib/profitabilityView";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { TrendingUp } from "lucide-react";
import React from "react";
import { Link } from "wouter";
import { profitReasonText } from "@/lib/profitReasons";
import { pickLanguage } from "@/lib/language";
import { formatDate } from "@/components/ds/format";
import { useTableSort } from "@/components/ds/DataTable";

const text = {
  ar: { title: "ربحية المشاريع", note: "المشاريع الخاسرة أو المتجهة للخسارة أولًا. الحركة منذ آخر لقطة شهرية.", project: "المشروع", fpac: "الربح المتوقع (FPAC)", movement: "الحركة", total: "إجمالي الربح المتوقع", loading: "جارٍ احتساب الربحية…", empty: "لا مشاريع نشطة ضمن نطاقك.", mixed: "مشاريع بعملات مختلفة: لا يُعرض إجمالي واحد.", unavailable: "مشاريع تعذر احتسابها", none: "لا لقطة سابقة", open: "فتح", formula: "FPAC = قيمة العقد المعدّلة − التكلفة المتوقعة عند الإنجاز (EAC)", since: "منذ لقطة", stale: (days: number) => `قديمة: عمرها ${days} يومًا` },
  en: { title: "Project profitability", note: "Losing or loss-bound projects first. Movement is since the last monthly snapshot.", project: "Project", fpac: "Forecast profit (FPAC)", movement: "Movement", total: "Total forecast profit", loading: "Calculating profitability…", empty: "No active projects in your scope.", mixed: "Projects use different currencies: no single total is shown.", unavailable: "Projects that could not be calculated", none: "No earlier snapshot", open: "Open", formula: "FPAC = adjusted contract value − estimate at completion (EAC)", since: "Since snapshot of", stale: (days: number) => `Stale: ${days} days old` }, ur: { title: "پروجیکٹ کی منافع بخشی", note: "خسارے والے یا خسارے کی طرف جانے والے پروجیکٹس پہلے۔ تبدیلی آخری ماہانہ اسنیپ شاٹ کے بعد سے ہے۔", project: "پروجیکٹ", fpac: "متوقع منافع (FPAC)", movement: "تبدیلی", total: "کل متوقع منافع", loading: "منافع بخشی کا حساب ہو رہا ہے…", empty: "آپ کے دائرہ کار میں کوئی فعال پروجیکٹ نہیں۔", mixed: "پروجیکٹس مختلف کرنسیاں استعمال کرتے ہیں: کوئی واحد مجموعہ نہیں دکھایا جاتا۔", unavailable: "وہ پروجیکٹس جن کا حساب نہیں ہو سکا", none: "کوئی پچھلا اسنیپ شاٹ نہیں", open: "کھولیں", formula: "FPAC = ترمیم شدہ معاہدے کی قیمت − تکمیل پر متوقع لاگت (EAC)", since: "اسنیپ شاٹ سے", stale: (days: number) => `پرانا: ${days} دن پرانا` },
};

// Q-102: snapshots are taken monthly, so a movement measured from one older than 45 days is flagged stale with its age.
const STALE_SNAPSHOT_DAYS = 45;
const DAY_MS = 24 * 60 * 60 * 1000;
export function snapshotAgeDays(since: string, now: Date) { return Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / DAY_MS)); }

export function PortfolioProfitability({ tenantId }: { tenantId: string }) {
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, text);
  const query = trpc.profitability.portfolio.useQuery({ tenantId });
  const projects = query.data?.projects ?? [];
  const now = new Date();
  // The "Open" link column is navigation, not data, so it is not exported.
  const ranking = useTableSort(projects, { project: (row: (typeof projects)[number]) => `${row.code} ${row.name}`, fpac: (row: (typeof projects)[number]) => row.fpac, movement: (row: (typeof projects)[number]) => row.movement });
  const exportColumns: ExportColumn<(typeof projects)[number]>[] = [
    { header: t.project, value: project => `${project.code} · ${project.name}`, kind: "text" },
    // Money is exported in the company's base currency (the riyal, V1): the export header names it.
    { header: t.fpac, value: project => project.fpac, kind: "money" },
    { header: t.movement, value: project => project.movement, kind: "money" },
  ];
  return (
    <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-border" aria-label={t.title}>
      <div className="flex items-center gap-3"><TrendingUp className="text-primary" /><div><h2 className="font-semibold">{t.title}</h2><p className="text-xs text-muted-foreground">{t.note}</p><p className="text-xs text-muted-foreground" data-portfolio-formula>{t.formula}</p></div></div>
      {query.isLoading && <p role="status" className="mt-3 text-sm text-muted-foreground">{t.loading}</p>}
      {query.error && <p role="alert" className="mt-3 text-sm text-danger-soft-foreground">{getLocalizedProjectError(query.error, isArabic)}</p>}
      {query.data && (
        <div className="mt-3">
          <div className="flex justify-end">
            <ExportExcelButton fileName="portfolio-profitability" sheetName={t.title} title={t.title} rows={ranking.rows} columns={exportColumns} emptyHint={{ ar: "أضف مشروعًا بقيمة عقد وميزانية من «المشاريع» لتظهر ربحيته هنا", en: "Add a project with a contract value and a budget under “Projects” to see its profitability here", ur: "یہاں منافع دیکھنے کے لیے «پروجیکٹس» میں معاہدے کی قیمت اور بجٹ کے ساتھ پروجیکٹ شامل کریں" }} />
          </div>
          {query.data.projects.length === 0 && query.data.unavailable.length === 0 ? <p className="text-sm text-muted-foreground">{t.empty}</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-muted-foreground"><th aria-sort={ranking.ariaSort("project")} className="py-1 text-start">{ranking.header("project", t.project)}</th><th aria-sort={ranking.ariaSort("fpac")} className="text-start">{ranking.header("fpac", t.fpac)}</th><th aria-sort={ranking.ariaSort("movement")} className="text-start">{ranking.header("movement", t.movement)}</th><th><span className="sr-only">{pickLanguage(language, { ar: "فتح", en: "Open", ur: "کھولیں" })}</span></th></tr></thead>
              <tbody>
                {ranking.rows.map(project => {
                  const tr = project.movement === null ? null : trend(project.movement);
                  return (
                    <tr key={project.projectId} className="border-t" data-testid="portfolio-row">
                      <td className="py-1.5">{project.code} · {project.name}</td>
                      <td className={project.fpac < 0 ? "font-bold text-danger-soft-foreground" : "font-semibold text-success-soft-foreground"}>{formatMoney(project.fpac, project.currency, isArabic)}</td>
                      <td className={tr ? { good: "text-success-soft-foreground", bad: "text-danger-soft-foreground", flat: "text-muted-foreground" }[tr.tone] : "text-xs text-muted-foreground"} data-movement-reason={project.movement === null ? (project.movementReason ?? undefined) : undefined}>
                        {tr && project.movement !== null ? `${tr.arrow} ${formatMoney(project.movement, project.currency, isArabic)}` : ((project.movementReason && project.movementReason !== "NO_PREVIOUS_SNAPSHOT" ? profitReasonText(language, project.movementReason) : null) ?? t.none)}
                        {project.movement !== null && project.movementSince ? (() => { const age = snapshotAgeDays(project.movementSince, now); return <span className="block text-xs text-muted-foreground" data-movement-since={project.movementSince}>{t.since} <bdi>{formatDate(project.movementSince, language)}</bdi>{age > STALE_SNAPSHOT_DAYS ? <span className="ms-1 font-semibold text-warning-soft-foreground" data-movement-stale={age}>({t.stale(age)})</span> : null}</span>; })() : null}
                      </td>
                      <td><Link className="text-primary underline" href={`/projects/${tenantId}/${project.projectId}/profitability`}>{t.open}</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {query.data.total ? <p className="mt-3 text-sm">{t.total}: <b data-testid="portfolio-total">{query.data.total.currency ? formatMoney(query.data.total.fpac, query.data.total.currency, isArabic) : "—"}</b></p> : <p className="mt-3 text-sm text-warning-soft-foreground">{t.mixed}</p>}
          {query.data.unavailable.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{t.unavailable}: {query.data.unavailable.map(item => { const why = profitReasonText(language, item.reason); return why ? `${item.code} (${why})` : item.code; }).join("، ")}</p>}
        </div>
      )}
    </section>
  );
}
