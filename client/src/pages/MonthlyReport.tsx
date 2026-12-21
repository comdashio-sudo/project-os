import React, { useEffect, useState } from "react";
import { SectionNav } from "@/components/layout/pageLayout";
import { AwaitingApprovalNote } from "@/components/dailyReport/ApprovalWho";
import { Link, useParams } from "wouter";
import { Button, Card, CardBody, CardHeader, CardTitle, Field, TableScroll, TextInput, formatDate, formatNumber } from "@/components/ds";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { ReportPeriodTabs } from "@/components/ReportPeriodTabs";
import { SectionFailed } from "@/components/ScreenStates";
import { WeeklyExports } from "@/components/WeeklyDeckSlides";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { monthlyReportNumber, type DeckFigures, type DeckMonthly } from "@/lib/weeklyDeck";
import { MonthlyWeightsReports, WEIGHTS_REPORT_TEXT, WeightsReportExportButton } from "@/components/pmc/MonthlyWeightsReports";
import { useCanPage } from "@/lib/permissions";
import { PAGE_NAMES } from "@shared/pageNames";

// D-53 (b): the monthly report — the month's figures, its S-curve (P6 plan against the daily reports) and milestones, read from reportPeriods.monthly (D-53 a),
// and its export to PowerPoint and PDF with the same slides as the weekly report (D-50). Nothing here is typed: every figure is the server's.
const text = {
  ar: { title: "التقرير الشهري", back: "لوحة المشروع", month: "الشهر", previous: "الشهر السابق", next: "الشهر التالي", figures: "أرقام الشهر (من اليوميات المعتمدة)", reports: "تقارير يومية", workingDays: "أيام العمل", missing: "أيام بلا تقرير", direct: "عمالة مباشرة", indirect: "عمالة غير مباشرة", ncrOpen: "NCR مفتوحة", curve: "منحنى S", point: "الشهر", planned: "المخطط (P6) %", actual: "الفعلي %", deviation: "الانحراف", noPlan: "لا جدول P6 مستورد، فلا خط مخطط.", milestones: (n: number) => `المعالم: ${formatNumber(n)}`, exports: "تصدير التقرير الشهري", noProfile: "تعذّر تحميل بيانات المشروع؛ يُصدَّر التقرير بلا شعارات ولا بادئة ترقيم." },
  en: { title: "Monthly report", back: "Project board", month: "Month", previous: "Previous month", next: "Next month", figures: "The month's figures (from approved daily reports)", reports: "Daily reports", workingDays: "Working days", missing: "Days without a report", direct: "Direct labour", indirect: "Indirect labour", ncrOpen: "Open NCRs", curve: "S-curve", point: "Month", planned: "Planned (P6) %", actual: "Actual %", deviation: "Deviation", noPlan: "No P6 schedule imported, so no planned line.", milestones: (n: number) => `Milestones: ${formatNumber(n)}`, exports: "Export the monthly report", noProfile: "The project profile could not be loaded; the report is exported without logos or number prefix." },
  ur: { title: "ماہانہ رپورٹ", back: "پروجیکٹ بورڈ", month: "مہینہ", previous: "پچھلا مہینہ", next: "اگلا مہینہ", figures: "مہینے کے اعداد (منظور شدہ روزانہ رپورٹوں سے)", reports: "روزانہ رپورٹیں", workingDays: "کام کے دن", missing: "رپورٹ کے بغیر دن", direct: "براہِ راست مزدوری", indirect: "بالواسطہ مزدوری", ncrOpen: "کھلی NCR", curve: "S-کرو", point: "مہینہ", planned: "منصوبہ (P6) %", actual: "اصل %", deviation: "فرق", noPlan: "P6 شیڈول درآمد نہیں ہوا، اس لیے منصوبے کی لکیر نہیں۔", milestones: (n: number) => `سنگِ میل: ${formatNumber(n)}`, exports: "ماہانہ رپورٹ برآمد کریں", noProfile: "پروجیکٹ کی معلومات لوڈ نہیں ہو سکیں؛ رپورٹ لوگو اور نمبر کے سابقے کے بغیر برآمد ہوگی۔" },
};

/** The month holding today (UTC), and the month n months away, as YYYY-MM. */
export const currentMonth = (today = new Date()) => today.toISOString().slice(0, 7);
export const shiftMonth = (month: string, by: number) => { const date = new Date(`${month}-01T00:00:00Z`); date.setUTCMonth(date.getUTCMonth() + by); return date.toISOString().slice(0, 7); };
const value = (figure: number | null | undefined, decimals = 1) => (figure === null || figure === undefined ? "—" : formatNumber(figure, decimals));

// Q-69: the section row's own name, distinct from the page title's
const SECTIONS_LABEL = { ar: "أقسام التقرير", en: "Report sections", ur: "رپورٹ کے حصے" } as const;

