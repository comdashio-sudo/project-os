// Work order 22: the three percentages (site, consultant, monthly report) and the differences between them, for the project and by zone or block.
// One read (pmcSite.percentages); shown in the PMC page, the site ↔ consultant screen and the levels.
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, DataTable, Segmented, SkeletonRows, formatPercent, type BadgeTone } from "@/components/ds";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { SourceNotice } from "@/components/SectionResilience";
import { wo22Text } from "@/lib/wo22Text";
import React, { useState } from "react";

type Shares = { units: number; site: number; consultant: number; monthly: number; siteMinusConsultant: number; siteMinusMonthly: number; consultantMinusMonthly: number };

/** A difference in points: positive means the first source is ahead. Two points or more is worth a look. */
export function differenceTone(points: number): BadgeTone { const size = Math.abs(points); return size < 0.5 ? "neutral" : size < 2 ? "info" : "warning"; }
const signed = (points: number) => `${points > 0 ? "+" : ""}${formatPercent(points)}`;

/** `onOpenMatching`: on the comparison screen the readiness hints switch to its Matching tab; elsewhere they link to that tab. */
export function SourcePercentages({ tenantId, projectId, levels = true, onOpenMatching }: { tenantId: string; projectId: string; levels?: boolean; onOpenMatching?: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, wo22Text);
  const query = trpc.pmcSite.percentages.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId) });
  const [level, setLevel] = useState<"zone" | "block">("zone");
  if (query.isLoading) return <SkeletonRows rows={2} />;
  if (query.error) return <SourceNotice query={query} isArabic={language === "ar"} title={t.percentagesTitle} />;
  if (!query.data) return null;
  const { project, byZone, byBlock, readiness } = query.data;
  // I3 04-12 17:38 ب (3): a source with no record at all has no figure — «data not available», never 0.00% beside another source's real number
  const records = readiness.records ?? { site: 1, consultant: 1, monthly: 1 };
  const has = { site: records.site > 0 && readiness.siteActivities > 0, consultant: records.consultant > 0, monthly: records.monthly > 0 };
  const kpis: Array<{ key: "site" | "consultant" | "monthly"; label: string; value: number }> = [
    { key: "site", label: t.sources.site, value: project.site * 100 },
    { key: "consultant", label: t.sources.consultant, value: project.consultant * 100 },
    { key: "monthly", label: t.sources.monthly, value: project.monthly * 100 },
  ];
  const diffs = [
    { key: "sc", label: t.siteMinusConsultant, value: project.siteMinusConsultant * 100, known: has.site && has.consultant },
    { key: "sm", label: t.siteMinusMonthly, value: project.siteMinusMonthly * 100, known: has.site && has.monthly },
    { key: "cm", label: t.consultantMinusMonthly, value: project.consultantMinusMonthly * 100, known: has.consultant && has.monthly },
  ];
  const cell = (known: boolean, value: number) => (known ? formatPercent(value) : "—");
  const rows = (level === "zone" ? byZone : byBlock).map((row: Shares & { key: string }) => ({ ...row }));
  return (
    <div className="flex flex-col gap-4" data-testid="source-percentages">
      {((readiness.siteActivities > 0 && readiness.confirmedLinks === 0) || readiness.unlinkedColumns > 0) && (
        <div role="note" className="flex flex-col gap-2 rounded-[var(--radius)] border border-border bg-muted p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            {readiness.siteActivities > 0 && readiness.confirmedLinks === 0 && <p>{t.readinessLinks}</p>}
            {readiness.unlinkedColumns > 0 && <p>{t.readinessColumns(readiness.unlinkedColumns)}</p>}
          </div>
          {onOpenMatching
            ? <Button variant="secondary" onClick={onOpenMatching}>{t.openMatching}</Button>
            : <Link href={`/projects/${tenantId}/${projectId}/site-consultant?tab=matching`}><Button variant="secondary">{t.openMatching}</Button></Link>}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {kpis.map(kpi => (
          <Card key={kpi.key} as="div"><CardBody className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{kpi.label}</span>
            {has[kpi.key]
              ? <span className="text-2xl font-semibold tabular-nums" data-testid={`percent-${kpi.key}`}>{formatPercent(kpi.value)}</span>
              : <span className="flex flex-col" data-testid={`percent-${kpi.key}`} data-unavailable><span className="text-lg font-semibold">{t.sourceUnavailable}</span><span className="text-sm text-muted-foreground">{t.sourceNoRecords[kpi.key]}</span></span>}
            <span className="text-xs text-muted-foreground" data-source-definition={kpi.key}>{t.sourceDefinitions[kpi.key]}</span>
          </CardBody></Card>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">{diffs.map(diff => diff.known
        ? <Badge key={diff.key} tone={differenceTone(diff.value)}>{diff.label}: <span className="tabular-nums" dir="ltr">{signed(diff.value)}</span></Badge>
        : <Badge key={diff.key} tone="neutral"><span data-difference-unavailable title={t.differenceUnavailable}>{diff.label}: —</span></Badge>)}</div>
      {levels && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2"><CardTitle>{level === "zone" ? t.byZone : t.byBlock}</CardTitle><Segmented label={t.byZone} layout="grid" columns={2} value={level} onValueChange={value => setLevel(value as "zone" | "block")} options={[{ value: "zone", label: t.byZone }, { value: "block", label: t.byBlock }]} /></CardHeader>
          <DataTable caption={level === "zone" ? t.byZone : t.byBlock} rowKey={row => String(row.key)} rows={rows} columns={[
            { key: "key", header: level === "zone" ? t.columns.zone : t.columns.block },
            { key: "units", header: t.units, numeric: true },
            { key: "site", header: t.sources.site, numeric: true, render: row => cell(has.site, row.site * 100) },
            { key: "consultant", header: t.sources.consultant, numeric: true, render: row => cell(has.consultant, row.consultant * 100) },
            { key: "monthly", header: t.sources.monthly, numeric: true, render: row => cell(has.monthly, row.monthly * 100) },
            { key: "siteMinusConsultant", header: t.siteMinusConsultant, numeric: true, render: row => (diffs[0].known ? <Badge tone={differenceTone(row.siteMinusConsultant * 100)}><span dir="ltr">{signed(row.siteMinusConsultant * 100)}</span></Badge> : "—") },
          ]} />
        </Card>
      )}
    </div>
  );
}
