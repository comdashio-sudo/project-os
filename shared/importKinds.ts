// Q-81: the kind of file an import was, in words, and the page that imports that kind (where «replace» and «open» go). The general importer (WBS, budget,
// schedule, contracts, materials, opening balances) is on the programme page; the ledgers on the operational page.
export type KindText = { ar: string; en: string; ur: string };
const k = (ar: string, en: string, ur: string, path: string) => ({ label: { ar, en, ur }, path });
const PROGRAMME = "import/programme", OPERATIONAL = "import/operational", REFERENCE = "import/reference", MASTER_PLAN = "import/master-plan", PMC = "pmc?tab=import";
export const IMPORT_KINDS: Record<string, { label: KindText; path: string }> = {
  wbs: k("هيكل تجزئة العمل WBS", "Work breakdown (WBS)", "کام کی تقسیم (WBS)", PROGRAMME),
  budget: k("الميزانية", "Budget", "بجٹ", PROGRAMME),
  schedule: k("الجدول الزمني (Excel)", "Schedule (Excel)", "شیڈول (Excel)", PROGRAMME),
  p6: k("الجدول الزمني (Primavera XER)", "Schedule (Primavera XER)", "شیڈول (Primavera XER)", PROGRAMME),
  p6update: k("تحديث الأنشطة (XER)", "Activity update (XER)", "سرگرمیوں کی اپ ڈیٹ (XER)", PROGRAMME),
  contracts: k("العقود", "Contracts", "معاہدے", PROGRAMME),
  materials: k("المواد", "Materials", "مواد", PROGRAMME),
  openingBalances: k("الأرصدة الافتتاحية", "Opening balances", "ابتدائی بیلنس", PROGRAMME),
  costs: k("التكاليف الفعلية", "Actual costs", "اصل لاگت", OPERATIONAL),
  purchaseOrders: k("أوامر الشراء", "Purchase orders", "خریداری کے آرڈرز", OPERATIONAL),
  employees: k("الموظفون", "Employees", "ملازمین", OPERATIONAL),
  timeEntries: k("ساعات العمل", "Hours", "کام کے گھنٹے", OPERATIONAL),
  equipment: k("المعدات", "Equipment", "آلات", REFERENCE),
  pmcMatrix: k("Tracker الوحدات", "Units Tracker", "یونٹس Tracker", REFERENCE),
  masterPlanMapping: k("ربط الماستر بلان", "Master plan links", "ماسٹر پلان روابط", MASTER_PLAN),
  masterPlanSpatial: k("أشكال الماستر بلان", "Master plan shapes", "ماسٹر پلان اشکال", MASTER_PLAN),
  pmcConsultant: k("ملف الاستشاري", "Consultant's file", "مشیر کی فائل", PMC),
  pmcSiteLegacy: k("كراسة الموقع", "Site workbook", "سائٹ ورک بک", PMC),
  "pmc.locations": k("الوحدات والمواقع (PMC)", "PMC: units and locations", "یونٹس اور مقامات (PMC)", PMC),
  "pmc.catalog": k("الأنشطة (PMC)", "PMC: activities", "سرگرمیاں (PMC)", PMC),
  "pmc.status": k("حالة الموقع (PMC)", "PMC: site status", "سائٹ کی حالت (PMC)", PMC),
  "pmc.requests": k("الطلبات والردود (PMC)", "PMC: requests and replies", "درخواستیں اور جوابات (PMC)", PMC),
  "pmc.baseline": k("خط الأساس (PMC)", "PMC: baseline", "بنیادی منصوبہ (PMC)", PMC),
  "pmc.baselineDates": k("تواريخ خط الأساس (PMC)", "PMC: baseline dates", "بنیادی تاریخیں (PMC)", PMC),
  "pmc.weights": k("الأوزان (PMC)", "PMC: weights", "وزن (PMC)", PMC),
  "pmc.productivityTargets": k("مستهدفات الإنتاجية (PMC)", "PMC: productivity targets", "پیداواری اہداف (PMC)", PMC),
};
/** The kind in words (the raw code when the list does not know it), and the page that imports it (the import hub when unknown). */
export const importKindOf = (moduleCode: string) => IMPORT_KINDS[moduleCode] ?? { label: { ar: moduleCode, en: moduleCode, ur: moduleCode }, path: "import" };

/** The kinds the general importer can replace with a newer file (upsert with its diff before writing); a full XER goes through the smart import box. */
export const REPLACEABLE_KINDS = ["wbs", "budget", "contracts", "materials", "schedule"] as const;
export const canReplaceKind = (moduleCode: string) => (REPLACEABLE_KINDS as readonly string[]).includes(moduleCode);
