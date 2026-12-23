import { LanguageToggle } from "@/components/LanguageToggle";
import { Select } from "@/components/ds";
import { formatAmount, formatDate } from "@/components/ds/format";
import { OutsideShell, PageMain, PageHeader } from "@/components/pageFrame";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { GovernedProjectControlLink } from "@/components/GovernedProjectControlLink";
import { DashboardSectionReporter } from "@/components/DashboardSectionReporter";
import { SectionErrorBoundary, SectionMessage } from "@/components/SectionResilience";
import { lazy, Suspense } from "react";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CircleAlert,
  Landmark,
  Scale,
} from "lucide-react";
import React, { FormEvent, useState } from "react";
import { Link, useParams } from "wouter";
import { PortfolioProfitability } from "./PortfolioProfitability";
import { PortfolioDelayAnswer } from "@/components/pmc/PortfolioDelayAnswer";
import { ExecutiveExceptions } from "@/components/ExecutiveExceptions";
import { ExecutiveProductivity } from "@/components/ExecutiveProductivity";
import { ExecutiveTopRisks } from "@/components/ExecutiveTopRisks";
import { enumLabel } from "@/lib/labels";
import { WriteGate } from "@/lib/permissions";
import { pickLanguage } from "@/lib/language";
import { OwnerSelect } from "@/components/OwnerSelect";
import { CheckedForm } from "@/components/CheckedForm";

type CostCard = { key: "budget" | "actual" | "forecast"; state: "ok" | "unavailable" | "conflict"; value: number | null; source: "budget_lines" | "cost_entries" | null; reason: "NO_BUDGET_LINES" | "NO_COST_ENTRIES" | "NO_FORECAST_METHOD" | "NO_PROJECTS" | null; conflict: { stored: number; computed: number } | null; asOf: string | null; ageDays: number | null; stale: boolean };

