// D-6: the three percentages (site, consultant, monthly report) and the differences between them, per project, for the company and portfolio levels. One read
// (pmcSite.percentagesByProject): only the projects this person may read PMC on, and only those with villas. Nothing to show: the section is left out.
import React from "react";
import { Link } from "wouter";
import { Badge, formatPercent } from "@/components/ds";
import { TableSortScope } from "@/components/ds/DataTable";
import { TableScroll } from "@/components/ds/TableScroll";
import { LevelSection } from "@/components/LevelDashboard";
import { SourceNotice } from "@/components/SectionResilience";
import { differenceTone } from "@/components/pmc/SourcePercentages";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { wo22Text } from "@/lib/wo22Text";

const signed = (points: number) => `${points > 0 ? "+" : ""}${formatPercent(points)}`;

export function ProjectPercentages({ tenantId, id }: { tenantId: string; id: string }) {
  const { language } = useLanguage(); const t = pickLanguage(language, wo22Text);
  const project = pickLanguage(language, { ar: "المشروع", en: "Project", ur: "پروجیکٹ" });
  const query = trpc.pmcSite.percentagesByProject.useQuery({ tenantId }, { enabled: Boolean(tenantId) });
  if (query.isSuccess && !query.data.length) return null;
  // COO-02 (owner decision 2026-12-21, GPT-D93 option 2): a role without project.pmc.read (e.g. EXECUTIVE, board member) is refused by the server, and the card is
  // left out for them rather than showing a «no permission» message. UI only: the server's refusal is unchanged. Any other failure still shows its notice.
  if ((query.error as { data?: { code?: string } } | null)?.data?.code === "FORBIDDEN") return null;
  return (
    <LevelSection id={id} title={t.percentagesTitle}>
      <SourceNotice query={query} isArabic={language === "ar"} title={t.percentagesTitle} />
      {query.data?.length ? (
        <TableSortScope rows={query.data} readers={{ project: row => row.code, site: row => row.site, consultant: row => row.consultant, monthly: row => row.monthly, siteMinusConsultant: row => row.siteMinusConsultant, siteMinusMonthly: row => row.siteMinusMonthly }}>{sorted => <TableScroll label={t.percentagesTitle}>
          <table className="w-full min-w-[640px] text-sm" data-testid="project-percentages">
            <thead className="text-[13px] text-muted-foreground"><tr>
              <th scope="col" aria-sort={sorted.ariaSort("project")} className="py-2 text-start">{sorted.header("project", project)}</th>
              <th scope="col" aria-sort={sorted.ariaSort("site")} className="py-2 text-start">{sorted.header("site", t.sources.site)}</th><th scope="col" aria-sort={sorted.ariaSort("consultant")} className="py-2 text-start">{sorted.header("consultant", t.sources.consultant)}</th><th scope="col" aria-sort={sorted.ariaSort("monthly")} className="py-2 text-start">{sorted.header("monthly", t.sources.monthly)}</th>
              <th scope="col" aria-sort={sorted.ariaSort("siteMinusConsultant")} className="py-2 text-start">{sorted.header("siteMinusConsultant", t.siteMinusConsultant)}</th><th scope="col" aria-sort={sorted.ariaSort("siteMinusMonthly")} className="py-2 text-start">{sorted.header("siteMinusMonthly", t.siteMinusMonthly)}</th>
            </tr></thead>
            <tbody className="divide-y divide-border">{sorted.rows.map(row => (
              <tr key={row.projectId}>
                <th scope="row" className="py-3 text-start font-medium"><Link href={`/levels/${tenantId}/projects/${row.projectId}`} className="inline-flex min-h-11 items-center hover:underline">{row.code} · {row.name}</Link></th>
                <td className="py-3">{formatPercent(row.site * 100)}</td><td className="py-3">{formatPercent(row.consultant * 100)}</td><td className="py-3">{formatPercent(row.monthly * 100)}</td>
                <td className="py-3"><Badge tone={differenceTone(row.siteMinusConsultant * 100)}>{signed(row.siteMinusConsultant * 100)}</Badge></td>
                <td className="py-3"><Badge tone={differenceTone(row.siteMinusMonthly * 100)}>{signed(row.siteMinusMonthly * 100)}</Badge></td>
              </tr>
            ))}</tbody>
          </table>
        </TableScroll>}</TableSortScope>
      ) : null}
    </LevelSection>
  );
}
