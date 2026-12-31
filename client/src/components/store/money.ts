import { oneLaunchEach } from "@shared/launchOffers";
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
/** The 15% VAT on an amount, rounded to the nearest halala as the server's vatOf (server/storeCommerce.ts) rounds it. */
export const storeVat = (halalas: number) => Math.round((halalas * 15) / 100);
/** The total with VAT, said beside every price (the owner's approved /policies: every price shown before and with VAT). Pass the VAT when the server gave it. */
export const withVat = (halalas: number, language: Language, vat = storeVat(halalas)) => pickLanguage(language, {
  ar: (money: string) => `و${money} شامل الضريبة`,
  en: (money: string) => `${money} with VAT`,
  ur: (money: string) => `${money} ٹیکس سمیت`,
})(storeMoney(halalas + vat, language));
/** The words that stand beside a total with VAT: that it is with it, then the price before it («شامل الضريبة، و199 ريال قبلها»). */
export const withVatAndBefore = (halalas: number, language: Language) => pickLanguage(language, {
  ar: (money: string) => `شامل الضريبة، و${money} قبلها`,
  en: (money: string) => `with VAT, ${money} before it`,
  ur: (money: string) => `ٹیکس سمیت، ${money} اس سے پہلے`,
})(storeMoney(halalas, language));
/** The price that follows a launch price, said with its VAT on the service's own page («ثم 599 ريال شامل الضريبة»): both figures hold it, and a buyer compares them. */
export const laterPrice = (totalHalalas: number, language: Language) => `${storeMoney(totalHalalas, language)} ${pickLanguage(language, { ar: "شامل الضريبة", en: "with VAT", ur: "ٹیکس سمیت" })}`;
/** While a launch price stands: for how many paid orders, and what the price is after them. No count of places left is shown. */
/** The ad's launch price is for one video a shop (coordinator, 2026-12-31): four videos one by one cost more than the package of four, so the line says it. */
export const launchLine = (first: number, after: string, language: Language, id = "") => oneLaunchEach(id) ? pickLanguage(language, {
  ar: `سعر البداية لأول ${first} طلبات مدفوعة، فيديو واحد لكل محل، ثم ${after}.`,
  en: `Launch price for the first ${first} paid orders, one video per shop, then ${after}.`,
  ur: `پہلے ${first} ادا شدہ آرڈرز کے لیے ابتدائی قیمت، ہر دکان کے لیے ایک ویڈیو، پھر ${after}۔`,
}) : pickLanguage(language, {
  ar: `سعر البداية لأول ${first} ${first <= 10 ? "طلبات مدفوعة" : first % 100 === 0 ? "طلب مدفوع" : "طلباً مدفوعاً"}، ثم ${after}.`,
  en: `Launch price for the first ${first} paid orders, then ${after}.`,
  ur: `پہلے ${first} ادا شدہ آرڈرز کے لیے ابتدائی قیمت، پھر ${after}۔`,
});