// Q-102: each money card says where its number comes from and when it last changed, or «not available» and why — never a 0 that stands for «no data».
// Two figures that disagree are both shown and neither is chosen.
function CostCardView({ card, icon: Icon, label, money }: { card: CostCard; icon: typeof Landmark; label: string; money: (value: number) => string }) {
  const { language, isArabic } = useLanguage();
  const w = pickLanguage(language, {
    ar: { unavailable: "غير متاح", budget_lines: "المصدر: بنود الميزانية — مجموع المبلغ الحالي لكل بند", cost_entries: "المصدر: قيود التكلفة — مجموع القيود المرحَّلة (لا المسودات ولا الملغاة)", NO_BUDGET_LINES: "لا بنود ميزانية في مشاريعك بعد.", NO_COST_ENTRIES: "لا قيود تكلفة في مشاريعك بعد.", NO_FORECAST_METHOD: "المنصة لا تحسب توقع التكلفة على مستوى الشركة؛ الربح المتوقع لكل مشروع في «ربحية المشاريع» أدناه.", NO_PROJECTS: "لا مشاريع ضمن صلاحيتك.", conflict: "رقمان متعارضان، ولم يُختر أحدهما", stored: "المسجَّل على المشروع", computed: "المحسوب من المصدر", asOf: "آخر تحديث", stale: (n: number) => `قديمة: منذ ${n} يومًا` },
    en: { unavailable: "Not available", budget_lines: "Source: budget lines — sum of each line's current amount", cost_entries: "Source: cost entries — sum of the posted entries (no drafts, none voided)", NO_BUDGET_LINES: "No budget lines in your projects yet.", NO_COST_ENTRIES: "No cost entries in your projects yet.", NO_FORECAST_METHOD: "The platform does not compute a company-wide cost forecast; each project's forecast profit is in «Project profitability» below.", NO_PROJECTS: "No project within your access.", conflict: "Two figures disagree; neither is chosen", stored: "Recorded on the project", computed: "Computed from the source", asOf: "Last updated", stale: (n: number) => `Stale: ${n} days old` },
    ur: { unavailable: "دستیاب نہیں", budget_lines: "ماخذ: بجٹ کی سطریں — ہر سطر کی موجودہ رقم کا مجموعہ", cost_entries: "ماخذ: لاگت کے اندراجات — پوسٹ شدہ اندراجات کا مجموعہ (نہ مسودے نہ منسوخ)", NO_BUDGET_LINES: "آپ کے پروجیکٹس میں ابھی بجٹ کی کوئی سطر نہیں۔", NO_COST_ENTRIES: "آپ کے پروجیکٹس میں ابھی لاگت کا کوئی اندراج نہیں۔", NO_FORECAST_METHOD: "پلیٹ فارم کمپنی کی سطح پر لاگت کی پیش گوئی نہیں نکالتا؛ ہر پروجیکٹ کا متوقع منافع نیچے «پروجیکٹ منافع بخشی» میں ہے۔", NO_PROJECTS: "آپ کی رسائی میں کوئی پروجیکٹ نہیں۔", conflict: "دو اعداد متضاد ہیں، کوئی منتخب نہیں کیا گیا", stored: "پروجیکٹ پر درج", computed: "ماخذ سے حساب شدہ", asOf: "آخری تازہ کاری", stale: (n: number) => `پرانا: ${n} دن` },
  });
  return (
    <SectionErrorBoundary title={label} isArabic={isArabic}>
      <Card data-cost-card={card.key} data-state={card.state}>
        <CardContent className="p-5">
          <Icon className="h-5 w-5 text-primary" />
          <p className="mt-5 text-xs font-bold tracking-[.12em] text-muted-foreground">{label}</p>
          {card.state === "ok" && card.value !== null ? <p className="mt-2 text-2xl font-semibold" dir="ltr" data-cost-value>{money(card.value)}</p>
            : card.state === "conflict" && card.conflict ? <div className="mt-2 text-sm" role="alert" data-cost-conflict>
                <p className="font-semibold text-danger-soft-foreground">{w.conflict}</p>
                <p className="mt-1">{w.stored}: <bdi dir="ltr" className="font-semibold">{money(card.conflict.stored)}</bdi></p>
                <p>{w.computed}: <bdi dir="ltr" className="font-semibold">{money(card.conflict.computed)}</bdi></p>
              </div>
            : <div className="mt-2" data-cost-unavailable><p className="text-2xl font-semibold text-muted-foreground">{w.unavailable}</p>{card.reason ? <p className="mt-1 text-xs text-muted-foreground" data-cost-reason={card.reason}>{w[card.reason]}</p> : null}</div>}
          {card.source ? <p className="mt-3 text-xs text-muted-foreground" data-cost-source={card.source}>{w[card.source]}</p> : null}
          {card.asOf ? <p className="mt-1 text-xs text-muted-foreground" data-cost-as-of>{w.asOf}: <bdi dir="ltr">{card.asOf.slice(0, 10)}</bdi></p> : null}
          {card.stale && card.ageDays !== null ? <p className="mt-1 text-xs font-semibold text-warning-soft-foreground" data-cost-stale>{w.stale(card.ageDays)}</p> : null}
        </CardContent>
      </Card>
    </SectionErrorBoundary>
  );
}

const PortfolioCashFlowChart = lazy(() => import("./PortfolioCashFlowChart"));

// Q-102: a health assessment older than 45 days is flagged stale with its age.
const HEALTH_STALE_DAYS = 45;
export function healthAgeDays(periodAt: string | Date, now: Date) { return Math.max(0, Math.floor((now.getTime() - new Date(periodAt).getTime()) / 86_400_000)); }

