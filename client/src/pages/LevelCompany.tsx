import React from "react";
import { Link, useParams } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProjectPercentages } from "@/components/pmc/ProjectPercentages";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { EmptyState, ErrorState, LoadingState } from "@/components/ScreenStates";
import { LevelDashboard, LevelSection, NotAvailable, SourceCount, SpiValue, formatIndex, formatMoney, formatPercent, sourceTotal, useSourceCopy } from "@/components/LevelDashboard";
import { SourceNotice } from "@/components/SectionResilience";
import { kpiReasons, kpiValues, levelHref, type ProjectKpi, type ScopeLevels } from "@/lib/levels";
import { TableScroll } from "@/components/ds/TableScroll";
import { useTableSort } from "@/components/ds/DataTable";

// Level 1, the company and the board (view only): every project on one page, read from `scopes.company`. It composes the server's figures;
// it computes no money of its own. A person without company scope is answered with the no-permission sentence, never a 403.

const text = {
  ar: {
    title: "لوحة الشركة ومجلس الإدارة", loading: "جارٍ تحميل لوحة الشركة…",
    totals: "الإجماليات", projects: "المشاريع", profit: "الربح المتوقع (الإجمالي)", late: "مشاريع متأخرة", deviating: "مشاريع بانحراف سلبي",
    multiCurrency: "عملات مختلفة: لا يُجمع الربح", notAvailable: "غير متاح",
    allProjects: "كل المشاريع", project: "المشروع", deviation: "الانحراف (VAC)", cpi: "CPI", spi: "SPI", progress: "التقدم", lateActivities: "أنشطة متأخرة", open: "افتح المشروع",
    commitments: "الالتزامات", commitmentsFailed: "تعذّر تحميل الالتزامات.", activeContracts: "العقود النشطة", approvedOrders: "أوامر الشراء المعتمدة والصادرة", committedCommitments: "الالتزامات المعتمدة", noAmount: "بلا مبالغ",
    emptyTitle: "لا مشاريع بعد", emptyBody: "أضف أول مشروع لتظهر هنا لوحة الشركة.", emptyAction: "إلى سجل المشاريع",
  },
  en: {
    title: "Company and board dashboard", loading: "Loading the company dashboard…",
    totals: "Totals", projects: "Projects", profit: "Expected profit (total)", late: "Late projects", deviating: "Projects with negative variance",
    multiCurrency: "Several currencies: profit is not summed", notAvailable: "Not available",
    allProjects: "All projects", project: "Project", deviation: "Deviation (VAC)", cpi: "CPI", spi: "SPI", progress: "Progress", lateActivities: "Late activities", open: "Open project",
    commitments: "Commitments", commitmentsFailed: "Could not load the commitments.", activeContracts: "Active contracts", approvedOrders: "Approved and issued purchase orders", committedCommitments: "Committed commitments", noAmount: "No amount",
    emptyTitle: "No projects yet", emptyBody: "Add the first project and it appears on this dashboard.", emptyAction: "To the project register",
  },
  ur: {
    title: "کمپنی اور بورڈ کا ڈیش بورڈ", loading: "کمپنی کا ڈیش بورڈ لوڈ ہو رہا ہے…",
    totals: "کل", projects: "پروجیکٹس", profit: "متوقع منافع (کل)", late: "تاخیر کے شکار پروجیکٹس", deviating: "منفی انحراف والے پروجیکٹس",
    multiCurrency: "کئی کرنسیاں: منافع کی جمع نہیں کی جاتی", notAvailable: "دستیاب نہیں",
    allProjects: "تمام پروجیکٹس", project: "پروجیکٹ", deviation: "انحراف (VAC)", cpi: "CPI", spi: "SPI", progress: "پیش رفت", lateActivities: "تاخیر کا شکار سرگرمیاں", open: "پروجیکٹ کھولیں",
    commitments: "ذمہ داریاں", commitmentsFailed: "ذمہ داریاں لوڈ نہیں ہو سکیں۔", activeContracts: "فعال معاہدے", approvedOrders: "منظور شدہ اور جاری کردہ خریداری کے آرڈرز", committedCommitments: "طے شدہ ذمہ داریاں", noAmount: "کوئی رقم نہیں",
    emptyTitle: "ابھی تک کوئی پروجیکٹ نہیں", emptyBody: "پہلا پروجیکٹ شامل کریں، پھر وہ اس ڈیش بورڈ پر ظاہر ہوگا۔", emptyAction: "پروجیکٹ رجسٹر پر جائیں",
  },
};

