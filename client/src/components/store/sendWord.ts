import { pickLanguage, type Language } from "@/lib/language";

/** The one word a buyer sends by private message on TikTok or Instagram, so the answer starts from the right service (coordinator, 2026-12-30). By the service's
 *  id (shared/storeServices.ts); two words where our posts use a second one (critic, 2026-12-31); a page of several services asks for the service's name instead. */
const WORDS: Record<string, { ar: string; en: string; ur: string }> = {
  MONTHLY_CONTENT: { ar: "شهر", en: "month", ur: "مہینہ" },
  AI_ADS: { ar: "إعلان", en: "ad", ur: "اشتہار" },
  CV_WRITING: { ar: "سيرة» أو «وظيفة", en: "CV” or “job", ur: "سی وی» یا «نوکری" },
  SHOP_SITE: { ar: "موقعي", en: "my site", ur: "میری سائٹ" },
  MONTH_PLAN: { ar: "خطة", en: "plan", ur: "پلان" },
  MARKETING_STAFF: { ar: "مغناطيس» أو «موظف", en: "magnet” or “employee", ur: "مقناطیس» یا «ملازم" },
  SINNARA: { ar: "صنّارة", en: "Sinnara", ur: "صنّارہ" },
  INVITATIONS: { ar: "دعوة", en: "invitation", ur: "دعوت" },
  MOTION_VIDEO: { ar: "موشن", en: "motion", ur: "موشن" },
  MADE_FOR_YOU: { ar: "طلب» أو «عرض", en: "request” or “deck", ur: "فرمائش» یا «پریزنٹیشن" },
  MENU_DESIGN: { ar: "منيو", en: "menu", ur: "مینو" },
  PRODUCT_PICTURES: { ar: "صور", en: "pictures", ur: "تصاویر" },
  COMPANY_PROFILES: { ar: "شركة", en: "company", ur: "کمپنی" },
  PRESENTATIONS: { ar: "عرض", en: "deck", ur: "پریزنٹیشن" },
  AI_VISIBILITY: { ar: "موقع", en: "website", ur: "ویب سائٹ" },
  AI_REPLIES: { ar: "وكيل", en: "agent", ur: "ایجنٹ" },
  AI_SUPPORT: { ar: "مساعد", en: "assistant", ur: "اسسٹنٹ" },
  AI_APPS: { ar: "حجز", en: "booking", ur: "بکنگ" },
  SMALL_TABLE: { ar: "جدول", en: "table", ur: "جدول" },
  SALES_ANSWER: { ar: "مبيعات", en: "sales", ur: "فروخت" },
  SMALL_CLAIM: { ar: "فاتورة", en: "bill", ur: "بل" },
};
export const sendWord = (of: string | null | undefined, language: Language) => (of && WORDS[of] ? pickLanguage(language, WORDS[of]) : null);
