// Owner's note 2026-12-21 («the reports in their right places — every thing in its place, no reports lost here and entries there»): ONE table of where each
// project page lives. Each page has exactly one HOME — an item of the side menu, a card of the reports centre, a card of the field-entry page or a card of the
// import page — and may be reached from elsewhere by shortcuts. The side menu (server/domain/navigation.ts), the reports centre (client/src/pages/ProjectReports.tsx),
// the field-entry page (ProjectSite.tsx), the breadcrumb and the phone menu read it; server/domain/projectStructure.test.ts fails if a project route of
// client/src/App.tsx has no home, or two.
import type { PageKey } from "./pageAccess";
import type { PageName, PageNameKey } from "./pageNames";

/** The project's sections in the side menu, in order. The board and «my indicators» stand above them, in no section. Keys are kept from Q-59 (the
 *  folded state each device remembers is keyed by them); only the titles changed. */
export type ProjectSection = "site" | "reports" | "quality" | "planning" | "supply" | "setup";
export const PROJECT_SECTIONS: readonly ProjectSection[] = ["site", "reports", "quality", "planning", "supply", "setup"];
export const PROJECT_SECTION_TITLES: Record<ProjectSection | "company", PageName> = {
  site: { ar: "الإدخال الميداني", en: "Field entry", ur: "فیلڈ اندراج" },
  reports: { ar: "التقارير", en: "Reports", ur: "رپورٹس" },
  quality: { ar: "الجودة والسلامة", en: "Quality and safety", ur: "معیار اور حفاظت" },
  planning: { ar: "التخطيط والجدول", en: "Planning and schedule", ur: "منصوبہ بندی اور شیڈول" },
  supply: { ar: "التكلفة والعقود", en: "Cost and contracts", ur: "لاگت اور معاہدے" },
  setup: { ar: "الاستيراد والإعدادات", en: "Import and settings", ur: "درآمد اور ترتیبات" },
  company: { ar: "الشركة", en: "Company", ur: "کمپنی" },
};
/** The page a section opens on (the breadcrumb's middle step links to it): the field-entry page, the reports centre, the import page. */
export const PROJECT_SECTION_HOME: Partial<Record<ProjectSection, string>> = { site: "/projects/:tenantId/:projectId/site", reports: "/projects/:tenantId/:projectId/reports", setup: "/projects/:tenantId/:projectId/import" };

/** Who may open a card: a page's own gate (shared/pageAccess.ts), or — for a page without one — any of the codes its server read accepts. */
export type CardAccess = { page: PageKey } | { any: readonly string[] };

export type ReportFormat = "pdf" | "excel" | "word" | "pptx" | "csv";
export type ReportGroup = "daily" | "weekly" | "monthly" | "progress" | "quality" | "cost" | "schedule" | "management";
export const REPORT_GROUPS: readonly ReportGroup[] = ["daily", "weekly", "monthly", "progress", "quality", "cost", "schedule", "management"];
export const REPORT_GROUP_TITLES: Record<ReportGroup, PageName> = {
  daily: { ar: "يومي", en: "Daily", ur: "روزانہ" },
  weekly: { ar: "أسبوعي", en: "Weekly", ur: "ہفتہ وار" },
  monthly: { ar: "شهري", en: "Monthly", ur: "ماہانہ" },
  progress: { ar: "الإنجاز والأوزان", en: "Progress and weights", ur: "پیش رفت اور اوزان" },
  quality: { ar: "الجودة والسلامة", en: "Quality and safety", ur: "معیار اور حفاظت" },
  cost: { ar: "التكلفة والأرباح", en: "Cost and profit", ur: "لاگت اور منافع" },
  schedule: { ar: "الجدول الزمني", en: "Schedule", ur: "شیڈول" },
  management: { ar: "الاجتماعات والمخاطر", en: "Meetings and risks", ur: "میٹنگز اور خطرات" },
};

/**
 * Every report of a project, one card each in the reports centre. `path` is the App.tsx route the card opens (its `query` / `hash` open the right tab or
 * section of that page); `formats` are the files the page itself gives (every framed page also has «Export tables (Excel)» and «Print / PDF» —
 * client/src/components/PageActions.tsx — so those two are listed for a page with nothing richer). `title` is the page's one name (shared/pageNames.ts)
 * or, for a report that is a tab of a bigger page, its own name here.
 */
