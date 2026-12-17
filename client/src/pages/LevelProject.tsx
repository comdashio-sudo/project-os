import { formatDate, formatDateTime } from "@/components/ds/format";
import React from "react";
import { useParams } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { ErrorState, LoadingState } from "@/components/ScreenStates";
import { SourceNotice } from "@/components/SectionResilience";
import { LevelDashboard, LevelSection, formatIndex, formatMoney, formatPercent, useSourceCopy, type KpiSourceState } from "@/components/LevelDashboard";
import { kpiReasons, kpiValues, type ScopeLevels } from "@/lib/levels";
import { profitReasonText } from "@/lib/profitReasons";
import { Figure } from "@/pages/LevelCompany";
import { enumLabel } from "@/lib/labels";
import { ProjectFpac } from "@/pages/ProjectFpac";
import { TableScroll } from "@/components/ds/TableScroll";
import { SourcePercentages } from "@/components/pmc/SourcePercentages";
import { WriteGate } from "@/lib/permissions";
import { wo22Text } from "@/lib/wo22Text";

// Level 3, one project: profitability, EVM, progress, the daily report, handovers and inspections. The figures come from `scopes.project`
// (scopeDashboards.ts); the profitability panel is the existing ProjectFpac; the daily reports and the inspections are the existing
// `fieldReports.list` and `qualityInspections.list` queries, read here and not re-derived.

const text = {
  ar: {
    title: "لوحة المشروع", loading: "جارٍ تحميل لوحة المشروع…",
    profit: "الربحية", evm: "القيمة المكتسبة (EVM)", progress: "التقدم", pv: "PV", ev: "EV", ac: "AC", cpi: "CPI", spi: "SPI", eac: "EAC", vac: "VAC", spiFromWeights: "الإنجاز الفعلي ÷ المخطط حتى اليوم (جدول الأوزان وخط الأساس)",
    evmUnavailable: "لا يمكن حساب القيمة المكتسبة لهذا المشروع بعد.", progressUnavailable: "لا يوجد تقدم محسوب لهذا المشروع بعد.",
    daily: "التقرير اليومي", dailyFailed: "تعذّر تحميل التقارير اليومية.", noDaily: "لا تقرير يومي مسجل لهذا المشروع.",
    report: "رقم التقرير", date: "التاريخ", workforce: "عدد العمالة", status: "الحالة",
    handovers: "التسليمات", handoversFailed: "تعذّر تحميل التسليمات.", deliveriesTotal: "إجمالي التسليمات", deliveriesAwaiting: "بانتظار رد الاستشاري", deliveriesReplied: "تم الرد عليها",
    inspections: "الفحوصات", inspectionsFailed: "تعذّر تحميل الفحوصات.", noInspections: "لا فحص مسجل لهذا المشروع.",
    inspection: "رقم الفحص", inspectedAt: "تاريخ الفحص", outcome: "النتيجة", awaiting: "بانتظار النتيجة", openNcrs: "عدم مطابقة مفتوحة",
    notAvailable: "غير متاح",
  },
  en: {
    title: "Project dashboard", loading: "Loading the project dashboard…",
    profit: "Profitability", evm: "Earned value (EVM)", progress: "Progress", pv: "PV", ev: "EV", ac: "AC", cpi: "CPI", spi: "SPI", eac: "EAC", vac: "VAC", spiFromWeights: "Actual ÷ planned to date (weights table and baseline)",
    evmUnavailable: "Earned value cannot be computed for this project yet.", progressUnavailable: "No progress is computed for this project yet.",
    daily: "Daily report", dailyFailed: "Could not load the daily reports.", noDaily: "No daily report is registered for this project.",
    report: "Report number", date: "Date", workforce: "Workforce", status: "Status",
    handovers: "Handovers", handoversFailed: "Could not load the handovers.", deliveriesTotal: "Total handovers", deliveriesAwaiting: "Awaiting the consultant", deliveriesReplied: "Replied",
    inspections: "Inspections", inspectionsFailed: "Could not load the inspections.", noInspections: "No inspection is registered for this project.",
    inspection: "Inspection number", inspectedAt: "Inspection date", outcome: "Outcome", awaiting: "Awaiting a result", openNcrs: "Open non-conformances",
    notAvailable: "Not available",
  },
  ur: {
    title: "پروجیکٹ کا ڈیش بورڈ", loading: "پروجیکٹ کا ڈیش بورڈ لوڈ ہو رہا ہے…",
    profit: "منافع بخشی", evm: "کمائی گئی قدر (EVM)", progress: "پیش رفت", pv: "PV", ev: "EV", ac: "AC", cpi: "CPI", spi: "SPI", eac: "EAC", vac: "VAC", spiFromWeights: "اصل پیش رفت ÷ آج تک منصوبہ (وزن کی جدول اور بیس لائن)",
    evmUnavailable: "اس پروجیکٹ کی کمائی گئی قدر ابھی حساب نہیں کی جا سکتی۔", progressUnavailable: "اس پروجیکٹ کی پیش رفت ابھی حساب نہیں کی گئی۔",
    daily: "روزانہ کی رپورٹ", dailyFailed: "روزانہ کی رپورٹیں لوڈ نہیں ہو سکیں۔", noDaily: "اس پروجیکٹ کے لیے کوئی روزانہ رپورٹ درج نہیں ہے۔",
    report: "رپورٹ نمبر", date: "تاریخ", workforce: "افرادی قوت", status: "حیثیت",
    handovers: "ہینڈ اوورز", handoversFailed: "ہینڈ اوورز لوڈ نہیں ہو سکے۔", deliveriesTotal: "کل ہینڈ اوورز", deliveriesAwaiting: "مشیر کے منتظر", deliveriesReplied: "جواب دیا گیا",
    inspections: "معائنے", inspectionsFailed: "معائنے لوڈ نہیں ہو سکے۔", noInspections: "اس پروجیکٹ کے لیے کوئی معائنہ درج نہیں ہے۔",
    inspection: "معائنے کا نمبر", inspectedAt: "معائنے کی تاریخ", outcome: "نتیجہ", awaiting: "نتیجے کے منتظر", openNcrs: "کھلی عدم مطابقتیں",
    notAvailable: "دستیاب نہیں",
  },
};