export default function MonthlyReport() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const scope = { tenantId, projectId };
  // Q-19 (D): the month comes from the address (?month=YYYY-MM, the board's links) and is written back, so going back keeps it
  const [month, setMonth] = useState(() => { const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("month"); return asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : currentMonth(); });
  useEffect(() => { if (typeof window === "undefined" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return; const params = new URLSearchParams(window.location.search); params.set("month", month); window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params}${window.location.hash}`); }, [month]);
  const valid = /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const report = trpc.reportPeriods.monthly.useQuery({ ...scope, month }, { enabled: Boolean(tenantId && projectId && valid) });
  const profile = trpc.projects.profile.get.useQuery(scope, { enabled: Boolean(tenantId && projectId) });
  const data = report.data;
  // owner's note 2026-12-21 («where is the monthly weights report?»): its own section here, on the page's month, and its export in the header — for the
  // monthly report's readers who read the PMC; the others see one line saying who it is for. Opened as ?section=weights (side menu, reports page).
  const weightsAllowed = useCanPage("weightsReport", projectId);
  const weightsName = pickLanguage(language, PAGE_NAMES.weightsReport);
  useEffect(() => {
    if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("section") !== "weights") return;
    const timer = window.setTimeout(() => document.getElementById("month-weights")?.scrollIntoView?.({ block: "start" }), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <PageMain className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-6">
      {/* Q-59 (4): the template's head — the period tabs, the title, the period's controls in the filter bar */}
      <PageTitle eyebrow={<ReportPeriodTabs tenantId={tenantId} projectId={projectId} current="monthly" />} title={t.title}
        actions={weightsAllowed && valid ? <WeightsReportExportButton tenantId={tenantId} projectId={projectId} month={month} /> : undefined} filters={<>
          <Button variant="secondary" onClick={() => setMonth(shiftMonth(month, -1))}>{t.previous}</Button>
          <Field label={t.month}>{props => <TextInput {...props} type="month" value={month} onChange={event => setMonth(event.target.value)} />}</Field>
          <Button variant="secondary" onClick={() => setMonth(shiftMonth(month, 1))}>{t.next}</Button>
      </>} />
      {/* Q-69: the shared section row — the figures, the S-curve and the exports, kept under the header */}
      <SectionNav label={pickLanguage(language, SECTIONS_LABEL)} sections={[{ id: "month-figures", label: t.figures }, { id: "month-curve", label: t.curve }, { id: "month-weights", label: weightsName }, { id: "month-exports", label: t.exports }]} />
      {report.error ? <SectionFailed title={t.figures} error={report.error} isArabic={language === "ar"} onRetry={() => report.refetch()} /> : data ? (
        <>
        {/* Q-56 (4a): the figures count approved reports only — say how many of the period's reports still wait for an approver */}
        <AwaitingApprovalNote scope={scope} count={(data as { awaitingApproval?: number }).awaitingApproval} />
        <Card id="month-figures" aria-label={t.figures} data-month-figures className="scroll-mt-28">
          <CardHeader><CardTitle>{t.figures}</CardTitle><p className="text-sm text-muted-foreground"><bdi>{formatDate(data.period.start, language)}</bdi> – <bdi>{formatDate(data.period.end, language)}</bdi></p></CardHeader>
          <CardBody className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-6">{([[t.reports, data.reports.length], [t.workingDays, data.period.workingDayCount], [t.missing, data.missingWorkingDays.length], [t.direct, data.labour.period.direct], [t.indirect, data.labour.period.indirect], [t.ncrOpen, data.quality.ncr.open]] as const).map(([label, figure]) => (
              <div key={label} className="rounded-[var(--radius)] bg-muted p-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-lg font-semibold">{formatNumber(figure)}</dd></div>))}</dl>
            <h2 id="month-curve" className="scroll-mt-28 text-sm font-semibold">{t.curve}</h2>
            {data.sCurve.plannedSource ? null : <p role="note" className="text-sm text-muted-foreground">{t.noPlan}</p>}
            <TableScroll label={t.curve}>
              <table className="w-full text-sm" data-s-curve><thead className="text-[13px] text-muted-foreground"><tr>{[t.point, t.planned, t.actual, t.deviation].map(head => <th key={head} scope="col" className="p-2 text-start">{head}</th>)}</tr></thead>
                <tbody className="divide-y">{data.sCurve.points.map(point => <tr key={point.month}><th scope="row" className="whitespace-nowrap p-2 text-start font-normal"><bdi dir="ltr">{point.month}</bdi></th><td className="p-2">{value(point.planned)}</td><td className="p-2">{value(point.actual)}</td><td className="p-2">{value(point.deviation)}</td></tr>)}</tbody></table>
            </TableScroll>
            <p className="text-sm">{t.milestones(data.milestones.length)}</p>
          </CardBody>
        </Card>
        </>
      ) : null}
      <div id="month-weights" className="scroll-mt-28" data-month-weights="">
        {weightsAllowed ? <MonthlyWeightsReports tenantId={tenantId} projectId={projectId} month={valid ? month : undefined} /> : (
          <section className="space-y-2 rounded-xl border border-border p-4" data-weights-no-access="">
            <h3 className="text-lg font-semibold">{weightsName}</h3>
            <p role="note" className="text-sm text-muted-foreground">{pickLanguage(language, WEIGHTS_REPORT_TEXT).noAccess}</p>
          </section>
        )}
      </div>
      {profile.error ? <p role="note" className="text-sm text-muted-foreground">{t.noProfile}</p> : null}
      <div id="month-exports" className="scroll-mt-28" />
      <WeeklyExports title={t.exports} fileBase={`monthly-report-${month}`} deck={data && (profile.data !== undefined || profile.error) ? {
        number: monthlyReportNumber(profile.data?.reportPrefix ?? null, month), figures: data as unknown as DeckFigures, labels: {}, texts: {}, photos: [],
        logos: [profile.data?.logos.client?.url ?? null, profile.data?.logos.consultant?.url ?? null, profile.data?.logos.contractor?.url ?? null],
        parties: [profile.data?.clientName ?? null, profile.data?.consultantName ?? null, profile.data?.contractorName ?? null],
        monthly: data as unknown as DeckMonthly,
      } : null} />
    </PageMain>
  );
}
