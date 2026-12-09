import { ErrorState } from "@/components/ScreenStates";
import { indicatorBasisLine } from "@/lib/indicatorBasis";
import { SectionNav } from "@/components/layout/pageLayout";
import { PAGE_NAMES } from "@shared/pageNames";
import { PageHeader, PageMain } from "@/components/pageFrame";
import { ProjectBoardHero } from "@/components/ProjectBoardHero";
import { BoardThemeToggle, useBoardTheme, useBoardThemeOnPage } from "@/components/BoardTheme";
import { ProjectBoardAttention } from "@/components/ProjectBoardAttention";
import { ProjectBoardKpis } from "@/components/ProjectBoardKpis";
import { ProjectBoardAnalysis } from "@/components/ProjectBoardAnalysis";
import { MetricCard, formatDate, formatNumber } from "@/components/ds";
import { UPLOAD_ANY_FILE_FALLBACK_GROUP, uploadAnyFileHref } from "@/lib/uploadAnyFile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { localizedHealthException, parseStoredHealthExceptions, parseStoredHealthSources } from "@/lib/healthPresentation";
import { trpc } from "@/lib/trpc";
import { MasterPlanSiteMap as MasterPlanSiteMapContent } from "@/components/MasterPlanSiteMap";
import { PlanningControlCenter } from "@/components/PlanningControlCenter";
import { VillaPlannedCurve } from "@/components/VillaPlannedCurve";
import { BudgetTreeSection } from "@/components/BudgetTreeSection";
import { WbsTree } from "@/components/WbsTree";
import { calculatePlanningControl, formatPlanningAmount } from "@/lib/planningControl";
import { DashboardSectionReporter } from "@/components/DashboardSectionReporter";
import { SectionErrorBoundary, SectionMessage } from "@/components/SectionResilience";
import { Activity, ArrowLeft, Banknote, FileUp, CalendarDays, Calculator, CheckCircle2, ClipboardList, FileCheck2, HeartPulse, PackageCheck, Plus, ShieldCheck, TrendingUp } from "lucide-react";
import React, { useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { ProjectStart } from "@/components/ProjectStart";
import { BoardSkeleton } from "@/components/ShellSkeleton";
import { ProjectUploadContext, SectionActions } from "@/components/SectionActions";
import { anyImportPermission } from "@shared/importPermissions";
import { enumLabel } from "@/lib/labels";
import { PAGE_ACCESS, WriteGate, useCan, useCanPage } from "@/lib/permissions";
import { ProjectPageLink } from "@/components/ProjectPageLink";
import { pickLanguage } from "@/lib/language";
import { CheckedForm } from "@/components/CheckedForm";
import { GridEditor, gridNumber } from "@/components/GridEditor";

const today = new Date().toISOString().slice(0, 10);
const emptyPlanningQuery = { data: undefined, isLoading: false, error: null, refetch: async () => undefined };

const ProjectDesignContent = React.lazy(() => import("./ProjectDesign").then(module => ({ default: module.ProjectDesign })));
const ProjectTendersContent = React.lazy(() => import("./ProjectTenders").then(module => ({ default: module.ProjectTenders })));
const ProjectContractsContent = React.lazy(() => import("./ProjectContracts").then(module => ({ default: module.ProjectContracts })));
const ProjectDocumentsContent = React.lazy(() => import("./ProjectDocuments").then(module => ({ default: module.ProjectDocuments })));
const ProjectRfisContent = React.lazy(() => import("./ProjectRfis").then(module => ({ default: module.ProjectRfis })));
const ProjectNcrsContent = React.lazy(() => import("./ProjectNcrs").then(module => ({ default: module.ProjectNcrs })));
const ProjectHseContent = React.lazy(() => import("./ProjectHse").then(module => ({ default: module.ProjectHse })));
const ProjectFieldReportsContent = React.lazy(() => import("./ProjectFieldReports").then(module => ({ default: module.ProjectFieldReports })));
const ProjectQualityInspectionsContent = React.lazy(() => import("./ProjectQualityInspections").then(module => ({ default: module.ProjectQualityInspections })));
const ProjectPurchaseOrdersContent = React.lazy(() => import("./ProjectPurchaseOrders").then(module => ({ default: module.ProjectPurchaseOrders })));
const ProjectGoodsReceiptsContent = React.lazy(() => import("./ProjectGoodsReceipts").then(module => ({ default: module.ProjectGoodsReceipts })));
const ProjectProcurementContent = React.lazy(() => import("./ProjectProcurement").then(module => ({ default: module.ProjectProcurement })));
const ProjectChangesContent = React.lazy(() => import("./ProjectChanges").then(module => ({ default: module.ProjectChanges })));
const ProjectNotificationsContent = React.lazy(() => import("./ProjectNotifications").then(module => ({ default: module.ProjectNotifications })));
const ProjectResourcesContent = React.lazy(() => import("./ProjectResources").then(module => ({ default: module.ProjectResources })));
const ProjectWorkforceContent = React.lazy(() => import("./ProjectWorkforce").then(module => ({ default: module.ProjectWorkforce })));
const ProjectMaterialsContent = React.lazy(() => import("./ProjectMaterials").then(module => ({ default: module.ProjectMaterials })));
const ProjectWarehousesContent = React.lazy(() => import("./ProjectWarehouses").then(module => ({ default: module.ProjectWarehouses })));
const ProjectClaimsContent = React.lazy(() => import("./ProjectClaims").then(module => ({ default: module.ProjectClaims })));
const ProjectAdvisorContent = React.lazy(() => import("./ProjectAdvisor").then(module => ({ default: module.ProjectAdvisor })));
const ProjectImportsContent = React.lazy(() => import("./ProjectImports").then(module => ({ default: module.ProjectImports })));
const ProjectOperationalImportsContent = React.lazy(() => import("./ProjectOperationalImports").then(module => ({ default: module.ProjectOperationalImports })));
const ProjectReferenceListsContent = React.lazy(() => import("./ProjectReferenceLists").then(module => ({ default: module.ProjectReferenceLists })));
const ProjectDataExportContent = React.lazy(() => import("./ProjectDataExport").then(module => ({ default: module.ProjectDataExport })));
const ProjectMasterPlanContent = React.lazy(() => import("./ProjectMasterPlan").then(module => ({ default: module.ProjectMasterPlan })));
const MasterPlanDrawingContent = React.lazy(() => import("@/components/MasterPlanDrawing").then(module => ({ default: module.MasterPlanDrawing })));

function withProjectSectionBoundary<P extends object>(Component: React.ComponentType<P>, titles: { ar: string; en: string; ur: string }) {
  return function ProjectSectionBoundary(props: P) {
    const { isArabic, language } = useLanguage();
    return <SectionErrorBoundary title={pickLanguage(language, titles)} isArabic={isArabic}><React.Suspense fallback={<div role="status" aria-label={pickLanguage(language, titles)} className="h-16 animate-pulse rounded-lg bg-muted" />}><Component {...props} /></React.Suspense></SectionErrorBoundary>;
  };
}

const ProjectContracts = withProjectSectionBoundary(ProjectContractsContent, { ar: "العقود", en: "Contracts", ur: "معاہدے" });
const ProjectTenders = withProjectSectionBoundary(ProjectTendersContent, { ar: "المناقصات قبل الترسية", en: "Tenders before award", ur: "ٹھیکہ دینے سے پہلے کے ٹینڈرز" });
const ProjectDesign = withProjectSectionBoundary(ProjectDesignContent, { ar: "التنسيق الفني والمعماري", en: "Technical and architectural coordination", ur: "تکنیکی اور تعمیراتی ہم آہنگی" });
const ProjectProcurement = withProjectSectionBoundary(ProjectProcurementContent, { ar: "طلبات المواد", en: "Procurement requests", ur: "مادّوں کی درخواستیں" });
const ProjectPurchaseOrders = withProjectSectionBoundary(ProjectPurchaseOrdersContent, { ar: "أوامر الشراء", en: "Purchase orders", ur: "خریداری کے آرڈرز" });
const ProjectGoodsReceipts = withProjectSectionBoundary(ProjectGoodsReceiptsContent, { ar: "استلام المواد", en: "Goods receipts", ur: "مال کی وصولی" });
const ProjectClaims = withProjectSectionBoundary(ProjectClaimsContent, { ar: "المطالبات", en: "Claims", ur: "دعوے" });
const ProjectDocuments = withProjectSectionBoundary(ProjectDocumentsContent, { ar: "المستندات", en: "Documents", ur: "دستاویزات" });
const ProjectFieldReports = withProjectSectionBoundary(ProjectFieldReportsContent, { ar: "التقارير الميدانية", en: "Field reports", ur: "فیلڈ رپورٹس" });
const ProjectQualityInspections = withProjectSectionBoundary(ProjectQualityInspectionsContent, { ar: "فحوص الجودة", en: "Quality inspections", ur: "معیار کے معائنے" });
const ProjectHse = withProjectSectionBoundary(ProjectHseContent, { ar: "الصحة والسلامة والبيئة", en: "HSE observations", ur: "HSE مشاہدات" });
const ProjectRfis = withProjectSectionBoundary(ProjectRfisContent, { ar: "طلبات المعلومات", en: "RFIs", ur: "معلومات کی درخواستیں (RFIs)" });
const ProjectNcrs = withProjectSectionBoundary(ProjectNcrsContent, { ar: "حالات عدم المطابقة", en: "NCRs", ur: "عدم مطابقت کی رپورٹیں (NCRs)" });
const ProjectChanges = withProjectSectionBoundary(ProjectChangesContent, { ar: "طلبات التغيير", en: "Change requests", ur: "تبدیلی کی درخواستیں" });
const ProjectResources = withProjectSectionBoundary(ProjectResourcesContent, { ar: "الموارد", en: "Resources", ur: "وسائل" });
const ProjectWorkforce = withProjectSectionBoundary(ProjectWorkforceContent, { ar: "القوى العاملة والإسناد", en: "Workforce and assignments", ur: "افرادی قوت اور تفویض" });
const ProjectMaterials = withProjectSectionBoundary(ProjectMaterialsContent, { ar: "المواد", en: "Materials", ur: "مادّے" });
const ProjectWarehouses = withProjectSectionBoundary(ProjectWarehousesContent, { ar: "المستودعات", en: "Warehouses", ur: "گودام" });
const ProjectImports = withProjectSectionBoundary(ProjectImportsContent, { ar: "استيراد البيانات", en: "Data imports", ur: "ڈیٹا امپورٹس" });
const ProjectOperationalImports = withProjectSectionBoundary(ProjectOperationalImportsContent, { ar: "Excel للبيانات التشغيلية", en: "Excel for operational data", ur: "آپریشنل ڈیٹا کے لیے Excel" });
const ProjectReferenceLists = withProjectSectionBoundary(ProjectReferenceListsContent, { ar: "القوائم المرجعية للمشروع", en: "Project reference lists", ur: "پروجیکٹ کی حوالہ فہرستیں" });
const ProjectDataExport = withProjectSectionBoundary(ProjectDataExportContent, { ar: "تصدير البيانات", en: "Data exports", ur: "ڈیٹا ایکسپورٹس" });
const ProjectMasterPlan = withProjectSectionBoundary(ProjectMasterPlanContent, { ar: "الخطة الرئيسية", en: "Master plan", ur: "ماسٹر پلان" });
const MasterPlanDrawing = withProjectSectionBoundary(MasterPlanDrawingContent, { ar: "الماستر بلان", en: "Interactive drawing", ur: "انٹرایکٹو ڈرائنگ" });
const MasterPlanSiteMap = withProjectSectionBoundary(MasterPlanSiteMapContent, { ar: "خريطة الإنجاز", en: "Progress map", ur: "پیش رفت کا نقشہ" });
const ProjectAdvisor = withProjectSectionBoundary(ProjectAdvisorContent, { ar: "المستشار", en: "Project advisor", ur: "پروجیکٹ ایڈوائزر" });
const ProjectNotifications = withProjectSectionBoundary(ProjectNotificationsContent, { ar: "إشعارات المشروع", en: "Project notifications", ur: "پروجیکٹ اطلاعات" });

/** Q-56 (2): the levels of the menu that live on this page, each opened as a page of its own (/planning, /supply) */
export type ControlsFocus = "planning" | "supply" | "site" | "contracts";
/** Q-59 (2): each level's own page (the board keeps a card for each) */
export const FOCUS_PATHS: Record<ControlsFocus, string> = { planning: "planning", site: "field-records", supply: "supply", contracts: "contracts" };
/** The old addresses of the board's levels and groups (#planning, #manager-site …): each still opens what it named, on its level's page */
export const HASH_TO_FOCUS: Record<string, ControlsFocus> = {
  planning: "planning", "manager-schedule": "planning", "manager-assurance": "planning", "manager-oversight": "planning",
  site: "site", "manager-site": "site", "manager-design": "site", supply: "supply", "manager-supply": "supply",
  contracts: "contracts", "manager-commercial": "contracts", "manager-tenders": "contracts",
};
const FocusContext = React.createContext<ControlsFocus | null>(null);

export default function ProjectControls({ focus = null }: { focus?: ControlsFocus | null } = {}) {
  const [boardTheme, setBoardTheme] = useBoardTheme();
  useBoardThemeOnPage(focus ? "light" : boardTheme);
  const { tenantId, projectId } = useParams<{ tenantId: string; projectId: string }>();
  const { isArabic, language } = useLanguage();
  const scheduleQuery = trpc.projects.getControlsSchedule.useQuery({ tenantId, projectId });
  // Q-64 batch 2: where the baseline says the project should be today, against the site's actual (needs the PMC read; without it, with no baseline or when the read fails the sentence simply omits it, and the curve card below says why in words)
  const canReadPlan = useCan("project.pmc.read", projectId);
  const plannedCurveQuery = trpc.schedule.plannedCurve.useQuery({ tenantId, projectId }, { enabled: canReadPlan, retry: false });
  // Q-64 (d): every amount on the planning page in the project's currency with thousands separators; an unknown amount is «—», never 0
  const money = (value: unknown) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? "—" : formatPlanningAmount(Number(value), "", language));
  const planVsActual = !plannedCurveQuery.isError && plannedCurveQuery.data?.ready ? { planned: plannedCurveQuery.data.projectNow, actual: plannedCurveQuery.data.projectActual } : null;
  const financialsQuery = trpc.projects.getControlsFinancials.useQuery({ tenantId, projectId });
  const performanceQuery = trpc.projects.getControlsPerformance.useQuery({ tenantId, projectId });
  const boqQuery = (trpc.boq?.list?.useQuery ?? (() => emptyPlanningQuery))({ tenantId, projectId });
  const procurementQuery = (trpc.procurement?.register?.useQuery ?? (() => emptyPlanningQuery))({ tenantId, projectId });
  const warehouseQuery = (trpc.warehouses?.list?.useQuery ?? (() => emptyPlanningQuery))({ tenantId, projectId });
  const contractsQuery = (trpc.contracts?.getProjectRegister?.useQuery ?? (() => emptyPlanningQuery))({ tenantId, projectId });
  const refresh = () => { scheduleQuery.refetch(); financialsQuery.refetch(); performanceQuery.refetch(); boqQuery.refetch(); procurementQuery.refetch(); warehouseQuery.refetch(); contractsQuery.refetch(); };
  const createWbs = trpc.wbs.create.useMutation({ onSuccess: refresh });
  const createActivity = trpc.activities.create.useMutation({ onSuccess: refresh });
  const createBudget = trpc.budgets.create.useMutation({ onSuccess: refresh });
  // D-74 (b): the sheets save each row by the same procedures, through their own mutations, so a row's refusal is said on its row and not again above the page
  const sheetWbs = trpc.wbs.create.useMutation();
  const sheetBudget = trpc.budgets.create.useMutation();
  const createCost = trpc.costs.createActual.useMutation({ onSuccess: refresh });
  const createProgress = trpc.progress.create.useMutation({ onSuccess: refresh });
  const saveEvm = trpc.controls.saveEvmSnapshot.useMutation({ onSuccess: refresh });
  const captureOperationalEvm = trpc.controls.captureOperationalEvmSnapshot.useMutation({ onSuccess: refresh });
  const captureProjectHealth = trpc.controls.captureProjectHealthSnapshot.useMutation({ onSuccess: refresh });

  const [wbs, setWbs] = useState({ code: "", name: "", plannedValue: "" });
  const [activity, setActivity] = useState({ wbsItemId: "project", code: "", name: "", plannedValue: "", plannedStartAt: today, plannedFinishAt: today });
  const [budget, setBudget] = useState({ wbsItemId: "project", costCode: "", originalAmount: "", currentAmount: "" });
  const [cost, setCost] = useState({ wbsItemId: "project", amount: "", incurredAt: today });
  const [progress, setProgress] = useState({ wbsItemId: "", percentComplete: "", reportedAt: today });
  const [evm, setEvm] = useState({ periodAt: today, pv: "", ev: "", ac: "", bac: "", eacMethod: "bac_over_cpi" as const });
  const [operationalPeriod, setOperationalPeriod] = useState(today);
  const [healthPeriod, setHealthPeriod] = useState(today);
  // D-1: no button the server refuses. "Upload" only for a person who may import something (the gate ProjectImports uses), "+ Add" / "Add by hand"
  // only for one who may write the section's records.
  const canImport = useCan(anyImportPermission, projectId);
  const canWriteSchedule = useCan(["project.wbs.manage", "project.schedule.manage"], projectId);
  const canWriteRecords = useCan(["project.budget.manage", "project.cost.enter", "project.progress.manage"], projectId);
  const [, navigate] = useLocation();
  // Q-36 (step 3, docs/proposals/navigation.md §4): PMC has ONE address, /pmc. The old «PMC tab» address (controls#pmc) still works: it goes there.
  React.useEffect(() => { if (typeof window !== "undefined" && window.location.hash === "#pmc") navigate(`/projects/${tenantId}/${projectId}/pmc`, { replace: true }); }, [navigate, tenantId, projectId]);
  // Q-59 (2): a link made to a level or group of the board (/controls#manager-commercial) opens it on its level's page, the group still named
  React.useEffect(() => {
    if (focus || typeof window === "undefined") return;
    const hash = window.location.hash.slice(1); const target = HASH_TO_FOCUS[hash];
    if (target) navigate(`/projects/${tenantId}/${projectId}/${FOCUS_PATHS[target]}#${hash}`, { replace: true });
  }, [focus, navigate, tenantId, projectId]);
  const canOpenPmc = useCanPage("pmc", projectId);
  // owner's order 07-12 20:27 (item 1, «I still see the old interface»): on a villas project the board is the command centre; the panels made for a
  // schedule-and-budget project (start your project, the manager's EVM cards, the planning centre's empty schedule and budget) live on their level
  // pages (planning, supply…), where they always were too, and no longer fill the board under the map with zeros and «no snapshot»
  const canBoardProgress = useCanPage("progress", projectId);
  const villaBoard = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { enabled: canBoardProgress, retry: false });
  // a board that failed to answer keeps the panels (it is not read as a villas project), and says its failure in the figures strip
  const villasProject = !villaBoard.error && (villaBoard.data?.units?.length ?? 0) > 0;
  // Q-36 (step 4, docs/proposals/navigation.md §3.1): the page's groups sit under the levels of the menu, each a titled section with its own address
  const level = pickLanguage(language, {
    ar: { planning: "التخطيط والتحكم", site: "الموقع والتنفيذ", supply: "المستودعات والمشتريات", supplyGroup: "طلبات المواد والمشتريات والمخزون", contracts: "المقاولون والعقود" },
    en: { planning: "Planning and control", site: "Site and execution", supply: "Warehouses and procurement", supplyGroup: "Material requests, purchasing and stock", contracts: "Contractors and contracts" },
    ur: { planning: "منصوبہ بندی اور کنٹرول", site: "سائٹ اور عمل درآمد", supply: "گودام اور خریداری", supplyGroup: "مواد کی درخواستیں، خریداری اور اسٹاک", contracts: "ٹھیکیدار اور معاہدے" },
  });

  // Q-59 (2): the title of each level's own page (the site's and the contracts' levels are named by their page, not by the board's section)
  const focusTitles: Record<ControlsFocus, string> = { planning: level.planning, supply: level.supply, site: pickLanguage(language, PAGE_NAMES.fieldRecords), contracts: pickLanguage(language, PAGE_NAMES.contractsRecords) };

  const t = pickLanguage(language, { ar: {
        registry: "سجل المشاريع", level: "المستوى 3 · تسليم المشروع", loading: "جارٍ تحميل لوحة المشروع…", project: "المشروع", title: "لوحة المشروع", subtitle: "سجل البيانات التشغيلية أولاً، ثم احفظ لقطة EVM موثقة وقابلة للتدقيق.", wbs: "هيكل تجزئة العمل", activities: "الأنشطة والجدولة", budget: "الميزانية", cost: "التكلفة الفعلية", progress: "التقدم", snapshot: "لقطة EVM", health: "صحة المشروع", healthNote: "تُحسب الصحة من آخر قيمة مكتسبة، والمخاطر العالية، والإجراءات وطلبات المعلومات وحالات عدم المطابقة المتأخرة. الموافقات المتأخرة لا تُحسب فيها بعد.", captureHealth: "حساب وحفظ لقطة الصحة", healthPending: "جارٍ حساب الصحة…", healthExceptions: "استثناءات الصحة وخطط التعافي", score: "الدرجة", confidence: "الثقة", highRisks: "مخاطر عالية", overdueActions: "إجراءات متأخرة", overdueRfis: "طلبات معلومات متأخرة", overdueNcrs: "حالات عدم مطابقة متأخرة", noHealth: "لا توجد لقطة صحة محفوظة حتى الآن.", code: "الرمز", name: "الاسم", planned: "القيمة المخططة", start: "البداية المخططة", finish: "النهاية المخططة", addWbs: "إضافة بند WBS", addActivity: "جدولة نشاط", activityLink: "ربط WBS (اختياري)", noActivities: "لا توجد أنشطة مجدولة حتى الآن.", notStarted: "لم يبدأ", inProgress: "قيد التنفيذ", completed: "مكتمل", blocked: "متعثر", costCode: "رمز التكلفة", original: "الميزانية الأصلية", current: "الميزانية الحالية", link: "ربط WBS", projectLevel: "على مستوى المشروع", addBudget: "تسجيل بند الميزانية", amount: "القيمة", date: "التاريخ", addCost: "تسجيل تكلفة فعلية", percent: "نسبة الإنجاز", addProgress: "تسجيل التقدم", pv: "PV القيمة المخططة", ev: "EV القيمة المكتسبة", ac: "AC التكلفة الفعلية", bac: "BAC الميزانية عند الإتمام", save: "حفظ لقطة EVM", latest: "أحدث لقطة", noSnapshot: "لا توجد لقطة EVM محفوظة حتى الآن.", emptyWbs: "أضف بند WBS أولًا لربط الميزانيات والتكاليف والتقدم.", entries: "القيود المسجلة", noEntries: "لا توجد قيود تشغيلية حتى الآن.", submitting: "جارٍ الحفظ…", actual: "فعلي", recorded: "مسجل", captureNote: "تُكتب قيم هذه اللقطة بيدك. لحسابها من سجلات المشروع استعمل «حساب وحفظ لقطة تشغيلية» أعلاه.", cpi: "CPI", spi: "SPI", eac: "EAC", vac: "VAC", contractsAndDocuments: "العقود والمستندات والمطالبات", siteDelivery: "سجل الموقع والجودة", planningAndData: "التخطيط وملفات البيانات", supportAndOversight: "المتابعة والذكاء والإشعارات",
      }, en: {
        registry: "Project registry", level: "Level 3 · Project Delivery", loading: "Loading project board…", project: "Project", title: "Project delivery board", subtitle: "Record operational data first, then save a traceable EVM snapshot.", wbs: "Work breakdown structure", activities: "Activities & schedule", budget: "Budget", cost: "Actual cost", progress: "Progress", snapshot: "EVM snapshot", health: "Project health", healthNote: "Health is worked out from the latest earned value, high risks, and overdue actions, RFIs and NCRs. Overdue approvals are not counted in it yet.", captureHealth: "Calculate and save health snapshot", healthPending: "Calculating health…", healthExceptions: "Health exceptions & recovery plans", score: "Score", confidence: "Confidence", highRisks: "High-exposure risks", overdueActions: "Overdue actions", overdueRfis: "Overdue RFIs", overdueNcrs: "Overdue NCRs", noHealth: "No project-health snapshot has been saved yet.", code: "Code", name: "Name", planned: "Planned value", start: "Planned start", finish: "Planned finish", addWbs: "Add WBS item", addActivity: "Schedule activity", activityLink: "Link WBS (optional)", noActivities: "No activities have been scheduled yet.", notStarted: "Not started", inProgress: "In progress", completed: "Completed", blocked: "Blocked", costCode: "Cost code", original: "Original budget", current: "Current budget", link: "Link WBS", projectLevel: "Project level", addBudget: "Record budget line", amount: "Amount", date: "Date", addCost: "Record actual cost", percent: "Percent complete", addProgress: "Record progress", pv: "PV planned value", ev: "EV earned value", ac: "AC actual cost", bac: "BAC at completion", save: "Save EVM snapshot", latest: "Latest snapshot", noSnapshot: "No EVM snapshot has been saved yet.", emptyWbs: "Add a WBS item first to link budgets, costs, and progress.", entries: "Recorded entries", noEntries: "No operational entries yet.", submitting: "Saving…", actual: "Actual", recorded: "Recorded", captureNote: "You type this snapshot's values yourself. To work them out from the project's records, use «Calculate and save operational snapshot» above.", cpi: "CPI", spi: "SPI", eac: "EAC", vac: "VAC", contractsAndDocuments: "Contracts, documents & claims", siteDelivery: "Site, quality & delivery", planningAndData: "Planning & controlled data", supportAndOversight: "Oversight, advisory & notifications",
      }, ur: {
        registry: "منصوبوں کا رجسٹر", level: "سطح 3 · منصوبے کی ترسیل", loading: "منصوبے کے کنٹرولز لوڈ ہو رہے ہیں…", project: "منصوبہ", title: "منصوبے کی ترسیل کا بورڈ", subtitle: "پہلے آپریشنل ڈیٹا درج کریں، پھر قابلِ سراغ EVM اسنیپ شاٹ محفوظ کریں۔", wbs: "کام کی تقسیم کا ڈھانچہ", activities: "سرگرمیاں اور شیڈول", budget: "بجٹ", cost: "اصل لاگت", progress: "پیش رفت", snapshot: "EVM اسنیپ شاٹ", health: "منصوبے کی صحت", healthNote: "صحت تازہ ترین اکتسابی قدر، زیادہ خطرات، اور تاخیر شدہ اقدامات، RFIs اور NCRs سے نکالی جاتی ہے۔ تاخیر شدہ منظوریاں ابھی اس میں شمار نہیں ہوتیں۔", captureHealth: "صحت کا اسنیپ شاٹ نکالیں اور محفوظ کریں", healthPending: "صحت نکالی جا رہی ہے…", healthExceptions: "صحت کی استثنائی صورتیں اور بحالی کے منصوبے", score: "اسکور", confidence: "اعتماد", highRisks: "زیادہ اثر والے خطرات", overdueActions: "تاخیر شدہ اقدامات", overdueRfis: "تاخیر شدہ RFIs", overdueNcrs: "تاخیر شدہ NCRs", noHealth: "ابھی تک منصوبے کی صحت کا کوئی اسنیپ شاٹ محفوظ نہیں ہوا۔", code: "کوڈ", name: "نام", planned: "منصوبہ بند قدر", start: "منصوبہ بند آغاز", finish: "منصوبہ بند اختتام", addWbs: "WBS آئٹم شامل کریں", addActivity: "سرگرمی شیڈول کریں", activityLink: "WBS سے جوڑیں (اختیاری)", noActivities: "ابھی تک کوئی سرگرمی شیڈول نہیں ہوئی۔", notStarted: "شروع نہیں ہوا", inProgress: "جاری", completed: "مکمل", blocked: "رکا ہوا", costCode: "لاگت کا کوڈ", original: "اصل بجٹ", current: "موجودہ بجٹ", link: "WBS سے جوڑیں", projectLevel: "منصوبے کی سطح", addBudget: "بجٹ کی سطر درج کریں", amount: "رقم", date: "تاریخ", addCost: "اصل لاگت درج کریں", percent: "تکمیل کا فیصد", addProgress: "پیش رفت درج کریں", pv: "PV منصوبہ بند قدر", ev: "EV کمائی گئی قدر", ac: "AC اصل لاگت", bac: "BAC تکمیل پر بجٹ", save: "EVM اسنیپ شاٹ محفوظ کریں", latest: "تازہ ترین اسنیپ شاٹ", noSnapshot: "ابھی تک کوئی EVM اسنیپ شاٹ محفوظ نہیں ہوا۔", emptyWbs: "بجٹ، لاگت اور پیش رفت جوڑنے کے لیے پہلے WBS آئٹم شامل کریں۔", entries: "درج شدہ اندراجات", noEntries: "ابھی تک کوئی آپریشنل اندراج نہیں۔", submitting: "محفوظ ہو رہا ہے…", actual: "اصل", recorded: "درج شدہ", captureNote: "اس اسنیپ شاٹ کی قدریں آپ خود لکھتے ہیں۔ انہیں منصوبے کے ریکارڈز سے نکالنے کے لیے اوپر «آپریشنل اسنیپ شاٹ نکالیں اور محفوظ کریں» استعمال کریں۔", cpi: "CPI", spi: "SPI", eac: "EAC", vac: "VAC", contractsAndDocuments: "معاہدے، دستاویزات اور دعوے", siteDelivery: "سائٹ، معیار اور ترسیل", planningAndData: "منصوبہ بندی اور کنٹرول شدہ ڈیٹا", supportAndOversight: "نگرانی، مشاورت اور اطلاعات",
      } });

  const manager = pickLanguage(language, { ar: { label: "مركز قيادة مدير المشروع", title: "إدارة المشروع من نقطة تشغيل واحدة", note: "تشمل هذه المساحة كل السجلات الواقعة في نطاق المشروع المصرح به. لا تمنح صلاحية على مشروع آخر أو على إدارة الشركة.", scope: "نطاق التشغيل", health: "صحة المشروع", evm: "أداء EVM", remaining: "الميزانية المتبقية", activities: "أنشطة مجدولة", blocked: "أنشطة متعثرة", schedule: "تحديث التخطيط والتكلفة", commercial: "العقود والمستندات والمطالبات", field: "سجل الموقع والجودة", assurance: "التخطيط وملفات البيانات", open: "فتح أدوات الإدارة", noSnapshot: "لا توجد لقطة", noData: "لا توجد بيانات" }, en: { label: "PROJECT MANAGER COMMAND CENTER", title: "Operate the project from one control point", note: "This workspace includes records inside the authorized project scope only. It grants no access to another project or tenant administration.", scope: "Operating scope", health: "Project health", evm: "EVM performance", remaining: "Remaining budget", activities: "Scheduled activities", blocked: "Blocked activities", schedule: "Schedule & cost updates", commercial: "Contracts, documents & claims", field: "Site, quality & delivery", assurance: "Planning & controlled data", open: "Open management tools", noSnapshot: "No snapshot", noData: "No data" }, ur: { label: "پروجیکٹ مینیجر کا کمانڈ سینٹر", title: "منصوبے کو ایک ہی کنٹرول پوائنٹ سے چلائیں", note: "اس ورک اسپیس میں صرف مجاز منصوبے کے دائرے کے ریکارڈ شامل ہیں۔ یہ کسی دوسرے منصوبے یا کمپنی کی انتظامیہ تک رسائی نہیں دیتا۔", scope: "آپریشن کا دائرہ", health: "منصوبے کی صحت", evm: "EVM کارکردگی", remaining: "باقی بجٹ", activities: "شیڈول شدہ سرگرمیاں", blocked: "رکی ہوئی سرگرمیاں", schedule: "شیڈول اور لاگت کی تازہ کاری", commercial: "معاہدے، دستاویزات اور دعوے", field: "سائٹ، معیار اور ترسیل", assurance: "منصوبہ بندی اور کنٹرول شدہ ڈیٹا", open: "انتظامی ٹولز کھولیں", noSnapshot: "کوئی اسنیپ شاٹ نہیں", noData: "کوئی ڈیٹا نہیں" } });

  const operational = pickLanguage(language, { ar: { title: "التقاط EVM محسوب", note: "تحسب PV من الأنشطة المجدولة حتى التاريخ المحدد، وEV من أحدث تقدم مُرسل لكل بند WBS، وAC من قيود التكلفة الفعلية المُرحّلة، وBAC من بنود الميزانية الحالية.", capture: "حساب وحفظ لقطة تشغيلية", sources: "مصادر اللقطة", activities: "أنشطة مجدولة", budgets: "بنود الميزانية", actualCosts: "قيود تكلفة فعلية", progress: "تقدم WBS", period: "تاريخ القطع" }, en: { title: "Calculated EVM capture", note: "PV is derived from scheduled activities through the selected date, EV from the latest submitted progress for each WBS item, AC from posted actual-cost entries, and BAC from current budget lines.", capture: "Calculate and save operational snapshot", sources: "Snapshot sources", activities: "Scheduled activities", budgets: "Budget lines", actualCosts: "Posted actual-cost entries", progress: "WBS progress", period: "Cut-off date" }, ur: { title: "حساب شدہ EVM اسنیپ شاٹ", note: "PV منتخب تاریخ تک شیڈول شدہ سرگرمیوں سے، EV ہر WBS آئٹم کی تازہ ترین جمع کردہ پیش رفت سے، AC پوسٹ شدہ اصل لاگت کے اندراجات سے، اور BAC موجودہ بجٹ کی سطروں سے نکالا جاتا ہے۔", capture: "آپریشنل اسنیپ شاٹ نکالیں اور محفوظ کریں", sources: "اسنیپ شاٹ کے ماخذ", activities: "شیڈول شدہ سرگرمیاں", budgets: "بجٹ کی سطریں", actualCosts: "پوسٹ شدہ اصل لاگت کے اندراجات", progress: "WBS پیش رفت", period: "کٹ آف تاریخ" } });

  // Q-18: the page's first two reads decide its header and whether the «start your project» card is there; drawing the page before them made everything
  // below jump when they landed (layout shift 0.30). Until they answer, the page's grey shape; then the page once.
  // owner's order 07-12 13:02 (speed): the board's command centre (figures and map) does not wait for the schedule and cost reads — it has reads of its
  // own, started with the frame — so it is drawn at the top while those two load, and only the part below waits under its grey shape. It sits above
  // everything else, so nothing moves when the rest lands.
  if ((scheduleQuery.isLoading && !scheduleQuery.error) || (financialsQuery.isLoading && !financialsQuery.error)) return <PageMain className="flex min-w-0 flex-col gap-5 [&>*]:min-w-0">
    {!focus && <ProjectBoardHero tenantId={tenantId} projectId={projectId} starts={[]} map={<MasterPlanSiteMap tenantId={tenantId} projectId={projectId} initialModelColors={false} />} />}
    <BoardSkeleton />
  </PageMain>;
  // I3-D: every source failed: the page says so with its R-code and one retry that asks the three again (it was a bare red line with no retry)
  if (scheduleQuery.error && financialsQuery.error && performanceQuery.error) return <PageMain className="min-w-0 p-2"><ErrorState isArabic={isArabic} error={scheduleQuery.error} onRetry={() => Promise.all([scheduleQuery.refetch(), financialsQuery.refetch(), performanceQuery.refetch()])} retrying={scheduleQuery.isFetching || financialsQuery.isFetching || performanceQuery.isFetching} /></PageMain>;

  const fallbackData = { project: { code: projectId, name: t.title }, wbs: [], activities: [], budgets: [], costs: [], progress: [], latestEvm: null, latestHealth: null, cashFlow: null };
  const baseData = {
    ...fallbackData,
    project: scheduleQuery.data?.project ?? fallbackData.project,
    wbs: scheduleQuery.data?.wbs ?? financialsQuery.data?.wbs ?? fallbackData.wbs,
    activities: scheduleQuery.data?.activities ?? fallbackData.activities,
    budgets: financialsQuery.data?.budgets ?? fallbackData.budgets,
    costs: financialsQuery.data?.costs ?? fallbackData.costs,
    progress: financialsQuery.data?.progress ?? fallbackData.progress,
  };
  const latestHealth = performanceQuery.data?.latestHealth ?? null;
  const latestEvm = performanceQuery.data?.latestEvm ?? null;
  const cashFlow = performanceQuery.data?.cashFlow ?? null;
  const data = { ...baseData, latestHealth, latestEvm, cashFlow };
  // Q-71 (1): the items a PMC activity computes take no typed percent — they are listed read-only with their percent and where it comes from
  const isComputed = (item: unknown) => (item as { computedFromPmc?: boolean }).computedFromPmc === true;
  const manualWbs = data.wbs.filter(item => !isComputed(item));
  const computedWbs = data.wbs.filter(isComputed).map(item => ({ ...item, codes: (item as { pmcActivityCodes?: string[] }).pmcActivityCodes ?? [], percent: (() => { const last = data.progress.find(entry => entry.wbsItemId === item.id && entry.status === "submitted"); return last ? Number(last.progressPercent) : null; })() }));
  const computedText = pickLanguage(language, {
    ar: { title: "محسوب من خلايا الفلل في PMC (لا يُدخَل يدويًا)", from: "من الأنشطة", none: "لم يُحسب بعد", allComputed: "كل البنود محسوبة من PMC؛ حدّث الإنجاز من «تحديث الإنجاز» أو التقرير اليومي." },
    en: { title: "Computed from the villas' PMC cells (not entered by hand)", from: "from activities", none: "not computed yet", allComputed: "Every item is computed from PMC; update progress from the progress update or the daily report." },
    ur: { title: "PMC میں ولاز کے خانوں سے نکالی گئی (ہاتھ سے درج نہیں ہوتی)", from: "سرگرمیوں سے", none: "ابھی نہیں نکالی گئی", allComputed: "تمام آئٹمز PMC سے نکالے جاتے ہیں؛ پیش رفت «پیش رفت اپ ڈیٹ» یا روزانہ رپورٹ سے اپ ڈیٹ کریں۔" },
  });
  // Q-17 (205-1): the controls read says when the reader may not see the project's money; the money cards then say «hidden», not «no data»
  const moneyHidden = performanceQuery.data?.moneyVisible === false;
  const hiddenMoney = pickLanguage(language, { ar: "مخفي", en: "Hidden", ur: "پوشیدہ" });
  const hiddenMoneyDetail = pickLanguage(language, { ar: "يحتاج صلاحية قراءة التدفق النقدي", en: "Needs the cash-flow read permission", ur: "نقد بہاؤ دیکھنے کی اجازت درکار ہے" });
  const planningControl = calculatePlanningControl({
    activities: data.activities,
    boq: boqQuery.data ?? [],
    requisitions: procurementQuery.data?.requisitions ?? [],
    budgets: data.budgets,
    costs: data.costs,
    commitments: contractsQuery.data?.commitments ?? [],
    warehouseBalances: warehouseQuery.data?.balances ?? [],
    moneyVisible: scheduleQuery.data?.moneyVisible !== false,
  });
  const latestHealthExceptions = latestHealth ? parseStoredHealthExceptions(latestHealth.exceptions) : [];
  const latestHealthSources = latestHealth ? parseStoredHealthSources(latestHealth.drivers) : { overdueRfiCount: 0, overdueNcrCount: 0, overdueHseCount: 0 };
  const disabled = createWbs.isPending || createActivity.isPending || createBudget.isPending || createCost.isPending || createProgress.isPending || saveEvm.isPending || captureOperationalEvm.isPending || captureProjectHealth.isPending;
  const apiError = createWbs.error ?? createActivity.error ?? createBudget.error ?? createCost.error ?? createProgress.error ?? saveEvm.error ?? captureOperationalEvm.error ?? captureProjectHealth.error;
  const statusLabel = (status: string) => {
    const labels: Record<string, string> = { not_started: t.notStarted, in_progress: t.inProgress, completed: t.completed, blocked: t.blocked };
    return labels[status] ?? status;
  };
  const healthStatusLabel = (status: string) => ({ green: pickLanguage(language, { ar: "أخضر", en: "Green", ur: "سبز" }), amber: pickLanguage(language, { ar: "كهرماني", en: "Amber", ur: "نارنجی" }), red: pickLanguage(language, { ar: "أحمر", en: "Red", ur: "سرخ" }) }[status] ?? status);
  const healthConfidenceLabel = (confidence: string) => ({ low: pickLanguage(language, { ar: "منخفضة", en: "Low", ur: "کم" }), medium: pickLanguage(language, { ar: "متوسطة", en: "Medium", ur: "متوسط" }), high: pickLanguage(language, { ar: "مرتفعة", en: "High", ur: "زیادہ" }) }[confidence] ?? confidence);
  const dateLabel = (value: Date | string | null) => value ? formatDate(value, language) : "—";
  const sheet = pickLanguage(language, {
    ar: { open: "إدخال جدولي (لصق من Excel)", wbs: "جدول بنود هيكل تجزئة العمل", budget: "جدول بنود الميزانية", wbsCode: "رمز بند WBS (فارغ = المشروع)", unknownWbs: "لا بند WBS بهذا الرمز في المشروع" },
    en: { open: "Sheet entry (paste from Excel)", wbs: "WBS items sheet", budget: "Budget lines sheet", wbsCode: "WBS code (empty = the project)", unknownWbs: "No WBS item with this code in the project" },
    ur: { open: "جدولی اندراج (Excel سے پیسٹ کریں)", wbs: "WBS آئٹمز کی شیٹ", budget: "بجٹ کی مدوں کی شیٹ", wbsCode: "WBS کوڈ (خالی = پروجیکٹ)", unknownWbs: "پروجیکٹ میں اس کوڈ کا کوئی WBS آئٹم نہیں" },
  });
  const wbsIdByCode = new Map(data.wbs.map(item => [item.code.trim().toLowerCase(), item.id]));
  // a sheet row is saved by the same procedure as the one-row form; a refusal comes back in the person's language, on its row
  const saveRow = async (run: () => Promise<unknown>) => { try { await run(); } catch (error) { throw new Error(getLocalizedProjectError(error, language)); } };
  // Every upload and add button reaches a group that lives in the overview tab. From the PMC tab the page switches to the overview first and
  // jumps once it is drawn (#217); an add button then puts the focus on the group's first field, as "+ Add" does inside a section.
  const goToOverviewLane = (id: string, focusFirstField = false) => {
    const go = () => {
      jumpToManagerLane(id);
      if (focusFirstField) document.getElementById(id)?.querySelector<HTMLElement>('form input:not([type="hidden"]):not([disabled]), form textarea:not([disabled]), form [role="combobox"]:not([disabled])')?.focus();
    };
    go();
  };
  // The page's one upload ("Upload any file", the start card, "Upload file" on a section): the smart-import screen once it has a route
  // (client/src/lib/uploadAnyFile.ts), the data-imports group until then.
  const openUpload = () => {
    const href = uploadAnyFileHref(tenantId, projectId);
    if (href) { navigate(href); return; }
    goToOverviewLane(UPLOAD_ANY_FILE_FALLBACK_GROUP);
  };
  const upload = canImport ? openUpload : undefined;
  const addSchedule = canWriteSchedule ? () => goToOverviewLane("manager-schedule", true) : undefined;
  const addRecords = canWriteRecords ? () => goToOverviewLane("manager-schedule", true) : undefined;
  // an empty section says what is missing and, when the person can act, what to do; "not in your access scope" is for a real refusal only
  const emptyText = pickLanguage(language, {
    ar: { schedule: "لم تُسجَّل جدولة بعد.", scheduleAct: "أضف نشاطًا أو ارفع البرنامج الزمني.", records: "لم تُسجَّل ميزانية ولا تكلفة ولا إنجاز بعد.", recordsAct: "أضف بندًا أو ارفع ملفًا.", performance: "لا توجد قراءة لأداء الجدول والتكلفة بعد: تظهر بعد تسجيل الجدولة والميزانية والإنجاز." },
    en: { schedule: "No schedule recorded yet.", scheduleAct: "Add an activity or upload the programme.", records: "No budget, cost or progress recorded yet.", recordsAct: "Add a line or upload a file.", performance: "No schedule-and-cost performance reading yet: it appears once the schedule, budget and progress are recorded." },
    ur: { schedule: "ابھی کوئی شیڈول درج نہیں ہوا۔", scheduleAct: "کوئی سرگرمی شامل کریں یا پروگرام اپ لوڈ کریں۔", records: "ابھی کوئی بجٹ، لاگت یا پیش رفت درج نہیں ہوئی۔", recordsAct: "کوئی سطر شامل کریں یا فائل اپ لوڈ کریں۔", performance: "ابھی شیڈول اور لاگت کی کارکردگی کی کوئی پیمائش نہیں: یہ شیڈول، بجٹ اور پیش رفت درج ہونے کے بعد سامنے آتی ہے۔" },
  });
  const jumpToManagerLane = (id: string) => { const target = document.getElementById(id);
    // Q-59 (2): a group that is not on this page (the board is a summary) is opened on its level's page
    if (!target && HASH_TO_FOCUS[id]) { navigate(`/projects/${tenantId}/${projectId}/${FOCUS_PATHS[HASH_TO_FOCUS[id]]}#${id}`); return; } if (target instanceof HTMLDetailsElement) target.open = true; if (typeof target?.scrollIntoView === "function") target.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <ProjectUploadContext.Provider value={upload ?? null}>
    <FocusContext.Provider value={focus}>
    {/* owner's order 09-12 19:59: the board's purple dark mode — the board only (a level's own page stays light), its switch at the top of the board */}
    <PageMain data-board-theme={focus ? undefined : boardTheme} className="flex min-w-0 flex-col gap-5 text-foreground [&>*]:min-w-0">
        <DashboardSectionReporter tenantId={tenantId} projectId={projectId} product="PROJECT" sectionKey="project_schedule" state={scheduleQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} projectId={projectId} product="PROJECT" sectionKey="project_financials" state={financialsQuery.error ? "error" : null} />
        <DashboardSectionReporter tenantId={tenantId} projectId={projectId} product="PROJECT" sectionKey="project_performance" state={performanceQuery.error ? "error" : performanceQuery.data && (!latestEvm || !latestHealth) ? "partial" : null} />
        {/* Q-56 (2): a level of the menu (planning, supply) is a page of its own — its title and its groups, open; the board's head stays on the board */}
        {focus ? <PageHeader><p dir="ltr" className="text-start text-xs font-semibold text-muted-foreground">{data.project.code}</p><h1 data-focus-title className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{focusTitles[focus]}</h1></PageHeader> : null}
        {!focus && <>
        <div data-board-theme-bar className="flex justify-end print:hidden"><BoardThemeToggle theme={boardTheme} onChange={setBoardTheme} /></div>
        {/* Q-19 (3), owner's order 06-12 20:27: the board opens on its command centre — the progress map large, the weighted progress beside it, the S-curve under */}
        <ProjectBoardHero tenantId={tenantId} projectId={projectId} starts={data.activities.map(activity => activity.plannedStartAt)} map={<MasterPlanSiteMap tenantId={tenantId} projectId={projectId} initialModelColors={false} />}
          side={villasProject ? <ProjectBoardAnalysis tenantId={tenantId} projectId={projectId} part="side" /> : undefined}
          curveSide={villasProject ? <ProjectBoardAnalysis tenantId={tenantId} projectId={projectId} part="sections" /> : undefined} />
        {/* owner's order 07-12 20:27 (the command-centre concept): sections, zone × section, the finish forecast and the delay, under the curve */}
        <ProjectBoardAnalysis tenantId={tenantId} projectId={projectId} activities={scheduleQuery.data?.activities} part="rest" />
        <ProjectBoardKpis tenantId={tenantId} projectId={projectId} />
        {/* Q-59 (2): what needs attention today, right under the indicators */}
        <ProjectBoardAttention tenantId={tenantId} projectId={projectId} />
        <section className="flex flex-col gap-4 rounded-[var(--radius-card,var(--radius))] border border-border bg-card p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 basis-64">
              <p dir="ltr" className="text-start text-xs font-semibold text-muted-foreground">{data.project.code}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl"><bdi>{data.project.name}</bdi></h1>
              <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{t.subtitle}</p>
            </div>
            {/* the smart-import screen (Agent 1); until it has a route, the page's own data-imports group (client/src/lib/uploadAnyFile.ts) */}
            {upload ? <button type="button" onClick={upload} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"><FileUp className="h-4 w-4" aria-hidden="true" />{pickLanguage(language, { ar: "ارفع أي ملف", en: "Upload any file", ur: "کوئی بھی فائل اپ لوڈ کریں" })}</button> : null}
          </div>
          <PageHeader className="print:hidden">
          <nav aria-label={pickLanguage(language, { ar: "صفحات المشروع", en: "Project pages", ur: "پروجیکٹ کے صفحات" })} className="flex flex-wrap gap-2 print:hidden">
            {([["baseline", pickLanguage(language, { ar: "ملف المشروع الأساسي", en: "Project base file", ur: "پروجیکٹ کی بنیادی فائل" })], ["team", pickLanguage(language, { ar: "فريق المشروع", en: "Project team", ur: "پروجیکٹ ٹیم" })], ["profitability", pickLanguage(language, { ar: "ربحية المشروع", en: "Profitability", ur: "منافع" })], ["commercial", pickLanguage(language, { ar: "المقاولون والعقود", en: "Contractors and contracts", ur: "ٹھیکیدار اور معاہدے" })], ["guide", pickLanguage(language, { ar: "دليل الاستخدام", en: "User guide", ur: "صارف گائیڈ" })]] as const).map(([path, label]) => (
              <ProjectPageLink key={path} tenantId={tenantId} projectId={projectId} path={path} label={label} />
            ))}
            <WriteGate permission={PAGE_ACCESS.stalled[0]} projectId={projectId}><StalledUnitsLink tenantId={tenantId} projectId={projectId} /></WriteGate>
            <WriteGate permission={PAGE_ACCESS.meetings[0]} projectId={projectId}><ProjectPageLink tenantId={tenantId} projectId={projectId} path="meetings" label={pickLanguage(language, PAGE_NAMES.meetings)} /></WriteGate>
            <WriteGate permission={PAGE_ACCESS.risks[0]} projectId={projectId}><ProjectPageLink tenantId={tenantId} projectId={projectId} path="risks" label={pickLanguage(language, PAGE_NAMES.risks)} /></WriteGate>
            <WriteGate permission={PAGE_ACCESS.safety[0]} projectId={projectId}><ProjectPageLink tenantId={tenantId} projectId={projectId} path="safety" label={pickLanguage(language, PAGE_NAMES.safety)} /></WriteGate>
            <WriteGate permission={PAGE_ACCESS.schedule[0]} projectId={projectId}><ProjectPageLink tenantId={tenantId} projectId={projectId} path="schedule" label={pickLanguage(language, PAGE_NAMES.liveSchedule)} /></WriteGate>
            {/* Q-36 (step 3): PMC is its own page; the tab that showed it a second time inside this page is gone (its old address redirects, above) */}
            {canOpenPmc ? <ProjectPageLink tenantId={tenantId} projectId={projectId} path="pmc" label={pickLanguage(language, PAGE_NAMES.pmc)} /> : null}
          </nav>
          </PageHeader>
        </section>
        {scheduleQuery.data && financialsQuery.data && !villasProject ? <ProjectStart counts={{ activities: data.activities.length, budgets: data.budgets.length, progress: data.progress.length }} onUpload={upload} onManual={canWriteSchedule || canWriteRecords ? () => goToOverviewLane("manager-schedule", true) : undefined} /> : null}
        </>}

        <div id="controls-panel-overview" className="flex flex-col gap-5 [&>*]:min-w-0">

        {!focus && !villasProject && <>
        <section aria-label={manager.label} className="rounded-[var(--radius)] border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold text-primary">{manager.label}</p><h2 className="mt-1 text-xl font-semibold">{manager.title}</h2><p className="mt-1 max-w-3xl text-sm text-muted-foreground">{manager.note}</p></div><Badge variant="secondary">{manager.scope}: {data.project.code}</Badge></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <ManagerMetric label={manager.health} value={latestHealth ? formatNumber(Number(latestHealth.overallScore)) : manager.noSnapshot} status={latestHealth ? { tone: latestHealth.status === "red" ? "danger" : latestHealth.status === "amber" ? "warning" : "success", label: healthStatusLabel(latestHealth.status) } : undefined} detail={latestHealth ? t.score : manager.noData} basis={indicatorBasisLine("health", language, latestHealth?.periodAt)} />
            {moneyHidden ? <ManagerMetric label={manager.evm} value={hiddenMoney} detail={hiddenMoneyDetail} /> : <ManagerMetric label={manager.evm} value={latestEvm ? `${t.cpi} ${latestEvm.cpi == null ? "—" : formatNumber(Number(latestEvm.cpi), 2)} · ${t.spi} ${latestEvm.spi == null ? "—" : formatNumber(Number(latestEvm.spi), 2)}` : manager.noSnapshot} status={latestEvm?.cpi != null ? { tone: Number(latestEvm.cpi) >= 1 ? "success" : Number(latestEvm.cpi) >= 0.9 ? "warning" : "danger", label: Number(latestEvm.cpi) >= 1 ? pickLanguage(language, { ar: "ضمن الكلفة", en: "Within cost", ur: "لاگت کے اندر" }) : pickLanguage(language, { ar: "تجاوز الكلفة", en: "Over cost", ur: "لاگت سے زیادہ" }) } : undefined} detail={latestEvm ? `${t.eac}: ${formatNumber(Number(latestEvm.eac))}` : manager.noData} basis={indicatorBasisLine("evm", language, latestEvm?.periodAt)} />}
            {moneyHidden ? <ManagerMetric label={manager.remaining} value={hiddenMoney} detail={hiddenMoneyDetail} /> : <ManagerMetric label={manager.remaining} value={cashFlow ? formatNumber(Number(cashFlow.remainingBudget)) : manager.noData} status={cashFlow ? (Number(cashFlow.remainingBudget) < 0 ? { tone: "danger", label: pickLanguage(language, { ar: "تجاوز الميزانية", en: "Over budget", ur: "بجٹ سے زیادہ" }) } : undefined) : undefined} detail={cashFlow ? `${pickLanguage(language, { ar: "الالتزامات", en: "Commitments", ur: "کمٹمنٹس" })}: ${formatNumber(Number(cashFlow.committedAmount))}` : ""} basis={indicatorBasisLine("remaining", language, null)} />}
            <ManagerMetric label={manager.activities} value={formatNumber(data.activities.length)} status={data.activities.some(item => item.status === "blocked") ? { tone: "warning", label: `${manager.blocked}: ${formatNumber(data.activities.filter(item => item.status === "blocked").length)}` } : undefined} detail="" basis={indicatorBasisLine("activities", language, null)} />
            <ManagerMetric label={t.wbs} value={formatNumber(data.wbs.length)} detail={`${t.progress}: ${formatNumber(data.progress.length)}`} basis={indicatorBasisLine("wbs", language, null)} /></div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4"><ManagerLane icon={CalendarDays} title={manager.schedule} detail={pickLanguage(language, { ar: "WBS، الأنشطة، الميزانية، التكلفة والتقدم", en: "WBS, activities, budget, actual cost and progress", ur: "WBS، سرگرمیاں، بجٹ، اصل لاگت اور پیش رفت" })} onClick={() => jumpToManagerLane("manager-schedule")} action={manager.open} /><ManagerLane icon={PackageCheck} title={manager.commercial} detail={pickLanguage(language, { ar: "العقود، طلبات المواد، أوامر الشراء والمطالبات", en: "Contracts, requisitions, purchase orders and claims", ur: "معاہدے، مادّوں کی درخواستیں، خریداری کے آرڈرز اور دعوے" })} onClick={() => jumpToManagerLane("manager-commercial")} action={manager.open} /><ManagerLane icon={ShieldCheck} title={manager.field} detail={pickLanguage(language, { ar: "التقارير الميدانية والجودة وHSE وRFI وNCR والموارد", en: "Field reports, quality, HSE, RFIs, NCRs and resources", ur: "فیلڈ رپورٹس، معیار، HSE، RFIs، NCRs اور وسائل" })} onClick={() => jumpToManagerLane("manager-site")} action={manager.open} /><ManagerLane icon={FileCheck2} title={manager.assurance} detail={pickLanguage(language, { ar: "المستندات وExcel والخطة الرئيسية والإشعارات والاستشارة", en: "Documents, Excel, Master Plan, notifications and advisory", ur: "دستاویزات، Excel، ماسٹر پلان، اطلاعات اور مشاورت" })} onClick={() => jumpToManagerLane("manager-assurance")} action={manager.open} /></div>
        </section>
        </>}
        {/* Q-59 (2): the planning centre and the state of the board's three reads belong to planning: on the board and on the planning page */}
        {((!focus && !villasProject) || focus === "planning") && <>
        {/* Q-69: on the planning page, one row of its parts kept under the header; a group opens when its link is followed (the hash it already listens to) */}
        {focus === "planning" ? <SectionNav label={pickLanguage(language, { ar: "أقسام التخطيط", en: "Planning sections", ur: "منصوبہ بندی کے حصے" })} sections={[
          { id: "planning-centre", label: pickLanguage(language, { ar: "مركز التحكم", en: "Control centre", ur: "کنٹرول سینٹر" }) },
          { id: "planning-curve", label: t.progress },
          { id: "manager-schedule", label: pickLanguage(language, { ar: "تحديث التخطيط والتكلفة", en: "Schedule & cost updates", ur: "شیڈول اور لاگت کی تازہ کاری" }) },
          { id: "manager-assurance", label: t.planningAndData },
          { id: "manager-oversight", label: t.supportAndOversight },
        ]} /> : null}

        <div id="planning-centre" className="scroll-mt-32">
          <PlanningControlCenter result={planningControl} plan={planVsActual} activities={data.activities} currency={String(("currency" in data.project ? data.project.currency : "SAR") ?? "SAR")} isLoading={boqQuery.isLoading || procurementQuery.isLoading || warehouseQuery.isLoading || contractsQuery.isLoading} onUpload={upload} />
        </div>
        {/* Q-64 batch 2: the progress section — the planned S-curve from the baseline against the site's actual (own gate: project.pmc.read; it says why when there is no baseline yet) */}
        {focus === "planning" ? <div id="planning-curve" className="mt-5 scroll-mt-32"><VillaPlannedCurve tenantId={tenantId} projectId={projectId} /></div> : null}
        {/* Q-65: the budget as a tree by cost code (the lines are the leaves; a parent is the sum of its leaves). Drawn only when the page holds budget lines, which it does not for someone who may not see the money */}
        {focus === "planning" && financialsQuery.data ? <div className="mt-5"><BudgetTreeSection budgets={data.budgets} currency={String(("currency" in data.project ? data.project.currency : "SAR") ?? "SAR")} /></div> : null}

        {apiError && <p className="mt-5 rounded-xl bg-danger-soft p-4 text-sm text-danger-soft-foreground">{getLocalizedProjectError(apiError, isArabic)}</p>}
        {scheduleQuery.isLoading && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "الجدولة وWBS", en: "Schedule and WBS", ur: "شیڈول اور WBS" })} isArabic={isArabic} kind="loading" /></div>}
        {scheduleQuery.error && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "الجدولة وWBS", en: "Schedule and WBS", ur: "شیڈول اور WBS" })} isArabic={isArabic} kind="error" error={scheduleQuery.error} detail={getLocalizedProjectError(scheduleQuery.error, isArabic)} onRetry={() => void scheduleQuery.refetch()} /></div>}
        {scheduleQuery.data && !data.wbs.length && !data.activities.length && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "الجدولة وWBS", en: "Schedule and WBS", ur: "شیڈول اور WBS" })} isArabic={isArabic} kind="empty" detail={addSchedule || upload ? `${emptyText.schedule} ${emptyText.scheduleAct}` : emptyText.schedule} actions={addSchedule || upload ? <SectionActions onAdd={addSchedule} /> : undefined} /></div>}
        {financialsQuery.isLoading && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "سجلات التكلفة والتقدم", en: "Cost and progress records", ur: "لاگت اور پیش رفت کے ریکارڈ" })} isArabic={isArabic} kind="loading" /></div>}
        {financialsQuery.error && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "سجلات التكلفة والتقدم", en: "Cost and progress records", ur: "لاگت اور پیش رفت کے ریکارڈ" })} isArabic={isArabic} kind="error" error={financialsQuery.error} detail={getLocalizedProjectError(financialsQuery.error, isArabic)} onRetry={() => void financialsQuery.refetch()} /></div>}
        {financialsQuery.data && !data.budgets.length && !data.costs.length && !data.progress.length && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "سجلات التكلفة والتقدم", en: "Cost and progress records", ur: "لاگت اور پیش رفت کے ریکارڈ" })} isArabic={isArabic} kind="empty" detail={addRecords || upload ? `${emptyText.records} ${emptyText.recordsAct}` : emptyText.records} actions={addRecords || upload ? <SectionActions onAdd={addRecords} /> : undefined} /></div>}
        {performanceQuery.isLoading && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "بيانات أداء المشروع", en: "Project performance data", ur: "پروجیکٹ کی کارکردگی کا ڈیٹا" })} isArabic={isArabic} kind="loading" /></div>}
        {performanceQuery.error && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "بيانات أداء المشروع", en: "Project performance data", ur: "پروجیکٹ کی کارکردگی کا ڈیٹا" })} isArabic={isArabic} kind="error" error={performanceQuery.error} onRetry={() => void performanceQuery.refetch()} /></div>}
        {performanceQuery.data && !latestEvm && !latestHealth && !cashFlow && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "بيانات أداء المشروع", en: "Project performance data", ur: "پروجیکٹ کی کارکردگی کا ڈیٹا" })} isArabic={isArabic} kind="empty" detail={emptyText.performance} /></div>}
        {performanceQuery.data && (latestEvm || latestHealth || cashFlow) && (!latestEvm || !latestHealth) && <div className="mt-5"><SectionMessage title={pickLanguage(language, { ar: "بيانات أداء المشروع", en: "Project performance data", ur: "پروجیکٹ کی کارکردگی کا ڈیٹا" })} isArabic={isArabic} kind="partial" detail={(() => { const gaps = { ar: [!latestEvm ? "قياس أداء الجدول والتكلفة (القيمة المكتسبة)" : "", !latestHealth ? "تقييم صحة المشروع" : ""].filter(Boolean), en: [!latestEvm ? "a schedule-and-cost performance reading (earned value)" : "", !latestHealth ? "a project health assessment" : ""].filter(Boolean), ur: [!latestEvm ? "شیڈول اور لاگت کی کارکردگی کی پیمائش (حاصل شدہ قدر)" : "", !latestHealth ? "پروجیکٹ کی صحت کا جائزہ" : ""].filter(Boolean) }; return pickLanguage(language, { ar: `ما زال ناقصًا: ${gaps.ar.join(" و")}.`, en: `Still missing: ${gaps.en.join(" and ")}.`, ur: `ابھی باقی ہے: ${gaps.ur.join(" اور ")}۔` }); })()} /></div>}
        </>}

        {/* D-84: a grid item's minimum width is its content's, so a wide table inside a section (even inside its own scroller) pushed the whole column past a phone's width; min-w-0 lets the scroller scroll */}
        {/* Q-59 (2): the board is a summary — what needs attention today and a card for each level, each its own page; the levels' groups live there */}
        {!focus ? <><BoardLevelCards tenantId={tenantId} projectId={projectId} titles={focusTitles} /></> :
        <div className="grid gap-6 [&>*]:min-w-0">
          <SectionErrorBoundary title={pickLanguage(language, { ar: "تحديث التخطيط والتكلفة", en: "Schedule & cost updates", ur: "شیڈول اور لاگت کی تازہ کاری" })} isArabic={isArabic}>
          <LevelSection id="planning" title={level.planning}>
          <OperationsGroup id="manager-schedule" level="planning" title={pickLanguage(language, { ar: "تحديث التخطيط والتكلفة", en: "Schedule & cost updates", ur: "شیڈول اور لاگت کی تازہ کاری" })}>
            <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border">
              <SectionHeading icon={ClipboardList} title={t.wbs} detail={`${data.wbs.length} ${t.recorded}`} />
              <WriteGate permission={"project.wbs.manage"} projectId={projectId} reason={{ ar: "لا تملك صلاحية إضافة بنود هيكل تجزئة العمل، فالشاشة للعرض فقط.", en: "You do not have permission to add WBS items; this view is read-only for you.", ur: "آپ کو WBS آئٹمز شامل کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="mt-5 grid gap-3 md:grid-cols-[.7fr_1.2fr_.8fr_auto]" onSubmit={event => { event.preventDefault(); createWbs.mutate({ tenantId, projectId, code: wbs.code, name: wbs.name, plannedValue: Number(wbs.plannedValue || 0) }); setWbs({ code: "", name: "", plannedValue: "" }); }}>
                <Input aria-label={t.code} placeholder={t.code} value={wbs.code} onChange={event => setWbs({ ...wbs, code: event.target.value })} required />
                <Input aria-label={t.name} placeholder={t.name} value={wbs.name} onChange={event => setWbs({ ...wbs, name: event.target.value })} required />
                <Input aria-label={t.planned} placeholder={t.planned} type="number" min="0" value={wbs.plannedValue} onChange={event => setWbs({ ...wbs, plannedValue: event.target.value })} />
                <Button disabled={disabled}><Plus className="me-1 h-4 w-4" />{createWbs.isPending ? t.submitting : t.addWbs}</Button>
              </CheckedForm>
              <details className="group mt-4"><summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-medium text-primary">{sheet.open}</summary>
                <div className="mt-3"><GridEditor label={sheet.wbs} columns={[{ key: "code", label: t.code, required: true }, { key: "name", label: t.name, required: true, minLength: 2 }, { key: "plannedValue", label: t.planned, kind: "number", min: 0 }]}
                  onSaveRow={row => saveRow(() => sheetWbs.mutateAsync({ tenantId, projectId, code: row.code.trim(), name: row.name.trim(), ...(row.plannedValue.trim() ? { plannedValue: gridNumber(row.plannedValue) } : {}) }))} onSaved={refresh} /></div>
              </details></WriteGate>
              <WbsTree items={data.wbs} activities={data.activities} empty={t.emptyWbs} />
            </section>

            <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border">
              <SectionHeading icon={CalendarDays} title={t.activities} detail={`${data.activities.length} ${t.recorded}`} />
              <WriteGate permission={"project.schedule.manage"} projectId={projectId} reason={{ ar: "لا تملك صلاحية إضافة الأنشطة، فالشاشة للعرض فقط.", en: "You do not have permission to add activities; this view is read-only for you.", ur: "آپ کو سرگرمیاں شامل کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="mt-5 grid gap-3 md:grid-cols-2" onSubmit={event => { event.preventDefault(); createActivity.mutate({ tenantId, projectId, ...(activity.wbsItemId === "project" ? {} : { wbsItemId: activity.wbsItemId }), code: activity.code, name: activity.name, plannedValue: Number(activity.plannedValue || 0), plannedStartAt: new Date(`${activity.plannedStartAt}T00:00:00.000Z`), plannedFinishAt: new Date(`${activity.plannedFinishAt}T00:00:00.000Z`) }); setActivity({ wbsItemId: "project", code: "", name: "", plannedValue: "", plannedStartAt: today, plannedFinishAt: today }); }}>
                <Label className="md:col-span-2">{t.activityLink}<Select value={activity.wbsItemId} onValueChange={wbsItemId => setActivity({ ...activity, wbsItemId })}><SelectTrigger className="mt-1" aria-label={t.activityLink}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="project">{t.projectLevel}</SelectItem>{data.wbs.map(item => <SelectItem key={item.id} value={item.id}>{item.code} · {item.name}</SelectItem>)}</SelectContent></Select></Label>
                <Input aria-label={t.code} placeholder={t.code} value={activity.code} onChange={event => setActivity({ ...activity, code: event.target.value })} required />
                <Input aria-label={t.name} placeholder={t.name} value={activity.name} onChange={event => setActivity({ ...activity, name: event.target.value })} required />
                <Input aria-label={t.planned} placeholder={t.planned} type="number" min="0" value={activity.plannedValue} onChange={event => setActivity({ ...activity, plannedValue: event.target.value })} />
                <Label>{t.start}<Input className="mt-1" aria-label={t.start} type="date" value={activity.plannedStartAt} onChange={event => setActivity({ ...activity, plannedStartAt: event.target.value })} required /></Label>
                <Label>{t.finish}<Input className="mt-1" aria-label={t.finish} type="date" min={activity.plannedStartAt} value={activity.plannedFinishAt} onChange={event => setActivity({ ...activity, plannedFinishAt: event.target.value })} required /></Label>
                <Button className="md:col-span-2" disabled={disabled}><Plus className="me-1 h-4 w-4" />{createActivity.isPending ? t.submitting : t.addActivity}</Button>
              </CheckedForm></WriteGate>
              {data.activities.length ? <div className="mt-5 divide-y rounded-xl border">{data.activities.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{item.code} · {item.name}</p><p className="mt-1 text-xs text-muted-foreground">{dateLabel(item.plannedStartAt)} — {dateLabel(item.plannedFinishAt)}</p></div><Badge variant="secondary">{statusLabel(item.status)}</Badge></div>)}</div> : <p className="mt-5 text-sm text-muted-foreground">{t.noActivities}</p>}
            </section>

            <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
              <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border"><SectionHeading icon={Banknote} title={t.budget} /><WriteGate permission={"project.budget.manage"} projectId={projectId} reason={{ ar: "لا تملك صلاحية إدخال بنود الميزانية، فالشاشة للعرض فقط.", en: "You do not have permission to enter budget lines; this view is read-only for you.", ur: "آپ کو بجٹ کی سطریں درج کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="mt-5 space-y-3" onSubmit={event => { event.preventDefault(); createBudget.mutate({ tenantId, projectId, ...(budget.wbsItemId === "project" ? {} : { wbsItemId: budget.wbsItemId }), costCode: budget.costCode, originalAmount: Number(budget.originalAmount), currentAmount: Number(budget.currentAmount) }); setBudget({ wbsItemId: "project", costCode: "", originalAmount: "", currentAmount: "" }); }}><WbsSelect value={budget.wbsItemId} onChange={wbsItemId => setBudget({ ...budget, wbsItemId })} label={t.link} projectLabel={t.projectLevel} items={data.wbs} /><Input aria-label={t.costCode} placeholder={t.costCode} value={budget.costCode} onChange={event => setBudget({ ...budget, costCode: event.target.value })} required /><Input aria-label={t.original} placeholder={t.original} type="number" min="0" value={budget.originalAmount} onChange={event => setBudget({ ...budget, originalAmount: event.target.value })} required /><Input aria-label={t.current} placeholder={t.current} type="number" min="0" value={budget.currentAmount} onChange={event => setBudget({ ...budget, currentAmount: event.target.value })} required /><Button className="w-full" disabled={disabled}>{createBudget.isPending ? t.submitting : t.addBudget}</Button></CheckedForm>
                <details className="group mt-4"><summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-medium text-primary">{sheet.open}</summary>
                  <div className="mt-3"><GridEditor label={sheet.budget} columns={[{ key: "wbsCode", label: sheet.wbsCode }, { key: "costCode", label: t.costCode, required: true }, { key: "originalAmount", label: t.original, kind: "number", required: true, min: 0 }, { key: "currentAmount", label: t.current, kind: "number", required: true, min: 0 }]}
                    validateRow={row => (row.wbsCode.trim() && !wbsIdByCode.has(row.wbsCode.trim().toLowerCase()) ? `${sheet.wbsCode}: ${sheet.unknownWbs}` : null)}
                    onSaveRow={row => saveRow(() => sheetBudget.mutateAsync({ tenantId, projectId, ...(row.wbsCode.trim() ? { wbsItemId: wbsIdByCode.get(row.wbsCode.trim().toLowerCase())! } : {}), costCode: row.costCode.trim(), originalAmount: gridNumber(row.originalAmount), currentAmount: gridNumber(row.currentAmount) }))} onSaved={refresh} /></div>
                </details></WriteGate></section>
              <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border"><SectionHeading icon={Activity} title={t.cost} /><WriteGate permission={"project.cost.enter"} projectId={projectId} reason={{ ar: "لا تملك صلاحية تسجيل التكلفة الفعلية، فالشاشة للعرض فقط.", en: "You do not have permission to record actual cost; this view is read-only for you.", ur: "آپ کو اصل لاگت درج کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="mt-5 space-y-3" onSubmit={event => { event.preventDefault(); createCost.mutate({ tenantId, projectId, ...(cost.wbsItemId === "project" ? {} : { wbsItemId: cost.wbsItemId }), amount: Number(cost.amount), incurredAt: new Date(`${cost.incurredAt}T00:00:00.000Z`) }); setCost({ wbsItemId: "project", amount: "", incurredAt: today }); }}><WbsSelect value={cost.wbsItemId} onChange={wbsItemId => setCost({ ...cost, wbsItemId })} label={t.link} projectLabel={t.projectLevel} items={data.wbs} /><Input aria-label={t.amount} placeholder={t.amount} type="number" min="0.01" step="0.01" value={cost.amount} onChange={event => setCost({ ...cost, amount: event.target.value })} required /><Input aria-label={t.date} type="date" value={cost.incurredAt} onChange={event => setCost({ ...cost, incurredAt: event.target.value })} required /><Button className="w-full" disabled={disabled}>{createCost.isPending ? t.submitting : t.addCost}</Button></CheckedForm></WriteGate></section>
            </div>
          </OperationsGroup>
          <OperationsGroup id="manager-assurance" level="planning" title={t.planningAndData}><ProjectReferenceLists tenantId={tenantId} projectId={projectId} /><ProjectImports tenantId={tenantId} projectId={projectId} /><ProjectOperationalImports tenantId={tenantId} projectId={projectId} /><ProjectDataExport tenantId={tenantId} projectId={projectId} /><ProjectMasterPlan tenantId={tenantId} projectId={projectId} /><MasterPlanDrawing tenantId={tenantId} projectId={projectId} /><MasterPlanSiteMap tenantId={tenantId} projectId={projectId} /></OperationsGroup>
          </LevelSection>
          </SectionErrorBoundary>

          <SectionErrorBoundary title={pickLanguage(language, { ar: "أداء المشروع والسجلات", en: "Project performance and records", ur: "پروجیکٹ کی کارکردگی اور ریکارڈ" })} isArabic={isArabic}>
          <aside className="space-y-6">
            {focus === "planning" && <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border"><SectionHeading icon={TrendingUp} title={t.progress} /><WriteGate permission={"project.progress.manage"} projectId={projectId} reason={{ ar: "لا تملك صلاحية تسجيل الإنجاز، فالشاشة للعرض فقط.", en: "You do not have permission to report progress; this view is read-only for you.", ur: "آپ کو پیش رفت رپورٹ کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="mt-5 space-y-3" onSubmit={event => { event.preventDefault(); createProgress.mutate({ tenantId, projectId, wbsItemId: progress.wbsItemId, percentComplete: Number(progress.percentComplete), reportedAt: new Date(`${progress.reportedAt}T00:00:00.000Z`) }); setProgress({ wbsItemId: "", percentComplete: "", reportedAt: today }); }}><Select value={progress.wbsItemId} onValueChange={wbsItemId => setProgress({ ...progress, wbsItemId })} disabled={!manualWbs.length}><SelectTrigger aria-label={t.link}><SelectValue placeholder={t.link} /></SelectTrigger><SelectContent>{manualWbs.map(item => <SelectItem key={item.id} value={item.id}>{item.code} · {item.name}</SelectItem>)}</SelectContent></Select><Input aria-label={t.percent} placeholder={t.percent} type="number" min="0" max="100" value={progress.percentComplete} onChange={event => setProgress({ ...progress, percentComplete: event.target.value })} required /><Input aria-label={t.date} type="date" value={progress.reportedAt} onChange={event => setProgress({ ...progress, reportedAt: event.target.value })} required /><Button className="w-full" disabled={disabled || !progress.wbsItemId}>{createProgress.isPending ? t.submitting : t.addProgress}</Button>{createProgress.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(createProgress.error, isArabic)}</p>}</CheckedForm></WriteGate>{computedWbs.length > 0 && <div data-computed-progress className="mt-4 space-y-2 rounded-xl bg-muted p-3"><p className="text-sm font-semibold">{computedText.title}</p>{manualWbs.length === 0 && <p role="note" className="text-sm text-muted-foreground">{computedText.allComputed}</p>}<ul className="space-y-1 text-sm">{computedWbs.map(item => <li key={item.id} data-computed-wbs={item.id} className="flex flex-wrap items-baseline justify-between gap-2"><span>{item.code} · {item.name} <span className="text-muted-foreground">({computedText.from} {item.codes.join("، ")})</span></span><span className="font-semibold tabular-nums">{item.percent === null ? computedText.none : `${item.percent}%`}</span></li>)}</ul></div>}</section>}
            <LevelSection id="site" title={level.site}>
            <OperationsGroup id="manager-site" level="site" title={t.siteDelivery}><Link href={`/projects/${tenantId}/${projectId}/weekly-report`} data-weekly-report-link className="flex min-h-11 items-center justify-between rounded-[var(--radius)] border border-border bg-card px-4 text-sm font-medium text-primary hover:bg-muted">{pickLanguage(language, { ar: "التقرير الأسبوعي", en: "Weekly report", ur: "ہفتہ وار رپورٹ" })}<span aria-hidden="true">→</span></Link><Link href={`/projects/${tenantId}/${projectId}/monthly-report`} data-monthly-report-link className="flex min-h-11 items-center justify-between rounded-[var(--radius)] border border-border bg-card px-4 text-sm font-medium text-primary hover:bg-muted">{pickLanguage(language, { ar: "التقرير الشهري", en: "Monthly report", ur: "ماہانہ رپورٹ" })}<span aria-hidden="true">→</span></Link><ProjectFieldReports tenantId={tenantId} projectId={projectId} /><ProjectQualityInspections tenantId={tenantId} projectId={projectId} /><ProjectHse tenantId={tenantId} projectId={projectId} /><ProjectRfis tenantId={tenantId} projectId={projectId} /><ProjectNcrs tenantId={tenantId} projectId={projectId} /><ProjectChanges tenantId={tenantId} projectId={projectId} /><ProjectResources tenantId={tenantId} projectId={projectId} /><ProjectWorkforce tenantId={tenantId} projectId={projectId} /></OperationsGroup>
            <OperationsGroup id="manager-design" level="site" lazy title={pickLanguage(language, { ar: "التنسيق الفني والمعماري", en: "Technical & architectural coordination", ur: "تکنیکی اور تعمیراتی ہم آہنگی" })}><ProjectDesign tenantId={tenantId} projectId={projectId} /></OperationsGroup>
            </LevelSection>
            <LevelSection id="supply" title={level.supply}>
            <OperationsGroup id="manager-supply" level="supply" title={level.supplyGroup}><ProjectProcurement tenantId={tenantId} projectId={projectId} /><ProjectPurchaseOrders tenantId={tenantId} projectId={projectId} /><ProjectGoodsReceipts tenantId={tenantId} projectId={projectId} /><ProjectMaterials tenantId={tenantId} projectId={projectId} /><ProjectWarehouses tenantId={tenantId} projectId={projectId} /></OperationsGroup>
            </LevelSection>
            <LevelSection id="contracts" title={level.contracts}>
            <OperationsGroup id="manager-commercial" level="contracts" title={t.contractsAndDocuments}><ProjectContracts tenantId={tenantId} projectId={projectId} /><ProjectClaims tenantId={tenantId} projectId={projectId} /><ProjectDocuments tenantId={tenantId} projectId={projectId} /></OperationsGroup>
            <OperationsGroup id="manager-tenders" level="contracts" lazy title={pickLanguage(language, { ar: "المناقصات قبل الترسية", en: "Tenders before award", ur: "ٹھیکہ دینے سے پہلے کے ٹینڈرز" })}><ProjectTenders tenantId={tenantId} projectId={projectId} /></OperationsGroup>
            </LevelSection>
            {focus === "planning" && <><OperationsGroup id="manager-oversight" title={t.supportAndOversight}><ProjectAdvisor tenantId={tenantId} projectId={projectId} /><ProjectNotifications tenantId={tenantId} /></OperationsGroup>
            <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border"><SectionHeading icon={HeartPulse} title={t.health} /><p className="mt-4 text-xs leading-5 text-muted-foreground">{t.healthNote}</p><WriteGate permission={["project.evm.manage", "project.manage"]} projectId={projectId}><div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,16rem)_auto] sm:items-end"><Label className="grid gap-1">{operational.period}<Input className="w-full" aria-label={t.health} type="date" value={healthPeriod} onChange={event => setHealthPeriod(event.target.value)} required /></Label><Button disabled={disabled} onClick={() => captureProjectHealth.mutate({ tenantId, projectId, periodAt: new Date(`${healthPeriod}T00:00:00.000Z`) })}>{captureProjectHealth.isPending ? t.healthPending : t.captureHealth}</Button></div></WriteGate>{captureProjectHealth.data ? <div className="mt-4 rounded-xl border border-border bg-muted p-3 text-xs text-foreground"><p>{t.score}: {captureProjectHealth.data.score} · {healthStatusLabel(captureProjectHealth.data.status)} · {t.confidence}: {healthConfidenceLabel(captureProjectHealth.data.confidence)}</p><p className="mt-1">{t.highRisks}: {captureProjectHealth.data.sources.highRiskCount} · {t.overdueActions}: {captureProjectHealth.data.sources.overdueActionCount} · {t.overdueRfis}: {captureProjectHealth.data.sources.overdueRfiCount} · {t.overdueNcrs}: {captureProjectHealth.data.sources.overdueNcrCount}</p></div> : data.latestHealth ? <div className="mt-4 rounded-xl border border-border bg-muted p-3 text-xs text-foreground"><p>{t.latest}: {t.score} {data.latestHealth.overallScore} · {healthStatusLabel(data.latestHealth.status)} · {t.confidence}: {healthConfidenceLabel(data.latestHealth.confidence)}</p><p className="mt-1">{t.overdueRfis}: {latestHealthSources.overdueRfiCount} · {t.overdueNcrs}: {latestHealthSources.overdueNcrCount}</p><p className="mt-1">{pickLanguage(language, { ar: "ملاحظات HSE متأخرة", en: "Overdue HSE observations", ur: "مدت گزر چکے HSE مشاہدات" })}: {latestHealthSources.overdueHseCount}</p></div> : <p className="mt-4 text-sm text-muted-foreground">{t.noHealth}</p>}{latestHealthExceptions.length ? <div className="mt-4 space-y-2"><p className="text-xs font-semibold text-muted-foreground">{t.healthExceptions}</p>{latestHealthExceptions.map((item, index) => { const exception = localizedHealthException(item, isArabic); return <div key={`${item.code}-${index}`} className={exception.severity === "critical" ? "rounded-lg bg-danger-soft p-3 text-xs text-danger-soft-foreground" : "rounded-lg bg-warning-soft p-3 text-xs text-warning-soft-foreground"}><p className="font-semibold">{exception.message}</p><p className="mt-1">{exception.recommendation}</p></div>; })}</div> : null}</section>
            <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border">
              <SectionHeading icon={Calculator} title={t.snapshot} />
              <WriteGate permission={"project.evm.manage"} projectId={projectId}><div className="mt-5 rounded-xl border border-border bg-muted p-4">
                <h3 className="text-sm font-semibold text-foreground">{operational.title}</h3>
                <p className="mt-2 text-xs leading-5 text-foreground">{operational.note}</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,16rem)_auto] sm:items-end"><Label className="grid gap-1">{operational.period}<Input className="w-full" type="date" value={operationalPeriod} onChange={event => setOperationalPeriod(event.target.value)} required /></Label><Button disabled={disabled} onClick={() => captureOperationalEvm.mutate({ tenantId, projectId, periodAt: new Date(`${operationalPeriod}T00:00:00.000Z`), eacMethod: "ac_plus_remaining" })}>{captureOperationalEvm.isPending ? t.submitting : operational.capture}</Button></div>
                {captureOperationalEvm.data && <div className="mt-3 text-xs text-foreground"><p className="font-semibold">{operational.sources}</p><p>{operational.activities}: {captureOperationalEvm.data.sources.scheduledActivities} · {operational.budgets}: {captureOperationalEvm.data.sources.budgetLines}</p><p>{operational.actualCosts}: {captureOperationalEvm.data.sources.postedActualCostEntries} · {operational.progress}: {captureOperationalEvm.data.sources.wbsItemsWithProgress}</p></div>}
              </div></WriteGate>
              <p className="mt-5 text-xs leading-5 text-muted-foreground">{t.captureNote}</p>
              <WriteGate permission={"project.evm.manage"} projectId={projectId} reason={{ ar: "لا تملك صلاحية حفظ لقطات القيمة المكتسبة، فالشاشة للعرض فقط.", en: "You do not have permission to save earned-value snapshots; this view is read-only for you.", ur: "آپ کو اکتسابی قدر کے اسنیپ شاٹس محفوظ کرنے کی اجازت نہیں ہے؛ یہ اسکرین آپ کے لیے صرف دیکھنے کے لیے ہے۔" }}><CheckedForm className="mt-5 grid grid-cols-2 gap-3" onSubmit={event => { event.preventDefault(); saveEvm.mutate({ tenantId, projectId, periodAt: new Date(`${evm.periodAt}T00:00:00.000Z`), pv: Number(evm.pv), ev: Number(evm.ev), ac: Number(evm.ac), bac: Number(evm.bac), eacMethod: evm.eacMethod }); }}><Input className="col-span-2" aria-label={t.date} type="date" value={evm.periodAt} onChange={event => setEvm({ ...evm, periodAt: event.target.value })} required /><Input aria-label={t.pv} placeholder={t.pv} type="number" min="0" value={evm.pv} onChange={event => setEvm({ ...evm, pv: event.target.value })} required /><Input aria-label={t.ev} placeholder={t.ev} type="number" min="0" value={evm.ev} onChange={event => setEvm({ ...evm, ev: event.target.value })} required /><Input aria-label={t.ac} placeholder={t.ac} type="number" min="0" value={evm.ac} onChange={event => setEvm({ ...evm, ac: event.target.value })} required /><Input aria-label={t.bac} placeholder={t.bac} type="number" min="0" value={evm.bac} onChange={event => setEvm({ ...evm, bac: event.target.value })} required /><Button className="col-span-2" disabled={disabled}>{saveEvm.isPending ? t.submitting : t.save}</Button></CheckedForm></WriteGate>{data.latestEvm ? <div className="mt-5 rounded-xl border border-border bg-muted p-4 text-sm text-foreground"><div className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" />{t.latest}</div><div className="mt-3 grid grid-cols-4 gap-2 text-xs"><span>{t.cpi}: {data.latestEvm.cpi ?? "—"}</span><span>{t.spi}: {data.latestEvm.spi ?? "—"}</span><span>{t.eac}: {money(data.latestEvm.eac)}</span><span>{t.vac}: {money(data.latestEvm.vac)}</span></div></div> : <p className="mt-4 text-sm text-muted-foreground">{t.noSnapshot}</p>}{data.cashFlow && <div className="mt-4 rounded-xl bg-warning-soft p-4 text-sm text-warning-soft-foreground"><p className="font-semibold">{pickLanguage(language, { ar: "ملخص التدفق النقدي التشغيلي", en: "Operational cash-flow summary", ur: "آپریشنل کیش فلو کا خلاصہ" })}</p><div className="mt-2 grid grid-cols-2 gap-2 text-xs"><span>{pickLanguage(language, { ar: "الميزانية المخططة", en: "Planned budget", ur: "منصوبہ بند بجٹ" })}: {money(data.cashFlow.plannedBudget)}</span><span>{pickLanguage(language, { ar: "التكلفة الفعلية", en: "Actual cost", ur: "اصل لاگت" })}: {money(data.cashFlow.actualCost)}</span><span>{pickLanguage(language, { ar: "الالتزامات", en: "Commitments", ur: "کمٹمنٹس" })}: {money(data.cashFlow.committedAmount)}</span><span>{pickLanguage(language, { ar: "المتبقي", en: "Remaining budget", ur: "باقی بجٹ" })}: {money(data.cashFlow.remainingBudget)}</span></div></div>}</section>
            <section className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border"><h2 className="font-semibold">{t.entries}</h2>{data.costs.length || data.progress.length || data.budgets.length ? <div className="mt-4 space-y-2 text-sm">{data.costs.slice(0, 3).map(entry => <p key={entry.id} className="rounded-lg bg-muted p-3">{t.actual}: {formatNumber(Number(entry.amount), 2)} · {enumLabel(entry.status, language)}</p>)}{data.progress.slice(0, 3).map(entry => <p key={entry.id} className="rounded-lg bg-muted p-3">{t.progress}: {entry.progressPercent}% · {enumLabel(entry.status, language)}</p>)}{data.budgets.slice(0, 3).map(entry => <p key={entry.id} className="rounded-lg bg-muted p-3">{entry.costCode}: {entry.currentAmount}</p>)}</div> : <p className="mt-4 text-sm text-muted-foreground">{t.noEntries}</p>}</section></>}
          </aside>
          </SectionErrorBoundary>
        </div>}
        </div>
    </PageMain>
    </FocusContext.Provider>
    </ProjectUploadContext.Provider>
  );
}