export default function ExecutiveDashboard() {
  const now = new Date();
  const { tenantId } = useParams<{ tenantId: string }>();
  const { isArabic, language } = useLanguage();
  const utils = trpc.useUtils();
  const metricsQuery = trpc.dashboards.executiveMetrics.useQuery({ tenantId });
  const projectsQuery = trpc.dashboards.executiveProjects.useQuery({ tenantId });
  const decisionsQuery = trpc.dashboards.executiveDecisions.useQuery({ tenantId });
  const cashFlowQuery = trpc.dashboards.executiveCashFlow.useQuery({ tenantId });
  const [form, setForm] = useState({
    projectId: "",
    problem: "",
    options: "",
    recommendation: "",
    decisionOwnerMembershipId: "",
  });
  const mutation = trpc.executive.createDecision.useMutation({
    onSuccess: () => {
      setForm({ projectId: "", problem: "", options: "", recommendation: "", decisionOwnerMembershipId: "" });
      utils.dashboards.invalidate();
    },
  });
  const t = pickLanguage(language, { ar: { notAssessed: "غير مقيَّم", assessedOn: "آخر تقييم", healthStale: (days: number) => `قديمة: عمرها ${days} يومًا`, forecastLabel: "التكلفة المتوقعة", forecastUnavailable: "غير متاح", forecastReason: "لا تحسبها المنصة لكل مشروع؛ الربح المتوقع في «ربحية المشاريع»",
        back: "مساحة العمل",
        level: "المستوى 1 · الإدارة التنفيذية",
        title: "الإدارة التنفيذية",
        sub: "مؤشرات المحفظة والقرارات التي تتطلب انتباه الإدارة.",
        budget: "الميزانية الحالية",
        actual: "التكلفة الفعلية",
        forecast: "التوقع",
        projects: "المشاريع",
        decisions: "قرارات مفتوحة",
        attention: "محفظة الاهتمام",
        empty: "لا توجد بيانات محفظة متاحة ضمن نطاق الوصول الحالي.",
        loading: "جارٍ تحميل لوحة القيادة…",
        saving: "جارٍ حفظ مسودة القرار…",
        create: "تسجيل قرار",
        project: "المشروع",
        problem: "المشكلة أو القرار المطلوب",
        options: "الخيارات المتاحة",
        recommendation: "التوصية",
        select: "اختر مشروعًا",
        save: "حفظ مسودة القرار",
        success: "تم حفظ مسودة القرار.",
        noProjects:
          "أنشئ مشروعًا ضمن نطاقك أولًا حتى يمكن ربط القرار بسجل مشروع محدد.",
       projectOs: "Dashio", projectProfitability: "ربحية المشاريع" }, en: { notAssessed: "Not assessed", assessedOn: "Last assessed", healthStale: (days: number) => `Stale: ${days} days old`, forecastLabel: "Forecast cost", forecastUnavailable: "Not available", forecastReason: "The platform does not compute it per project; forecast profit is in «Project profitability»",
        back: "Workspace",
        level: "Level 1 · Executive Leadership",
        title: "Leadership view",
        sub: "Portfolio indicators and decisions requiring management attention.",
        budget: "Current budget",
        actual: "Actual cost",
        forecast: "Forecast",
        projects: "Projects",
        decisions: "Open decisions",
        attention: "Attention portfolio",
        empty: "No portfolio data is available in the current access scope.",
        loading: "Loading leadership dashboard…",
        saving: "Saving decision draft…",
        create: "Register decision",
        project: "Project",
        problem: "Problem or decision required",
        options: "Options",
        recommendation: "Recommendation",
        select: "Select a project",
        save: "Save decision draft",
        success: "Decision draft saved.",
        noProjects:
          "Create a project in your scope first so the decision can be linked to a specific project record.",
       projectOs: "Dashio", projectProfitability: "Project profitability" }, ur: { notAssessed: "جانچا نہیں گیا", assessedOn: "آخری جائزہ", healthStale: (days: number) => `پرانا: ${days} دن پرانا`, forecastLabel: "متوقع لاگت", forecastUnavailable: "دستیاب نہیں", forecastReason: "پلیٹ فارم اسے ہر پروجیکٹ کے لیے نہیں نکالتا؛ متوقع منافع «پروجیکٹ کی منافع بخشی» میں ہے",
        back: "ورک اسپیس",
        level: "سطح 1 · انتظامی قیادت",
        title: "قیادت کا منظر",
        sub: "پورٹ فولیو کے اشاریے اور وہ فیصلے جن پر انتظامیہ کی توجہ درکار ہے۔",
        budget: "موجودہ بجٹ",
        actual: "اصل لاگت",
        forecast: "پیش گوئی",
        projects: "پروجیکٹس",
        decisions: "کھلے فیصلے",
        attention: "توجہ طلب پورٹ فولیو",
        empty: "موجودہ رسائی کے دائرے میں پورٹ فولیو کا کوئی ڈیٹا دستیاب نہیں ہے۔",
        loading: "قیادت کا ڈیش بورڈ لوڈ ہو رہا ہے…",
        saving: "فیصلے کا مسودہ محفوظ کیا جا رہا ہے…",
        create: "فیصلہ درج کریں",
        project: "پروجیکٹ",
        problem: "مسئلہ یا درکار فیصلہ",
        options: "اختیارات",
        recommendation: "سفارش",
        select: "ایک پروجیکٹ منتخب کریں",
        save: "فیصلے کا مسودہ محفوظ کریں",
        success: "فیصلے کا مسودہ محفوظ ہو گیا۔",
        noProjects:
          "پہلے اپنے دائرے میں ایک پروجیکٹ بنائیں تاکہ فیصلہ کسی مخصوص پروجیکٹ کے ریکارڈ سے جوڑا جا سکے۔",
       projectOs: "Dashio", projectProfitability: "پروجیکٹ منافع بخشی" } });
  if (metricsQuery.error && projectsQuery.error && decisionsQuery.error) {
    return <PageMain className="min-h-screen bg-muted p-8 text-danger-soft-foreground">{getLocalizedProjectError(metricsQuery.error, isArabic)}</PageMain>;
  }
  const data = {
    projects: projectsQuery.data?.projects ?? [],
    decisions: decisionsQuery.data?.decisions ?? [],
  };
  const money = (value: number) =>
    formatAmount(value, 0);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.projectId) return; // the list has no native «required»: no project, no decision
    const { decisionOwnerMembershipId, ...rest } = form;
    mutation.mutate({ tenantId, ...rest, ...(decisionOwnerMembershipId ? { decisionOwnerMembershipId } : {}) });
  };
  const cash = pickLanguage(language, { ar: {
        title: "ملخص التدفق النقدي التنفيذي",
        budget: "الميزانية المخططة",
        actual: "التكلفة الفعلية",
        committed: "الالتزامات",
        exposure: "إجمالي التعرض",
        remaining: "المتبقي",
        byProject: "التعرض حسب المشروع",
        byPortfolio: "التدفق حسب المحفظة",
        chart: "مقارنة التعرض والمتبقي حسب المحفظة",
        unassigned: "مشاريع غير مسندة لمحفظة",
        projects: "مشاريع",
        formulas: { budget: "Σ المبلغ الحالي لبنود الميزانية", actual: "Σ قيود التكلفة المرحَّلة", committed: "Σ (قيمة الالتزام − المسدَّد منه) للالتزامات المعتمدة (لا المسودات ولا الملغاة)", exposure: "الفعلية + الالتزامات + قيمة المخزون", remaining: "المخططة − إجمالي التعرض" },
        unapproved: (costs: number, costAmount: string, commitments: number, commitmentAmount: string) => `غير معتمد ومستثنى من الأرقام: ${costs} قيد تكلفة مسودة (${costAmount}) · ${commitments} التزام مسودة (${commitmentAmount})`,
        sources: "تاريخ المصادر", sourceNames: { budget: "بنود الميزانية", cost: "قيود التكلفة", commitment: "الالتزامات" }, noRows: "لا سجلات", stale: (days: number) => `قديمة: عمرها ${days} يومًا`,
      }, en: {
        title: "Executive cash-flow summary",
        budget: "Planned budget",
        actual: "Actual cost",
        committed: "Commitments",
        exposure: "Total exposure",
        remaining: "Remaining budget",
        byProject: "Exposure by project",
        byPortfolio: "Cash flow by portfolio",
        chart: "Exposure and remaining budget by portfolio",
        unassigned: "Projects without a portfolio",
        projects: "Projects",
        formulas: { budget: "Σ current amount of the budget lines", actual: "Σ posted cost entries", committed: "Σ (commitment value − settled) over approved commitments (no drafts, none cancelled)", exposure: "actual + commitments + inventory value", remaining: "planned − total exposure" },
        unapproved: (costs: number, costAmount: string, commitments: number, commitmentAmount: string) => `Unapproved, left out of the figures: ${costs} draft cost entries (${costAmount}) · ${commitments} draft commitments (${commitmentAmount})`,
        sources: "Source dates", sourceNames: { budget: "Budget lines", cost: "Cost entries", commitment: "Commitments" }, noRows: "no records", stale: (days: number) => `Stale: ${days} days old`,
      }, ur: {
        title: "انتظامی نقد بہاؤ کا خلاصہ",
        budget: "منصوبہ بند بجٹ",
        actual: "اصل لاگت",
        committed: "ذمہ داریاں",
        exposure: "کل مالی تعرض",
        remaining: "باقی بجٹ",
        byProject: "پروجیکٹ کے لحاظ سے تعرض",
        byPortfolio: "پورٹ فولیو کے لحاظ سے نقد بہاؤ",
        chart: "پورٹ فولیو کے لحاظ سے تعرض اور باقی بجٹ",
        unassigned: "بغیر پورٹ فولیو کے پروجیکٹس",
        projects: "پروجیکٹس",
        formulas: { budget: "بجٹ لائنوں کی موجودہ رقم کا Σ", actual: "پوسٹ شدہ لاگت اندراجات کا Σ", committed: "منظور شدہ ذمہ داریوں کا Σ (قیمت − ادا شدہ) (نہ مسودے نہ منسوخ)", exposure: "اصل + ذمہ داریاں + انوینٹری کی قیمت", remaining: "منصوبہ بند − کل تعرض" },
        unapproved: (costs: number, costAmount: string, commitments: number, commitmentAmount: string) => `غیر منظور شدہ، اعداد سے باہر: ${costs} مسودہ لاگت اندراجات (${costAmount}) · ${commitments} مسودہ ذمہ داریاں (${commitmentAmount})`,
        sources: "ذرائع کی تاریخیں", sourceNames: { budget: "بجٹ لائنیں", cost: "لاگت اندراجات", commitment: "ذمہ داریاں" }, noRows: "کوئی ریکارڈ نہیں", stale: (days: number) => `پرانا: ${days} دن پرانا`,
      } });
  return (
    <PageMain className="min-h-screen bg-muted text-foreground">
      <PageHeader className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <OutsideShell><Link
            href="/workspace"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.back}
          </Link></OutsideShell>
          <div className="flex gap-3">
            <span className="text-sm text-muted-foreground">{t.level}</span>
            <LanguageToggle />
          </div>
        </div>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-5 py-8">
        
        <DashboardSectionReporter tenantId={tenantId} product="EXECUTIVE" sectionKey="executive_metrics" state={metricsQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="EXECUTIVE" sectionKey="executive_projects" state={projectsQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="EXECUTIVE" sectionKey="executive_decisions" state={decisionsQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="EXECUTIVE" sectionKey="executive_cash_flow" state={cashFlowQuery.error ? "error" : null} />
        <section className="rounded-3xl bg-primary p-7 text-primary-foreground">
          <p className="text-xs font-bold tracking-[.16em] text-primary-foreground/80">
            {t.projectOs}
          </p>
          <h1 className="mt-2 text-3xl font-semibold">{t.title}</h1>
          <p className="mt-2 text-primary-foreground/90">{t.sub}</p>
        </section>
        {/* I4 (4 د): the first-view answer — data date, planned vs actual, where the delay is and which villa/activity explains it; read after the headline */}
        <SectionErrorBoundary title={t.title} isArabic={isArabic}><PortfolioDelayAnswer tenantId={tenantId} enabled={!metricsQuery.isLoading} /></SectionErrorBoundary>
        {/* Q-102 (batch 4): the delay in days with its source, and what waits on a decision, ranked; a failed source is named and the rest stays */}
        <SectionErrorBoundary title={t.title} isArabic={isArabic}><ExecutiveExceptions tenantId={tenantId} /></SectionErrorBoundary>
        {/* Q-102 (batch 8): the five open risks with the highest exposure, each with its parts, owner, dates and age — same read as above */}
        <SectionErrorBoundary title={t.title} isArabic={isArabic}><ExecutiveTopRisks tenantId={tenantId} /></SectionErrorBoundary>
        <SectionErrorBoundary title={t.title} isArabic={isArabic}>
        {metricsQuery.isLoading ? <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="loading" /></div> : metricsQuery.error || !metricsQuery.data ? <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="error" detail={metricsQuery.error ? getLocalizedProjectError(metricsQuery.error, isArabic) : undefined} onRetry={() => void metricsQuery.refetch()} /></div> : <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(metricsQuery.data.costCards ?? []).map(card => (
            <CostCardView key={card.key} card={card} icon={card.key === "budget" ? Landmark : card.key === "actual" ? Scale : BriefcaseBusiness} label={card.key === "budget" ? t.budget : card.key === "actual" ? t.actual : t.forecast} money={money} />
          ))}
        </div>}
        </SectionErrorBoundary>
        {/* Q-102 (batch 5): labour and equipment productivity of this month, for the executive's own projects; counted, never added across units */}
        <SectionErrorBoundary title={t.title} isArabic={isArabic}><ExecutiveProductivity tenantId={tenantId} /></SectionErrorBoundary>
        {metricsQuery.data && <SectionErrorBoundary title={t.projectProfitability} isArabic={isArabic}><PortfolioProfitability tenantId={tenantId} /></SectionErrorBoundary>}
        <SectionErrorBoundary title={cash.title} isArabic={isArabic}>
        {cashFlowQuery.isLoading ? <div className="mt-6"><SectionMessage title={cash.title} isArabic={isArabic} kind="loading" /></div> : cashFlowQuery.error || !cashFlowQuery.data ? <div className="mt-6"><SectionMessage title={cash.title} isArabic={isArabic} kind="error" error={cashFlowQuery.error} onRetry={() => void cashFlowQuery.refetch()} /></div> : cashFlowQuery.data.cashFlow ? (
          <Card className="mt-6 border-warning/40 bg-warning-soft">
            <CardHeader>
              <CardTitle>{cash.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 text-sm">
                <p>
                  <span className="block text-xs text-muted-foreground">
                    {cash.budget}
                  </span>
                  <b>{money(cashFlowQuery.data.cashFlow.plannedBudget)}</b><span className="block text-xs text-muted-foreground" data-cash-formula="budget">{cash.formulas.budget}</span>
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">
                    {cash.actual}
                  </span>
                  <b>{money(cashFlowQuery.data.cashFlow.actualCost)}</b><span className="block text-xs text-muted-foreground" data-cash-formula="actual">{cash.formulas.actual}</span>
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">
                    {cash.committed}
                  </span>
                  <b>{money(cashFlowQuery.data.cashFlow.committedAmount)}</b><span className="block text-xs text-muted-foreground" data-cash-formula="committed">{cash.formulas.committed}</span>
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">
                    {cash.exposure}
                  </span>
                  <b>{money(cashFlowQuery.data.cashFlow.totalExposure)}</b><span className="block text-xs text-muted-foreground" data-cash-formula="exposure">{cash.formulas.exposure}</span>
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">
                    {cash.remaining}
                  </span>
                  <b>{money(cashFlowQuery.data.cashFlow.remainingBudget)}</b><span className="block text-xs text-muted-foreground" data-cash-formula="remaining">{cash.formulas.remaining}</span>
                </p>
              </div>
              {cashFlowQuery.data.unapproved && (cashFlowQuery.data.unapproved.costCount || cashFlowQuery.data.unapproved.commitmentCount) ? <p className="mt-3 text-xs font-semibold text-warning-soft-foreground" data-cash-unapproved>{cash.unapproved(cashFlowQuery.data.unapproved.costCount, money(cashFlowQuery.data.unapproved.costAmount), cashFlowQuery.data.unapproved.commitmentCount, money(cashFlowQuery.data.unapproved.commitmentAmount))}</p> : null}
              {cashFlowQuery.data.cashFlowSources ? <p className="mt-3 text-xs text-muted-foreground" data-cash-sources>{cash.sources}: {(["budget", "cost", "commitment"] as const).map((key, index) => { const source = cashFlowQuery.data.cashFlowSources![key]; return <span key={key} data-cash-source={key} data-as-of={source?.asOf ?? undefined}>{index ? " · " : ""}{cash.sourceNames[key]} {source ? <bdi>{formatDate(source.asOf, language)}</bdi> : cash.noRows}{source?.stale ? <span className="ms-1 font-semibold text-warning-soft-foreground" data-cash-stale={source.ageDays}>({cash.stale(source.ageDays)})</span> : null}</span>; })}</p> : null}
              {(cashFlowQuery.data.cashFlowByPortfolio ?? []).length ? <Suspense fallback={<p className="mt-5 text-sm text-muted-foreground">{cash.chart}</p>}><PortfolioCashFlowChart portfolios={cashFlowQuery.data.cashFlowByPortfolio ?? []} title={cash.chart} exposureLabel={cash.exposure} remainingLabel={cash.remaining} unassignedLabel={cash.unassigned} /></Suspense> : null}
              {cashFlowQuery.data.cashFlowByPortfolio?.length ? (
                <div className="mt-5">
                  <p className="text-sm font-semibold">{cash.byPortfolio}</p>
                  <div className="mt-2 space-y-2">
                    {cashFlowQuery.data.cashFlowByPortfolio.map(portfolio => (
                      <div
                        key={portfolio.portfolioId ?? "unassigned"}
                        className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2 text-xs"
                      >
                        <span>
                          {portfolio.code && portfolio.name
                            ? `${portfolio.code} · ${portfolio.name}`
                            : cash.unassigned}{" "}
                          · {portfolio.projectCount} {cash.projects}
                        </span>
                        <span>
                          {cash.exposure}: {money(portfolio.totalExposure)} ·{" "}
                          {cash.remaining}: {money(portfolio.remainingBudget)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {cashFlowQuery.data.cashFlowByProject?.length ? (
                <div className="mt-5">
                  <p className="text-sm font-semibold">{cash.byProject}</p>
                  <div className="mt-2 space-y-2">
                    {cashFlowQuery.data.cashFlowByProject.map(project => (
                      <div
                        key={project.id}
                        className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2 text-xs"
                      >
                        <span>
                          {project.code} · {project.name}
                        </span>
                        <span>
                          {cash.exposure}: {money(project.totalExposure)} ·{" "}
                          {cash.remaining}: {money(project.remainingBudget)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : <div className="mt-6"><SectionMessage title={cash.title} isArabic={isArabic} kind="empty" detail={pickLanguage(language, { ar: "يظهر هنا حين يُدخَل التدفق النقدي المخطط لمشروع في «ملف المشروع الأساسي».", en: "It appears once a project's planned cash flow is entered in the project baseline.", ur: "یہ تب ظاہر ہوتا ہے جب کسی پروجیکٹ کا منصوبہ بند نقد بہاؤ «پروجیکٹ کی بنیادی فائل» میں درج ہو۔" })} actions={<Link href={`/projects/${tenantId}`} className="inline-flex min-h-[44px] items-center rounded-[var(--radius)] border border-primary bg-card px-4 text-sm font-semibold text-primary">{pickLanguage(language, { ar: "افتح المشاريع", en: "Open the projects", ur: "پروجیکٹس کھولیں" })}</Link>} /></div>}
        </SectionErrorBoundary>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <SectionErrorBoundary title={t.attention} isArabic={isArabic}>
          {projectsQuery.isLoading ? <SectionMessage title={t.attention} isArabic={isArabic} kind="loading" /> : projectsQuery.error || !projectsQuery.data ? <SectionMessage title={t.attention} isArabic={isArabic} kind="error" detail={projectsQuery.error ? getLocalizedProjectError(projectsQuery.error, isArabic) : undefined} onRetry={() => void projectsQuery.refetch()} /> : <Card>
            <CardHeader>
              <CardTitle>{t.attention}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.projects.length ? (
                data.projects.map(project => (
                  <div
                    key={project.id}
                    className="flex items-center justify-between rounded-xl bg-muted p-4"
                    data-attention-row={project.code}
                  >
                    <div>
                      <p className="font-semibold">
                        {project.code} · {project.name}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {enumLabel(project.status, language)} ·{" "}
                        {project.health?.status ? enumLabel(project.health.status, language) : t.notAssessed}
                      </p>
                      {project.health?.periodAt ? (() => { const age = healthAgeDays(project.health.periodAt, now); return <p className="mt-1 text-xs text-muted-foreground" data-health-as-of={new Date(project.health.periodAt).toISOString()}>{t.assessedOn}: <bdi>{formatDate(project.health.periodAt, language)}</bdi>{age > HEALTH_STALE_DAYS ? <span className="ms-1 font-semibold text-warning-soft-foreground" data-health-stale={age}>({t.healthStale(age)})</span> : null}</p>; })() : null}
                    </div>
                    <div className="max-w-[14rem] text-end"><p className="text-xs text-muted-foreground">{t.forecastLabel}</p><p className="text-sm font-semibold" data-forecast-unavailable="NO_FORECAST_METHOD">{t.forecastUnavailable}</p><p className="text-xs text-muted-foreground">{t.forecastReason}</p><div className="mt-2"><GovernedProjectControlLink tenantId={tenantId} projectId={project.id} compact /></div></div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">{t.empty}</p>
              )}
            </CardContent>
          </Card>}
          </SectionErrorBoundary>
          <SectionErrorBoundary title={t.decisions} isArabic={isArabic}>
          {decisionsQuery.isLoading ? <SectionMessage title={t.decisions} isArabic={isArabic} kind="loading" /> : decisionsQuery.error || !decisionsQuery.data ? <SectionMessage title={t.decisions} isArabic={isArabic} kind="error" detail={decisionsQuery.error ? getLocalizedProjectError(decisionsQuery.error, isArabic) : undefined} onRetry={() => void decisionsQuery.refetch()} /> : <Card>
            <CardHeader>
              <CardTitle>{t.decisions}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.decisions.length ? (
                data.decisions.map(item => (
                  <div key={item.id} className="rounded-xl border p-4">
                    <p className="font-semibold">{item.problem}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{enumLabel(item.status, language)}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">{t.empty}</p>
              )}
            </CardContent>
          </Card>}
          </SectionErrorBoundary>
        </div>
        <details className="mt-6 rounded-[var(--radius-lg)] border border-border bg-card shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-sm font-semibold text-foreground marker:content-none"><span>{t.create}</span><span className="text-xs font-medium text-primary">+</span></summary>
        <Card className="border-0 shadow-none">
          <CardHeader>
            <CardTitle>{t.create}</CardTitle>
          </CardHeader>
          <CardContent>
            {!data.projects.length && (
              <p className="mb-4 text-sm text-warning-soft-foreground">{t.noProjects}</p>
            )}
            <WriteGate permission={"tenant.manage"} reason={{ ar: "لا تملك صلاحية تسجيل القرارات التنفيذية، فالشاشة للعرض فقط.", en: "You do not have permission to record executive decisions; this view is read-only for you.", ur: "آپ کے پاس انتظامی فیصلے درج کرنے کی اجازت نہیں ہے؛ یہ منظر آپ کے لیے صرف پڑھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-4" onSubmit={submit}>
              <div className="grid gap-4 md:grid-cols-2">
                <Label>
                  {t.project}
                  <Select
                    className="mt-1"
                    aria-label={t.project}
                    aria-required
                    placeholder={t.select}
                    value={form.projectId || undefined}
                    onValueChange={value => setForm({ ...form, projectId: value })}
                    options={data.projects.map(project => ({ value: project.id, label: `${project.code} · ${project.name}` }))}
                  />
                </Label>
                <Label htmlFor="decision-owner">
                  {pickLanguage(language, { ar: "مالك القرار (يعتمده أو يرفضه)", en: "Decision owner (approves or rejects it)", ur: "فیصلے کا مالک (منظور یا مسترد کرتا ہے)" })}
                  <OwnerSelect id="decision-owner" tenantId={tenantId} projectId={form.projectId} value={form.decisionOwnerMembershipId} onChange={decisionOwnerMembershipId => setForm({ ...form, decisionOwnerMembershipId })} />
                </Label>
                <Label>
                  {t.problem}
                  <Input
                    value={form.problem}
                    required
                    onChange={e =>
                      setForm({ ...form, problem: e.target.value })
                    }
                  />
                </Label>
              </div>
              <Label>
                {t.options}
                <textarea
                  value={form.options}
                  required
                  onChange={e => setForm({ ...form, options: e.target.value })}
                  className="mt-1 min-h-24 w-full rounded-lg border border-border p-3 text-sm"
                />
              </Label>
              <Label>
                {t.recommendation}
                <textarea
                  value={form.recommendation}
                  onChange={e =>
                    setForm({ ...form, recommendation: e.target.value })
                  }
                  className="mt-1 min-h-20 w-full rounded-lg border border-border p-3 text-sm"
                />
              </Label>
              <div>
                <Button disabled={!data.projects.length || mutation.isPending}>
                  {mutation.isPending ? t.saving : t.save}
                </Button>
                {mutation.error && (
                  <p className="mt-3 text-sm text-danger-soft-foreground">
                    {getLocalizedProjectError(mutation.error, isArabic)}
                  </p>
                )}
                {mutation.isSuccess && (
                  <p className="mt-3 text-sm text-success-soft-foreground">{t.success}</p>
                )}
              </div>
            </CheckedForm></WriteGate>
          </CardContent>
        </Card>
        </details>
      </div>
    </PageMain>
  );
}
