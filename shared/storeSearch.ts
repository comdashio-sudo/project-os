// The store's search (owner's review 2026-12-25: «بحث ذكي حسب المشكلة أو اسم الخدمة»): it understands the problem a buyer types, not only a product's name.
// «فواتير», «راتب» or «ملف PDF» each reach the right tools and services, in Arabic, English and Urdu. Everything is in the page: no request to a server and no
// outside AI. The words are ours: each entry's own names and outcome, its section's words (shared/storeCategories.ts) and the item words below.
import { STORE_CATEGORIES, type StoreCategory } from "./storeCategories";

/** Words a buyer may type for one item, beyond its names and its section's words. */
export const ITEM_WORDS: Readonly<Record<string, readonly string[]>> = {
  ZERO_DATA_ENTRY: ["فاتورة", "فواتير", "فاتورة ضريبية", "pdf", "وورد", "استخراج", "إدخال يدوي", "نسخ", "ضريبة", "invoice", "invoices", "vat", "data entry", "extract", "انوائس", "ٹیکس"],
  DOCS_TO_EXCEL_100: ["فواتير", "pdf", "تحويل", "اكسل", "إكسل", "مستندات", "سكان", "صور", "invoices", "convert", "documents", "scan", "انوائس", "تبدیل"],
  DOCS_TO_EXCEL: ["فواتير", "pdf", "تحويل", "مستندات", "كشوف", "invoices", "convert", "documents", "statements", "انوائس"],
  AI_DOCUMENTS: ["pdf", "مستندات", "تحليل بيانات", "documents", "analysis"],
  INSTANT_DASHBOARD: ["مبيعات", "داشبورد", "لوحة", "رسوم", "تحليل", "sales", "dashboard", "chart", "سیلز"],
  PROFIT_LENS: ["عمولة", "سلة", "زد", "نون", "أمازون", "شحن", "صافي الربح", "commission", "shipping", "net profit", "salla", "noon", "amazon"],
  MENU_PROFIT: ["مطعم", "منيو", "طبق", "وجبة", "توصيل", "هنقرستيشن", "جاهز", "restaurant", "dish", "delivery", "ریستوران"],
  SHOP_STOCK: ["مخزون", "بضاعة", "راكد", "نفد", "stock", "inventory", "اسٹاک"],
  QUOTE_BUILDER: ["عرض سعر", "عروض أسعار", "quotation", "quote", "کوٹیشن"],
  SMART_COMPARE: ["مقارنة", "عروض موردين", "مورد", "compare", "suppliers", "موازنہ"],
  COLLECTIONS: ["تحصيل", "ديون", "متأخرات", "عملاء متأخرين", "مستحقات", "collections", "debt", "overdue", "وصولی"],
  LIFE_BUDGET: ["راتب", "رواتب", "مصاريف", "ميزانية", "ادخار", "salary", "budget", "expenses", "تنخواہ", "بجٹ"],
  CV_STUDIO: ["سيرة ذاتية", "سي في", "cv", "resume", "سی وی"],
  CV_WRITING: ["سيرة ذاتية", "سي في", "ats", "cv", "resume", "سی وی"],
  MONTHLY_CONTENT: ["محتوى شهري", "باقة شهرية", "إدارة حسابات", "سوشيال ميديا", "منشورات", "محتوى", "social media", "monthly content", "ماہانہ مواد"],
  SHOP_SITE: ["موقع مطعم", "موقع عيادة", "موقع إلكتروني", "تصميم موقع", "صفحة هبوط", "منيو إلكتروني", "website", "landing page", "restaurant website", "ویب سائٹ"],
  MONTH_PLAN: ["خطة محتوى", "خطة شهر", "خطة تيك توك", "أفكار فيديوهات", "أفكار منشورات", "جدول نشر", "content plan", "content calendar", "tiktok plan", "post ideas", "مواد کا پلان"],
  MARKETING_STAFF: ["مغناطيس", "magnet", "مقناطیس", "موظف تسويق", "وكيل تسويق", "مسوق", "تسويق متجر", "متابعة المنافسين", "منشورات جاهزة", "marketing employee", "marketing agent", "marketing worker", "competitors", "مارکیٹنگ ملازم"],
  SINNARA: ["صنّارة", "صنارة", "sinnara", "صنّارہ", "عمل حر", "فريلانس", "فريلانسر", "مستقل", "عروض مستقل", "طلبات عمل", "freelance", "freelancer", "mostaql", "proposals", "فری لانس"],
  INVITATIONS: ["دعوة", "دعوات", "بروشور", "بروشورات", "إعلان افتتاح", "مولود", "brochure", "دعوة زواج", "دعوة زفاف", "دعوة تخرج", "بطاقة دعوة", "كرت زواج", "عقيقة", "invitation", "wedding", "graduation invitation", "دعوت نامہ"],
  MOTION_VIDEO: ["موشن", "موشن جرافيك", "فيديو شرح", "فيديو تعريفي", "رسوم متحركة", "فيديو مدرسة", "فيديو تخرج", "فيديو مناسبة", "motion graphics", "explainer", "animated video", "school video", "موشن ویڈیو"],
  MADE_FOR_YOU: ["برزنتيشن", "بوربوينت", "عرض تقديمي", "شرائح", "presentation", "slides", "پریزنٹیشن"],
  AI_VISIBILITY: ["geo", "الظهور في chatgpt", "الظهور في إجابات الذكاء", "سعر خاطئ في الموقع", "llms", "ai search", "AI میں ظاہر"],
  AI_REPLIES: ["وكيل ذكاء", "وكيل ذكاء اصطناعي", "ايجنت", "رد على الزبائن", "رسائل الزبائن", "ai agent", "customer replies", "AI ایجنٹ"],
  MENU_DESIGN: ["تصميم منيو", "منيو كافيه", "منيو مقهى", "منيو للطباعة", "قائمة طعام", "menu design", "menu card", "مینو ڈیزائن"],
  EXAM_BUILDER: ["اختبار", "امتحان", "أسئلة", "exam", "quiz", "امتحان"],
  TEACHER_KIT: ["معلم", "معلمة", "درس", "تحضير", "teacher", "lesson", "استاد"],
  FEASIBILITY_STUDY: ["دراسة جدوى", "جدوى", "مشروع سكني", "feasibility"],
  FEASIBILITY_BUILDER: ["دراسة جدوى", "جدوى", "مشروع صغير", "feasibility", "business plan"],
  INVEST: ["استثمار", "مخاطر", "عائد", "investment", "risk", "return"],
  P6_MONTHLY_UPDATE: ["p6", "primavera", "بريمافيرا", "تأخير", "تقدم"],
  POWER_BI_ONE_PAGE: ["power bi", "باور بي آي", "لوحة"],
  AI_APP_REPAIR: ["إصلاح", "اصلاح", "تطبيق معطل", "خطأ", "lovable", "bolt", "cursor", "fix", "broken app"],
  SUPPORT_AGENT: ["خدمة العملاء", "رد على العملاء", "customer service", "support"],
  SHIFT_PLANNER: ["ورديات", "دوام", "shifts", "rota", "شفٹ"],
  RECRUITMENT_ASSISTANT: ["توظيف", "مرشحين", "recruitment", "hiring", "بھرتی"],
};

