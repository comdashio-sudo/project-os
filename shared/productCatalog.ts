// GPT-D95-CATALOG (owner's order 2026-12-19): the public product catalogue, read from the code that sells it.
//
// What is sold, and what is not, is decided elsewhere and only read here:
//   · the three products and the package of each plan: server/domain/authorization.ts (packageProducts) and server/domain/commercialCatalog.ts;
//   · what a company may open: the server (assertTenantAccess on product + permission), never this file.
// This file adds the words a buyer reads (who it is for, the problem, what is inside) and an inventory of the modules found in the code, each with
// the tests that cover it. It names no amount of money: that is a reserved owner decision (CLAUDE.md §6). shared/productCatalog.test.ts keeps it
// honest against the router, the navigation and the files on disk.

export type CatalogProductCode = "EXECUTIVE" | "PMO" | "PROJECT";
export type CatalogLanguage = "ar" | "en" | "ur";

export type CatalogProduct = {
  code: CatalogProductCode;
  /** The plan a company starts on when it takes this product alone (server/domain/commercialCatalog.ts). */
  standalonePlan: "EXECUTIVE_STANDARD" | "PMO_STANDARD" | "PROJECT_STANDARD";
  name: Record<CatalogLanguage, string>;
  buyer: Record<CatalogLanguage, string>;
  problem: Record<CatalogLanguage, string>;
  /** Module ids from MODULES that this product opens. */
  modules: readonly string[];
};

export type CatalogModule = {
  id: string;
  product: CatalogProductCode;
  name: Record<CatalogLanguage, string>;
  /** Route patterns from client/src/App.tsx. */
  routes: readonly string[];
  /** Test files in the repository that exercise the module (client/src/pages or server). */
  tests: readonly string[];
};

export const PRODUCTS: readonly CatalogProduct[] = [
  {
    code: "PROJECT",
    standalonePlan: "PROJECT_STANDARD",
    name: { ar: "إدارة المشروع والموقع", en: "Project and site", ur: "پروجیکٹ اور سائٹ" },
    buyer: { ar: "مدير المشروع ومهندس التخطيط وفريق الموقع لدى المقاول", en: "The contractor's project manager, planning engineer and site team", ur: "ٹھیکیدار کا پروجیکٹ مینیجر، پلاننگ انجینئر اور سائٹ ٹیم" },
    problem: { ar: "تقدّم الموقع والجودة والتوريد والعقود في ملفات متفرقة، فيصل التقرير متأخراً وبأرقام لا تتطابق.", en: "Site progress, quality, supply and contracts live in separate files, so reports arrive late and do not reconcile.", ur: "سائٹ کی پیش رفت، کوالٹی، سپلائی اور معاہدے الگ الگ فائلوں میں ہیں، اس لیے رپورٹیں دیر سے آتی ہیں اور آپس میں نہیں ملتیں۔" },
    modules: ["project-registry", "daily-report", "progress-pmc", "qc-receipts", "stalled-units", "quality", "safety", "live-schedule", "meetings", "periodic-reports", "supply", "commercial-chain", "contracts", "profitability", "baseline-import", "team", "people-payroll", "master-plan", "levels-warehouse"],
  },
  {
    code: "PMO",
    standalonePlan: "PMO_STANDARD",
    name: { ar: "مكتب إدارة المشاريع", en: "PMO", ur: "پی ایم او" },
    buyer: { ar: "مكتب إدارة المشاريع ومدير المحفظة", en: "The PMO and the portfolio manager", ur: "پی ایم او اور پورٹ فولیو مینیجر" },
    problem: { ar: "لا رؤية واحدة لتأخر المشاريع ومخاطرها وإنتاجيتها عبر المحفظة.", en: "No single view of delay, risk and productivity across the portfolio.", ur: "پورے پورٹ فولیو میں تاخیر، خطرے اور پیداواری صلاحیت کا کوئی ایک منظر نہیں۔" },
    modules: ["pmo-board", "risks"],
  },
  {
    code: "EXECUTIVE",
    standalonePlan: "EXECUTIVE_STANDARD",
    name: { ar: "الإدارة التنفيذية", en: "Executive", ur: "ایگزیکٹو" },
    buyer: { ar: "الإدارة العليا ومالك الشركة", en: "Senior management and the company owner", ur: "اعلیٰ انتظامیہ اور کمپنی کا مالک" },
    problem: { ar: "القرارات الكبرى تُتخذ بلا لوحة واحدة للاستثناءات والافتراضات الاستراتيجية.", en: "Big decisions are made without one board of exceptions and strategic assumptions.", ur: "بڑے فیصلے استثنا اور حکمت عملی کے مفروضات کے ایک بورڈ کے بغیر کیے جاتے ہیں۔" },
    modules: ["executive-board", "strategy", "company-administration"],
  },
];