function SectionHeading({ icon: Icon, title, detail }: { icon: typeof Activity; title: string; detail?: string }) {
  return <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-primary"><Icon className="h-5 w-5" /></span><div><h2 className="font-semibold">{title}</h2>{detail && <p className="text-sm text-muted-foreground">{detail}</p>}</div></div>;
}

function WbsSelect({ value, onChange, label, projectLabel, items }: { value: string; onChange: (value: string) => void; label: string; projectLabel: string; items: Array<{ id: string; code: string; name: string }> }) {
  return <><Label>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="project">{projectLabel}</SelectItem>{items.map(item => <SelectItem key={item.id} value={item.id}>{item.code} · {item.name}</SelectItem>)}</SelectContent></Select></>;
}

function ManagerMetric({ label, value, status, detail, basis }: { label: string; value: string; status?: { tone: "success" | "warning" | "danger"; label: string }; detail: string; basis?: string }) {
  // the number and its status on the face; the formula, source and date behind "How is it calculated?" (work order 21)
  return <MetricCard label={label} value={value} status={status} detail={detail || undefined} how={basis ? <p data-testid="indicator-basis">{basis}</p> : undefined} />;
}

function ManagerLane({ icon: Icon, title, detail, action, onClick }: { icon: typeof CalendarDays; title: string; detail: string; action: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="group rounded-2xl border border-border bg-card p-4 text-start shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex items-center justify-between"><span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-primary"><Icon className="h-5 w-5" /></span><span className="text-xs font-semibold text-primary">{action}</span></span><span className="mt-4 block font-semibold text-foreground">{title}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{detail}</span></button>;
}

/**
 * Q-36 (step 4): a level of the page — a titled section with its own address (/controls#planning, #site, #supply, #contracts), holding the
 * groups that belong to it. The groups keep their own addresses (#manager-…), so every link made before still opens what it opened.
 */
function LevelSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const focus = React.useContext(FocusContext);
  React.useEffect(() => {
    const go = () => { if (window.location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView?.({ block: "start" }); };
    go(); window.addEventListener("hashchange", go); return () => window.removeEventListener("hashchange", go);
  }, [id]);
  if (focus && focus !== id) return null;
  return <section id={id} aria-labelledby={`${id}-title`} data-level-section={id} className="scroll-mt-5 flex flex-col gap-4 [&>*]:min-w-0"><h2 id={`${id}-title`} className={focus ? "sr-only" : "text-lg font-semibold text-foreground"}>{title}</h2>{children}</section>;
}

function OperationsGroup({ id, level, title, children, defaultOpen = false, lazy = false }: { id?: string; level?: string; title: string; children: React.ReactNode; defaultOpen?: boolean; lazy?: boolean }) {
  // `lazy`: the children are mounted (and so ask the server for their data) only once the group has been opened, so a rarely used section costs the page nothing.
  const [opened, setOpened] = React.useState(false);
  // A link such as /controls#manager-commercial (from a cost line's source document, or from a Master Plan entity) opens the section it names,
  // on arrival and also when the hash changes while the page is already open.
  const [hash, setHash] = React.useState(typeof window === "undefined" ? "" : window.location.hash);
  React.useEffect(() => { const onChange = () => setHash(window.location.hash); window.addEventListener("hashchange", onChange); return () => window.removeEventListener("hashchange", onChange); }, []);
  // Q-36 (step 4): a link to the group's level (/controls#supply) opens the groups of that level too; the level's section scrolls itself into view
  const focus = React.useContext(FocusContext);
  const linked = (Boolean(id) && hash === `#${id}`) || (Boolean(level) && hash === `#${level}`) || (Boolean(level) && focus === level && !lazy); // a group that loads only when opened stays closed until asked for
  React.useEffect(() => {
    if (!id || hash !== `#${id}`) return;
    document.getElementById(id)?.scrollIntoView?.({ block: "start" });
    // Q-64: the group is open and in view; its internal name stays out of the address (it read «planning#manager-assurance»). The page keeps the group open from its own state.
    if (id.startsWith("manager-") && typeof window !== "undefined") window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }, [hash, id]);
  return <details id={id} className="scroll-mt-32 rounded-[var(--radius-lg)] border border-border bg-card shadow-sm" open={defaultOpen || linked} onToggle={event => { if ((event.currentTarget as HTMLDetailsElement).open) setOpened(true); }}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-foreground marker:content-none"><span>{title}</span><span className="text-xs font-medium text-primary">+</span></summary><div className="space-y-5 border-t border-border p-4 sm:p-5">{opened || defaultOpen || linked ? children : null}</div></details>;
}

/** Q-14: the project's stalled villas as a link with their count (stalled + long-stalled); a failed reading shows the link without a count. */
function StalledUnitsLink({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const stalled = trpc.pmc.stalledUnits.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId), staleTime: 60_000 });
  const count = stalled.isError || !stalled.data ? null : stalled.data.counts.stalled + stalled.data.counts.long;
  return <Link href={`/projects/${tenantId}/${projectId}/stalled`} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius)] border border-input px-3 md:min-h-11 text-sm font-medium text-foreground hover:bg-muted" data-stalled-link>{pickLanguage(language, { ar: "الوحدات المتوقفة", en: "Stalled units", ur: "رکی ہوئی یونٹس" })}{count !== null && count > 0 ? <span className="rounded-full bg-warning px-2 text-xs text-warning-foreground"><bdi dir="ltr">{count}</bdi></span> : null}</Link>;
}

/** Q-59 (2): one card per level of the project, each opening its own page (the groups that were on the board) */
function BoardLevelCards({ tenantId, projectId, titles }: { tenantId: string; projectId: string; titles: Record<ControlsFocus, string> }) {
  const { language } = useLanguage();
  const open = pickLanguage(language, { ar: "فتح", en: "Open", ur: "کھولیں" });
  return <nav aria-label={pickLanguage(language, { ar: "أقسام المشروع", en: "Project areas", ur: "منصوبے کے حصے" })} data-board-levels className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {(Object.keys(FOCUS_PATHS) as ControlsFocus[]).map(key => <div key={key} data-board-level={key} className="min-w-0"><Link href={`/projects/${tenantId}/${projectId}/${FOCUS_PATHS[key]}`}
      className="flex min-h-24 flex-col justify-between gap-2 rounded-[18px] border border-border bg-card p-5 hover:border-primary">
      <span className="text-base font-semibold">{titles[key]}</span><span className="text-sm text-primary">{open} →</span>
    </Link></div>)}
  </nav>;
}
