// The display name of each built-in role in the three interface languages. One table for the screens (client/src/lib/operationalRolePresentation.ts)
// and the server (the invitation mail, server/domain/emailNotifications.ts), so a role reads the same on the page and in the mail. A company's own role
// (a code not in this table) keeps the name the company gave it.
import type { InterfaceLanguage } from "./interfaceLanguages";

export const roleDisplayNames = {
  TENANT_OWNER: { ar: "مالك الشركة", en: "Tenant Owner", ur: "کمپنی کا مالک" },
  WAREHOUSE_CUSTODIAN: { ar: "أمين المستودع", en: "Warehouse Custodian", ur: "گودام کا نگران" },
  PROCUREMENT_OFFICER: { ar: "مسؤول المشتريات والتوريد", en: "Procurement Officer", ur: "خریداری افسر" },
  FINANCE_MANAGER: { ar: "المدير المالي", en: "Finance Manager", ur: "فنانس مینیجر" },
  ACCOUNTANT: { ar: "المحاسب", en: "Accountant", ur: "اکاؤنٹنٹ" },
  HR_MANAGER: { ar: "مدير الموارد البشرية", en: "HR Manager", ur: "HR مینیجر" },
  PLANNING_ENGINEER: { ar: "مهندس التخطيط", en: "Planning Engineer", ur: "منصوبہ بندی انجینئر" },
  PROJECT_PLANNING_ENGINEER: { ar: "مهندس تخطيط المشروع", en: "Project Planning Engineer", ur: "پروجیکٹ منصوبہ بندی انجینئر" },
  SITE_ENGINEER: { ar: "مهندس الموقع", en: "Site Engineer", ur: "سائٹ انجینئر" },
  QA_QC_MANAGER: { ar: "مدير الجودة وضبط الجودة", en: "QA/QC Manager", ur: "QA/QC مینیجر" },
  HSE_MANAGER: { ar: "مدير الصحة والسلامة والبيئة", en: "HSE Manager", ur: "HSE مینیجر" },
  PROJECT_MANAGER: { ar: "مدير المشروع", en: "Project Manager", ur: "پروجیکٹ مینیجر" },
  EXECUTIVE: { ar: "المستوى التنفيذي", en: "Executive", ur: "ایگزیکٹو" },
  PMO_LEAD: { ar: "مسؤول مكتب إدارة المشاريع (PMO)", en: "PMO Lead", ur: "PMO لیڈ" },
  MANAGEMENT_VIEWER: { ar: "مشاهد الإدارة", en: "Management Viewer", ur: "انتظامیہ ناظر" },
  OPERATIONS_MANAGER: { ar: "مدير العمليات", en: "Operations Manager", ur: "آپریشنز مینیجر" },
  COST_CONTROLLER: { ar: "مراقب التكلفة (كوست كنترول)", en: "Cost Controller", ur: "لاگت کنٹرولر" },
  PROJECT_COORDINATOR: { ar: "منسق المشروع", en: "Project Coordinator", ur: "پروجیکٹ کوآرڈینیٹر" },
  DESIGN_COORDINATOR_ARCHITECTURAL: { ar: "منسق التصميم المعماري", en: "Design Coordinator (Architectural)", ur: "ڈیزائن کوآرڈینیٹر (تعمیراتی)" },
  DESIGN_COORDINATOR_TECHNICAL: { ar: "منسق التصميم الفني", en: "Design Coordinator (Technical)", ur: "ڈیزائن کوآرڈینیٹر (تکنیکی)" },
  CONTRACTS_MANAGER: { ar: "مدير العقود", en: "Contracts Manager", ur: "معاہدوں کا مینیجر" },
} as const;

export type BuiltInRoleCode = keyof typeof roleDisplayNames;

/** The name a person reads for a role in a language: the table's name for a built-in code, else the company's own name, else the code itself
 * spelled as words (never empty, never a raw underscore code when a name exists). */
export function roleDisplayName(role: { code?: string | null; name?: string | null }, language: InterfaceLanguage): string {
  const code = role.code?.trim() ?? "";
  const known = code ? roleDisplayNames[code as BuiltInRoleCode] : undefined;
  if (known) return known[language];
  const name = role.name?.trim() ?? "";
  if (name) return name;
  return code ? code.replace(/_+/g, " ").toLowerCase().replace(/^./, c => c.toUpperCase()) : "";
}