export type ReportCard = { key: string; group: ReportGroup; path: string; query?: string; hash?: string; access: CardAccess; formats: readonly ReportFormat[]; title: PageNameKey | PageName; description: PageName };
const P = "/projects/:tenantId/:projectId";
export const REPORT_CARDS: readonly ReportCard[] = [
  { key: "dailyReport", group: "daily", path: "/m/:tenantId/:projectId/report", access: { page: "dailyReport" }, formats: ["pdf", "word", "excel"], title: "dailyReport",
    description: { ar: "تقرير اليوم وأرشيف الأيام: العمالة والمعدات والأعمال والصور، بالتنزيل من القائمة دون فتح التقرير.", en: "Today's report and the archive of days: labour, equipment, works and photos, downloaded from the list without opening it.", ur: "آج کی رپورٹ اور دنوں کا آرکائیو: مزدور، آلات، کام اور تصاویر، فہرست سے کھولے بغیر ڈاؤن لوڈ۔" } },
  { key: "weeklyReport", group: "weekly", path: `${P}/weekly-report`, access: { page: "weeklyReport" }, formats: ["pdf", "pptx", "excel"], title: "weeklyReport",
    description: { ar: "الأسبوع من اليوميات: الأرقام والصور والنصوص المقترحة، ثم التصدير.", en: "The week from the daily reports: figures, photos and suggested texts, then the export.", ur: "روزانہ رپورٹس سے ہفتہ: اعداد، تصاویر اور تجویز کردہ متن، پھر برآمد۔" } },
  { key: "pmcWeekly", group: "weekly", path: `${P}/pmc`, query: "tab=weekly", access: { page: "pmc" }, formats: ["excel", "pdf"],
    title: { ar: "تقرير الإنجاز الأسبوعي (PMC)", en: "Weekly progress report (PMC)", ur: "ہفتہ وار پیش رفت رپورٹ (PMC)" },
    description: { ar: "ما اكتمل من البنود والوحدات هذا الأسبوع في ضبط المشروع.", en: "The items and units completed this week in the project controls.", ur: "اس ہفتے منصوبے کے کنٹرول میں مکمل ہونے والی اشیاء اور یونٹس۔" } },
  { key: "monthlyReport", group: "monthly", path: `${P}/monthly-report`, access: { page: "monthlyReport" }, formats: ["pdf", "pptx", "excel"], title: "monthlyReport",
    description: { ar: "الشهر: أرقامه ومنحنى S (البرنامج مقابل اليوميات) والمعالم.", en: "The month: its figures, the S-curve (programme against the daily reports) and milestones.", ur: "مہینہ: اس کے اعداد، S-منحنی (پروگرام بمقابلہ روزانہ رپورٹس) اور سنگ میل۔" } },
  { key: "weightsReport", group: "monthly", path: `${P}/monthly-report`, query: "section=weights", access: { page: "weightsReport" }, formats: ["excel"], title: "weightsReport",
    description: { ar: "مصفوفة إنجاز كل وحدة في كل بند بأوزانه، تصدير Excel لأي شهر، والتقارير الشهرية المحفوظة تلقائيًا.", en: "Every unit's progress in every item with its weights: an Excel export for any month, and the monthly reports stored automatically.", ur: "ہر یونٹ کی ہر شے میں پیش رفت اس کے اوزان کے ساتھ: کسی بھی مہینے کی Excel برآمد، اور خود بخود محفوظ ماہانہ رپورٹیں۔" } },
  { key: "pmcMonthly", group: "monthly", path: `${P}/pmc`, query: "tab=monthly", access: { page: "pmc" }, formats: ["excel", "pdf"],
    title: { ar: "تقرير الإنجاز الشهري (PMC)", en: "Monthly progress report (PMC)", ur: "ماہانہ پیش رفت رپورٹ (PMC)" },
    description: { ar: "ما اكتمل من البنود والوحدات هذا الشهر في ضبط المشروع.", en: "The items and units completed this month in the project controls.", ur: "اس مہینے منصوبے کے کنٹرول میں مکمل ہونے والی اشیاء اور یونٹس۔" } },
  { key: "completionReport", group: "progress", path: `${P}/completion-report`, access: { page: "completionReport" }, formats: ["excel"], title: "completionReport",
    description: { ar: "كل وحدة × بند: الحالة ويوم البدء والاكتمال.", en: "Every unit × item: status, start and completion day.", ur: "ہر یونٹ × شے: حالت، شروع اور تکمیل کا دن۔" } },
  { key: "activitySummary", group: "progress", path: `${P}/activity-summary`, access: { page: "activitySummary" }, formats: ["excel"], title: "activitySummary",
    description: { ar: "لكل بند وبلوك ومرحلة: المكتمل والجاري والمتبقي.", en: "Per item, block and phase: complete, in progress, remaining.", ur: "ہر شے، بلاک اور مرحلے کے لیے: مکمل، جاری، باقی۔" } },
  { key: "progressLog", group: "progress", path: `${P}/progress-log`, access: { page: "progressLog" }, formats: ["excel"], title: "progressLog",
    description: { ar: "من أدخل ماذا، على أي وحدات، ومن أين.", en: "Who entered what, on which units, and from where.", ur: "کس نے کیا درج کیا، کن یونٹس پر، اور کہاں سے۔" } },
  { key: "entries", group: "progress", path: `${P}/entries`, access: { page: "progressLog" }, formats: ["excel"], title: "entries",
    description: { ar: "كل ما أُدخل على الوحدات صفًا صفًا: متى، ومن، والبند، وما كان وما صار.", en: "Everything entered on the units, row by row: when, who, the item, what it was and what it became.", ur: "یونٹس پر درج ہر چیز قطار بہ قطار: کب، کس نے، شے، پہلے کیا تھا اور کیا ہوا۔" } },
  { key: "stalled", group: "progress", path: `${P}/stalled`, access: { page: "stalled" }, formats: ["excel"], title: "stalled",
    description: { ar: "الوحدات التي توقف فيها العمل، ومدة توقفها.", en: "The units where work has stopped, and for how long.", ur: "وہ یونٹس جن میں کام رک گیا ہے، اور کتنی دیر سے۔" } },
  { key: "siteConsultant", group: "progress", path: `${P}/site-consultant`, access: { page: "siteConsultant" }, formats: ["excel"], title: "siteConsultant",
    description: { ar: "الإنجاز كما يراه الموقع والاستشاري والتقرير الشهري، والفروق بينها.", en: "Progress as the site, the consultant and the monthly report see it, and the gaps between them.", ur: "سائٹ، کنسلٹنٹ اور ماہانہ رپورٹ کے مطابق پیش رفت، اور ان کے فرق۔" } },
  { key: "deliveryComparison", group: "progress", path: `${P}/site-consultant`, query: "tab=delivery", access: { page: "siteConsultant" }, formats: ["excel"],
    title: { ar: "مقارنة التسليم", en: "Delivery comparison", ur: "حوالگی کا موازنہ" },
    description: { ar: "ما سلّمه الموقع مقابل ما اعتمده الاستشاري، وحدة بوحدة.", en: "What the site delivered against what the consultant approved, unit by unit.", ur: "سائٹ نے جو حوالے کیا بمقابلہ کنسلٹنٹ نے جو منظور کیا، یونٹ بہ یونٹ۔" } },
  { key: "sCurve", group: "progress", path: `${P}/site-consultant`, query: "tab=curve", access: { page: "siteConsultant" }, formats: ["excel"],
    title: { ar: "منحنى S", en: "S-curve", ur: "S-منحنی" },
    description: { ar: "المخطط مقابل الفعلي عبر الزمن من مصادر الإنجاز.", en: "Planned against actual over time, from the progress sources.", ur: "وقت کے ساتھ منصوبہ بند بمقابلہ اصل، پیش رفت کے ذرائع سے۔" } },
  { key: "productivity", group: "progress", path: `${P}/productivity`, access: { page: "productivity" }, formats: ["excel"], title: "productivity",
    description: { ar: "إنتاجية العمالة والمعدات لكل نشاط: الفعلي والمستهدف والانحراف، من التقارير اليومية.", en: "Labour and equipment output per activity: actual, target and variance, from the daily reports.", ur: "ہر سرگرمی کے لیے مزدور اور مشین کی پیداوار: اصل، ہدف اور فرق، روزانہ رپورٹس سے۔" } },
  { key: "quality", group: "quality", path: `${P}/quality`, access: { page: "quality" }, formats: ["excel", "pdf"], title: "quality",
    description: { ar: "طلبات الفحص وعدم المطابقة وسجل الجودة.", en: "Inspection requests, non-conformances and the quality register.", ur: "معائنے کی درخواستیں، عدم مطابقت اور معیار کا رجسٹر۔" } },
  { key: "safety", group: "quality", path: `${P}/safety`, access: { page: "safety" }, formats: ["excel", "pdf"], title: "safety",
    description: { ar: "سجل السلامة: الحوادث والملاحظات والإجراءات.", en: "The safety register: incidents, observations and actions.", ur: "حفاظت کا رجسٹر: واقعات، مشاہدات اور اقدامات۔" } },
  { key: "profitability", group: "cost", path: `${P}/profitability`, access: { page: "profitability" }, formats: ["excel", "pdf"], title: "profitability",
    description: { ar: "الإيراد والتكلفة والهامش للمشروع.", en: "The project's revenue, cost and margin.", ur: "منصوبے کی آمدنی، لاگت اور مارجن۔" } },
  { key: "liveSchedule", group: "schedule", path: `${P}/schedule`, access: { page: "schedule" }, formats: ["csv"], title: "liveSchedule",
    description: { ar: "الأنشطة وتواريخها الحالية مقابل خط الأساس.", en: "The activities and their current dates against the baseline.", ur: "سرگرمیاں اور ان کی موجودہ تاریخیں بمقابلہ بیس لائن۔" } },
  { key: "pmcProgramme", group: "schedule", path: `${P}/pmc`, query: "tab=programme", access: { page: "pmc" }, formats: ["excel", "pdf"],
    title: { ar: "البرنامج الزمني (PMC)", en: "Programme (PMC)", ur: "پروگرام (PMC)" },
    description: { ar: "البرنامج من خط الأساس المستورد: المخطط مقابل الفعلي لكل نشاط.", en: "The programme from the imported baseline: planned against actual per activity.", ur: "درآمد شدہ بیس لائن سے پروگرام: ہر سرگرمی کے لیے منصوبہ بند بمقابلہ اصل۔" } },
  { key: "meetings", group: "management", path: `${P}/meetings`, access: { page: "meetings" }, formats: ["pdf", "word"], title: "meetings",
    description: { ar: "محاضر الاجتماعات وقراراتها ومهامها.", en: "Meeting minutes, their decisions and actions.", ur: "میٹنگز کی روداد، فیصلے اور کام۔" } },
  { key: "risks", group: "management", path: `${P}/risks`, access: { page: "risks" }, formats: ["excel", "pdf"], title: "risks",
    description: { ar: "سجل المخاطر: الاحتمال والأثر والمالك والإجراء.", en: "The risk register: likelihood, impact, owner and action.", ur: "خطرات کا رجسٹر: امکان، اثر، مالک اور اقدام۔" } },
];