export const MODULES: readonly CatalogModule[] = [
  { id: "project-registry", product: "PROJECT", name: { ar: "سجل المشاريع", en: "Project registry", ur: "پروجیکٹس کا رجسٹر" }, routes: ["/projects/:tenantId", "/projects/:tenantId/new"], tests: ["server/projectBaseline.database.test.ts"] },
  { id: "daily-report", product: "PROJECT", name: { ar: "التقرير اليومي للموقع", en: "Daily site report", ur: "روزانہ سائٹ رپورٹ" }, routes: ["/m/:tenantId/:projectId/report"], tests: ["client/src/pages/SiteDailyReport.interaction.test.tsx", "server/dailyReportCore.database.test.ts", "server/dailyReportApproval.database.test.ts"] },
  { id: "progress-pmc", product: "PROJECT", name: { ar: "التقدم والأوزان (PMC)", en: "Progress and weights (PMC)", ur: "پیش رفت اور وزن (PMC)" }, routes: ["/projects/:tenantId/:projectId/pmc", "/m/:tenantId/:projectId/progress"], tests: ["client/src/pages/PmcEditors.test.tsx", "server/pmc.database.test.ts", "server/progressComputed.database.test.ts"] },
  { id: "qc-receipts", product: "PROJECT", name: { ar: "استلامات الجودة", en: "QC receipts", ur: "کوالٹی کی وصولیاں" }, routes: ["/m/:tenantId/:projectId/qc"], tests: ["client/src/pages/PmcQcReceipt.test.tsx", "server/qcEntries.database.test.ts"] },
  { id: "stalled-units", product: "PROJECT", name: { ar: "الوحدات المتوقفة", en: "Stalled units", ur: "رکی ہوئی یونٹس" }, routes: ["/projects/:tenantId/:projectId/stalled"], tests: ["server/stalledUnits.database.test.ts"] },
  { id: "quality", product: "PROJECT", name: { ar: "الجودة والفحوص", en: "Quality and inspections", ur: "کوالٹی اور معائنے" }, routes: ["/projects/:tenantId/:projectId/quality"], tests: ["client/src/pages/ProjectQuality.interaction.test.tsx"] },
  { id: "safety", product: "PROJECT", name: { ar: "السلامة", en: "Safety", ur: "حفاظت" }, routes: ["/projects/:tenantId/:projectId/safety"], tests: ["client/src/pages/ProjectSafety.test.tsx", "server/safety.database.test.ts"] },
  { id: "live-schedule", product: "PROJECT", name: { ar: "الجدول الزمني الحي", en: "Live schedule", ur: "لائیو شیڈول" }, routes: ["/projects/:tenantId/:projectId/schedule"], tests: ["client/src/pages/LiveSchedule.test.tsx", "server/scheduleActivityPlan.database.test.ts"] },
  { id: "meetings", product: "PROJECT", name: { ar: "الاجتماعات والقرارات", en: "Meetings and actions", ur: "میٹنگز اور اقدامات" }, routes: ["/projects/:tenantId/:projectId/meetings"], tests: ["client/src/pages/ProjectMeetings.test.tsx", "server/meetings.database.test.ts"] },
  { id: "periodic-reports", product: "PROJECT", name: { ar: "التقارير الأسبوعية والشهرية", en: "Weekly and monthly reports", ur: "ہفتہ وار اور ماہانہ رپورٹیں" }, routes: ["/projects/:tenantId/:projectId/weekly-report", "/projects/:tenantId/:projectId/monthly-report"], tests: ["client/src/pages/WeeklyReport.interaction.test.tsx", "server/weeklyReports.database.test.ts", "server/monthlyReport.database.test.ts"] },
  { id: "supply", product: "PROJECT", name: { ar: "التوريد والمواد", en: "Supply and materials", ur: "سپلائی اور مواد" }, routes: ["/projects/:tenantId/:projectId/supply"], tests: ["server/materialReservations.database.test.ts", "server/materialRequestAccess.database.test.ts"] },
  { id: "commercial-chain", product: "PROJECT", name: { ar: "السلسلة التجارية والفوترة", en: "Commercial chain and billing", ur: "تجارتی سلسلہ اور بلنگ" }, routes: ["/projects/:tenantId/:projectId/commercial"], tests: ["client/src/pages/CommercialChain.interaction.test.tsx", "server/subcontractCertificates.database.test.ts"] },
  { id: "contracts", product: "PROJECT", name: { ar: "العقود والمطالبات", en: "Contracts and claims", ur: "معاہدے اور دعوے" }, routes: ["/projects/:tenantId/:projectId/contracts"], tests: ["client/src/pages/ProjectContracts.interaction.test.tsx", "server/contracts.supplier.database.test.ts"] },
  { id: "profitability", product: "PROJECT", name: { ar: "الربحية والتدفق النقدي", en: "Profitability and cash flow", ur: "منافع اور کیش فلو" }, routes: ["/projects/:tenantId/:projectId/profitability"], tests: ["client/src/pages/PortfolioProfitability.test.tsx", "server/profitability.database.test.ts"] },
  { id: "baseline-import", product: "PROJECT", name: { ar: "خط الأساس والاستيراد", en: "Baseline and import", ur: "بیس لائن اور درآمد" }, routes: ["/projects/:tenantId/:projectId/baseline", "/projects/:tenantId/:projectId/import"], tests: ["client/src/pages/ProjectBaseline.test.tsx", "client/src/pages/ProjectImportHub.test.tsx", "server/importBulk.database.test.ts"] },
  { id: "team", product: "PROJECT", name: { ar: "فريق المشروع", en: "Project team", ur: "پروجیکٹ ٹیم" }, routes: ["/projects/:tenantId/:projectId/team"], tests: ["client/src/pages/ProjectTeam.test.tsx"] },
  { id: "people-payroll", product: "PROJECT", name: { ar: "الموظفون والرواتب", en: "People and payroll", ur: "ملازمین اور تنخواہ" }, routes: ["/people/:tenantId", "/payroll/:tenantId"], tests: ["client/src/pages/PayrollPanel.test.tsx", "server/payrollStructureEmployees.database.test.ts"] },
  { id: "master-plan", product: "PROJECT", name: { ar: "المخطط العام", en: "Master plan", ur: "ماسٹر پلان" }, routes: ["/projects/:tenantId/:projectId/controls"], tests: ["client/src/pages/ProjectMasterPlan.interaction.test.tsx", "server/masterPlanDrawing.database.test.ts"] },
  { id: "levels-warehouse", product: "PROJECT", name: { ar: "المستويات والمستودع", en: "Levels and warehouse", ur: "سطحیں اور گودام" }, routes: ["/levels/:tenantId", "/levels/:tenantId/projects/:projectId/warehouse"], tests: ["client/src/pages/LevelEntry.test.tsx", "client/src/pages/LevelWarehouse.test.tsx", "server/levelReads.database.test.ts"] },
  { id: "pmo-board", product: "PMO", name: { ar: "لوحة المحفظة", en: "Portfolio board", ur: "پورٹ فولیو بورڈ" }, routes: ["/pmo/:tenantId", "/levels/:tenantId/portfolio"], tests: ["client/src/pages/PmoDashboard.access.test.tsx", "server/pmoRollups.database.test.ts", "server/portfolioDelay.database.test.ts"] },
  { id: "risks", product: "PMO", name: { ar: "سجل المخاطر", en: "Risk register", ur: "خطرات کا رجسٹر" }, routes: ["/projects/:tenantId/:projectId/risks"], tests: ["client/src/pages/ProjectRisks.test.tsx", "server/projectRisks.database.test.ts"] },
  { id: "executive-board", product: "EXECUTIVE", name: { ar: "اللوحة التنفيذية والاستثناءات", en: "Executive board and exceptions", ur: "ایگزیکٹو بورڈ اور استثنا" }, routes: ["/executive/:tenantId", "/levels/:tenantId/company"], tests: ["client/src/pages/ExecutiveDashboard.access.test.tsx", "server/executiveExceptions.database.test.ts"] },
  { id: "strategy", product: "EXECUTIVE", name: { ar: "الاستراتيجية والافتراضات", en: "Strategy and assumptions", ur: "حکمت عملی اور مفروضات" }, routes: ["/strategy/:tenantId"], tests: ["client/src/pages/Strategy.test.tsx", "server/strategyAssumptions.database.test.ts"] },
  { id: "company-administration", product: "EXECUTIVE", name: { ar: "إدارة الشركة والأعضاء", en: "Company and member administration", ur: "کمپنی اور اراکین کا انتظام" }, routes: ["/tenants/:tenantId/administration"], tests: ["client/src/pages/TenantAdministration.access.test.tsx"] },
];

