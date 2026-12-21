// Q-102 (batch 5): productivity of labour and equipment on the executive dashboard, for the projects the executive's own executive.read covers
// (dashboards.executiveProductivity → the same per-project figures as the PMO board, from the sent daily reports, #762).
// Productivity is a quantity per hour in each activity's own unit, so no figure is added across activities or projects: the portfolio line only
// counts activities (below target / with a target) and projects (with figures / without, and why). Each project names its activity furthest below
// target with its own unit and links to the project's productivity page. A project without figures says why instead of a 0.
import React from "react";
import { Link } from "wouter";
import { formatAmount, formatNumber } from "@/components/ds/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionMessage } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { periodFor, siteToday } from "@/lib/periodRange";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { activityItemLabel } from "@shared/activityCodes";

type Unit = "m2" | "m3" | "lm" | "piece" | "ton" | "kg";
type Worst = { activityCode: string; name: string; nameEn: string | null; measureUnit: Unit | null; actual: number; target: number; variancePercent: number } | null;
type Resource = { measured: number; withTarget: number; belowTarget: number; incomplete: number; worst: Worst };
export type ExecutiveProductivityProject = { projectId: string; code: string; name: string; reason: "no_pmc_access" | "source_failed" | null; summary: { activities: number; labour: Resource; equipment: Resource; reason: "no_reports" | null } | null };
type Reason = "no_pmc_access" | "source_failed" | "no_reports";

/** The portfolio line: counts only (never a sum of productivities in different units), and the projects without figures by reason. */
export function rollupProductivity(projects: ExecutiveProductivityProject[]) {
  const withFigures = projects.filter(project => project.summary && !project.summary.reason);
  const count = (pick: (project: ExecutiveProductivityProject) => Resource) => withFigures.reduce((total, project) => ({ below: total.below + pick(project).belowTarget, withTarget: total.withTarget + pick(project).withTarget, incomplete: total.incomplete + pick(project).incomplete }), { below: 0, withTarget: 0, incomplete: 0 });
  const missing = new Map<Reason, string[]>();
  for (const project of projects) {
    const reason: Reason | null = project.reason ?? project.summary?.reason ?? (project.summary ? null : "source_failed");
    if (reason) missing.set(reason, [...(missing.get(reason) ?? []), project.code]);
  }
  return { total: projects.length, withFigures: withFigures.length, labour: count(project => project.summary!.labour), equipment: count(project => project.summary!.equipment), missing };
}

const COPY = {
  ar: {
    title: "الإنتاجية: العمالة والمعدات", period: "الفترة", sub: "من التقارير اليومية المرسلة: الكمية ÷ ساعات العمالة أو المعدات للنشاط نفسه في التقرير نفسه. لكل نشاط وحدته، فلا تُجمع الأنشطة ولا المشاريع؛ تُعدّ فقط.",
    covered: (n: number, total: number) => `مشاريع بأرقام: ${n} من ${total}`, labour: "العمالة", equipment: "المعدات",
    below: (below: number, withTarget: number) => `${below} نشاطًا دون المستهدف من ${withTarget} لها مستهدف`, incomplete: (n: number) => `${n} ببيانات غير مكتملة`,
    noTarget: "لا مستهدف محدَّد لأي نشاط", worst: "الأبعد عن المستهدف", none: "لا نشاط دون المستهدف", vs: "مقابل", perLabour: "ساعة عامل", perEquipment: "ساعة معدة",
    units: { m2: "م²", m3: "م³", lm: "م.ط", piece: "قطعة", ton: "طن", kg: "كجم" } as Record<Unit, string>, noUnit: "بلا وحدة",
    na: "غير متاح", reasons: { no_pmc_access: "لا صلاحية قراءة بيانات PMC", source_failed: "تعذّرت قراءة التقارير", no_reports: "لا تقارير يومية مرسلة في الفترة" } as Record<Reason, string>,
    noProjects: "لا مشاريع ضمن نطاق صلاحيتك التنفيذية.", open: "افتح",
  },
  en: {
    title: "Productivity: labour and equipment", period: "Period", sub: "From the sent daily reports: quantity ÷ the labour or equipment hours of the same activity in the same report. Each activity has its own unit, so activities and projects are never added up — only counted.",
    covered: (n: number, total: number) => `Projects with figures: ${n} of ${total}`, labour: "Labour", equipment: "Equipment",
    below: (below: number, withTarget: number) => `${below} activities below target of ${withTarget} with a target`, incomplete: (n: number) => `${n} with incomplete data`,
    noTarget: "No activity has a target set", worst: "Furthest below target", none: "No activity below target", vs: "vs", perLabour: "labour hour", perEquipment: "equipment hour",
    units: { m2: "m²", m3: "m³", lm: "lm", piece: "piece", ton: "ton", kg: "kg" } as Record<Unit, string>, noUnit: "no unit",
    na: "Not available", reasons: { no_pmc_access: "no permission to read PMC data", source_failed: "the reports could not be read", no_reports: "no sent daily report in the period" } as Record<Reason, string>,
    noProjects: "No projects in your executive scope.", open: "Open",
  },
  ur: {
    title: "پیداواریت: مزدور اور مشینیں", period: "مدت", sub: "بھیجی گئی روزانہ رپورٹوں سے: مقدار ÷ اسی رپورٹ میں اسی سرگرمی کے مزدور یا مشین کے گھنٹے۔ ہر سرگرمی کی اپنی اکائی ہے، اس لیے سرگرمیاں اور منصوبے جمع نہیں ہوتے، صرف گنے جاتے ہیں۔",
    covered: (n: number, total: number) => `اعداد والے منصوبے: ${total} میں سے ${n}`, labour: "مزدور", equipment: "مشینیں",
    below: (below: number, withTarget: number) => `ہدف والی ${withTarget} میں سے ${below} سرگرمیاں ہدف سے کم`, incomplete: (n: number) => `${n} نامکمل ڈیٹا کے ساتھ`,
    noTarget: "کسی سرگرمی کا ہدف مقرر نہیں", worst: "ہدف سے سب سے دور", none: "کوئی سرگرمی ہدف سے کم نہیں", vs: "بمقابلہ", perLabour: "مزدور گھنٹہ", perEquipment: "مشین گھنٹہ",
    units: { m2: "م²", m3: "م³", lm: "م.ط", piece: "عدد", ton: "ٹن", kg: "کلوگرام" } as Record<Unit, string>, noUnit: "اکائی نہیں",
    na: "دستیاب نہیں", reasons: { no_pmc_access: "PMC ڈیٹا پڑھنے کی اجازت نہیں", source_failed: "رپورٹیں نہیں پڑھی جا سکیں", no_reports: "مدت میں کوئی روزانہ رپورٹ نہیں بھیجی گئی" } as Record<Reason, string>,
    noProjects: "آپ کے انتظامی دائرے میں کوئی منصوبہ نہیں۔", open: "کھولیں",
  },
};