/** The field-entry page's cards (client/src/pages/ProjectSite.tsx): every screen the site staff ENTER data on. Nothing here is a report. */
export type EntryCard = { key: string; path: string; access: CardAccess; title: PageNameKey | PageName };
export const ENTRY_CARDS: readonly EntryCard[] = [
  { key: "dailyReport", path: "/m/:tenantId/:projectId/report", access: { page: "dailyReport" }, title: "dailyReport" },
  { key: "progress", path: "/m/:tenantId/:projectId/progress", access: { page: "progress" }, title: "progress" },
  { key: "qc", path: "/m/:tenantId/:projectId/qc", access: { page: "qc" }, title: "qcReceipt" },
  { key: "siteUpdate", path: "/m/:tenantId/:projectId/site-update", access: { page: "siteUpdate" }, title: "siteUpdate" },
  { key: "fieldRecords", path: `${P}/field-records`, access: { page: "controls" }, title: "fieldRecords" },
  { key: "fieldEntry", path: "/m/:tenantId/:projectId", access: { page: "fieldEntry" }, title: "fieldEntry" },
  // the two phone screens with no gate of their own: the permission each one's server read and write check (QuickIssue.tsx, WorkConfirmation.tsx)
  { key: "quickIssue", path: "/m/:tenantId/:projectId/issue", access: { any: ["project.inventory.manage"] }, title: "quickIssue" },
  { key: "workConfirmation", path: "/m/:tenantId/:projectId/work-confirmation", access: { any: ["project.subcontract.progress.record"] }, title: "workConfirmation" },
];

