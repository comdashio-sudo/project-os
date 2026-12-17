import { pickLanguage, type Language } from "@/lib/language";

// Q-102: why a project's expected profit (FPAC), CPI, SPI, VAC or progress is «not available», in a short form for tables and lists. The codes come from the
// profitability engine (server/domain/profitabilityReport.ts) and the levels' read (server/scopeDashboards.ts). An unknown code shows no reason.
const reasons = {
  ar: { NO_WBS_PROGRESS: "لا إنجاز مسجّل على بنود WBS (اربط بنود جدول الأوزان ببنود WBS)", NO_CONTRACT_VALUE: "لا قيمة عقد", NO_COST_BASIS: "لا ميزانية ولا تكلفة فعلية", EVM_UNAVAILABLE: "تعذّر احتساب القيمة المكتسبة", EVM_INPUTS_INCONSISTENT: "مدخلات التكلفة والتقدم غير متسقة", PROFITABILITY_UNAVAILABLE: "تعذّر قراءة الربحية", MONEY_HIDDEN: "خارج صلاحيتك المالية", NO_ACTUAL_COST: "لا تكلفة فعلية مسجّلة بعد", NO_PLANNED_VALUE: "لا قيمة مخططة حتى اليوم", NO_UNITS: "لا وحدات بتقدم مسجّل", PROGRESS_UNAVAILABLE: "تعذّر قراءة التقدم" },
  en: { NO_WBS_PROGRESS: "No progress recorded on WBS items (link the weights table items to WBS items)", NO_CONTRACT_VALUE: "No contract value", NO_COST_BASIS: "No budget and no actual cost", EVM_UNAVAILABLE: "Earned value could not be calculated", EVM_INPUTS_INCONSISTENT: "Cost and progress inputs are inconsistent", PROFITABILITY_UNAVAILABLE: "Profitability could not be read", MONEY_HIDDEN: "Outside your money permission", NO_ACTUAL_COST: "No actual cost recorded yet", NO_PLANNED_VALUE: "No planned value up to today", NO_UNITS: "No units with recorded progress", PROGRESS_UNAVAILABLE: "Progress could not be read" },
  ur: { NO_WBS_PROGRESS: "WBS آئٹمز پر کوئی پیش رفت درج نہیں (وزن کی جدول کے آئٹمز کو WBS آئٹمز سے جوڑیں)", NO_CONTRACT_VALUE: "معاہدے کی کوئی قیمت نہیں", NO_COST_BASIS: "نہ بجٹ نہ اصل لاگت", EVM_UNAVAILABLE: "حاصل شدہ قدر کا حساب نہ ہو سکا", EVM_INPUTS_INCONSISTENT: "لاگت اور پیش رفت کے اندراجات میں تضاد", PROFITABILITY_UNAVAILABLE: "منافع بخشی پڑھی نہ جا سکی", MONEY_HIDDEN: "آپ کی مالی اجازت سے باہر", NO_ACTUAL_COST: "ابھی کوئی اصل لاگت درج نہیں", NO_PLANNED_VALUE: "آج تک کوئی منصوبہ بند قدر نہیں", NO_UNITS: "درج شدہ پیش رفت والی کوئی اکائی نہیں", PROGRESS_UNAVAILABLE: "پیش رفت پڑھی نہ جا سکی" },
};

export function profitReasonText(language: Language, reason: string | null | undefined): string | null {
  if (!reason) return null;
  return (pickLanguage(language, reasons) as Record<string, string>)[reason] ?? null;
}