export default function LevelCompany() {
  const { tenantId = "" } = useParams<{ tenantId: string }>();
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, text);
  const sources = useSourceCopy(isArabic);
  const query = trpc.scopes.company.useQuery({ tenantId }, { enabled: Boolean(tenantId) });
  const commitments = trpc.levelReads.companyCommitments.useQuery({ tenantId }, { enabled: Boolean(tenantId) });
  const dashboard = (body: React.ReactNode) => <LevelDashboard level="company" tenantId={tenantId} title={t.title}>{body}</LevelDashboard>;
  if (query.isLoading) return dashboard(<LoadingState isArabic={isArabic} label={t.loading} />);
  if (query.error || !query.data) return dashboard(<ErrorState isArabic={isArabic} error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />);
  const data: ScopeLevels["company"] = query.data;
  const rows = data.projects;
  const lateCount = rows.filter(row => row.sources.schedule === "ok" && row.overdueActivities > 0).length;
  const late = sourceTotal(sources, "schedule", data.totals.coverage.sources.schedule, data.totals.projectCount, lateCount);
  const deviatingCount = rows.filter(row => { const vac = kpiValues(row).vac; return vac !== null && vac < 0; }).length;
  if (rows.length === 0) {
    return dashboard(<EmptyState isArabic={isArabic} title={t.emptyTitle} body={t.emptyBody} action={{ label: t.emptyAction, href: `/projects/${tenantId}` }} />);
  }
  return dashboard(<>
    <LevelSection id="company-totals" title={t.totals}>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Figure label={t.projects} value={String(data.totals.projectCount)} />
        <Figure label={t.profit} value={profitLabel(data.totals, t)} />
        <Figure label={t.late} value={late.value} note={late.note} state={late.state} />
        <Figure label={t.deviating} value={String(deviatingCount)} />
      </dl>
    </LevelSection>
    <ProjectPercentages tenantId={tenantId} id="company-percentages" />
    <LevelSection id="company-projects" title={t.allProjects}>
      <ProjectTable rows={rows} currency={data.totals.currency} isArabic={isArabic} t={t} tenantId={tenantId} />
    </LevelSection>
    <LevelSection id="company-commitments" title={t.commitments}>
      <SourceNotice query={commitments} isArabic={isArabic} title={t.commitments} fallback={t.commitmentsFailed} />
      {commitments.isLoading ? <LoadingState isArabic={isArabic} label={t.loading} />
        : commitments.data ? <dl className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Figure label={t.activeContracts} value={commitmentValue(commitments.data.contracts, t)} />
            <Figure label={t.approvedOrders} value={commitmentValue(commitments.data.purchaseOrders, t)} />
            <Figure label={t.committedCommitments} value={commitmentValue(commitments.data.commitments, t)} />
          </dl>
        : null}
    </LevelSection>
  </>);
}

/** The count, then the amount in each currency it is in. Several currencies are listed side by side; they are never added together. */
function commitmentValue(figure: { count: number; byCurrency: readonly { currency: string; amount: number }[] }, t: typeof text.ar): string {
  if (figure.byCurrency.length === 0) return figure.count === 0 ? "0" : t.noAmount;
  return `${figure.count} — ${figure.byCurrency.map(item => formatMoney(item.amount, item.currency)).join(" · ")}`;
}

/** Three cases the server distinguishes: a sum (one currency), projects in several currencies (no sum), or no figure computed. */
function profitLabel(totals: ScopeLevels["company"]["totals"], t: typeof text.ar): string {
  if (totals.expectedProfit !== null && totals.currency !== null) return formatMoney(totals.expectedProfit, totals.currency);
  return totals.currency === null ? t.multiCurrency : t.notAvailable;
}

export function Figure({ label, value, note, state }: { label: string; value: string; note?: string | null; state?: string }) {
  // Q-102: a «not available» figure reads as text, not as a large number; `note` says what the figure covers (its formula or its projects)
  const unavailable = state !== undefined && state !== "ok";
  return <div className="rounded-xl bg-muted p-4 ring-1 ring-border" data-figure-state={state}><dt className="text-xs font-semibold text-muted-foreground">{label}</dt><dd className={`mt-1 ${unavailable ? "text-sm text-muted-foreground" : "text-lg text-foreground"} font-semibold tabular-nums`}>{/* a figure such as "-2,356,758 SAR" keeps its own order inside a right-to-left page, on one line (owner's order 15-12) */}<bdi dir={unavailable ? undefined : "ltr"} className={unavailable ? undefined : "whitespace-nowrap"}>{value}</bdi>{note ? <span className="mt-1 block text-xs font-normal text-muted-foreground" data-figure-note>{note}</span> : null}</dd></div>;
}