export function ExecutiveProductivity({ tenantId }: { tenantId: string }) {
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, COPY);
  const range = periodFor("thisMonth", siteToday());
  const query = trpc.dashboards.executiveProductivity.useQuery({ tenantId, ...range });
  if (query.isLoading) return <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="loading" /></div>;
  if (query.error || !query.data) return <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="error" error={query.error} detail={query.error ? getLocalizedProjectError(query.error, isArabic) : undefined} onRetry={() => void query.refetch()} /></div>;
  const projects = query.data.projects as ExecutiveProductivityProject[];
  const roll = rollupProductivity(projects);
  const worstText = (worst: Worst, per: string) => worst
    ? <span><span className="font-medium">{activityItemLabel(worst.activityCode, language === "en" ? worst.nameEn ?? worst.name : worst.name, " · ")}</span>{" "}
      <bdi className="font-semibold text-danger-soft-foreground">{formatAmount(worst.actual, 3)}</bdi> {worst.measureUnit ? t.units[worst.measureUnit] : t.noUnit}/{per} {t.vs} <bdi>{formatAmount(worst.target, 3)}</bdi> (<bdi>{formatNumber(worst.variancePercent, 1)}%</bdi>)</span>
    : t.none;
  // no target on any activity: say so, never «0 below target of 0»
  const resourceLine = (label: string, resource: Resource, per: string) => <p className="mt-1 text-xs" data-resource={label}>
    <span className="text-muted-foreground">{label} · </span>{resource.withTarget ? <><span className="text-muted-foreground">{t.below(resource.belowTarget, resource.withTarget)} · {t.worst}: </span>{worstText(resource.worst, per)}</> : <span className="text-muted-foreground">{t.noTarget}</span>}
    {resource.incomplete ? <span className="text-muted-foreground"> · {t.incomplete(resource.incomplete)}</span> : null}</p>;
  return (
    <Card className="mt-6" data-testid="executive-productivity">
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <p className="text-xs text-muted-foreground" data-period={`${query.data.from}..${query.data.to}`}>{t.period}: <bdi>{query.data.from}</bdi> – <bdi>{query.data.to}</bdi></p>
        <p className="max-w-3xl text-xs text-muted-foreground">{t.sub}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {!roll.total ? <p className="text-sm text-muted-foreground">{t.noProjects}</p> : (
          <div className="grid gap-3 rounded-lg bg-muted p-3 text-sm sm:grid-cols-3" data-productivity-rollup>
            <p className="font-semibold" data-covered={`${roll.withFigures}/${roll.total}`}>{t.covered(roll.withFigures, roll.total)}</p>
            <p data-labour-below={`${roll.labour.below}/${roll.labour.withTarget}`}><span className="block text-xs text-muted-foreground">{t.labour}</span>{!roll.withFigures ? t.na : roll.labour.withTarget ? t.below(roll.labour.below, roll.labour.withTarget) : t.noTarget}{roll.labour.incomplete ? <span className="block text-xs text-muted-foreground">{t.incomplete(roll.labour.incomplete)}</span> : null}</p>
            <p data-equipment-below={`${roll.equipment.below}/${roll.equipment.withTarget}`}><span className="block text-xs text-muted-foreground">{t.equipment}</span>{!roll.withFigures ? t.na : roll.equipment.withTarget ? t.below(roll.equipment.below, roll.equipment.withTarget) : t.noTarget}{roll.equipment.incomplete ? <span className="block text-xs text-muted-foreground">{t.incomplete(roll.equipment.incomplete)}</span> : null}</p>
          </div>
        )}
        <ul className="space-y-2">
          {projects.map(project => {
            const reason: Reason | null = project.reason ?? project.summary?.reason ?? (project.summary ? null : "source_failed");
            return (
              <li key={project.projectId} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm" data-prod-project={project.code} data-prod-reason={reason ?? ""}>
                <div className="min-w-0">
                  <p className="font-semibold">{project.code} · {project.name}</p>
                  {reason || !project.summary ? <p className="mt-1 text-xs text-muted-foreground">{t.na}: {t.reasons[reason ?? "source_failed"]}</p> : <>
                    {resourceLine(t.labour, project.summary.labour, t.perLabour)}
                    {resourceLine(t.equipment, project.summary.equipment, t.perEquipment)}
                  </>}
                </div>
                <Link href={`/projects/${tenantId}/${project.projectId}/productivity`} className="text-xs font-semibold text-primary">{t.open}</Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
