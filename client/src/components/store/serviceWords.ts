import type { Language } from "@/lib/language";
import { pickLanguage } from "@/lib/language";

/** The words shared by the store's services section, the services pages and the order form. */
export const serviceWords = (language: Language) => pickLanguage(language, {
  ar: {
    title: "خدمات ننفذها لك", line: "ترسل لنا ملفك، فننجز العمل ونراجعه، وتستلم ملفاً جاهزاً. خدمات بسعر ثابت، منفصلة عن أدوات المتجر.",
    facts: ["سعر ثابت مكتوب قبل البدء", "نرد خلال يوم عمل", "جولتا تعديل", "استرداد كامل قبل بدء التنفيذ"],
    count: (n: number) => (n === 1 ? "خدمة واحدة" : n === 2 ? "خدمتان" : `${n} خدمات`), from: "من", price: "بسعر", beforeVat: "قبل الضريبة", details: "التفاصيل والطلب", order: "اطلب الخدمة", all: "كل الخدمات",
  },
  en: {
    title: "Services we do for you", line: "You send your file, we do the work and review it, and you receive a finished file. Fixed-price services, separate from the store's tools.",
    facts: ["Fixed price in writing before we start", "We answer within one business day", "Two revision rounds", "Full refund before the work starts"],
    count: (n: number) => `${n} ${n === 1 ? "service" : "services"}`, from: "from", price: "at", beforeVat: "before VAT", details: "Details and order", order: "Order a service", all: "All services",
  },
  ur: {
    title: "خدمات جو ہم آپ کے لیے کرتے ہیں", line: "آپ اپنی فائل بھیجتے ہیں، ہم کام کرتے اور اسے جانچتے ہیں، اور آپ کو تیار فائل ملتی ہے۔ مقررہ قیمت کی خدمات، اسٹور کے ٹولز سے الگ۔",
    facts: ["شروع سے پہلے تحریری مقررہ قیمت", "ایک کاروباری دن میں جواب", "دو بار ترمیم", "کام شروع ہونے سے پہلے پوری رقم واپس"],
    count: (n: number) => `${n} ${n === 1 ? "سروس" : "خدمات"}`, from: "سے", price: "قیمت", beforeVat: "ٹیکس سے پہلے", details: "تفصیل اور آرڈر", order: "سروس منگوائیں", all: "تمام خدمات",
  },
});