function ProjectTable({ rows, currency, isArabic, t, tenantId }: { rows: ProjectKpi[]; currency: string | null; isArabic: boolean; t: typeof text.ar; tenantId: string }) {
  const comparison = useTableSort(rows, { project: row => `${row.code} ${row.name}`, profit: row => kpiValues(row).profit, deviation: row => kpiValues(row).vac, cpi: row => kpiValues(row).cpi, spi: row => kpiValues(row).spi, progress: row => kpiValues(row).progress, late: row => (row.sources.schedule === "ok" ? row.overdueActivities : null) });
  return <div>
    <TableScroll label={t.allProjects}>
    <table className="w-full min-w-[640px] text-sm">
      <thead className="text-start text-xs text-muted-foreground">
        <tr>
          <th scope="col" aria-sort={comparison.ariaSort("project")} className="py-1 text-start">{comparison.header("project", t.project)}</th>
          <th scope="col" aria-sort={comparison.ariaSort("profit")} className="py-1 text-start">{comparison.header("profit", t.profit)}</th>
          <th scope="col" aria-sort={comparison.ariaSort("deviation")} className="py-1 text-start">{comparison.header("deviation", t.deviation)}</th>
          <th scope="col" aria-sort={comparison.ariaSort("cpi")} className="py-1 text-start">{comparison.header("cpi", t.cpi)}</th>
          <th scope="col" aria-sort={comparison.ariaSort("spi")} className="py-1 text-start">{comparison.header("spi", t.spi)}</th>
          <th scope="col" aria-sort={comparison.ariaSort("progress")} className="py-1 text-start">{comparison.header("progress", t.progress)}</th>
          <th scope="col" aria-sort={comparison.ariaSort("late")} className="py-1 text-start">{comparison.header("late", t.lateActivities)}</th>
          <th scope="col" className="py-2 text-start"><span className="sr-only">{t.open}</span></th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {comparison.rows.map(row => {
          const value = kpiValues(row);
          const why = kpiReasons(row);
          return <tr key={row.projectId} data-project-row={row.projectId}>
            <th scope="row" className="py-3 text-start font-medium">{row.code} · {row.name}</th>
            <td className="py-3 pe-4" data-kpi="profit">{value.profit === null ? <NotAvailable isArabic={isArabic} reason={why.profit} inTable /> : <bdi>{formatMoney(value.profit, row.currency)}</bdi>}</td>
            <td className={`py-3 pe-4 ${value.vac !== null && value.vac < 0 ? "font-semibold text-danger-soft-foreground" : ""}`}>{value.vac === null ? <NotAvailable isArabic={isArabic} reason={why.vac} inTable /> : <bdi>{formatMoney(value.vac, row.currency)}</bdi>}</td>
            <td className="py-3 pe-4" data-kpi="cpi">{value.cpi === null ? <NotAvailable isArabic={isArabic} reason={why.cpi} inTable /> : <bdi>{formatIndex(value.cpi)}</bdi>}</td>
            <td className="py-3 pe-4" data-kpi="spi">{value.spi === null ? <NotAvailable isArabic={isArabic} reason={why.spi} inTable /> : <SpiValue value={value.spi} source={value.spiSource} isArabic={isArabic} />}</td>
            <td className="py-3 pe-4" data-kpi="progress">{value.progress === null ? <NotAvailable isArabic={isArabic} reason={why.progress} inTable /> : formatPercent(value.progress)}</td>
            <td className="py-3 pe-4"><SourceCount source="schedule" state={row.sources.schedule} value={row.overdueActivities} isArabic={isArabic} /></td>
            <td className="py-3"><Link href={levelHref(tenantId, "project", row.projectId)} className="inline-flex min-h-[44px] items-center font-semibold text-primary">{t.open}</Link></td>
          </tr>;
        })}
      </tbody>
    </table>
    </TableScroll>
    {currency === null && <p className="mt-2 text-xs text-muted-foreground">{t.multiCurrency}</p>}
  </div>;
}
