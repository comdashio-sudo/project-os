import React from "react";
import { Link, useParams } from "wouter";
import { Activity, AlertTriangle, BarChart3, CalendarClock, CalendarDays, CalendarRange, ClipboardCheck, FileSpreadsheet, FileText, Gauge, GitCompare, History, LineChart, ListChecks, PauseCircle, PieChart, ShieldCheck, Table2, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { MonthlyWeightsReports } from "@/components/pmc/MonthlyWeightsReports";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useAllowedCards } from "@/lib/permissions";
import { PAGE_NAMES } from "@shared/pageNames";
import { REPORT_CARDS, REPORT_GROUPS, REPORT_GROUP_TITLES, placeHref, type ReportCard, type ReportFormat } from "@shared/projectStructure";

const text = {
  ar: { intro: "كل تقارير المشروع في مكان واحد، مقسّمة حسب الفترة والموضوع. افتح التقرير لتصدّره بالصيغ المذكورة على بطاقته.", nothing: "لا تملك صلاحية فتح أي من تقارير هذا المشروع.", formats: "الصيغ", archive: "أرشيف تقارير الأوزان الشهرية" },
  en: { intro: "Every report of the project in one place, grouped by period and subject. Open a report to export it in the formats its card names.", nothing: "You may not open any of this project's reports.", formats: "Formats", archive: "Archive of the monthly weights reports" },
  ur: { intro: "منصوبے کی ہر رپورٹ ایک جگہ، مدت اور موضوع کے لحاظ سے تقسیم۔ رپورٹ کھولیں اور اس کے کارڈ پر درج فارمیٹس میں برآمد کریں۔", nothing: "آپ اس منصوبے کی کوئی رپورٹ نہیں کھول سکتے۔", formats: "فارمیٹس", archive: "ماہانہ اوزان رپورٹس کا آرکائیو" },
};
/** The file kinds: names written the same in every language (the glossary keeps them in Latin, docs/GLOSSARY_AR.md rule 5) */
const FORMAT_NAMES: Record<ReportFormat, string> = { pdf: "PDF", excel: "Excel", word: "Word", pptx: "PowerPoint", csv: "CSV" };
const ICONS: Record<string, LucideIcon> = {
  dailyReport: FileText, weeklyReport: CalendarDays, pmcWeekly: Activity, monthlyReport: CalendarRange, weightsReport: FileSpreadsheet, pmcMonthly: PieChart,
  completionReport: Table2, activitySummary: BarChart3, progressLog: History, entries: ListChecks, stalled: PauseCircle, siteConsultant: GitCompare,
  deliveryComparison: ClipboardCheck, sCurve: LineChart, productivity: Gauge, quality: ClipboardCheck, safety: ShieldCheck, profitability: TrendingUp,
  liveSchedule: CalendarClock, pmcProgramme: CalendarClock, meetings: Users, risks: AlertTriangle,
};

function ReportCardItem({ card, href, language, formatsLabel }: { card: ReportCard; href: string; language: "ar" | "en" | "ur"; formatsLabel: string }) {
  const Icon = ICONS[card.key] ?? FileText;
  const title = typeof card.title === "string" ? pickLanguage(language, PAGE_NAMES[card.title]) : pickLanguage(language, card.title);
  return (
    <li data-report-card={card.key}>
      <Link href={href} className="flex min-h-11 h-full flex-col gap-2 rounded-[var(--radius)] border border-border bg-card p-4 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <span className="flex items-center gap-2 text-base font-semibold"><Icon aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />{title}</span>
        <span className="text-sm text-muted-foreground">{pickLanguage(language, card.description)}</span>
        <span className="mt-auto flex flex-wrap items-center gap-1 text-xs" data-report-formats>
          <span className="sr-only">{formatsLabel}:</span>
          {card.formats.map(format => <bdi key={format} dir="ltr" data-format={format} className="rounded-md bg-muted px-2 py-0.5 font-semibold text-foreground ring-1 ring-border">{FORMAT_NAMES[format]}</bdi>)}
        </span>
      </Link>
    </li>
  );
}

/**
 * Owner's note 2026-12-21 («the reports in their right places»): the ONE reports centre — every report of the project (shared/projectStructure.ts
 * REPORT_CARDS), grouped daily / weekly / monthly / progress and weights / quality and safety / cost and profit / schedule / meetings and risks; each card
 * names the files its page gives and opens it (a report that is a tab of a bigger page opens on that tab). A card shows only to whoever may open its page.
 * The monthly weights reports' archive is here itself, under «monthly». Nothing else is read here: each report reads its own figures.
 */
export default function ProjectReports() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const allowed = useAllowedCards(REPORT_CARDS, projectId);
  const weights = allowed.some(card => card.key === "weightsReport");
  const groups = REPORT_GROUPS.map(group => ({ group, cards: allowed.filter(card => card.group === group) })).filter(entry => entry.cards.length);
  return (
    <PageMain className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-6">
      <PageTitle title={pickLanguage(language, PAGE_NAMES.reports)} description={t.intro} />
      {groups.length ? (
        <div className="flex flex-col gap-6" data-report-cards>
          {groups.map(({ group, cards }) => (
            <section key={group} aria-labelledby={`reports-${group}`} data-report-group={group} className="flex flex-col gap-3">
              <h2 id={`reports-${group}`} className="text-lg font-semibold text-foreground">{pickLanguage(language, REPORT_GROUP_TITLES[group])}</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map(card => <ReportCardItem key={card.key} card={card} language={language} formatsLabel={t.formats} href={placeHref(card.path, tenantId, projectId, card)} />)}
              </ul>
              {group === "monthly" && weights ? (
                <section data-weights-archive aria-label={t.archive}><MonthlyWeightsReports tenantId={tenantId} projectId={projectId} /></section>
              ) : null}
            </section>
          ))}
        </div>
      ) : <p role="note" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground ring-1 ring-border">{t.nothing}</p>}
    </PageMain>
  );
}