export default function LevelProject() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, text);
  const sources = useSourceCopy(isArabic);
  const projectCount = (state: KpiSourceState, value: number) => state === "ok" ? { value: String(value), state } : { value: `${sources.na}: ${state === "failed" ? sources.failed : sources.none.quality}`, state };
  const enabled = Boolean(tenantId && projectId);
  const query = trpc.scopes.project.useQuery({ tenantId, projectId }, { enabled });
  const reports = trpc.fieldReports.list.useQuery({ tenantId, projectId }, { enabled });
  const inspections = trpc.qualityInspections.list.useQuery({ tenantId, projectId }, { enabled });
  const deliveries = trpc.levelReads.projectDeliveries.useQuery({ tenantId, projectId }, { enabled });
  const title = query.data ? `${query.data.project.code} · ${query.data.project.name}` : t.title;
  const dashboard = (body: React.ReactNode) => <LevelDashboard level="project" tenantId={tenantId} projectId={projectId} title={title}>{body}</LevelDashboard>;
  if (query.isLoading) return dashboard(<LoadingState isArabic={isArabic} label={t.loading} />);
  if (query.error || !query.data) return dashboard(<ErrorState isArabic={isArabic} error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />);
  const data: ScopeLevels["project"] = query.data;
  const values = kpiValues(data.project);
  // Q-102: a figure without a value says why (no actual cost, nothing planned yet, outside the money permission…), never a bare «—»
  const why = kpiReasons(data.project);
  const missing = (reason: string | null) => { const text = profitReasonText(language, reason); return text ? `${t.notAvailable}: ${text}` : t.notAvailable; };
  const evm = data.project.evm;
  const dailyReports = (reports.data ?? [])
    .filter(report => report.reportType === "daily")
    .sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime())
    .slice(0, 5);
  const latestInspections = (inspections.data ?? []).slice().sort((a, b) => new Date(b.inspectedAt).getTime() - new Date(a.inspectedAt).getTime()).slice(0, 5);
  const day = (value: Date | string) => formatDate(value, language);
  const currency = data.project.currency;
  return dashboard(<>
    <LevelSection id="project-progress" title={t.progress}>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Figure label={t.progress} value={values.progress === null ? missing(why.progress) : formatPercent(values.progress)} state={values.progress === null ? "none" : "ok"} />
        <Figure label={t.cpi} value={values.cpi === null ? missing(why.cpi) : formatIndex(values.cpi)} note={values.cpi === null ? null : "EV ÷ AC"} state={values.cpi === null ? "none" : "ok"} />
        <Figure label={t.spi} value={values.spi === null ? missing(why.spi) : formatIndex(values.spi)} note={values.spi === null ? null : values.spiSource === "weights" ? t.spiFromWeights : "EV ÷ PV"} state={values.spi === null ? "none" : "ok"} />
        <Figure label={t.profit} value={values.profit === null ? missing(why.profit) : formatMoney(values.profit, currency)} state={values.profit === null ? "none" : "ok"} />
      </dl>
      {values.progress === null && <p className="mt-4 text-sm text-muted-foreground">{t.progressUnavailable}</p>}
      <SpiInputs schedule={data.project.schedule} measured={"measured" in data.project.evm ? data.project.evm.measured : null} language={language} />
    </LevelSection>
    <LevelSection id="project-evm" title={t.evm}>
      {"vac" in evm
        ? <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Figure label={t.pv} value={formatMoney(evm.pv, currency)} />
            <Figure label={t.ev} value={evm.measured ? formatMoney(evm.ev, currency) : missing("NO_WBS_PROGRESS")} state={evm.measured ? "ok" : "none"} />
            <Figure label={t.ac} value={formatMoney(evm.ac, currency)} />
            <Figure label={t.eac} value={evm.measured ? formatMoney(evm.eac, currency) : missing("NO_WBS_PROGRESS")} state={evm.measured ? "ok" : "none"} />
            <Figure label={t.vac} value={evm.measured ? formatMoney(evm.vac, currency) : missing("NO_WBS_PROGRESS")} state={evm.measured ? "ok" : "none"} />
          </dl>
        : <p className="text-sm text-muted-foreground">{t.evmUnavailable}</p>}
    </LevelSection>
    <WriteGate permission="project.pmc.read" projectId={projectId}><LevelSection id="project-percentages" title={pickLanguage(language, wo22Text).percentagesTitle}><SourcePercentages tenantId={tenantId} projectId={projectId} /></LevelSection></WriteGate>
    <ProjectFpac tenantId={tenantId} projectId={projectId} />
    <LevelSection id="project-daily" title={t.daily}>
      <SourceNotice query={reports} isArabic={isArabic} title={t.daily} fallback={t.dailyFailed} />
      {reports.isLoading ? <LoadingState isArabic={isArabic} label={t.loading} />
        : reports.data && dailyReports.length === 0 ? <p className="text-sm text-muted-foreground">{t.noDaily}</p>
        : dailyReports.length > 0 ? <TableScroll label={t.daily}><table className="w-full min-w-[560px] text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="py-2 text-start">{t.report}</th><th scope="col" className="py-2 text-start">{t.date}</th><th scope="col" className="py-2 text-start">{t.workforce}</th><th scope="col" className="py-2 text-start">{t.status}</th></tr></thead>
            <tbody className="divide-y divide-border">{dailyReports.map(report => <tr key={report.id}><th scope="row" className="py-3 text-start font-medium">{report.reportNumber}</th><td className="py-3">{day(report.reportedAt)}</td><td className="py-3">{report.workforceCount}</td><td className="py-3">{enumLabel(report.status, language)}</td></tr>)}</tbody>
          </table></TableScroll> : null}
    </LevelSection>
    <LevelSection id="project-handovers" title={t.handovers}>
      <SourceNotice query={deliveries} isArabic={isArabic} title={t.handovers} fallback={t.handoversFailed} />
      {deliveries.isLoading ? <LoadingState isArabic={isArabic} label={t.loading} />
        : deliveries.data ? <dl className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Figure label={t.deliveriesTotal} value={String(deliveries.data.submittals.total)} />
            <Figure label={t.deliveriesAwaiting} value={String(deliveries.data.submittals.awaitingReply)} />
            <Figure label={t.deliveriesReplied} value={String(deliveries.data.submittals.replied)} />
          </dl>
        : null}
    </LevelSection>
    <LevelSection id="project-inspections" title={t.inspections}>
      <dl className="mb-4 grid grid-cols-2 gap-3">
        {/* Q-102: no inspection and no NCR at all, or a failed read, is «not available» with its reason — not two zeros */}
        <Figure label={t.awaiting} {...projectCount(data.project.sources.quality, data.project.pendingQuality.inspectionsAwaitingResult)} />
        <Figure label={t.openNcrs} {...projectCount(data.project.sources.quality, data.project.pendingQuality.openNcrs)} />
      </dl>
      <SourceNotice query={inspections} isArabic={isArabic} title={t.inspections} fallback={t.inspectionsFailed} />
      {inspections.isLoading ? <LoadingState isArabic={isArabic} label={t.loading} />
        : inspections.data && latestInspections.length === 0 ? <p className="text-sm text-muted-foreground">{t.noInspections}</p>
        : latestInspections.length > 0 ? <TableScroll label={t.inspections}><table className="w-full min-w-[560px] text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="py-2 text-start">{t.inspection}</th><th scope="col" className="py-2 text-start">{t.inspectedAt}</th><th scope="col" className="py-2 text-start">{t.outcome}</th><th scope="col" className="py-2 text-start">{t.status}</th></tr></thead>
            <tbody className="divide-y divide-border">{latestInspections.map(item => <tr key={item.id}><th scope="row" className="py-3 text-start font-medium">{item.inspectionNumber}</th><td className="py-3">{day(item.inspectedAt)}</td><td className="py-3">{enumLabel(item.outcome, language)}</td><td className="py-3">{enumLabel(item.status, language)}</td></tr>)}</tbody>
          </table></TableScroll> : null}
    </LevelSection>
  </>);
}