export const productByCode = (code: string) => PRODUCTS.find(product => product.code === code);
export const modulesOf = (code: CatalogProductCode) => MODULES.filter(module => module.product === code);

/** The product a visitor chose on /products, carried to the sign-in and the workspace through the session (never a server decision). */
export const CHOSEN_PRODUCT_KEY = "dashio.chosenProduct";
export const isCatalogProductCode = (value: unknown): value is CatalogProductCode => value === "EXECUTIVE" || value === "PMO" || value === "PROJECT";

// V4.0 §02 (owner's directive 2026-12-20): the words of each product's own page. The sample is ILLUSTRATIVE, made up for the page and labelled so on
// it; it holds no customer data and no amount of money. A short video is listed only when one exists (none yet, so none is shown).
export type CatalogProductPage = {
  solution: Record<CatalogLanguage, string>;
  steps: Record<CatalogLanguage, readonly string[]>;
  sample: { title: Record<CatalogLanguage, string>; columns: Record<CatalogLanguage, readonly string[]>; rows: readonly (readonly string[])[] };
  videoUrl: string | null;
};

export const PRODUCT_PAGES: Record<CatalogProductCode, CatalogProductPage> = {
  PROJECT: {
    solution: { ar: "سجل واحد للموقع: التقرير اليومي والتقدم والجودة والتوريد والعقود تُدخل مرة واحدة وتُقرأ منها التقارير الأسبوعية والشهرية.", en: "One site record: the daily report, progress, quality, supply and contracts are entered once, and the weekly and monthly reports are read from them.", ur: "سائٹ کا ایک ریکارڈ: روزانہ رپورٹ، پیش رفت، کوالٹی، سپلائی اور معاہدے ایک بار درج ہوتے ہیں اور ہفتہ وار و ماہانہ رپورٹیں انہی سے بنتی ہیں۔" },
    steps: {
      ar: ["أنشئ المشروع واستورد خط الأساس والوحدات من ملفاتك.", "يسجّل فريق الموقع التقرير اليومي والتقدم والاستلامات من الهاتف.", "يقرأ مدير المشروع التقدم والمتوقف والتقارير الدورية من المصدر نفسه."],
      en: ["Create the project and import the baseline and units from your files.", "The site team records the daily report, progress and receipts from a phone.", "The project manager reads progress, stalled units and periodic reports from the same source."],
      ur: ["پروجیکٹ بنائیں اور اپنی فائلوں سے بیس لائن اور یونٹس درآمد کریں۔", "سائٹ ٹیم فون سے روزانہ رپورٹ، پیش رفت اور وصولیاں درج کرتی ہے۔", "پروجیکٹ مینیجر اسی ذریعے سے پیش رفت، رکی ہوئی یونٹس اور دوری رپورٹیں پڑھتا ہے۔"],
    },
    sample: {
      title: { ar: "ملخص أسبوع الموقع", en: "Site week summary", ur: "سائٹ کے ہفتے کا خلاصہ" },
      columns: { ar: ["البند", "المخطط", "الفعلي"], en: ["Item", "Planned", "Actual"], ur: ["مد", "منصوبہ", "اصل"] },
      rows: [["A-01", "42%", "39%"], ["A-02", "55%", "57%"], ["B-01", "30%", "24%"]],
    },
    videoUrl: null,
  },
  PMO: {
    solution: { ar: "لوحة محفظة واحدة تجمع التأخر والمخاطر والإنتاجية من مشاريعك، بسجل مخاطر لكل مشروع.", en: "One portfolio board that gathers delay, risk and productivity from your projects, with a risk register for each project.", ur: "ایک پورٹ فولیو بورڈ جو آپ کے پروجیکٹس سے تاخیر، خطرہ اور پیداواری صلاحیت جمع کرتا ہے، ہر پروجیکٹ کے لیے خطرات کے رجسٹر کے ساتھ۔" },
    steps: {
      ar: ["اربط مشاريع الشركة بالمحفظة.", "يسجّل كل مشروع مخاطره ومالك كل خطر.", "يقرأ مكتب المشاريع الانحراف والمخاطر عبر المحفظة في لوحة واحدة."],
      en: ["Link the company's projects to the portfolio.", "Each project records its risks and the owner of each risk.", "The PMO reads deviation and risk across the portfolio on one board."],
      ur: ["کمپنی کے پروجیکٹس کو پورٹ فولیو سے جوڑیں۔", "ہر پروجیکٹ اپنے خطرات اور ہر خطرے کا مالک درج کرتا ہے۔", "پی ایم او ایک بورڈ پر پورے پورٹ فولیو کا انحراف اور خطرہ پڑھتا ہے۔"],
    },
    sample: {
      title: { ar: "انحراف المحفظة", en: "Portfolio deviation", ur: "پورٹ فولیو کا انحراف" },
      columns: { ar: ["المشروع", "الانحراف", "مخاطر مفتوحة"], en: ["Project", "Deviation", "Open risks"], ur: ["پروجیکٹ", "انحراف", "کھلے خطرات"] },
      rows: [["P-1", "-3%", "4"], ["P-2", "+1%", "1"], ["P-3", "-8%", "7"]],
    },
    videoUrl: null,
  },
  EXECUTIVE: {
    solution: { ar: "لوحة تنفيذية للاستثناءات وحدها، وسجل افتراضات استراتيجية تُراجع، وإدارة الشركة والأعضاء في مكان واحد.", en: "An executive board of exceptions only, a register of strategic assumptions to review, and company and member administration in one place.", ur: "صرف استثنا کا ایک ایگزیکٹو بورڈ، قابلِ جائزہ حکمت عملی کے مفروضات کا رجسٹر، اور کمپنی و اراکین کا انتظام ایک جگہ۔" },
    steps: {
      ar: ["أضف أعضاء الشركة وأدوارهم.", "سجّل الافتراضات الاستراتيجية ومواعيد مراجعتها.", "تقرأ الإدارة العليا الاستثناءات التي تحتاج قراراً فقط."],
      en: ["Add the company's members and their roles.", "Record the strategic assumptions and when each is reviewed.", "Senior management reads only the exceptions that need a decision."],
      ur: ["کمپنی کے اراکین اور ان کے کردار شامل کریں۔", "حکمت عملی کے مفروضات اور ہر ایک کے جائزے کا وقت درج کریں۔", "اعلیٰ انتظامیہ صرف وہ استثنا پڑھتی ہے جن پر فیصلہ درکار ہو۔"],
    },
    sample: {
      title: { ar: "استثناءات الأسبوع", en: "This week's exceptions", ur: "اس ہفتے کے استثنا" },
      columns: { ar: ["الاستثناء", "المشروع", "أيام مفتوحاً"], en: ["Exception", "Project", "Days open"], ur: ["استثنا", "پروجیکٹ", "کھلے دن"] },
      rows: [["E-1", "P-3", "5"], ["E-2", "P-1", "2"]],
    },
    videoUrl: null,
  },
};

export const productPath = (code: CatalogProductCode) => `/products/${code.toLowerCase()}`;
export const productCodeFromSlug = (slug: string | undefined): CatalogProductCode | null => {
  const code = (slug ?? "").toUpperCase();
  return isCatalogProductCode(code) ? code : null;
};
