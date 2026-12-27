import { FLAT_OPEN } from "@shared/flatOpen";
import type { Language } from "@/lib/language";
import { pickLanguage } from "@/lib/language";

/** The words shared by the store's services section, the services pages and the order form. */
/** The general line on revisions: once the video ad is open, its single video has one round and not two, so the line sends the reader to each service. */
const perService = FLAT_OPEN.includes("AI_ADS");
export const serviceWords = (language: Language) => pickLanguage(language, {
  ar: {
    title: "خدمات ننفذها لك", line: "ترسل لنا ملفك، فننجز العمل ونراجعه، وتستلم ملفاً جاهزاً. السعر مكتوب قبل البدء، وتختار السرعة: عادي أو مستعجل.",
    facts: ["سعر ثابت مكتوب قبل البدء", "نرد خلال يوم عمل", perService ? "عدد جولات التعديل مكتوب في كل خدمة" : "جولتا تعديل", "استرداد كامل قبل بدء التنفيذ"],
    count: (n: number) => (n === 1 ? "خدمة واحدة" : n === 2 ? "خدمتان" : `${n} خدمات`), from: "من", price: "بسعر", beforeVat: "قبل الضريبة", withVat: "شامل الضريبة", details: "التفاصيل والطلب", order: "اطلب الخدمة", all: "كل الخدمات", leadTitle: "خدمات لأي نشاط", soonTitle: "نعمل عليها الآن، ولا تُطلب بعد", leadPicture: "سند ممسوح، وبجانبه الجدول الذي صار إليه في Excel. بيانات مختلقة.", everything: "كل الخدمات حسب نوعها",
    speed: "السرعة", speeds: { normal: "عادي", urgent: "مستعجل" }, check: "في الفحص الأخير", checkLine: "هذه الخدمة في فحصها الأخير. أرسل طلبك الآن، ونكتب لك هل نبدأ ومتى وبأي سعر، ولا تدفع شيئاً قبل ذلك.", checkAsk: "اطلب عرض سعر", checkQuote: "هذا سعرها، ويؤكده لك عرض مكتوب مع الموعد قبل أن تدفع شيئاً.", states: { open: "متاحة", quote: "بعرض سعر", soon: "قيد التطوير" }, byState: { open: "متاحة", quote: "بعرض سعر", soon: "قيد التطوير" },
  },
  en: {
    title: "Services we do for you", line: "You send your file, we do the work and review it, and you receive a finished file. The price is in writing before we start, and you choose the speed: standard or urgent.",
    facts: ["Fixed price in writing before we start", "We answer within one business day", perService ? "Revision rounds written in each service" : "Two revision rounds", "Full refund before the work starts"],
    count: (n: number) => `${n} ${n === 1 ? "service" : "services"}`, from: "from", price: "at", beforeVat: "before VAT", withVat: "with VAT", details: "Details and order", order: "Order a service", all: "All services", leadTitle: "Services for any kind of work", soonTitle: "In development, not open to order yet", leadPicture: "A scanned delivery note beside the Excel table it became. Made-up data.", everything: "Every service, by kind",
    speed: "Speed", speeds: { normal: "Standard", urgent: "Urgent" }, check: "Under final checks", checkLine: "This service is under its final checks. Send your request now and we write you whether we can start, when and at what price. You pay nothing before that.", checkAsk: "Ask for a quote", checkQuote: "This is its price. A written quote confirms it, with the date, before you pay anything.", states: { open: "Available", quote: "On quote", soon: "In development" }, byState: { open: "available", quote: "on quote", soon: "in development" },
  },
  ur: {
    title: "خدمات جو ہم آپ کے لیے کرتے ہیں", line: "آپ اپنی فائل بھیجتے ہیں، ہم کام کرتے اور اسے جانچتے ہیں، اور آپ کو تیار فائل ملتی ہے۔ قیمت شروع سے پہلے تحریری، اور رفتار آپ چنتے ہیں: عام یا فوری۔",
    facts: ["شروع سے پہلے تحریری مقررہ قیمت", "ایک کاروباری دن میں جواب", perService ? "ترامیم کی تعداد ہر سروس میں لکھی ہے" : "دو بار ترمیم", "کام شروع ہونے سے پہلے پوری رقم واپس"],
    count: (n: number) => `${n} ${n === 1 ? "سروس" : "خدمات"}`, from: "سے", price: "قیمت", beforeVat: "ٹیکس سے پہلے", withVat: "ٹیکس سمیت", details: "تفصیل اور آرڈر", order: "سروس منگوائیں", all: "تمام خدمات", leadTitle: "ہر کام کے لیے خدمات", soonTitle: "ابھی تیاری میں، آرڈر کے لیے کھلی نہیں", leadPicture: "اسکین شدہ رسید اور ساتھ وہ Excel جدول جو اس سے بنا۔ فرضی ڈیٹا۔", everything: "تمام خدمات، قسم کے لحاظ سے",
    speed: "رفتار", speeds: { normal: "عام", urgent: "فوری" }, check: "آخری جانچ میں", checkLine: "یہ سروس اپنی آخری جانچ میں ہے۔ درخواست ابھی بھیجیں، ہم لکھ کر بتائیں گے کہ شروع کر سکتے ہیں یا نہیں، کب اور کس قیمت پر۔ اس سے پہلے کچھ ادا نہ کریں۔", checkAsk: "قیمت لکھوائیں", checkQuote: "یہ اس کی قیمت ہے۔ ادائیگی سے پہلے ایک لکھی ہوئی پیشکش قیمت اور تاریخ کی تصدیق کرتی ہے۔", states: { open: "دستیاب", quote: "قیمت لکھوائیں", soon: "زیر تیاری" }, byState: { open: "دستیاب", quote: "قیمت لکھوا کر", soon: "زیر تیاری" },
  },
});
