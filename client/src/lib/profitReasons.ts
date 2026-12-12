import { pickLanguage, type Language } from "@/lib/language";

// Q-102: why a project's expected profit (FPAC) is «not available», in a short form for tables and lists. The codes come from the
// profitability engine (server/domain/profitabilityReport.ts) and the levels' read (server/scopeDashboards.ts). An unknown code shows no reason.
const reasons = {
  ar: { NO_CONTRACT_VALUE: "لا قيمة عقد", NO_COST_BASIS: "لا ميزانية ولا تكلفة فعلية", EVM_UNAVAILABLE: "تعذّر احتساب القيمة المكتسبة", EVM_INPUTS_INCONSISTENT: "مدخلات التكلفة والتقدم غير متسقة", PROFITABILITY_UNAVAILABLE: "تعذّر قراءة الربحية", MONEY_HIDDEN: "خارج صلاحيتك المالية" },
  en: { NO_CONTRACT_VALUE: "No contract value", NO_COST_BASIS: "No budget and no actual cost", EVM_UNAVAILABLE: "Earned value could not be calculated", EVM_INPUTS_INCONSISTENT: "Cost and progress inputs are inconsistent", PROFITABILITY_UNAVAILABLE: "Profitability could not be read", MONEY_HIDDEN: "Outside your money permission" },
  ur: { NO_CONTRACT_VALUE: "معاہدے کی کوئی قیمت نہیں", NO_COST_BASIS: "نہ بجٹ نہ اصل لاگت", EVM_UNAVAILABLE: "حاصل شدہ قدر کا حساب نہ ہو سکا", EVM_INPUTS_INCONSISTENT: "لاگت اور پیش رفت کے اندراجات میں تضاد", PROFITABILITY_UNAVAILABLE: "منافع بخشی پڑھی نہ جا سکی", MONEY_HIDDEN: "آپ کی مالی اجازت سے باہر" },
};

export function profitReasonText(language: Language, reason: string | null | undefined): string | null {
  if (!reason) return null;
  return (pickLanguage(language, reasons) as Record<string, string>)[reason] ?? null;
}