export type SearchEntry = { id: string; names: readonly string[]; text: string; words?: readonly string[] };
export type SearchHit = { id: string; score: number };

/** Letters folded so that spelling and keyboard differences meet: Arabic hamza forms and taa marbuta, the Urdu forms of yaa, kaaf and haa, case and marks. */
export function fold(text: string) {
  return text.toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/[ىیئ]/g, "ي").replace(/ة|ۃ/g, "ه").replace(/ؤ/g, "و").replace(/ک/g, "ك").replace(/[ہھ]/g, "ه")
    .replace(/[^0-9A-Za-z\u0600-\u06FF\u0750-\u077F\u00C0-\u024F]+/g, " ").trim();
}
const tokens = (text: string) => fold(text).split(" ").filter(Boolean);
// «الفواتير» meets «فواتير»: the Arabic article and the joined «و»/«ب» are dropped from a word of four letters or more
const bare = (token: string) => (token.length >= 5 ? token.replace(/^(وال|بال|ال)/, "") : token);
const meets = (query: string, word: string) => {
  const q = bare(query), w = bare(word);
  return q === w || (q.length >= 3 && w.startsWith(q)) || (w.length >= 4 && q.startsWith(w));
};

/** The entries that answer a query, best first, without those far behind the best. A phrase among an entry's words counts most, then its names, then its section and its outcome line. */
export function searchStore(query: string, entries: readonly SearchEntry[], categoryOf: (id: string) => readonly StoreCategory[]): SearchHit[] {
  const asked = tokens(query);
  if (!asked.length) return [];
  const folded = fold(query);
  const categoryWords = new Map(STORE_CATEGORIES.map(category => [category.id, category.words.map(fold)]));
  const hits: SearchHit[] = [];
  for (const entry of entries) {
    const own = [...(entry.words ?? []), ...(ITEM_WORDS[entry.id] ?? [])].map(fold);
    const sections = categoryOf(entry.id).flatMap(id => categoryWords.get(id) ?? []);
    const names = entry.names.flatMap(tokens);
    const text = tokens(entry.text);
    let score = 0;
    if (own.some(word => word.includes(" ") && folded.includes(word))) score += 6;
    for (const token of asked) {
      let best = 0;
      if (own.some(word => word.split(" ").some(part => meets(token, part)))) best = 4;
      if (names.some(word => meets(token, word))) best = Math.max(best, 3);
      if (sections.some(word => word.split(" ").some(part => meets(token, part)))) best = Math.max(best, 2);
      if (text.some(word => meets(token, word))) best = Math.max(best, 1);
      score += best;
    }
    if (score > 0) hits.push({ id: entry.id, score });
  }
  hits.sort((a, b) => b.score - a.score);
  // what only shares the section with the answer stays out once something answers the problem itself («راتب» is the budget, not the wedding planner)
  const top = hits[0]?.score ?? 0;
  return hits.filter(hit => hit.score >= top * 0.6);
}