/** Owner's order 17-12: the values the schedule indicator was computed from, at one measurement instant, where the actual comes from, and how the weights reach EV. */
const spiInputsCopy = {
  ar: { title: "قيم حساب مؤشر الجدول", actual: "الإنجاز الفعلي (جدول الأوزان)", planned: "المخطط حتى تاريخ القياس (خط أساس الأوزان)", at: "تاريخ القياس", formula: "SPI = الفعلي ÷ المخطط", evLink: (linked: number, total: number) => `تحويل الأوزان إلى EV: ${linked} من ${total} بند أوزان مرتبط ببند WBS. البند المرتبط يكتب إنجازه على بند WBS فيدخل EV = نسبة إنجاز البند × قيمته المخططة.`, evNone: "لا بند أوزان مرتبط ببند WBS، فلا يُحسب EV ولا CPI من جدول الأوزان. اربط بنود جدول الأوزان ببنود WBS.", unavailable: "تعذّر حساب مؤشر الجدول:" },
  en: { title: "Schedule indicator inputs", actual: "Actual progress (weights table)", planned: "Planned to the measurement date (weights baseline)", at: "Measured at", formula: "SPI = actual ÷ planned", evLink: (linked: number, total: number) => `Weights to EV: ${linked} of ${total} weights activities are linked to a WBS item. A linked activity writes its progress to that WBS item, so EV = the item's progress × its planned value.`, evNone: "No weights activity is linked to a WBS item, so EV and CPI cannot come from the weights table. Link the weights activities to WBS items.", unavailable: "The schedule indicator could not be computed:" },
  ur: { title: "شیڈول اشاریے کی اقدار", actual: "اصل پیش رفت (وزن کی جدول)", planned: "پیمائش کی تاریخ تک منصوبہ (وزن کی بنیاد)", at: "پیمائش کا وقت", formula: "SPI = اصل ÷ منصوبہ", evLink: (linked: number, total: number) => `وزن سے EV: ${total} میں سے ${linked} وزنی سرگرمیاں WBS سے منسلک ہیں۔ منسلک سرگرمی اپنی پیش رفت WBS آئٹم پر لکھتی ہے، اس لیے EV = آئٹم کی پیش رفت × اس کی منصوبہ بند قدر۔`, evNone: "کوئی وزنی سرگرمی WBS سے منسلک نہیں، اس لیے EV اور CPI وزن کی جدول سے نہیں نکلتے۔ سرگرمیوں کو WBS سے منسلک کریں۔", unavailable: "شیڈول اشاریہ حساب نہیں ہو سکا:" },
};
function SpiInputs({ schedule, measured, language }: { schedule: ScopeLevels["project"]["project"]["schedule"]; measured: boolean | null; language: "ar" | "en" | "ur" }) {
  const t = pickLanguage(language, spiInputsCopy);
  if (!("planned" in schedule)) return <p className="mt-4 text-sm text-muted-foreground" data-spi-inputs="unavailable">{t.unavailable} {profitReasonText(language, schedule.reason)}</p>;
  return <div className="mt-4 rounded-lg border border-border p-3 text-sm" data-spi-inputs>
    <p className="font-semibold">{t.title}</p>
    <dl className="mt-2 grid gap-2 sm:grid-cols-3">
      <div><dt className="text-xs text-muted-foreground">{t.actual}</dt><dd className="tabular-nums" data-spi-actual><bdi dir="ltr">{formatPercent(schedule.actual)}</bdi></dd></div>
      <div><dt className="text-xs text-muted-foreground">{t.planned}</dt><dd className="tabular-nums" data-spi-planned><bdi dir="ltr">{formatPercent(schedule.planned)}</bdi></dd></div>
      <div><dt className="text-xs text-muted-foreground">{t.at}</dt><dd data-spi-at><bdi>{formatDateTime(schedule.measuredAt, language)}</bdi></dd></div>
    </dl>
    <p className="mt-2 text-xs text-muted-foreground">{t.formula}{schedule.spi === null ? "" : <> = <bdi dir="ltr">{formatIndex(schedule.spi)}</bdi></>}</p>
    {measured === false && <p className="mt-1 text-xs text-muted-foreground" data-spi-ev-link={`${schedule.evLink.linked}/${schedule.evLink.total}`}>{schedule.evLink.linked > 0 ? t.evLink(schedule.evLink.linked, schedule.evLink.total) : t.evNone}</p>}
  </div>;
}