/**
 * Where each project route of client/src/App.tsx lives. `menu`: an item of the side menu (its id). `reports`: a card of the reports centre. `entry`: a card
 * of the field-entry page. `context`: a page opened from inside another one, never listed on its own (a unit's card, one kind of import, the wizard).
 * A page has exactly ONE home; shortcuts elsewhere are allowed (the reports centre's daily-report card, the board's links…).
 */
export type RouteHome = { kind: "menu"; id: string } | { kind: "reports"; key: string } | { kind: "entry"; key: string } | { kind: "context"; from: string };
export const PROJECT_ROUTE_HOMES: Record<string, RouteHome> = {
  [`${P}/controls`]: { kind: "menu", id: "project-controls" },
  [`${P}/my-performance`]: { kind: "menu", id: "my-performance" },
  [`${P}/site`]: { kind: "menu", id: "project-site" },
  "/m/:tenantId/:projectId/report": { kind: "menu", id: "project-daily-report" },
  "/m/:tenantId/:projectId/progress": { kind: "menu", id: "project-progress" },
  "/m/:tenantId/:projectId/qc": { kind: "menu", id: "project-qc" },
  "/m/:tenantId/:projectId/site-update": { kind: "menu", id: "project-site-update" },
  [`${P}/field-records`]: { kind: "menu", id: "project-field-records" },
  "/m/:tenantId/:projectId": { kind: "entry", key: "fieldEntry" },
  "/m/:tenantId/:projectId/issue": { kind: "entry", key: "quickIssue" },
  "/m/:tenantId/:projectId/work-confirmation": { kind: "entry", key: "workConfirmation" },
  "/m/:tenantId/:projectId/unit/:unitNumber": { kind: "context", from: "the map, the progress update and the stalled units (a unit's own card)" },
  [`${P}/reports`]: { kind: "menu", id: "project-reports" },
  [`${P}/weekly-report`]: { kind: "menu", id: "project-weekly-report" },
  [`${P}/monthly-report`]: { kind: "menu", id: "project-monthly-report" },
  [`${P}/completion-report`]: { kind: "reports", key: "completionReport" },
  [`${P}/activity-summary`]: { kind: "reports", key: "activitySummary" },
  [`${P}/progress-log`]: { kind: "reports", key: "progressLog" },
  [`${P}/entries`]: { kind: "reports", key: "entries" },
  [`${P}/stalled`]: { kind: "reports", key: "stalled" },
  [`${P}/site-consultant`]: { kind: "reports", key: "siteConsultant" },
  [`${P}/productivity`]: { kind: "reports", key: "productivity" },
  [`${P}/quality`]: { kind: "menu", id: "project-quality" },
  [`${P}/safety`]: { kind: "menu", id: "project-safety" },
  [`${P}/submittals`]: { kind: "menu", id: "project-submittals" },
  [`${P}/planning`]: { kind: "menu", id: "project-planning" },
  [`${P}/schedule`]: { kind: "menu", id: "project-schedule" },
  [`${P}/baseline`]: { kind: "menu", id: "project-baseline" },
  [`${P}/pmc`]: { kind: "menu", id: "project-pmc" },
  [`${P}/risks`]: { kind: "menu", id: "project-risks" },
  [`${P}/meetings`]: { kind: "menu", id: "project-meetings" },
  [`${P}/commercial`]: { kind: "menu", id: "project-commercial" },
  [`${P}/contracts`]: { kind: "menu", id: "project-contracts" },
  [`${P}/supply`]: { kind: "menu", id: "project-supply" },
  [`${P}/profitability`]: { kind: "menu", id: "project-profitability" },
  [`${P}/import`]: { kind: "menu", id: "project-import" },
  [`${P}/import/:kind`]: { kind: "context", from: "a card of the import page (one kind of file)" },
  [`${P}/team`]: { kind: "menu", id: "project-team" },
  [`${P}/guide`]: { kind: "menu", id: "project-guide" },
  "/projects/:tenantId/new": { kind: "context", from: "the project registry («new project»)" },
};

/** The menu item a project page belongs to, by the part of its address after the project (`completion-report` → the reports centre): the item marked
 *  as current and the breadcrumb's section when the page is not a menu item itself. */
export const PROJECT_SUBPAGE_MENU_ITEM: Record<string, string> = Object.fromEntries(Object.entries(PROJECT_ROUTE_HOMES).flatMap(([path, home]) => {
  const part = path.startsWith(`${P}/`) ? path.slice(P.length + 1).split("/")[0] : null;
  if (!part || part.startsWith(":")) return [];
  return home.kind === "menu" ? [[part, home.id]] : home.kind === "reports" ? [[part, "project-reports"]] : [];
}));

/** A route path with the company and the project filled in, and the card's tab or section. */
export const placeHref = (path: string, tenantId: string, projectId: string, extra?: { query?: string; hash?: string }) =>
  path.replace(":tenantId", tenantId).replace(":projectId", projectId) + (extra?.query ? `?${extra.query}` : "") + (extra?.hash ? `#${extra.hash}` : "");
