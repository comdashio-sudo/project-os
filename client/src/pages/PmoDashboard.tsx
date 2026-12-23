import { LanguageToggle } from "@/components/LanguageToggle";
import { formatDate, formatNumber } from "@/components/ds/format";
import { OutsideShell, PageMain, PageHeader } from "@/components/pageFrame";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ds";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PmoFieldHelp, PmoSetupIntro } from "@/components/PmoSetupGuide";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { GovernedProjectControlLink } from "@/components/GovernedProjectControlLink";
import { DashboardSectionReporter } from "@/components/DashboardSectionReporter";
import { SectionErrorBoundary, SectionMessage } from "@/components/SectionResilience";
import { PmoControlLinks } from "./PmoControlLinks";
import { PortfolioDelayAnswer } from "@/components/pmc/PortfolioDelayAnswer";
import { ArrowLeft, CheckSquare, CircleAlert, Clock3, FolderTree, ShieldAlert, TriangleAlert } from "lucide-react";
import React, { FormEvent, useState } from "react";
import { Link, useParams } from "wouter";
import { enumLabel } from "@/lib/labels";
import { useCan, WriteGate } from "@/lib/permissions";
import { pickLanguage } from "@/lib/language";
import { PmoRollups } from "@/components/PmoRollups";
import { PmoScheduleBoard, type ProductivityPeriod } from "@/components/PmoScheduleBoard";
import { ProductAgentPanel } from "@/components/ProductAgentPanel";
import { periodFor, siteToday } from "@/lib/periodRange";
import { OwnerSelect } from "@/components/OwnerSelect";
import type { Language } from "@/lib/language";
import { CheckedForm } from "@/components/CheckedForm";

// owner's order 07-12 22:54 (UI audit: «AMBER» in the Arabic page): the project health is said in the page's language, never as its stored key
const HEALTH_WORDS = {
  ar: { green: "سليم", amber: "تحت المراقبة", red: "حرج" } as Record<string, string>,
  en: { green: "Green", amber: "Amber", red: "Red" } as Record<string, string>,
  ur: { green: "ٹھیک", amber: "نگرانی میں", red: "نازک" } as Record<string, string>,
};

/** Radix lists carry no empty value: "no portfolio / no programme" is this sentinel, sent to the server as an empty choice, never as an id. */
const NONE = "__none";

type Priority = "low" | "medium" | "high" | "critical";
type EscalationStatus = "none" | "pending" | "escalated";

type PlanningTraceProject = { id: string; code: string; evm: { spi: number | null; cpi: number | null; eac?: number | null; vac?: number | null; periodAt?: Date } | null; health: { overallScore?: number; periodAt?: Date } | null };

function PlanningIndicatorTrace({ projects, isArabic, language }: { projects: PlanningTraceProject[]; isArabic: boolean; language: Language }) {
  const copy = pickLanguage(language, { ar: { title: "مصدر ومعادلة المؤشرات", evm: "EVM", health: "الصحة", unavailable: "تاريخ المصدر غير متاح", formula: "SPI = EV/PV · CPI = EV/AC" }, en: { title: "Indicator source & formula", evm: "EVM", health: "Health", unavailable: "Source date unavailable", formula: "SPI = EV/PV · CPI = EV/AC" }, ur: { title: "اشاریے کا ماخذ اور فارمولا", evm: "EVM", health: "صحت", unavailable: "ماخذ کی تاریخ دستیاب نہیں", formula: "SPI = EV/PV · CPI = EV/AC" } });
  return <div aria-label={copy.title} className="border-t border-border bg-muted/20 px-5 py-3 text-xs text-muted-foreground"><p className="font-semibold text-foreground">{copy.title}</p>{projects.length ? <div className="mt-2 grid gap-2 lg:grid-cols-2">{projects.map(project => <p key={project.id}><b>{project.code}</b> · {copy.evm}: {project.evm ? `${copy.formula}; EAC ${typeof project.evm.eac === "number" ? formatNumber(project.evm.eac, 2) : "—"}; VAC ${typeof project.evm.vac === "number" ? formatNumber(project.evm.vac, 2) : "—"}; ${project.evm.periodAt ? formatDate(project.evm.periodAt, language) : copy.unavailable}` : "—"} · {copy.health}: {project.health ? `${project.health.overallScore ?? "—"}; ${project.health.periodAt ? formatDate(project.health.periodAt, language) : copy.unavailable}` : "—"}</p>)}</div> : null}</div>;
}

