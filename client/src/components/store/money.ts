import type { Language } from "@/lib/language";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";

/** A store amount (integer halalas) in riyals, with halalas only when there are any. */
export const storeMoney = (halalas: number, language: Language) => formatMoney(halalas / 100, "SAR", language, halalas % 100 ? 2 : 0);
export type StoreUnit = "month" | "once" | "file" | "study" | "service";
export const unitLabel = (unit: StoreUnit, language: Language) => pickLanguage(language, {
  ar: { month: "شهرياً", once: "مرة واحدة", file: "لكل ملف", study: "لكل دراسة", service: "خدمة" },
  en: { month: "per month", once: "one time", file: "per file", study: "per study", service: "service" },
  ur: { month: "ماہانہ", once: "ایک بار", file: "فی فائل", study: "فی مطالعہ", service: "سروس" },
})[unit];