export default function PmoDashboard() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const { isArabic, language } = useLanguage();
  const utils = trpc.useUtils();
  const setupQuery = trpc.dashboards.pmoPortfolioSetup.useQuery({ tenantId });
  const canCreateProject = useCan("project.write"); // D-28 (G-170): the empty setup leads to the new-project wizard for whoever may use it
  const risksQuery = trpc.dashboards.pmoRisks.useQuery({ tenantId });
  const issuesQuery = trpc.dashboards.pmoIssues.useQuery({ tenantId });
  const actionsQuery = trpc.dashboards.pmoActions.useQuery({ tenantId });
  const planningQuery = trpc.dashboards.pmoPlanning.useQuery({ tenantId });
  const exceptionsQuery = trpc.dashboards.pmoTodayExceptions.useQuery({ tenantId });
  const scheduleQuery = trpc.dashboards.pmoSchedule.useQuery({ tenantId }); // Q-103: the schedule comparison per project
  const [productivityPeriod, setProductivityPeriod] = useState<ProductivityPeriod>("thisMonth");
  const productivityRange = periodFor(productivityPeriod, siteToday());
  const productivityQuery = trpc.dashboards.pmoProductivity.useQuery({ tenantId, ...productivityRange }); // Q-103 (3b): productivity per project, apart from the schedule
  const [riskForm, setRiskForm] = useState({ projectId: "", code: "", title: "", probability: "3", severity: "3" });
  const [issueForm, setIssueForm] = useState<{ projectId: string; code: string; title: string; priority: Priority; dueAt: string }>({ projectId: "", code: "", title: "", priority: "medium", dueAt: "" });
  const [actionForm, setActionForm] = useState<{ projectId: string; title: string; priority: Priority; dueAt: string; ownerMembershipId: string }>({ projectId: "", title: "", priority: "medium", dueAt: "", ownerMembershipId: "" });
  const [portfolioForm, setPortfolioForm] = useState({ code: "", name: "" });
  const [programForm, setProgramForm] = useState({ portfolioId: "", code: "", name: "" });
  const [projectLinkForm, setProjectLinkForm] = useState({ projectId: "", programId: "", portfolioId: "" });
  const [planningFilter, setPlanningFilter] = useState<"attention" | "all" | "data_required">("attention");

  const t = pickLanguage(language, { ar: {
        back: "مساحة العمل", level: "المستوى 2 · مكتب إدارة المشاريع", title: "لوحة حوكمة PMO", sub: "نطاق المحافظ والبرامج وسجلات المخاطر والقضايا والإجراءات ضمن الشركة المصرح بها.", portfolios: "المحافظ", programs: "البرامج", projects: "المشاريع", risks: "المخاطر المفتوحة", issues: "القضايا المفتوحة", actions: "الإجراءات المفتوحة", escalations: "التصعيدات", noData: "لا توجد سجلات ضمن نطاق الوصول الحالي.", loading: "جارٍ تحميل ضوابط PMO…", saving: "جارٍ حفظ السجل…", addRisk: "تسجيل مخاطرة", addIssue: "تسجيل قضية", addAction: "تسجيل إجراء", addPortfolio: "إنشاء محفظة", addProgram: "إنشاء برنامج", linkProject: "ربط مشروع ببرنامج", program: "البرنامج", portfolio: "المحفظة", optionalPortfolio: "المحفظة (اختياري)", project: "المشروع", code: "الرمز", titleLabel: "العنوان", actionTitle: "عنوان الإجراء", probability: "الاحتمال (1–5)", severity: "الأثر (1–5)", priority: "الأولوية", dueDate: "تاريخ الاستحقاق", escalation: "التصعيد", none: "غير مصعّد", pending: "قيد التصعيد", escalated: "مصعّد", requestEscalation: "طلب تصعيد", confirmEscalation: "تأكيد التصعيد", escalationSuccess: "تم تحديث حالة التصعيد وتسجيل الدليل التدقيقي.", save: "حفظ السجل", create: "إنشاء", link: "حفظ الربط", select: "اختر مشروعًا", selectProgram: "بدون برنامج", selectPortfolio: "بدون محفظة", unavailable: "لا يمكن التسجيل قبل وجود مشروع ضمن النطاق.", success: "تم الحفظ وتحديث السجل.", masterSuccess: "تم إنشاء السجل الرئيسي وتحديث لوحة PMO.", linkSuccess: "تم تحديث ارتباط المشروع وتسجيل الدليل التدقيقي.", low: "منخفضة", medium: "متوسطة", high: "مرتفعة", critical: "حرجة",
      }, en: {
        back: "Workspace", level: "Level 2 · PMO", title: "PMO governance board", sub: "Portfolio, program, risk, issue, and action registers within the authorized tenant.", portfolios: "Portfolios", programs: "Programs", projects: "Projects", risks: "Open risks", issues: "Open issues", actions: "Open actions", escalations: "Escalations", noData: "No records are available in the current access scope.", loading: "Loading PMO controls…", saving: "Saving register entry…", addRisk: "Register risk", addIssue: "Register issue", addAction: "Register action", addPortfolio: "Create portfolio", addProgram: "Create program", linkProject: "Link project to program", program: "Program", portfolio: "Portfolio", optionalPortfolio: "Portfolio (optional)", project: "Project", code: "Code", titleLabel: "Title", actionTitle: "Action title", probability: "Probability (1–5)", severity: "Severity (1–5)", priority: "Priority", dueDate: "Due date", escalation: "Escalation", none: "Not escalated", pending: "Pending escalation", escalated: "Escalated", requestEscalation: "Request escalation", confirmEscalation: "Confirm escalation", escalationSuccess: "The escalation status was updated with audit evidence.", save: "Save register", create: "Create", link: "Save link", select: "Select a project", selectProgram: "No program", selectPortfolio: "No portfolio", unavailable: "A project in your scope is required before registration.", success: "Saved and register refreshed.", masterSuccess: "The master record was created and the PMO board has been refreshed.", linkSuccess: "The project relationship was updated with audit evidence.", low: "Low", medium: "Medium", high: "High", critical: "Critical",
      }, ur: {
        back: "ورک اسپیس", level: "سطح 2 · PMO", title: "PMO گورننس بورڈ", sub: "مجاز کمپنی کے اندر پورٹ فولیو، پروگرام، خطرات، مسائل اور اقدامات کے رجسٹر۔", portfolios: "پورٹ فولیوز", programs: "پروگرامز", projects: "منصوبے", risks: "کھلے خطرات", issues: "کھلے مسائل", actions: "کھلے اقدامات", escalations: "ایسکلیشنز", noData: "موجودہ رسائی کے دائرے میں کوئی ریکارڈ دستیاب نہیں۔", loading: "PMO کنٹرولز لوڈ ہو رہے ہیں…", saving: "رجسٹر اندراج محفوظ ہو رہا ہے…", addRisk: "خطرہ درج کریں", addIssue: "مسئلہ درج کریں", addAction: "اقدام درج کریں", addPortfolio: "پورٹ فولیو بنائیں", addProgram: "پروگرام بنائیں", linkProject: "منصوبے کو پروگرام سے جوڑیں", program: "پروگرام", portfolio: "پورٹ فولیو", optionalPortfolio: "پورٹ فولیو (اختیاری)", project: "منصوبہ", code: "کوڈ", titleLabel: "عنوان", actionTitle: "اقدام کا عنوان", probability: "امکان (1–5)", severity: "شدت (1–5)", priority: "ترجیح", dueDate: "آخری تاریخ", escalation: "ایسکلیشن", none: "ایسکلیٹ نہیں ہوا", pending: "ایسکلیشن زیرِ التوا", escalated: "ایسکلیٹ ہو گیا", requestEscalation: "ایسکلیشن کی درخواست کریں", confirmEscalation: "ایسکلیشن کی تصدیق کریں", escalationSuccess: "ایسکلیشن کی حیثیت آڈٹ ثبوت کے ساتھ اپ ڈیٹ ہو گئی۔", save: "رجسٹر محفوظ کریں", create: "بنائیں", link: "ربط محفوظ کریں", select: "ایک منصوبہ منتخب کریں", selectProgram: "کوئی پروگرام نہیں", selectPortfolio: "کوئی پورٹ فولیو نہیں", unavailable: "اندراج سے پہلے آپ کے دائرے میں ایک منصوبہ ضروری ہے۔", success: "محفوظ ہو گیا اور رجسٹر تازہ ہو گیا۔", masterSuccess: "بنیادی ریکارڈ بن گیا اور PMO بورڈ تازہ ہو گیا۔", linkSuccess: "منصوبے کا تعلق آڈٹ ثبوت کے ساتھ اپ ڈیٹ ہو گیا۔", low: "کم", medium: "درمیانہ", high: "زیادہ", critical: "سنگین",
      } });

  const planningCopy = pickLanguage(language, { ar: { title: "متابعة التخطيط الموحدة", sub: "ابدأ بالمشاريع التي تحتاج تدخلاً؛ تستند الإشارات إلى آخر EVM وصحة مشروع وسجلات حوكمة متاحة.", attention: "تحتاج تدخلاً", all: "كل المشاريع", dataRequired: "تحتاج بيانات", critical: "حرجة", warning: "تحذير", delayed: "تأخر توقع النهاية", evm: "EVM", health: "الصحة", finish: "النهاية", signals: "الإشارات", empty: "لا توجد مشاريع مطابقة للمرشح الحالي.", partial: "المتاح: بيانات تخطيط المحفظة. الناقص: لقطة EVM أو صحة لمشروع واحد أو أكثر.", onTrack: "ضمن المسار", noForecast: "غير متاح", currentForecast: "التوقع الحالي", daysLate: "يوم تأخر", labels: { health_red: "صحة حمراء", health_amber: "صحة صفراء", schedule_critical: "تأخر زمني حرج", schedule_warning: "تنبيه زمني", cost_critical: "تجاوز تكلفة حرج", cost_warning: "تنبيه تكلفة", finish_delay: "تأخر نهاية متوقعة", high_risk: "مخاطرة عالية", critical_issue: "قضية حرجة", overdue_action: "إجراء متأخر", missing_evm: "لا توجد لقطة EVM", missing_health: "لا توجد لقطة صحة" } }, en: { title: "Planning control center", sub: "Start with projects that need intervention. Signals use the latest available EVM, project health, and governance records.", attention: "Needs attention", all: "All projects", dataRequired: "Data required", critical: "Critical", warning: "Warning", delayed: "Forecast finish delayed", evm: "EVM", health: "Health", finish: "Finish", signals: "Signals", empty: "No projects match the current filter.", partial: "Available: portfolio planning data. Missing: an EVM or health snapshot for one or more projects.", onTrack: "On track", noForecast: "Not available", currentForecast: "Current forecast", daysLate: "days late", labels: { health_red: "Red health", health_amber: "Amber health", schedule_critical: "Critical schedule delay", schedule_warning: "Schedule warning", cost_critical: "Critical cost overrun", cost_warning: "Cost warning", finish_delay: "Forecast finish delayed", high_risk: "High risk", critical_issue: "Critical issue", overdue_action: "Overdue action", missing_evm: "No EVM snapshot", missing_health: "No health snapshot" } }, ur: { title: "منصوبہ بندی کا کنٹرول سینٹر", sub: "ان منصوبوں سے شروع کریں جنہیں مداخلت درکار ہے۔ اشارے تازہ ترین دستیاب EVM، منصوبے کی صحت اور گورننس ریکارڈز پر مبنی ہیں۔", attention: "توجہ درکار", all: "تمام منصوبے", dataRequired: "ڈیٹا درکار", critical: "سنگین", warning: "انتباہ", delayed: "متوقع تکمیل میں تاخیر", evm: "EVM", health: "صحت", finish: "تکمیل", signals: "اشارے", empty: "موجودہ فلٹر سے کوئی منصوبہ مطابقت نہیں رکھتا۔", partial: "دستیاب: پورٹ فولیو کی منصوبہ بندی کا ڈیٹا۔ غائب: ایک یا زیادہ منصوبوں کا EVM یا صحت کا اسنیپ شاٹ۔", onTrack: "درست سمت میں", noForecast: "دستیاب نہیں", currentForecast: "موجودہ پیش گوئی", daysLate: "دن تاخیر", labels: { health_red: "سرخ صحت", health_amber: "پیلی صحت", schedule_critical: "شیڈول میں سنگین تاخیر", schedule_warning: "شیڈول انتباہ", cost_critical: "لاگت میں سنگین اضافہ", cost_warning: "لاگت انتباہ", finish_delay: "متوقع تکمیل میں تاخیر", high_risk: "زیادہ خطرہ", critical_issue: "سنگین مسئلہ", overdue_action: "تاخیر شدہ اقدام", missing_evm: "EVM اسنیپ شاٹ نہیں", missing_health: "صحت کا اسنیپ شاٹ نہیں" } } });
  const exceptionCopy = pickLanguage(language, { ar: { title: "استثناءات اليوم", sub: "الأحداث التي تتطلب متابعة الآن عبر المشاريع المصرح بها فقط.", empty: "لا توجد استثناءات مفتوحة تتطلب متابعة اليوم.", critical: "حرج", warning: "تنبيه", labels: { health_red: "صحة حمراء", health_amber: "صحة صفراء", forecast_finish_delayed: "تأخر النهاية المتوقعة", high_risk: "مخاطرة عالية", critical_issue: "قضية حرجة", overdue_action: "إجراء متأخر", material_reorder_required: "إعادة طلب مادة مطلوبة", open_change: "طلب تغيير مفتوح" } }, en: { title: "Today’s exceptions", sub: "Items requiring attention now, across authorized projects only.", empty: "No open exceptions require attention today.", critical: "Critical", warning: "Warning", labels: { health_red: "Red health", health_amber: "Amber health", forecast_finish_delayed: "Forecast finish delayed", high_risk: "High risk", critical_issue: "Critical issue", overdue_action: "Overdue action", material_reorder_required: "Material reorder required", open_change: "Open change request" } }, ur: { title: "آج کی استثنائی صورتیں", sub: "وہ امور جنہیں ابھی توجہ درکار ہے، صرف مجاز منصوبوں میں۔", empty: "آج کوئی کھلی استثنائی صورت توجہ کی متقاضی نہیں۔", critical: "سنگین", warning: "انتباہ", labels: { health_red: "سرخ صحت", health_amber: "پیلی صحت", forecast_finish_delayed: "متوقع تکمیل میں تاخیر", high_risk: "زیادہ خطرہ", critical_issue: "سنگین مسئلہ", overdue_action: "تاخیر شدہ اقدام", material_reorder_required: "مواد دوبارہ منگوانا ضروری", open_change: "کھلی تبدیلی کی درخواست" } } });

  const riskMutation = trpc.pmo.createRisk.useMutation({
    onSuccess: () => {
      setRiskForm({ projectId: "", code: "", title: "", probability: "3", severity: "3" });
      utils.dashboards.invalidate();
    },
  });
  const issueMutation = trpc.pmo.createIssue.useMutation({
    onSuccess: () => {
      setIssueForm({ projectId: "", code: "", title: "", priority: "medium", dueAt: "" });
      utils.dashboards.invalidate();
    },
  });
  const actionMutation = trpc.pmo.createAction.useMutation({
    onSuccess: () => {
      setActionForm({ projectId: "", title: "", priority: "medium", dueAt: "", ownerMembershipId: "" });
      utils.dashboards.invalidate();
    },
  });
  const portfolioMutation = trpc.pmo.createPortfolio.useMutation({ onSuccess: () => { setPortfolioForm({ code: "", name: "" }); utils.dashboards.invalidate(); } });
  const programMutation = trpc.pmo.createProgram.useMutation({ onSuccess: () => { setProgramForm({ portfolioId: "", code: "", name: "" }); utils.dashboards.invalidate(); } });
  const projectLinkMutation = trpc.pmo.linkProject.useMutation({ onSuccess: () => { setProjectLinkForm({ projectId: "", programId: "", portfolioId: "" }); utils.dashboards.invalidate(); } });
  const issueEscalationMutation = trpc.pmo.transitionIssueEscalation.useMutation({ onSuccess: () => utils.dashboards.invalidate() });
  const actionEscalationMutation = trpc.pmo.transitionActionEscalation.useMutation({ onSuccess: () => utils.dashboards.invalidate() });

  if (setupQuery.error && risksQuery.error && issuesQuery.error && actionsQuery.error) return <PageMain className="min-h-screen bg-muted p-8 text-danger-soft-foreground">{getLocalizedProjectError(setupQuery.error, isArabic)}</PageMain>;
  const data = {
    portfolios: setupQuery.data?.portfolios ?? [], programs: setupQuery.data?.programs ?? [], projects: setupQuery.data?.projects ?? [],
    risks: risksQuery.data?.risks ?? [], issues: issuesQuery.data?.issues ?? [], actions: actionsQuery.data?.actions ?? [],
    decisions: setupQuery.data?.decisions ?? [], rfis: setupQuery.data?.rfis ?? [], ncrs: setupQuery.data?.ncrs ?? [],
  };
  const planningOverview = planningQuery.data?.planningOverview ?? { projects: [], summary: { totalProjects: 0, criticalProjects: 0, warningProjects: 0, dataRequiredProjects: 0, delayedProjects: 0 } };
  const todayExceptions = exceptionsQuery.data?.todayExceptions ?? [];
  const planningProjects = planningOverview.projects.filter(project => planningFilter === "all" || (planningFilter === "data_required" ? project.attentionLevel === "data_required" : project.attentionLevel !== "on_track"));
  const openRisks = data.risks.filter(item => item.status !== "closed");
  const openIssues = data.issues.filter(item => !["resolved", "closed"].includes(item.status));
  const openActions = data.actions.filter(item => !["completed", "cancelled"].includes(item.status));
  const priorityLabel = (priority: string) => t[priority as Priority] ?? priority;
  const escalationLabel = (status: EscalationStatus) => t[status];
  const signalLabel = (signal: string) => planningCopy.labels[signal as keyof typeof planningCopy.labels] ?? signal;
  const exceptionLabel = (label: string) => exceptionCopy.labels[label as keyof typeof exceptionCopy.labels] ?? label;
  // I3 (the six defects): the server sends a health status or a number of days as the detail of two kinds of exception; they are said in words, never raw
  const detailCopy = pickLanguage(language, {
    ar: { health: { red: "الحالة: حمراء", amber: "الحالة: صفراء" } as Record<string, string>, delayed: (days: number) => `تأخر النهاية المتوقعة ${days} يومًا` },
    en: { health: { red: "Status: red", amber: "Status: amber" } as Record<string, string>, delayed: (days: number) => `Forecast finish ${days} days late` },
    ur: { health: { red: "حالت: سرخ", amber: "حالت: زرد" } as Record<string, string>, delayed: (days: number) => `متوقع تکمیل ${days} دن تاخیر سے` },
  });
  const exceptionDetail = (exception: { label: string; detail: string }) => {
    if (exception.label === "health_red" || exception.label === "health_amber") return detailCopy.health[exception.detail] ?? exception.detail;
    if (exception.label === "forecast_finish_delayed" && /^\d+$/.test(exception.detail)) return detailCopy.delayed(Number(exception.detail));
    return exception.detail;
  };
  const nextEscalation = (status: EscalationStatus) => status === "none" ? "pending" : status === "pending" ? "escalated" : null;
  const projectSelect = (value: string, change: (value: string) => void, id: string) => (
    <Select id={id} className="mt-1" value={value} placeholder={t.select} onValueChange={change} required options={data.projects.map(project => ({ value: project.id, label: `${project.code} · ${project.name}` }))} />
  );
  const prioritySelect = (value: Priority, change: (value: Priority) => void) => (
    <Select className="mt-1" value={value} onValueChange={next => change(next as Priority)} options={[{ value: "low", label: t.low }, { value: "medium", label: t.medium }, { value: "high", label: t.high }, { value: "critical", label: t.critical }]} />
  );
  const submitRisk = (event: FormEvent) => {
    event.preventDefault();
    riskMutation.mutate({ tenantId, projectId: riskForm.projectId, code: riskForm.code, title: riskForm.title, probability: Number(riskForm.probability), severity: Number(riskForm.severity) });
  };
  const submitIssue = (event: FormEvent) => {
    event.preventDefault();
    issueMutation.mutate({ tenantId, projectId: issueForm.projectId, code: issueForm.code, title: issueForm.title, priority: issueForm.priority, ...(issueForm.dueAt ? { dueAt: new Date(issueForm.dueAt) } : {}) });
  };
  const submitAction = (event: FormEvent) => {
    event.preventDefault();
    actionMutation.mutate({ tenantId, projectId: actionForm.projectId, title: actionForm.title, priority: actionForm.priority, ...(actionForm.dueAt ? { dueAt: new Date(actionForm.dueAt) } : {}), ...(actionForm.ownerMembershipId ? { ownerMembershipId: actionForm.ownerMembershipId } : {}) });
  };
  const submitPortfolio = (event: FormEvent) => { event.preventDefault(); portfolioMutation.mutate({ tenantId, ...portfolioForm }); };
  const submitProgram = (event: FormEvent) => { event.preventDefault(); programMutation.mutate({ tenantId, code: programForm.code, name: programForm.name, ...(programForm.portfolioId ? { portfolioId: programForm.portfolioId } : {}) }); };
  const submitProjectLink = (event: FormEvent) => { event.preventDefault(); projectLinkMutation.mutate({ tenantId, projectId: projectLinkForm.projectId, ...(projectLinkForm.programId ? { programId: projectLinkForm.programId } : {}), ...(projectLinkForm.portfolioId ? { portfolioId: projectLinkForm.portfolioId } : {}) }); };

  return (
    <PageMain className="min-h-screen bg-muted text-foreground">
      <PageHeader className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <OutsideShell><Link href="/workspace" className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" />{t.back}</Link></OutsideShell>
          <div className="flex gap-3"><span className="text-sm text-muted-foreground">{t.level}</span><LanguageToggle /></div>
        </div>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-5 py-8">
        
        <DashboardSectionReporter tenantId={tenantId} product="PMO" sectionKey="pmo_setup" state={setupQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="PMO" sectionKey="pmo_risks" state={risksQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="PMO" sectionKey="pmo_issues" state={issuesQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="PMO" sectionKey="pmo_actions" state={actionsQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="PMO" sectionKey="pmo_planning" state={planningQuery.error ? "error" : planningOverview.summary.dataRequiredProjects > 0 ? "partial" : null} />
        <DashboardSectionReporter tenantId={tenantId} product="PMO" sectionKey="pmo_today_exceptions" state={exceptionsQuery.error ? "error" : null} />
        <section className="rounded-3xl bg-primary p-7 text-primary-foreground">
          <p className="text-xs font-bold tracking-[.16em] text-primary-foreground/80">Dashio</p>
          <h1 className="mt-2 text-3xl font-semibold">{t.title}</h1>
          <p className="mt-2 text-primary-foreground/85">{t.sub}</p>
        </section>
        {/* I4 (4 د): the first-view answer — data date, planned vs actual, where the delay is and which villa/activity explains it; read after the setup */}
        <SectionErrorBoundary title={t.title} isArabic={isArabic}><PortfolioDelayAnswer tenantId={tenantId} enabled={!setupQuery.isLoading} /></SectionErrorBoundary>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {setupQuery.isLoading && <SectionMessage title={pickLanguage(language, { ar: "إعداد المحفظة والبرنامج", en: "Portfolio and program setup", ur: "پورٹ فولیو اور پروگرام کی ترتیب" })} isArabic={isArabic} kind="loading" />}
          {setupQuery.error && <SectionMessage title={pickLanguage(language, { ar: "إعداد المحفظة والبرنامج", en: "Portfolio and program setup", ur: "پورٹ فولیو اور پروگرام کی ترتیب" })} isArabic={isArabic} kind="error" detail={getLocalizedProjectError(setupQuery.error, isArabic)} onRetry={() => void setupQuery.refetch()} />}
          {risksQuery.isLoading && <SectionMessage title={t.risks} isArabic={isArabic} kind="loading" />}
          {risksQuery.error && <SectionMessage title={t.risks} isArabic={isArabic} kind="error" detail={getLocalizedProjectError(risksQuery.error, isArabic)} onRetry={() => void risksQuery.refetch()} />}
          {issuesQuery.isLoading && <SectionMessage title={t.issues} isArabic={isArabic} kind="loading" />}
          {issuesQuery.error && <SectionMessage title={t.issues} isArabic={isArabic} kind="error" detail={getLocalizedProjectError(issuesQuery.error, isArabic)} onRetry={() => void issuesQuery.refetch()} />}
          {actionsQuery.isLoading && <SectionMessage title={t.actions} isArabic={isArabic} kind="loading" />}
          {actionsQuery.error && <SectionMessage title={t.actions} isArabic={isArabic} kind="error" detail={getLocalizedProjectError(actionsQuery.error, isArabic)} onRetry={() => void actionsQuery.refetch()} />}
          {setupQuery.data && !data.portfolios.length && !data.programs.length && !data.projects.length && <SectionMessage title={pickLanguage(language, { ar: "إعداد المحفظة والبرنامج", en: "Portfolio and program setup", ur: "پورٹ فولیو اور پروگرام کی ترتیب" })} isArabic={isArabic} kind="empty" detail={pickLanguage(language, { ar: "تبدأ المحفظة بأول مشروع: أنشئه، ثم اربطه بمحفظة وبرنامج من هنا.", en: "The portfolio starts with the first project: create it, then link it to a portfolio and a program here.", ur: "پورٹ فولیو پہلے پروجیکٹ سے شروع ہوتا ہے: اسے بنائیں، پھر یہاں پورٹ فولیو اور پروگرام سے جوڑیں۔" })} actions={canCreateProject ? <Link href={`/projects/${tenantId}/new`} className="inline-flex min-h-[44px] items-center rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-primary-foreground">{pickLanguage(language, { ar: "أنشئ أول مشروع", en: "Create the first project", ur: "پہلا پروجیکٹ بنائیں" })}</Link> : undefined} />}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
          <Metric label={t.portfolios} value={data.portfolios.length} />
          <Metric label={t.programs} value={data.programs.length} />
          <Metric label={t.projects} value={data.projects.length} />
          <Metric label={t.risks} value={openRisks.length} />
          <Metric label={t.issues} value={openIssues.length} />
          <Metric label={t.actions} value={openActions.length} />
        </div>

        <SectionErrorBoundary title={exceptionCopy.title} isArabic={isArabic}>
        {exceptionsQuery.isLoading ? <div className="mt-6"><SectionMessage title={exceptionCopy.title} isArabic={isArabic} kind="loading" /></div> : exceptionsQuery.error || !exceptionsQuery.data ? <div className="mt-6"><SectionMessage title={exceptionCopy.title} isArabic={isArabic} kind="error" error={exceptionsQuery.error} onRetry={() => void exceptionsQuery.refetch()} /></div> : <section className="mt-6 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-card shadow-sm" aria-label={exceptionCopy.title}>
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-5"><div><div className="flex items-center gap-2"><CircleAlert className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold text-foreground">{exceptionCopy.title}</h2></div><p className="mt-1 text-sm text-muted-foreground">{exceptionCopy.sub}</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">{todayExceptions.length}</span></div>
          {todayExceptions.length ? <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">{todayExceptions.slice(0, 12).map(exception => <article key={exception.id} className={`rounded-[var(--radius-md)] border p-4 ${exception.severity === "critical" ? "border-destructive/30 bg-danger-soft/70" : "border-warning/40 bg-warning-soft/70"}`}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{exception.projectCode}</p><h3 className="mt-1 font-semibold text-foreground">{exceptionLabel(exception.label)}</h3></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${exception.severity === "critical" ? "bg-danger-soft text-danger-soft-foreground" : "bg-warning-soft text-warning-soft-foreground"}`}>{exception.severity === "critical" ? exceptionCopy.critical : exceptionCopy.warning}</span></div><p className="mt-3 text-sm font-medium text-foreground" data-exception-detail>{exceptionDetail(exception)}</p><p className="mt-1 text-xs text-muted-foreground">{exception.projectName}{exception.dueAt ? ` · ${formatDate(exception.dueAt, language)}` : ""}</p><div className="mt-3"><GovernedProjectControlLink tenantId={tenantId} projectId={exception.projectId} compact /></div></article>)}</div> : <p className="p-5 text-sm text-muted-foreground">{exceptionCopy.empty}</p>}
        </section>}
        </SectionErrorBoundary>

        <SectionErrorBoundary title={planningCopy.title} isArabic={isArabic}>
        {planningQuery.isLoading ? <div className="mt-6"><SectionMessage title={planningCopy.title} isArabic={isArabic} kind="loading" /></div> : planningQuery.error || !planningQuery.data ? <div className="mt-6"><SectionMessage title={planningCopy.title} isArabic={isArabic} kind="error" error={planningQuery.error} onRetry={() => void planningQuery.refetch()} /></div> : <section className="mt-6 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-card shadow-sm" aria-label={`${planningCopy.title} · ${pickLanguage(language, { ar: "القسم", en: "section", ur: "حصہ" })}`}>
          <div className="flex flex-col gap-4 border-b border-border p-5 lg:flex-row lg:items-end lg:justify-between">
            <div><div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold text-foreground">{planningCopy.title}</h2></div><p className="mt-1 max-w-3xl text-sm text-muted-foreground">{planningCopy.sub}</p></div>
            <Label className="w-full text-sm font-medium lg:w-52">{t.projects}<Select className="mt-1" value={planningFilter} onValueChange={value => setPlanningFilter(value as typeof planningFilter)} options={[{ value: "attention", label: planningCopy.attention }, { value: "all", label: planningCopy.all }, { value: "data_required", label: planningCopy.dataRequired }]} /></Label>
          </div>
          <div className="grid gap-px border-b border-border bg-border sm:grid-cols-4"><PlanningMetric label={t.projects} value={planningOverview.summary.totalProjects} /><PlanningMetric label={planningCopy.critical} value={planningOverview.summary.criticalProjects} tone="critical" /><PlanningMetric label={planningCopy.warning} value={planningOverview.summary.warningProjects} tone="warning" /><PlanningMetric label={planningCopy.delayed} value={planningOverview.summary.delayedProjects} tone="critical" /></div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${planningCopy.title} — ${pickLanguage(language, { ar: "الجدول", en: "table", ur: "جدول" })}`}><div className="min-w-[820px]"><div className="grid grid-cols-[1.4fr_.8fr_.8fr_.8fr_2fr] gap-3 bg-muted/50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><span>{t.project}</span><span>{planningCopy.evm}</span><span>{planningCopy.health}</span><span>{planningCopy.finish}</span><span>{planningCopy.signals}</span></div>{planningProjects.length ? planningProjects.map(project => <div key={project.id} className="grid grid-cols-[1.4fr_.8fr_.8fr_.8fr_2fr] items-center gap-3 border-t border-border px-5 py-4 text-sm"><div><p className="font-semibold text-foreground">{project.code} · {project.name}</p><p className="mt-1 text-xs text-muted-foreground">{enumLabel(project.lifecycleStage, language)} · {enumLabel(project.status, language)}</p></div><div><p className="font-semibold text-foreground">{project.evm?.spi !== null && project.evm?.spi !== undefined ? `SPI ${formatNumber(project.evm.spi, 2)}` : "—"}</p><p className="text-xs text-muted-foreground">{project.evm?.cpi !== null && project.evm?.cpi !== undefined ? `CPI ${formatNumber(project.evm.cpi, 2)}` : planningCopy.dataRequired}</p></div><div><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${project.health?.status === "red" ? "bg-danger-soft text-danger-soft-foreground" : project.health?.status === "amber" ? "bg-warning-soft text-warning-soft-foreground" : project.health?.status === "green" ? "bg-success-soft text-success-soft-foreground" : "bg-muted text-foreground"}`}>{project.health?.status ? pickLanguage(language, HEALTH_WORDS)[project.health.status] ?? project.health.status : "—"}</span></div><div><p className="font-semibold text-foreground">{project.finishVarianceDays !== null ? project.finishVarianceDays > 0 ? `+${project.finishVarianceDays} ${planningCopy.daysLate}` : planningCopy.onTrack : planningCopy.noForecast}</p><p className="text-xs text-muted-foreground">{project.forecastFinishAt ? formatDate(project.forecastFinishAt, language) : planningCopy.currentForecast}</p></div><div className="flex flex-wrap gap-1.5">{project.signals.length ? project.signals.map(signal => <span key={signal} className="inline-flex rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">{signalLabel(signal)}</span>) : <span className="inline-flex rounded-full bg-success-soft px-2 py-1 text-xs font-medium text-success-soft-foreground">{planningCopy.onTrack}</span>}</div></div>) : <div className="px-5 py-8 text-sm text-muted-foreground">{planningCopy.empty}</div>}</div></div>
          <p className="flex items-center gap-2 border-t border-border bg-muted/30 px-5 py-3 text-xs text-muted-foreground"><CircleAlert className="h-4 w-4 text-primary" />SPI &lt; 0.90 / CPI &lt; 0.90 = {planningCopy.critical}; {pickLanguage(language, { ar: "SPI أو CPI بين 0.90 و0.94", en: "SPI or CPI between 0.90 and 0.94", ur: "SPI یا CPI 0.90 اور 0.94 کے درمیان" })} = {planningCopy.warning}.</p>
          <PlanningIndicatorTrace projects={planningProjects} isArabic={isArabic} language={language} />
        </section>}
        {planningQuery.data && planningOverview.summary.dataRequiredProjects > 0 && <div className="mt-3"><SectionMessage title={planningCopy.title} isArabic={isArabic} kind="partial" detail={planningCopy.partial} /></div>}
        </SectionErrorBoundary>
        <SectionErrorBoundary title={pickLanguage(language, { ar: "مساعد التحليل", en: "Analysis assistant", ur: "تجزیاتی معاون" })} isArabic={isArabic}><div className="mt-6"><ProductAgentPanel tenantId={tenantId} /></div></SectionErrorBoundary>
        <SectionErrorBoundary title={pickLanguage(language, { ar: "مقارنة الجدول لكل مشروع", en: "Schedule comparison per project", ur: "ہر پروجیکٹ کے شیڈول کا موازنہ" })} isArabic={isArabic}>{scheduleQuery.isLoading ? <div className="mt-6"><SectionMessage title={pickLanguage(language, { ar: "مقارنة الجدول لكل مشروع", en: "Schedule comparison per project", ur: "ہر پروجیکٹ کے شیڈول کا موازنہ" })} isArabic={isArabic} kind="loading" /></div> : scheduleQuery.error || !scheduleQuery.data ? <div className="mt-6"><SectionMessage title={pickLanguage(language, { ar: "مقارنة الجدول لكل مشروع", en: "Schedule comparison per project", ur: "ہر پروجیکٹ کے شیڈول کا موازنہ" })} isArabic={isArabic} kind="error" error={scheduleQuery.error} onRetry={() => void scheduleQuery.refetch()} /></div> : <PmoScheduleBoard rows={scheduleQuery.data.projects} projects={data.projects} portfolios={data.portfolios} programs={data.programs} productivity={{ period: productivityPeriod, onPeriod: setProductivityPeriod, ...productivityRange, state: productivityQuery.isLoading ? "loading" : productivityQuery.error || !productivityQuery.data ? "error" : "ready", projects: productivityQuery.data?.projects ?? [], onRetry: () => void productivityQuery.refetch() }} />}</SectionErrorBoundary>
        {planningQuery.data?.activitySignals ? <SectionErrorBoundary title={pickLanguage(language, { ar: "الأنشطة والمجاميع", en: "Activities and roll-ups", ur: "سرگرمیاں اور مجموعے" })} isArabic={isArabic}><PmoRollups data={planningQuery.data} /></SectionErrorBoundary> : null}

        <SectionErrorBoundary title={pickLanguage(language, { ar: "إعداد المحافظ والبرامج", en: "Portfolio and program setup", ur: "پورٹ فولیو اور پروگرام کی ترتیب" })} isArabic={isArabic}>
        <details className="mt-6 rounded-[var(--radius-lg)] border border-border bg-card shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-sm font-semibold text-foreground marker:content-none"><span>{pickLanguage(language, { ar: "إعداد المحافظ والبرامج", en: "Portfolio & program setup", ur: "پورٹ فولیو اور پروگرام کی ترتیب" })}</span><span className="text-xs font-medium text-primary">+</span></summary>
        <div className="grid gap-6 border-t border-border p-5 xl:grid-cols-2">
          <PmoSetupIntro />
          <Card><CardHeader><CardTitle>{t.addPortfolio}</CardTitle></CardHeader><CardContent><WriteGate permission={"pmo.write"} reason={{ ar: "لا تملك صلاحية التعديل في لوحة المكتب، فالشاشة للعرض فقط.", en: "You do not have permission to edit the PMO board; this view is read-only for you.", ur: "آپ کو PMO بورڈ میں ترمیم کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-3 sm:grid-cols-2" onSubmit={submitPortfolio}><Label className="flex-wrap">{t.code}<Input required value={portfolioForm.code} onChange={event => setPortfolioForm({ ...portfolioForm, code: event.target.value })} /><PmoFieldHelp field="code" /></Label><Label className="flex-wrap">{t.titleLabel}<Input required value={portfolioForm.name} onChange={event => setPortfolioForm({ ...portfolioForm, name: event.target.value })} /><PmoFieldHelp field="name" /></Label><div className="sm:col-span-2"><Button disabled={portfolioMutation.isPending}>{portfolioMutation.isPending ? t.saving : t.create}</Button>{portfolioMutation.error && <p role="alert" className="mt-2 text-sm text-danger-soft-foreground">{getLocalizedProjectError(portfolioMutation.error, isArabic)}</p>}{portfolioMutation.isSuccess && <p role="status" className="mt-2 text-sm text-success-soft-foreground">{t.masterSuccess}</p>}</div></CheckedForm></WriteGate></CardContent></Card>
          <Card><CardHeader><CardTitle>{t.addProgram}</CardTitle></CardHeader><CardContent><WriteGate permission={"pmo.write"} reason={{ ar: "لا تملك صلاحية التعديل في لوحة المكتب، فالشاشة للعرض فقط.", en: "You do not have permission to edit the PMO board; this view is read-only for you.", ur: "آپ کو PMO بورڈ میں ترمیم کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-3 sm:grid-cols-2" onSubmit={submitProgram}><Label className="flex-wrap">{t.optionalPortfolio}<Select className="mt-1" value={programForm.portfolioId || NONE} onValueChange={value => setProgramForm({ ...programForm, portfolioId: value === NONE ? "" : value })} options={[{ value: NONE, label: t.selectPortfolio }, ...data.portfolios.map(portfolio => ({ value: portfolio.id, label: `${portfolio.code} · ${portfolio.name}` }))]} /><PmoFieldHelp field="programPortfolio" /></Label><Label className="flex-wrap">{t.code}<Input required value={programForm.code} onChange={event => setProgramForm({ ...programForm, code: event.target.value })} /><PmoFieldHelp field="code" /></Label><Label className="flex-wrap sm:col-span-2">{t.titleLabel}<Input required value={programForm.name} onChange={event => setProgramForm({ ...programForm, name: event.target.value })} /><PmoFieldHelp field="name" /></Label><div className="sm:col-span-2"><Button disabled={programMutation.isPending}>{programMutation.isPending ? t.saving : t.create}</Button>{programMutation.error && <p role="alert" className="mt-2 text-sm text-danger-soft-foreground">{getLocalizedProjectError(programMutation.error, isArabic)}</p>}{programMutation.isSuccess && <p role="status" className="mt-2 text-sm text-success-soft-foreground">{t.masterSuccess}</p>}</div></CheckedForm></WriteGate></CardContent></Card>
        </div>

        <Card className="border-t-0 shadow-none"><CardHeader><CardTitle>{t.linkProject}</CardTitle></CardHeader><CardContent><WriteGate permission={"pmo.write"} reason={{ ar: "لا تملك صلاحية التعديل في لوحة المكتب، فالشاشة للعرض فقط.", en: "You do not have permission to edit the PMO board; this view is read-only for you.", ur: "آپ کو PMO بورڈ میں ترمیم کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-3 sm:grid-cols-3" onSubmit={submitProjectLink}><Label className="flex-wrap">{t.project}<Select id="pmo-link-project" className="mt-1" value={projectLinkForm.projectId} placeholder={t.select} onValueChange={value => setProjectLinkForm({ ...projectLinkForm, projectId: value })} required options={data.projects.map(project => ({ value: project.id, label: `${project.code} · ${project.name}` }))} /><PmoFieldHelp field="linkProject" /></Label><Label className="flex-wrap">{t.program}<Select className="mt-1" value={projectLinkForm.programId || NONE} onValueChange={value => setProjectLinkForm({ ...projectLinkForm, programId: value === NONE ? "" : value })} options={[{ value: NONE, label: t.selectProgram }, ...data.programs.map(program => ({ value: program.id, label: `${program.code} · ${program.name}` }))]} /><PmoFieldHelp field="linkProgram" /></Label><Label className="flex-wrap">{t.optionalPortfolio}<Select className="mt-1" value={projectLinkForm.portfolioId || NONE} onValueChange={value => setProjectLinkForm({ ...projectLinkForm, portfolioId: value === NONE ? "" : value })} options={[{ value: NONE, label: t.selectPortfolio }, ...data.portfolios.map(portfolio => ({ value: portfolio.id, label: `${portfolio.code} · ${portfolio.name}` }))]} /><PmoFieldHelp field="linkPortfolio" /></Label><div className="sm:col-span-3"><Button disabled={projectLinkMutation.isPending || !data.projects.length}>{projectLinkMutation.isPending ? t.saving : t.link}</Button>{projectLinkMutation.error && <p role="alert" className="mt-2 text-sm text-danger-soft-foreground">{getLocalizedProjectError(projectLinkMutation.error, isArabic)}</p>}{projectLinkMutation.isSuccess && <p role="status" className="mt-2 text-sm text-success-soft-foreground">{t.linkSuccess}</p>}</div></CheckedForm></WriteGate></CardContent></Card></details>
        </SectionErrorBoundary>

        <SectionErrorBoundary title={pickLanguage(language, { ar: "روابط الضوابط المحكومة", en: "Governed control links", ur: "کنٹرول کے مقررہ روابط" })} isArabic={isArabic}>
          <PmoControlLinks tenantId={tenantId} projects={data.projects} records={[...openRisks.map(item => ({ id: item.id, projectId: item.projectId, type: "risk" as const, label: `${item.code} · ${item.title}` })), ...openIssues.map(item => ({ id: item.id, projectId: item.projectId, type: "issue" as const, label: `${item.code} · ${item.title}` })), ...openActions.filter(item => item.projectId).map(item => ({ id: item.id, projectId: item.projectId, type: "action" as const, label: item.title })), ...data.decisions.filter(item => item.projectId && !["implemented", "rejected"].includes(item.status)).map(item => ({ id: item.id, projectId: item.projectId, type: "decision" as const, label: item.problem })), ...data.rfis.filter(item => item.status !== "closed").map(item => ({ id: item.id, projectId: item.projectId, type: "rfi" as const, label: `${item.rfiNumber} · ${item.subject}` })), ...data.ncrs.filter(item => item.status !== "closed").map(item => ({ id: item.id, projectId: item.projectId, type: "ncr" as const, label: `${item.ncrNumber} · ${item.title}` }))]} />
        </SectionErrorBoundary>

        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>{t.addRisk}</CardTitle></CardHeader>
            <CardContent>
              <WriteGate permission={"pmo.write"} reason={{ ar: "لا تملك صلاحية التعديل في لوحة المكتب، فالشاشة للعرض فقط.", en: "You do not have permission to edit the PMO board; this view is read-only for you.", ur: "آپ کو PMO بورڈ میں ترمیم کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-3" onSubmit={submitRisk}>
                <Label>{t.project}{projectSelect(riskForm.projectId, projectId => setRiskForm({ ...riskForm, projectId }), "pmo-risk-project")}</Label>
                <Label>{t.code}<Input value={riskForm.code} required onChange={event => setRiskForm({ ...riskForm, code: event.target.value })} /></Label>
                <Label>{t.titleLabel}<Input value={riskForm.title} required onChange={event => setRiskForm({ ...riskForm, title: event.target.value })} /></Label>
                <div className="grid grid-cols-2 gap-3">
                  <Label>{t.probability}<Input type="number" min="1" max="5" value={riskForm.probability} onChange={event => setRiskForm({ ...riskForm, probability: event.target.value })} /></Label>
                  <Label>{t.severity}<Input type="number" min="1" max="5" value={riskForm.severity} onChange={event => setRiskForm({ ...riskForm, severity: event.target.value })} /></Label>
                </div>
                <Button disabled={!data.projects.length || riskMutation.isPending}>{riskMutation.isPending ? t.saving : t.save}</Button>
                {riskMutation.error && <p className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(riskMutation.error, isArabic)}</p>}
                {riskMutation.isSuccess && <p className="text-sm text-success-soft-foreground">{t.success}</p>}
              </CheckedForm></WriteGate>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t.addIssue}</CardTitle></CardHeader>
            <CardContent>
              <WriteGate permission={"pmo.write"} reason={{ ar: "لا تملك صلاحية التعديل في لوحة المكتب، فالشاشة للعرض فقط.", en: "You do not have permission to edit the PMO board; this view is read-only for you.", ur: "آپ کو PMO بورڈ میں ترمیم کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-3" onSubmit={submitIssue}>
                <Label>{t.project}{projectSelect(issueForm.projectId, projectId => setIssueForm({ ...issueForm, projectId }), "pmo-issue-project")}</Label>
                <Label>{t.code}<Input value={issueForm.code} required onChange={event => setIssueForm({ ...issueForm, code: event.target.value })} /></Label>
                <Label>{t.titleLabel}<Input value={issueForm.title} required onChange={event => setIssueForm({ ...issueForm, title: event.target.value })} /></Label>
                <Label>{t.priority}{prioritySelect(issueForm.priority, priority => setIssueForm({ ...issueForm, priority }))}</Label>
                <Label>{t.dueDate}<Input type="date" value={issueForm.dueAt} onChange={event => setIssueForm({ ...issueForm, dueAt: event.target.value })} /></Label>
                <Button disabled={!data.projects.length || issueMutation.isPending}>{issueMutation.isPending ? t.saving : t.save}</Button>
                {issueMutation.error && <p className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(issueMutation.error, isArabic)}</p>}
                {issueMutation.isSuccess && <p className="text-sm text-success-soft-foreground">{t.success}</p>}
              </CheckedForm></WriteGate>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>{t.addAction}</CardTitle></CardHeader>
            <CardContent>
              <WriteGate permission={"pmo.write"} reason={{ ar: "لا تملك صلاحية التعديل في لوحة المكتب، فالشاشة للعرض فقط.", en: "You do not have permission to edit the PMO board; this view is read-only for you.", ur: "آپ کو PMO بورڈ میں ترمیم کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="grid gap-3" onSubmit={submitAction}>
                <Label>{t.project}{projectSelect(actionForm.projectId, projectId => setActionForm({ ...actionForm, projectId }), "pmo-action-project")}</Label>
                <Label>{t.actionTitle}<Input value={actionForm.title} required onChange={event => setActionForm({ ...actionForm, title: event.target.value })} /></Label>
                <Label>{t.priority}{prioritySelect(actionForm.priority, priority => setActionForm({ ...actionForm, priority }))}</Label>
                <Label>{t.dueDate}<Input type="date" value={actionForm.dueAt} onChange={event => setActionForm({ ...actionForm, dueAt: event.target.value })} /></Label>
                <Label htmlFor="pmo-action-owner">{pickLanguage(language, { ar: "صاحب المهمة", en: "Owner", ur: "کام کا مالک" })}<OwnerSelect id="pmo-action-owner" tenantId={tenantId} projectId={actionForm.projectId} value={actionForm.ownerMembershipId} onChange={ownerMembershipId => setActionForm({ ...actionForm, ownerMembershipId })} /></Label>
                <Button disabled={!data.projects.length || actionMutation.isPending}>{actionMutation.isPending ? t.saving : t.save}</Button>
                {actionMutation.error && <p className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(actionMutation.error, isArabic)}</p>}
                {actionMutation.isSuccess && <p className="text-sm text-success-soft-foreground">{t.success}</p>}
              </CheckedForm></WriteGate>
            </CardContent>
          </Card>
        </div>

        {!data.projects.length && <p className="mt-4 text-sm text-warning-soft-foreground">{t.unavailable}</p>}

        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <SectionErrorBoundary title={t.risks} isArabic={isArabic}>{risksQuery.isLoading ? <SectionMessage title={t.risks} isArabic={isArabic} kind="loading" /> : risksQuery.error || !risksQuery.data ? <SectionMessage title={t.risks} isArabic={isArabic} kind="error" detail={risksQuery.error ? getLocalizedProjectError(risksQuery.error, isArabic) : undefined} onRetry={() => void risksQuery.refetch()} /> : <Register icon={ShieldAlert} title={t.risks} items={openRisks.map(item => `${item.code} · ${item.title}`)} empty={t.noData} isArabic={isArabic} />}</SectionErrorBoundary>
          <SectionErrorBoundary title={t.issues} isArabic={isArabic}>{issuesQuery.isLoading ? <SectionMessage title={t.issues} isArabic={isArabic} kind="loading" /> : issuesQuery.error || !issuesQuery.data ? <SectionMessage title={t.issues} isArabic={isArabic} kind="error" detail={issuesQuery.error ? getLocalizedProjectError(issuesQuery.error, isArabic) : undefined} onRetry={() => void issuesQuery.refetch()} /> : <Register icon={TriangleAlert} title={t.issues} items={openIssues.map(item => {
            const next = nextEscalation(item.escalationStatus);
            const eligible = item.priority === "critical";
            return <div key={item.id} className="space-y-2"><p>{item.code} · {item.title} · {priorityLabel(item.priority)}</p><p className="text-xs text-muted-foreground">{t.escalation}: {escalationLabel(item.escalationStatus)}</p><WriteGate permission={"pmo.write"}>{eligible && next && <Button size="sm" variant="outline" disabled={issueEscalationMutation.isPending} onClick={() => issueEscalationMutation.mutate({ tenantId, projectId: item.projectId, issueId: item.id, nextStatus: next })}>{next === "pending" ? t.requestEscalation : t.confirmEscalation}</Button>}</WriteGate></div>;
          })} empty={t.noData} isArabic={isArabic} />}</SectionErrorBoundary>
          <SectionErrorBoundary title={t.actions} isArabic={isArabic}>{actionsQuery.isLoading ? <SectionMessage title={t.actions} isArabic={isArabic} kind="loading" /> : actionsQuery.error || !actionsQuery.data ? <SectionMessage title={t.actions} isArabic={isArabic} kind="error" detail={actionsQuery.error ? getLocalizedProjectError(actionsQuery.error, isArabic) : undefined} onRetry={() => void actionsQuery.refetch()} /> : <Register icon={CheckSquare} title={t.actions} items={openActions.map(item => {
            const next = nextEscalation(item.escalationStatus);
            const overdue = item.dueAt !== null && item.dueAt < new Date();
            const projectId = item.projectId;
            return <div key={item.id} className="space-y-2"><p>{item.title} · {priorityLabel(item.priority)}</p><p className="text-xs text-muted-foreground">{t.escalation}: {escalationLabel(item.escalationStatus)}</p><WriteGate permission={"pmo.write"}>{projectId && overdue && next && <Button size="sm" variant="outline" disabled={actionEscalationMutation.isPending} onClick={() => actionEscalationMutation.mutate({ tenantId, projectId, actionId: item.id, nextStatus: next })}>{next === "pending" ? t.requestEscalation : t.confirmEscalation}</Button>}</WriteGate></div>;
          })} empty={t.noData} isArabic={isArabic} />}</SectionErrorBoundary>
        </div>
        {(issueEscalationMutation.error || actionEscalationMutation.error) && <p role="alert" className="mt-4 text-sm text-danger-soft-foreground">{getLocalizedProjectError(issueEscalationMutation.error ?? actionEscalationMutation.error, isArabic)}</p>}
        {(issueEscalationMutation.isSuccess || actionEscalationMutation.isSuccess) && <p role="status" className="mt-4 text-sm text-success-soft-foreground">{t.escalationSuccess}</p>}
      </div>
    </PageMain>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  const { isArabic, language } = useLanguage();
  return <SectionErrorBoundary title={label} isArabic={isArabic}><Card><CardContent className="p-5"><FolderTree className="h-5 w-5 text-primary" /><p className="mt-5 text-xs font-bold tracking-[.12em] text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></CardContent></Card></SectionErrorBoundary>;
}

function PlanningMetric({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "critical" | "warning" }) {
  const color = tone === "critical" ? "text-danger-soft-foreground" : tone === "warning" ? "text-warning-soft-foreground" : "text-foreground";
  return <div className="bg-card px-5 py-4"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className={`mt-1 text-2xl font-semibold ${color}`}>{value}</p></div>;
}

function Register({ icon: Icon, title, items, empty, isArabic }: { icon: typeof ShieldAlert; title: string; items: React.ReactNode[]; empty: string; isArabic: boolean }) {
  if (!items.length) return <SectionMessage title={title} isArabic={isArabic} kind="empty" detail={empty} />;
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Icon className="h-5 w-5 text-primary" />{title}</CardTitle></CardHeader><CardContent className="space-y-3">{items.map((item, index) => <div key={index} className="rounded-xl bg-muted p-4 text-sm font-medium">{item}</div>)}</CardContent></Card>;
}
