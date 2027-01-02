// Owner's order 2026-12-26 («DASHIO AI Sales Agent»): the store's sales assistant, version one. It asks what the visitor needs, in chips or in their own words,
// then two short questions, and answers with the one service that fits, its approved price, days and sample, and the order form already filled in.
// It is NOT a language model and never says it is one: the rules below run in the visitor's own browser, with no request to a server and no cost for a
// conversation. Everything it says about an item (state, price, days, scope) is read from the store's own lists (shared/storeServices.ts, storeServicePages.ts,
// storeCatalog.ts), so it cannot quote a price the store does not show, and an item closed for sale is never led to an order.
// A language model can take the place of `understand` later (the same input and the same Understanding out); nothing else here would change.
import { FREE_SAMPLE } from "./freeSample";
import { latinDigits } from "./latinDigits";
import { fold } from "./storeSearch";
import { aiServiceById, serviceById, type ServiceWords } from "./storeServices";

export type Target =
  | { kind: "service"; id: string; page?: ServiceJob } // STORE_SERVICES: priced, ordered today; `page`: one job sold under it, with a page and a scope of its own
  | { kind: "ai"; id: string } // AI_SERVICES on quote or in development
  | { kind: "tool"; id: string } // a tool of the store, in its own state
  | { kind: "need"; id: NeedId } // understood, one question away from a service
  | { kind: "company" }; // the DASHIO and TASLEEM platforms, on a company's quote
/** «Every branch's closing in one report» is ordered as SMALL_AUTOMATION, at its approved price (shared/storeClosingSample.ts holds its scope). */
export type ServiceJob = "BRANCH_CLOSING";
export type NeedId = "video" | "slides" | "docs" | "automation" | "dashboard" | "digital" | "engineering" | "schedule" | "feasibility" | "more";
export type AnswerId = "price" | "pay" | "refund" | "time" | "privacy" | "discount" | "human" | "bot" | "samples" | "revisions" | "files" | "order" | "hello" | "thanks" | "free";
/** `sure`: the words named the item; otherwise they only leaned towards it, and the visitor is asked «do you mean…?» before anything else. */
/** `near`: what the words could mean, nearest first, for the visitor to pick from; the page never answers or picks for them (release test, 2026-12-27). */
export type Understanding = { targets: Target[]; near: Target[]; sure: boolean; answer: AnswerId | null; urgent: boolean };

export const ASSISTANT_PATH = "/assistant";
/** What is open today beside an item that is closed or only a tool: the service that does the same job, or the free tool. The assistant shows it under the item. */
export const INSTEAD: Readonly<Record<string, Target>> = {
  COLLECTIONS: { kind: "service", id: "APPS_SCRIPT_TASK" }, FOLLOW_UP_MANAGER: { kind: "service", id: "APPS_SCRIPT_TASK" }, ZERO_DATA_ENTRY: { kind: "service", id: "DOCS_TO_EXCEL_100" },
  INSTANT_DASHBOARD: { kind: "service", id: "EXCEL_DASHBOARD" }, SHOP_STOCK: { kind: "service", id: "EXCEL_DASHBOARD" }, CV_WRITING: { kind: "tool", id: "CV_STUDIO" },
  PRESENTATIONS: { kind: "ai", id: "MADE_FOR_YOU" },
};
export const sameTarget = (a: Target, b: Target) => a.kind === b.kind && ("id" in a ? a.id : "") === ("id" in b ? b.id : "") && ("page" in a ? a.page : undefined) === ("page" in b ? b.page : undefined);
const service = (id: string): Target => ({ kind: "service", id }), ai = (id: string): Target => ({ kind: "ai", id }), tool = (id: string): Target => ({ kind: "tool", id }), need = (id: NeedId): Target => ({ kind: "need", id });
const CLOSING: Target = { kind: "service", id: "SMALL_AUTOMATION", page: "BRANCH_CLOSING" };

// ── What the words mean ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Each topic: the words that name it (3 points), that belong to it (2) and that only lean towards it (1). A word of two parts is found as it is written.
// `pairs`: two words that name it only together, wherever each stands in the message («لوحة على الاكسل», «a dashboard, in Excel please»); they count as a name of two parts.
type Pair = readonly [readonly string[], readonly string[]];
type Topic = { to: Target; names: readonly string[]; belongs?: readonly string[]; leans?: readonly string[]; pairs?: readonly Pair[] };
const EXCEL = ["اكسل", "اكسيل", "excel", "ایکسل"], APP = ["تطبيق", "ابلكيشن", "app", "application", "ایپ"];
const TOPICS: readonly Topic[] = [
  { to: need("docs"), names: ["خط الايد", "خط اليد", "بخط اليد", "بخط الايد", "مكتوبة باليد", "دفتر", "دفاتر", "handwritten", "يكتبها على الكمبيوتر", "يكتبهولي", "تفريغ", "إلى اكسل", "إلى اكسل", "لاكسل", "على اكسل", "في اكسل", "جدول اكسل", "to excel", "into excel", "to a spreadsheet", "data entry", "إدخال بيانات", "إدخال البيانات", "retype", "ocr"],
    belongs: ["انوائس", "انوائسز", "فاتورة", "فواتير", "فواتيري", "سندات", "سند", "إيصالات", "مستندات", "مستند", "أوراق", "ورق", "pdf", "بي دي اف", "ممسوحة", "سكان", "سكانر", "كشوف", "كشف حساب", "invoice", "invoices", "receipt", "receipts", "documents", "document", "scanned", "scan", "paper", "bank statement", "statements"],
    leans: ["اكسل", "excel", "تحويل", "نقل", "صور", "convert", "extract", "جدول", "type"] },
  { to: need("automation"), names: ["من غير ما حد", "بدون ما أحد", "نفس التقرير", "same report", "نفس الشغل", "أتمتة", "اتمتة", "أؤتمت", "نؤتمت", "اوتوميشن", "تلقائياً", "تلقائي", "اوتوماتيك", "أوتوماتيكي", "اربط", "نربط", "ربط بين", "integrate", "integration", "automate", "automation", "automated", "automatically", "workflow", "موظف رقمي", "digital employee"],
    belongs: ["نقل بيانات", "ينقل البيانات", "تنقل بيانات", "من برنامج لبرنامج", "من نظام لنظام", "copying", "copy paste", "copy and paste", "نسخ ولصق", "بدون تدخل", "يشتغل لحاله", "يعمل وحده", "by itself", "يتكرر", "متكرر", "متكررة", "نكرر", "أكرر", "تذكير", "تذكيرات", "يذكر العملاء", "repetitive", "repeat", "repeated", "reminder", "reminders", "دمج ملفات", "merge files"],
    leans: ["كل يوم", "كل أسبوع", "كل شهر", "يومياً", "أسبوعياً", "شهرياً", "every day", "every week", "every month", "daily", "weekly", "monthly", "يعيد", "نعيد", "طول اليوم", "ساعات", "hours", "يدوي", "يدوياً", "بيدي", "manual", "manually", "by hand", "مطابقة", "نسخ", "copy", "paste", "وقتي", "تقرير", "report"] },
  { to: service("SMALL_AUTOMATION"), names: ["كشف البنك", "مبيعات الكاشير", "card totals", "against the bank", "match the bank", "مطابقة البنك", "مطابقة الكاشير", "مطابقة بنكية", "الكاشير والبنك", "الكاشير مع البنك", "البنك والكاشير", "تسوية بنكية", "bank reconciliation", "reconcile", "reconciliation", "till and bank"], belongs: ["كاشير", "الشبكة", "شبكة مدى"], leans: ["مطابقة", "البنك", "bank"], pairs: [[["اطابق", "نطابق", "يطابق", "مطابقة", "match", "matching"], ["بنك", "البنك", "bank"]]] },
  { to: service("APPS_SCRIPT_TASK"), names: ["شيتس", "قوقل شيتس", "جوجل شيتس", "زر داخل", "google sheet", "apps script", "ابس سكربت", "سكربت", "سكريبت", "google sheets", "جوجل شيت", "قوقل شيت", "جداول جوجل", "script", "macro", "ماكرو"], leans: ["شيت", "sheet", "sheets"] },
  { to: service("APPSHEET_APP"), names: ["appsheet", "اب شيت", "ابشيت"], belongs: ["يسجل من الجوال", "تسجيل ميداني", "فريق الموقع", "field team"], leans: ["من الجوال", "توقيع", "ميداني"], pairs: [[["برنامج", "program"], ["جوال", "الجوال", "موبايل", "الموبايل", "phone", "mobile"]], [APP, ["يسجل", "يسجلون", "نسجل", "اسجل", "record", "records", "log"]]] },
  { to: service("DIGITAL_FORMS"), names: ["نماذج الاستلام", "checklist", "checklists", "paper checklist", "عندنا ورق", "يعبيها", "تعبئة النماذج", "بدل الورق", "instead of paper", "استمارة", "استمارات", "نماذج ورقية", "نموذج ورقي", "google forms", "digital form", "digital forms", "paper forms", "نماذج رقمية"], leans: ["نموذج", "نماذج", "form", "forms"] },
  { to: need("dashboard"), names: ["dashbord", "dashbords", "dashbord", "وضعنا هالشهر", "الأرقام قدامه", "أشوف الأرقام", "رسوم", "رسم بياني", "شارت", "شارتات", "graphs", "graph", "شاشة وحدة", "شاشة واحدة", "صفحة وحدة", "one screen", "one page view", "لوحة", "داشبورد", "داش بورد", "لوحات", "dashboard", "dashboards"], belongs: ["مؤشرات", "مؤشر", "kpi", "kpis", "رسوم بيانية", "charts", "chart", "تحليل المبيعات", "تقرير مبيعات", "تقارير المبيعات", "sales report", "تحليل بيانات", "تحليل البيانات", "احلل", "نحلل", "data analysis"], leans: ["اشوف", "targets", "costs", "الفروع", "الفرع", "مبيعات", "أرقامي", "أرقام", "sales", "تقارير", "figures", "تحليل"] },
  { to: service("EXCEL_DASHBOARD"), names: ["لوحة اكسل", "لوحة في اكسل", "داشبورد اكسل", "excel dashboard", "dashboard in excel"],
    pairs: [[["لوحة", "لوحات", "داشبورد", "داش بورد", "dashboard", "dashboards", "ڈیش بورڈ"], EXCEL], [EXCEL, ["يتابع", "تتابع", "اتابع", "نتابع", "متابعة", "يلخص", "تلخص", "ملخص", "track", "tracks", "tracking", "tracker", "summary"]]] },
  { to: service("POWER_BI_ONE_PAGE"), names: ["power bi", "powerbi", "باور بي", "باور بي اي", "بور بي اي", "pbix"] },
  { to: service("REPORT_TEMPLATE"), names: ["قالب تقرير", "نموذج تقرير", "report template"], belongs: ["قالب"], leans: ["template", "تقرير", "report"] },
  { to: service("DATA_CLEANUP"), names: ["بايظ", "ملخبط", "ملخبطة", "مو مرتبة", "غير مرتبة", "misspelled", "تنظيف", "انظف", "انظفه", "ننظف", "اوحد", "نوحد", "تنظيف بيانات", "أسماء مكررة", "تكرارات", "duplicates", "duplicate", "clean data", "clean up", "cleanup", "cleaning", "clean", "توحيد الأسماء", "توحيد البيانات", "data cleaning"], belongs: ["خمس طرق", "بأكثر من طريقة", "بأكثر من شكل", "كل واحد بشكل", "نفس الصنف", "نفس الاسم", "different spellings", "typed differently", "الشيت", "مكرر", "مكررة", "مكررين", "توحيد", "messy"], leans: ["قائمة عملاء", "crm", "بيانات", "data"] },
  { to: service("TECHNICAL_TRANSLATION"), names: ["ترجمہ", "ترجمة", "ترجم", "ترجموا", "اترجم", "نترجم", "تترجمون", "translate", "translation", "translated"], leans: ["انجليزي", "الإنجليزية", "english"] },
  { to: service("CLAIM_REVIEW"), names: ["payment application", "overclaiming", "overclaim", "مستخلصات المقاول", "مستخلص", "مستخلصات", "payment claim", "payment certificate", "contractor claim", "progress claim", "valuation"], leans: ["مقاول", "contractor", "كميات"] },
  { to: service("PROJECT_CASHFLOW"), names: ["تدفق نقدي", "التدفق النقدي", "تدفقات نقدية", "cash flow", "cashflow"], leans: ["سيولة"] },
  { to: service("RISK_REGISTER"), names: ["سجل مخاطر", "سجل المخاطر", "إدارة المخاطر", "risk register", "risk management", "project risks"], leans: ["مخاطر", "risk", "risks"] },
  { to: need("schedule"), names: ["خطة زمنية", "خطة بالمراحل", "جدول تنفيذ", "مراحل البناء", "p6", "بريمافيرا", "primavera", "جدول زمني", "الجدول الزمني", "برنامج زمني", "project schedule", "construction schedule", "baseline", "xer", "gantt"], leans: ["مشروع", "project", "schedule", "تأخير", "delay"], belongs: ["العظم", "العضم", "التشطيب", "مقاولين", "handover date", "construction"] },
  { to: service("P6_MONTHLY_UPDATE"), names: ["تحليل التأخير", "أسباب التأخير", "تحليل تأخير", "delay analysis", "delay report"], belongs: ["تأخر المشروع", "المشروع متأخر", "project is late"], leans: ["تأخير", "delay"] },
  { to: service("SCHEDULE_CHECK"), names: ["مراجعة الجدول الزمني", "فحص الجدول الزمني", "مراجعة جدول زمني", "check my schedule", "schedule check", "schedule review", "schedule quality"], belongs: ["الاستشاري رفض", "رفض الجدول", "consultant rejected"] },
  { to: service("TENDER_PROGRAMME"), names: ["مناقصة", "مناقصات", "منهجية", "عطاء", "tender", "method statement", "bid document"] },
  { to: service("EARNED_VALUE"), names: ["القيمة المكتسبة", "قيمة مكتسبة", "earned value", "evm", "spi", "cpi"] },
  { to: need("feasibility"), names: ["راس المال", "رأس المال", "يرجع راس", "قبل ما أفتح", "خايف اخسر", "break even", "payback", "feasability", "feasibilty", "جدوي", "ينجح المشروع", "جدوى", "دراسة جدوى", "feasibility", "business plan", "خطة عمل"], leans: ["استثمار", "أرض", "land", "investment"], belongs: ["ودي افتح", "أفتح مشروع", "ابي افتح", "open a cafe", "open a shop"] },
  { to: ai("AI_SITE_TEST"), names: ["يجربه", "يطلع لنا الاخطاء", "نطلق الموقع", "every page", "what's wrong", "launching our", "launching my", "كأنه زبون", "كأنه عميل", "يجرب الموقع", "تجربة الموقع", "جربوا موقعي", "like a customer", "as a customer", "before launch", "قبل الإطلاق", "قبل ما نطلقه", "اختبار موقع", "اختبر موقع", "تختبرون موقع", "فحص موقع", "فحص متجر", "افحص متجر", "افحصوا موقع", "test my website", "test my site", "website test", "test my app", "test my store", "website testing", "qa testing", "اختبار تطبيق"], leans: ["موقعي", "متجري", "website", "اختبار", "test"] },
  { to: ai("AI_APP_REPAIR"), names: ["ما تفتح", "المبرمج اختفى", "white page", "blank page", "صفحة بيضاء", "can u fix", "please fix", "ايرور", "يعطي خطأ", "يطلع خطأ", "يعلق", "يهنق", "كراش", "error", "errors", "crash", "crashes", "crashing", "not working", "stopped working", "ما يفتح", "مش شغال", "ما يشتغل", "مو شغال", "إصلاح تطبيق", "اصلاح تطبيق", "تصليح تطبيق", "lovable", "bolt", "replit", "cursor", "fix my app", "app repair", "broken app", "التطبيق ما يشتغل", "التطبيق لا يعمل", "إصلاح موقع", "fix my website"], belongs: ["bug", "bugs"], leans: ["خربان", "معطل", "تطبيقي", "إصلاح", "اصلاح", "fix", "app", "تطبيق"] },
  { to: ai("SHOP_SITE"), names: ["تبنون موقع", "تبنون لي موقع", "تسوون موقع", "تسوون لي موقع", "تصممون موقع", "موقع لمحلي", "موقع لمتجري", "ما عندي موقع", "موقع لشركتي", "موقع للمحل", "موقع لمطعمي", "إنشاء موقع", "تصميم موقع", "بناء موقع", "عمل موقع", "أبي موقع", "أريد موقع", "ابغى موقع", "build a website", "build me a website", "create a website", "make a website", "need a website", "website design", "موقع لمطعم", "موقع لعيادة", "منيو إلكتروني", "صفحة هبوط", "landing page", "restaurant website"] },
  { to: ai("AI_APPS"), names: ["تبنونه", "فكرة تطبيق", "تبنون تطبيق", "app for my", "booking app", "a simple app", "لينك نحجز منه", "تطوير تطبيق", "بناء تطبيق", "إنشاء تطبيق", "إنشاء تطبيق", "برمجة تطبيق", "أبغى تطبيق", "ابغى تطبيق", "أريد تطبيق", "build an app", "build me an app", "create an app", "need an app", "متجر الكتروني", "web app"], leans: ["موقع", "تطبيق", "website", "app"] },
  { to: ai("AI_ADS"), names: ["مقاطع", "مقطع ترويجي", "ترويجية", "ترويجي", "promo video", "promo videos", "promotional", "clips", "clip", "ينزل لي محتوى", "منشورات", "بوستات", "posts", "يتفاعل", "متابعين", "followers", "فيديو", "فيديوهات", "إعلان", "اعلان", "إعلانات", "اعلانات", "ريلز", "مونتاج", "video", "videos", "reel", "reels", "advert", "ads", "ad video", "محتوى تيك توك", "محتوى انستقرام", "سوشيال ميديا", "إدارة حسابات", "social media", "content creation"], leans: ["promo", "محتوى", "تسويق", "marketing", "تيك توك", "انستقرام", "content"] },
  { to: ai("MONTHLY_CONTENT"), names: ["باقة شهرية", "باقات شهرية", "محتوى شهري", "محتوى شهر", "سوشيال ميديا", "كل أسبوع فيديو", "monthly content", "monthly package", "social media"] },
  { to: ai("MONTH_PLAN"), names: ["خطة محتوى", "خطة شهر", "خطة تيك توك", "خطة نشر", "جدول نشر", "أفكار محتوى", "افكار محتوى", "أفكار فيديوهات", "افكار فيديوهات", "وش أصور", "ايش أصور", "ماذا أنشر", "وش انزل", "content plan", "content calendar", "tiktok plan", "post ideas", "what to post"] },
  { to: ai("MARKETING_STAFF"), names: ["مغناطيس", "magnet", "موظف تسويق", "وكيل تسويق", "مسوق", "مسوّق", "متابعة المنافسين", "متابعة منافسين", "منشورات جاهزة", "marketing employee", "marketing agent", "marketing worker", "follow competitors"] },
  { to: ai("SINNARA"), names: ["صنّارة", "صنارة", "sinnara", "عمل حر", "العمل الحر", "فريلانس", "فريلانسر", "موقع مستقل", "عروض مستقل", "طلبات مستقل", "freelance", "freelancer", "freelancing", "mostaql"] },
  { to: ai("INVITATIONS"), names: ["دعوة", "دعوات", "بروشور", "بروشورات", "بروشر", "brochure", "بطاقة دعوة", "بطاقات دعوة", "كرت دعوة", "كروت دعوة", "دعوة زواج", "دعوة زفاف", "دعوة تخرج", "دعوة الكترونية", "دعوة إلكترونية", "دعوة فيديو", "invitation", "invitations", "invite card", "wedding invitation"] },
  { to: ai("MOTION_VIDEO"), names: ["موشن", "موشن جرافيك", "فيديو موشن", "فيديو شرح", "فيديو تعريفي", "فيديو مدرسة", "فيديو للمدرسة", "فيديو جامعة", "فيديو للجامعة", "فيديو تخرج", "فيديو مناسبة", "فيديو حسب الطلب", "motion video", "motion graphics", "explainer video", "animated video", "school video", "graduation video"] },
  { to: ai("MADE_FOR_YOU"), names: ["عرض صغير", "عرض قصير", "أطلب شي خاص", "short deck", "small deck"],
    pairs: [[["بوربوينت", "باوربوينت", "عرض", "شرائح", "برزنتيشن", "powerpoint", "presentation", "slides"], ["جامعة", "الجامعة", "للجامعة", "مدرسة", "المدرسة", "للمدرسة", "واجب", "تخرج", "university", "college", "school"]]] },
  { to: ai("MENU_DESIGN"), names: ["تصميم منيو", "تصميم المنيو", "منيو للطباعة", "منيو كافيه", "منيو لمطعمي", "قائمة طعام", "menu design", "design a menu", "menu card"] },
  { to: ai("PRESENTATIONS"), names: ["بوربوينت", "باوربوينت", "بور بوينت", "باور بوينت", "عرض تقديمي", "عروض تقديمية", "powerpoint", "presentation", "slides", "pitch deck", "deck", "بروفايل شركة", "ملف تعريفي", "بروفايل", "company profile", "برزنتيشن", "شرائح"], leans: ["عرض"] },
  { to: ai("PRODUCT_PICTURES"), names: ["صور للشمع", "صور لمنتجي", "صور لبضاعتي", "صور تنفع", "التصوير", "صور المنتج", "photo of my product", "photos of my products", "background removal", "صور منتجات", "صور المنتجات", "صور منتجاتي", "صور منتجي", "تصوير منتجات", "تصوير المنتجات", "product photos", "product photo", "product pictures", "product images", "product photography"], leans: ["تصوير", "صور", "photos", "منتجات", "خلفية"] },
  { to: ai("CV_WRITING"), names: ["وظايف", "وظائف", "بقدم على", "أقدم على وظيفة", "خبراتي", "applying for jobs", "job applications", "سيرة ذاتية", "السيرة الذاتية", "سيرتي", "سي في", "سيفي", "السيفي", "cv", "resume"], leans: ["وظيفة", "job"] },
  { to: ai("AI_SUPPORT"), names: ["شات ذكي", "شات على موقعنا", "يرد على استفسارات", "استفسارات العملاء", "live chat", "يجاوبهم", "يجاوب الزباين", "يجاوب العملاء", "يرد على الزباين", "يرد على العملاء", "نفس الأسئلة", "same questions", "answers my customers", "answer customers", "reply to customers", "روبوت", "شات بوت", "شات بوتات", "بوت", "chatbot", "chat bot", "الرد على العملاء", "رد على العملاء", "رد آلي", "رد تلقائي", "customer service bot", "auto reply", "خدمة العملاء", "customer support"], leans: ["واتساب", "whatsapp"] },
  { to: ai("AI_REPLIES"), names: ["وكيل ذكاء", "وكيل ذكاء اصطناعي", "ايجنت", "ai agent", "يكتب ردودي", "يكتب الردود", "writes my replies"] },
  { to: ai("AI_VISIBILITY"), names: ["geo", "اظهر في chatgpt", "أظهر في إجابات", "يظهر في chatgpt", "يظهر في إجابات", "نظهر في chatgpt", "نظهر في إجابات", "إجابات chatgpt", "show up in chatgpt", "الظهور في chatgpt", "الظهور في إجابات", "appear in chatgpt", "ai search", "إجابات الذكاء"], leans: ["chatgpt", "seo"] },
  { to: CLOSING, names: ["إغلاق الفروع", "كل فرع يرسل", "ملفات الفروع", "تقرير الفروع", "موحد للفروع", "كل الفروع في", "every branch", "تقفيل الفروع", "تقفيلة الفروع", "إغلاق الفرع", "branch closing", "branches closing", "close of day"], belongs: ["فروعي", "الفروع", "branches"], leans: ["تقفيل", "إغلاق"] },
  // the store's own tools: the visitor does it alone, free where the tool is open
  { to: tool("MENU_PROFIT"), names: ["أصناف نبيعها بخسارة", "تكلفة الوجبة", "المنيو", "منيو", "ربح الطبق", "تكلفة الطبق", "تكلفة الأطباق", "dish cost", "food cost", "menu profit", "menu pricing"], belongs: ["المطعم", "مطعم", "خسارة", "وجبة", "burger", "menu", "طبق", "أطباق", "وصفات", "dish", "dishes", "recipe"], leans: ["مطعم", "مقهى", "كافيه", "restaurant", "cafe"] },
  { to: tool("PROFIT_LENS"), names: ["المرتجعات", "رسوم المنصة", "platform fees", "after fees", "ربح المتجر", "صافي الربح", "الربح الحقيقي", "net profit", "true profit", "كم أربح", "كم اربح", "هل أنا رابح"], belongs: ["اونلاين", "أونلاين", "online store", "online shop", "الشحن", "shipping", "returns", "سلة", "زد", "عمولة", "عمولات", "salla", "zid", "commission"], leans: ["ربح", "أربح", "profit", "شحن", "متجري"] },
  { to: tool("COLLECTIONS"), names: ["لي فلوس عند", "اطالبهم", "days late", "late on their invoices", "chasing", "ما سددوا", "لم يسددوا", "يسددون", "السداد", "ما سدد", "عليهم فلوس", "لي عندهم", "حقي منهم", "احصل حقي", "بحصل", "owe me", "owes me", "haven't paid", "have not paid", "not paying", "chase", "تحصيل", "التحصيل", "ديون", "متأخرات", "مستحقات", "عملاء ما دفعوا", "فواتير متأخرة", "الفواتير المتأخرة", "overdue", "unpaid invoices", "collect payments", "debt collection", "late payments"], belongs: ["ما دفعوا", "لم يدفعوا", "ما يدفعون", "متأخرين"], leans: ["آجل", "unpaid"] },
  { to: tool("LIFE_BUDGET"), names: ["ميزانية البيت", "ميزانيتي", "ميزانية شخصية", "الراتب ما يكفي", "personal budget", "household budget", "family budget", "ميزانية الأسرة"], belongs: ["راتبي", "الراتب", "مصاريفي", "مصروفي", "salary"], leans: ["ميزانية", "مصاريف", "budget", "ادخار"] },
  { to: tool("EXAM_BUILDER"), names: ["اختبار للطلاب", "اختبارات الطلاب", "أسئلة اختبار", "نماذج اختبار", "امتحان", "exam", "exams", "quiz"], belongs: ["طلابي", "الطلاب", "معلم", "معلمة", "students", "teacher"], leans: ["اختبار", "أسئلة", "درس"] },
  { to: tool("SHIFT_PLANNER"), names: ["يداوم", "مين اجازته", "إجازات الموظفين", "توزيع الدوام", "توزيع عادل", "days off", "ورديات", "الورديات", "جدول الدوام", "شفتات", "جدول الموظفين", "shifts", "shift schedule", "rota", "roster", "staff schedule"], leans: ["دوام", "موظفين", "staff"] },
  { to: tool("BOOKING_AGENT"), names: ["حجوزات", "الحجوزات", "حجز مواعيد", "تنظيم المواعيد", "booking", "bookings", "appointments", "appointment"], belongs: ["مواعيد", "صالون", "salon"], leans: ["عيادة", "clinic", "حجز"] },
  { to: tool("SMART_COMPARE"), names: ["مقارنة عروض", "مقارنة أسعار", "عروض الموردين", "عروض موردين", "compare quotes", "compare suppliers", "supplier quotes"], leans: ["مقارنة", "موردين", "compare", "suppliers"], pairs: [[["اقارن", "نقارن", "مقارنة", "compare"], ["موردين", "مورد", "عروض", "suppliers", "quotes"]]] },
  { to: tool("SHOP_STOCK"), names: ["خالص من", "خلص الصنف", "ran out", "المخزن", "راكد", "راكدة", "ناقص على الرف", "يخلص على", "out of stock", "dead stock", "المخزون", "مخزون", "بضاعة راكدة", "جرد", "inventory", "stock", "اسٹاک"], leans: ["بضاعة"], belongs: ["بقالة", "الرف", "shelf", "warehouse"] },
  { to: tool("QUOTE_BUILDER"), names: ["عمل عرض سعر", "أعمل عرض سعر", "عروض أسعار لعملائي", "quotation maker", "make quotations", "make quotes", "create quotes"], leans: ["quotation"] },
  { to: tool("FOLLOW_UP_MANAGER"), names: ["متابعة العملاء", "أتابع العملاء", "متابعة عملائي", "follow up with customers", "follow-up", "lead tracking", "follow up customers"], leans: ["متابعة"] },
  { to: tool("RECRUITMENT_ASSISTANT"), names: ["فرز المتقدمين", "ترتيب المتقدمين", "فرز السير", "screen applicants", "rank applicants", "shortlist"], belongs: ["متقدمين", "applicants", "توظيف", "hiring"] },
  { to: tool("ZERO_DATA_ENTRY"), names: ["فاتورة إلكترونية", "الفواتير الإلكترونية", "فواتير زاتكا", "zatca", "زاتكا", "xml", "e-invoice", "e-invoices", "einvoice", "فحص الفواتير", "تدقيق الفواتير", "check invoices", "check my invoices"], leans: ["ضريبة", "vat", "هيئة الزكاة"] },
  { to: { kind: "company" }, names: ["نظام واحد", "للمقاولات", "نظام للمقاولات", "one system", "نظام إدارة مشاريع", "نظام إدارة مشاريع", "إدارة المشاريع", "إدارة المشاريع", "نظام للشركة", "منصة تسليم", "tasleem", "project management system", "project management software", "construction software", "طلبات الفحص", "عدم المطابقة", "wir", "ncr", "نظام مقاولات"], belongs: ["submittals", "inspections", "site inspections", "contracting company", "شركة مقاولات", "manage projects", "all projects", "كل المشاريع", "مشاريعنا"], leans: ["منصة", "platform", "software", "نظام", "system", "مقاولات", "شركتنا"] },
];

const ANSWERS: readonly { id: AnswerId; words: readonly string[]; pairs?: readonly Pair[]; alone?: readonly string[] }[] = [
  // `alone`: words that ask it only when the message names nothing to do («رقم الحساب» can also be a column of someone's sheet)
  { id: "refund", words: ["استرداد", "استرجاع", "ارجع فلوسي", "أسترد", "استرد", "refund", "money back", "cancel", "ألغي", "إلغاء", "إلغاء"], pairs: [[["ترجعون", "ترجع", "ترجعوا", "رجعوا", "يرجع"], ["فلوس", "فلوسي", "مبلغ", "المبلغ"]]], alone: ["ترجعون"] },
  { id: "discount", words: ["سعر أحسن", "سعر افضل", "better price", "best price", "أكثر من خدمة", "اكتر من خدمة", "خصم", "تخفيض", "كوبون", "كود خصم", "أرخص", "ارخص", "غالي", "discount", "coupon", "cheaper", "promo code", "promotion code", "too expensive", "نزل السعر"] },
  { id: "pay", words: ["ادفع", "أدفع", "الدفع", "طريقة الدفع", "تحويل بنكي", "مدى", "فيزا", "ابل باي", "تقسيط", "تابي", "تمارا", "pay", "payment", "bank transfer", "visa", "apple pay", "installments"],
    pairs: [[["ارسل", "ارسلوا", "ارسلي", "عطني", "عطوني", "اعطني", "اعطوني", "ابي", "ابغى", "send", "give", "بھیجیں"], ["ايبان", "iban", "حسابكم", "رقم حسابكم", "your account", "bank details", "آئی بان"]], [["احول", "نحول", "احولكم", "ارسل لكم", "transfer", "wire"], ["فلوس", "مبلغ", "عربون", "دفعة", "ايبان", "حسابكم", "money", "deposit", "iban", "رقم"]]],
    alone: ["ايبان", "iban", "رقم الحساب", "رقم حساب", "حساب بنكي", "الحساب البنكي", "bank account", "account number", "bank details", "عربون", "دفعة مقدمة", "احول لكم", "احول لك", "وين احول", "كيف احول", "deposit", "advance payment", "upfront"] },
  { id: "free", words: ["مجاناً", "مجاني", "مجانية", "ببلاش", "بلاش", "for free", "free sample", "free invoices", "5 free", "مفت"] },
  { id: "human", words: ["رقم حد", "بدل الشات", "رقم أتواصل", "أتواصل معه", "اتواصل معاه", "موظف حقيقي", "أكلم شخص", "اكلم شخص", "أكلم موظف", "اكلم موظف", "أحد يكلمني", "احد يكلمني", "اتصلوا", "كلموني", "تواصلوا معي", "رقمكم", "human", "real person", "talk to someone", "speak to someone", "call me", "phone number", "contact you"] },
  { id: "bot", words: ["مع ذكاء", "أتحدث مع ذكاء", "حدا حقيقي", "شخص حقيقي", "رد آلي ولا", "إنسان ولا", "انسان ولا", "بشر", "human or", "bot or", "انت روبوت", "أنت روبوت", "هل انت بوت", "انت بوت", "انت انسان", "أنت إنسان", "انت ذكاء", "are you a bot", "are you human", "are you ai", "are you a robot", "are you real"] },
  { id: "privacy", words: ["تحذفوها", "بيانات عملائي", "مين يشوفها", "من يراها", "من يطلع", "تشاركون", "معلوماتي", "information safe", "share it", "safe with you", "who sees", "تسريب", "خصوصية", "سرية", "سري", "بياناتي", "أمان", "آمنة", "تحذفون", "privacy", "confidential", "secure", "nda", "my data", "is it safe"] },
  { id: "revisions", words: ["تعديلات", "تعديل", "تعديلين", "ما عجبني", "revision", "revisions", "changes", "not happy"] },
  { id: "samples", words: ["نماذج أعمال", "نموذج من أعمالكم", "أمثلة", "مثال", "أعمال سابقة", "عينة من شغلكم", "عينات", "sample", "samples", "example", "examples", "portfolio"], pairs: [[["اشوف", "نشوف", "شفت", "see"], ["نموذج", "نماذج", "شغلكم", "اعمالكم", "your work"]]] },
  { id: "files", words: ["كيف أرسل", "كيف ارسل", "ارسل الملف", "أرفع الملف", "ارفع الملف", "وين ارسل", "send the files", "send my files", "send you the file", "upload", "how do i send"], pairs: [[["احول", "ارسل", "نرسل", "ارفع", "send"], ["ملف", "ملفات", "ملفاتي", "file", "files"]]] },
  { id: "order", words: ["وين طلبي", "أين طلبي", "طلبي السابق", "حالة الطلب", "where is my order", "my order", "order status"] },
  { id: "time", words: ["استلم امتى", "استلم متى", "امتى استلم", "متى يخلص", "متى تخلصون", "when will", "how fast", "how soon", "كم يوم", "كم ياخذ", "كم يأخذ", "كم المدة", "المدة", "متى تسلمون", "متى يجهز", "متى استلم", "how long", "how many days", "delivery time", "turnaround"], pairs: [[["متى", "امتى", "when"], ["توصل", "توصلني", "يوصل", "يوصلني", "تخلص", "يخلص", "تجهز", "يجهز", "تسلموني", "ready", "receive"]]] },
  { id: "price", words: ["كم السعر", "بكم", "كم سعر", "السعر", "الأسعار", "اسعاركم", "كم يكلف", "التكلفة", "how much", "price", "prices", "cost", "pricing"] },
  { id: "thanks", words: ["شكرا", "شكراً", "مشكور", "يعطيك العافية", "تسلم", "thanks", "thank you"] },
  { id: "hello", words: ["ازيكم", "ازيك", "كيفكم", "كيف الحال", "شلونكم", "السلام", "هاي", "السلام عليكم", "سلام", "مرحبا", "هلا", "أهلا", "صباح الخير", "مساء الخير", "hi", "hello", "hey", "good morning"] },
];
const URGENT = ["مستعجل", "مستعجلة", "عاجل", "عاجلة", "ضروري", "اليوم", "بكرة", "بكره", "غداً", "غدا", "باسرع وقت", "بأسرع وقت", "urgent", "asap", "today", "tomorrow", "rush", "quickly"];

// «وللفواتير» meets «فواتير»: a joined «و» or «ف», then «ال», «لل», «ب», «ل», «ك» are taken off a word that stays three letters or longer
const bared = (token: string) => {
  const forms = [token];
  for (const start of [token, token.replace(/^[وف](?=[\u0600-\u06FF]{3})/, "")]) {
    forms.push(start, start.replace(/^(?:بال|كال|لل|ال)(?=[\u0600-\u06FF]{3})/, ""), start.replace(/^[بلك](?=[\u0600-\u06FF]{3})/, ""));
  }
  return Array.from(new Set(forms));
};
const ENDING = /^(?:ه|ها|هم|ي|نا|كم|ات|ين|ا|s|es)$/;
const meets = (forms: readonly string[], word: string) => forms.some(form => form === word || (form.startsWith(word) && ENDING.test(form.slice(word.length)) && word.length >= 3));
type Heard = { tokens: readonly (readonly string[])[] };
const hear = (text: string): Heard => { const plain = fold(text.replace(/[\u060C\u061B\u061F]/g, " ")); return { tokens: plain.split(" ").filter(Boolean).map(bared) }; };
const has = (heard: Heard, word: string) => {
  const parts = word.split(" ");
  if (parts.length === 1) return heard.tokens.some(forms => meets(forms, word));
  return heard.tokens.some((_, at) => at + parts.length <= heard.tokens.length && parts.every((part, index) => meets(heard.tokens[at + index], bareArticle(part)) || meets(heard.tokens[at + index], part)));
};
const bareArticle = (word: string) => word.replace(/^ال(?=[\u0600-\u06FF]{3})/, "");
const folded = (words: readonly string[] = []) => Array.from(new Set(words.map(fold))).filter(Boolean);
const PARENTS: readonly (readonly [string, NeedId])[] = [["SMALL_AUTOMATION", "automation"], ["APPS_SCRIPT_TASK", "automation"], ["DIGITAL_FORMS", "docs"], ["DIGITAL_FORMS", "automation"], ["POWER_BI_ONE_PAGE", "dashboard"], ["EXCEL_DASHBOARD", "dashboard"], ["SCHEDULE_CHECK", "schedule"], ["P6_MONTHLY_UPDATE", "schedule"]];
const paired = (pairs: readonly Pair[] = []) => pairs.map(pair => pair.map(folded));
const together = (heard: Heard, pairs: readonly (readonly string[][])[]) => pairs.some(pair => pair.every(words => words.some(word => has(heard, word))));
const PAPERS = folded(TOPICS.find(topic => topic.to.kind === "need" && topic.to.id === "docs")?.belongs), READY_APP = folded(APP);
const NAMED_BUILDS = ["POWER_BI_ONE_PAGE", "EXCEL_DASHBOARD", "APPSHEET_APP"];
const READY = TOPICS.map(topic => ({ to: topic.to, words: [[3, folded(topic.names)], [2, folded(topic.belongs)], [1, folded(topic.leans)]] as const, pairs: paired(topic.pairs) }));
const READY_ANSWERS = ANSWERS.map(answer => ({ id: answer.id, words: folded(answer.words), pairs: paired(answer.pairs), alone: folded(answer.alone) }));
const READY_URGENT = folded(URGENT);

/** What the visitor's own words ask for: the item (or the few it could be, best first), a question we answer from the store's policies, and whether they are in a hurry.
 *  Words that name nothing we know give no target: the visitor is asked again and never sent to a guess. */
export function understand(text: string): Understanding {
  const heard = hear(text.slice(0, 500));
  const all = READY.map(({ to, words, pairs }) => {
    let score = together(heard, pairs) ? 4 : 0;
    for (const [points, list] of words) for (const word of list) if (has(heard, word)) score += points + (word.includes(" ") ? 1 : 0);
    return { to, score };
  }).filter(hit => hit.score > 0).sort((a, b) => b.score - a.score);
  const scored = all.filter(hit => hit.score >= 2);
  // a service the words name exactly stands before the need it belongs to («match the till and the bank» is one service, not «automation» in general)
  for (const [exact, wide] of PARENTS) { const child = scored.find(hit => sameTarget(hit.to, service(exact))), parent = scored.findIndex(hit => sameTarget(hit.to, need(wide))); if (child && child.score >= 3 && parent >= 0) scored.splice(parent, 1); }
  // «a Power BI dashboard for my stock»: the thing to build is named, and the stock is only what it shows, so a tool of the store is not what they asked for
  if (scored.some(hit => hit.score >= 3 && NAMED_BUILDS.some(id => sameTarget(hit.to, service(id))))) for (let at = scored.length - 1; at >= 0; at--) if (scored[at].to.kind === "tool") scored.splice(at, 1);
  // «a board in Excel» with no paper in the message is a board, not papers to type into Excel; and one in Power BI fed from an Excel file is not an Excel board
  const drop = (gone: Target) => { const at = scored.findIndex(hit => sameTarget(hit.to, gone)); if (at >= 0) scored.splice(at, 1); };
  if (scored.some(hit => sameTarget(hit.to, service("EXCEL_DASHBOARD")))) {
    if (scored.some(hit => sameTarget(hit.to, service("POWER_BI_ONE_PAGE")))) drop(service("EXCEL_DASHBOARD"));
    else if (!PAPERS.some(word => has(heard, word))) drop(need("docs"));
  }
  // «an app for my stock»: the app comes first, and the store's tool second
  if (scored[0]?.to.kind === "tool" && READY_APP.some(word => has(heard, word))) { drop(ai("AI_APPS")); scored.unshift({ to: ai("AI_APPS"), score: scored[0].score }); }
  const best = Math.max(0, ...scored.map(hit => hit.score));
  const targets = scored.filter(hit => hit.score >= Math.max(2, best - 1)).slice(0, 3).map(hit => hit.to);
  const asked = READY_ANSWERS.find(({ words, pairs }) => words.some(word => has(heard, word)) || together(heard, pairs)) ?? (targets.length ? undefined : READY_ANSWERS.find(({ alone }) => alone.some(word => has(heard, word))));
  const answer = asked?.id ?? null;
  // the words of a question about us («is this a real person or an automatic reply?») are not an order for a bot
  // a service of ours before a tool the visitor would run alone, at the same strength of match
  const near = [...targets, ...all.map(hit => hit.to).sort((a, b) => Number(a.kind === "tool") - Number(b.kind === "tool"))].filter((to, at, list) => list.findIndex(one => sameTarget(one, to)) === at).slice(0, 4);
  return { targets: answer === "bot" ? [] : targets, near: answer === "bot" ? [] : near, sure: answer !== "bot" && targets.length === 1 && best >= 3, answer, urgent: READY_URGENT.some(word => has(heard, word)) };
}

// ── The questions ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** An answer to tap. `to`: where it leads; `facts`: the counts it gives, which decide the size and whether a written price holds (LIMITS). */
/** What a written price depends on. Every one is a count; a yes or no is 1 or 0. */
export type Measure = "pages" | "rows" | "columns" | "layouts" | "handwritten" | "recurring" | "activities" | "loaded" | "extension" | "views" | "files" | "systems" | "forms" | "jobs" | "stamped" | "pictures";
export type Facts = Partial<Record<Measure, number>>;
export type Choice = { id: string; say: ServiceWords; to?: Target; facts?: Facts };
export type Question = { id: string; ask: ServiceWords; choices: readonly Choice[] };
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });
const named = (id: string): Choice => ({ id, say: (serviceById(id) ?? aiServiceById(id))!.name, to: serviceById(id) ? service(id) : ai(id) });

export const FIRST: Question = {
  id: "need", ask: w("ماذا تريد أن ننجز لك؟", "What do you want done?", "آپ کیا کروانا چاہتے ہیں؟"),
  // the owner's order of 2026-12-31: what people ask for on TikTok and Instagram stands first (a video, slides, a CV), and papers into Excel after it
  choices: [
    { id: "video", say: w("فيديو أو إعلان", "A video or an ad", "ویڈیو یا اشتہار"), to: need("video") },
    { id: "slides", say: w("عرض PowerPoint", "PowerPoint slides", "PowerPoint پریزنٹیشن"), to: need("slides") },
    { id: "cv", say: w("سيرة ذاتية", "A CV", "سی وی"), to: ai("CV_WRITING") },
    { id: "digital", say: w("موقع أو تطبيق", "A website or an app", "ویب سائٹ یا ایپ"), to: need("digital") },
    { id: "automation", say: w("عمل يتكرر، أريده يعمل وحده", "Repeated work that should run itself", "دہرایا جانے والا کام خود چلے"), to: need("automation") },
    { id: "dashboard", say: w("لوحة لأرقامي", "A dashboard for my figures", "میرے اعداد کا ڈیش بورڈ"), to: need("dashboard") },
    { id: "docs", say: w("فواتير أو مستندات إلى Excel", "Invoices or documents into Excel", "انوائس یا دستاویزات Excel میں"), to: need("docs") },
    { id: "engineering", say: w("مشروع إنشائي أو عقاري", "A construction or real-estate project", "تعمیراتی یا رئیل اسٹیٹ منصوبہ"), to: need("engineering") },
    { id: "more", say: w("شيء آخر", "Something else", "کچھ اور"), to: need("more") },
  ],
};
export const NEEDS: Readonly<Record<NeedId, Question>> = {
  video: { id: "video-what", ask: w("أي فيديو تريد؟", "Which video do you want?", "آپ کو کون سی ویڈیو چاہیے؟"), choices: [
    named("AI_ADS"), named("MOTION_VIDEO"), named("MONTHLY_CONTENT"), named("MONTH_PLAN"),
  ] },
  slides: { id: "slides-size", ask: w("كم شريحة تحتاج تقريباً؟", "About how many slides do you need?", "تقریباً کتنی سلائیڈز چاہییں؟"), choices: [
    { id: "slides-7", say: w("من 5 إلى 7 شرائح", "5 to 7 slides", "5 سے 7 سلائیڈز"), to: ai("MADE_FOR_YOU") },
    { id: "slides-15", say: w("أكثر، حتى 15 شريحة من ملفاتي", "More, up to 15 slides from my files", "زیادہ، میری فائلوں سے 15 سلائیڈز تک"), to: ai("PRESENTATIONS") },
  ] },
  docs: { id: "docs-pages", ask: w("كم صفحة عندك تقريباً؟ كل فاتورة صفحة على الأقل.", "About how many pages do you have? Every invoice is at least one page.", "تقریباً کتنے صفحات ہیں؟ ہر انوائس کم از کم ایک صفحہ ہے۔"), choices: [
    { id: "12", say: w("حتى 12 صفحة", "Up to 12 pages", "12 صفحات تک"), facts: { pages: 12 } },
    { id: "over-12", say: w("أكثر من 12 صفحة", "More than 12 pages", "12 صفحات سے زیادہ"), facts: { pages: 13 } },
    { id: "pages-unsure", say: w("لا أعرف", "I don't know", "معلوم نہیں"), facts: { pages: Infinity } },
  ] },
  automation: { id: "automation-what", ask: w("أي هذه أقرب إلى عملك؟", "Which of these is closest to your work?", "ان میں سے کون سا آپ کے کام کے قریب ہے؟"), choices: [
    { id: "flow", say: w("عمل كامل: فواتير أو طلبات أو مطابقة شهرية", "A whole job: invoices, requests or a monthly match", "پورا کام: انوائس، درخواستیں یا ماہانہ ملاپ"), to: service("SMALL_AUTOMATION") },
    { id: "branches", say: w("أرقام فروعي كل ليلة في تقرير واحد", "My branches' figures in one report each night", "ہر رات میری شاخوں کے اعداد ایک رپورٹ میں"), to: CLOSING },
    { id: "task", say: w("مهمة واحدة في Google Sheets، مثل إرسال تقرير", "One task in Google Sheets, such as sending a report", "Google Sheets میں ایک کام، جیسے رپورٹ بھیجنا"), to: service("APPS_SCRIPT_TASK") },
    { id: "forms", say: w("استمارات ورقية تصير رقمية", "Paper forms made digital", "کاغذی فارم ڈیجیٹل بنیں"), to: service("DIGITAL_FORMS") },
    { id: "field", say: w("تطبيق جوال يسجل منه فريقي", "A phone app my team records with", "موبائل ایپ جس سے میری ٹیم اندراج کرے"), to: service("APPSHEET_APP") },
  ] },
  dashboard: { id: "dashboard-where", ask: w("أين تريد أن ترى اللوحة؟", "Where do you want to see it?", "آپ ڈیش بورڈ کہاں دیکھنا چاہتے ہیں؟"), choices: [
    { id: "excel", say: w("في Excel", "In Excel", "Excel میں"), to: service("EXCEL_DASHBOARD") },
    { id: "bi", say: w("في Power BI", "In Power BI", "Power BI میں"), to: service("POWER_BI_ONE_PAGE") },
    { id: "report", say: w("قالب تقرير أملؤه كل أسبوع أو شهر", "A report template I fill each week or month", "رپورٹ کا سانچہ جو میں ہر ہفتے یا مہینے بھروں"), to: service("REPORT_TEMPLATE") },
    { id: "you-pick", say: w("لا يهم، اختاروا أنتم", "No preference, you choose", "کوئی فرق نہیں، آپ چنیں"), to: service("EXCEL_DASHBOARD") },
  ] },
  digital: { id: "digital-what", ask: w("ماذا تحتاج في الموقع أو التطبيق؟", "What do you need for the website or app?", "ویب سائٹ یا ایپ میں کیا چاہیے؟"), choices: [
    { id: "test", say: w("تختبرونه وتكشفون عيوبه", "Test it and find its faults", "اسے جانچیں اور خرابیاں ڈھونڈیں"), to: ai("AI_SITE_TEST") },
    { id: "repair", say: w("تصلحونه وتنشرونه", "Repair and publish it", "اسے ٹھیک کر کے شائع کریں"), to: ai("AI_APP_REPAIR") },
    { id: "page", say: w("موقع من صفحة واحدة لمحلي", "A one-page website for my business", "میرے کاروبار کی ایک صفحے کی ویب سائٹ"), to: ai("SHOP_SITE") },
    { id: "build", say: w("تبنونه من البداية", "Build it from scratch", "اسے شروع سے بنائیں"), to: ai("AI_APPS") },
  ] },
  engineering: { id: "engineering-what", ask: w("أي عمل في المشروع؟", "Which part of the project?", "منصوبے کا کون سا کام؟"), choices: [
    { id: "schedule", say: w("الجدول الزمني (P6)", "The schedule (P6)", "شیڈول (P6)"), to: need("schedule") },
    named("CLAIM_REVIEW"), named("PROJECT_CASHFLOW"), named("RISK_REGISTER"),
    { id: "feasibility", say: w("دراسة جدوى", "A feasibility study", "فزیبلٹی اسٹڈی"), to: need("feasibility") },
  ] },
  schedule: { id: "schedule-what", ask: w("ماذا تحتاج في الجدول؟", "What does the schedule need?", "شیڈول میں کیا چاہیے؟"), choices: [
    { id: "build", say: w("بناء جدول جديد", "Build a new one", "نیا شیڈول بنانا"), to: service("P6_SMALL") },
    { id: "check", say: w("فحصه قبل التقديم", "Check it before I submit", "جمع کرانے سے پہلے جانچنا"), to: service("SCHEDULE_CHECK") },
    { id: "late", say: w("معرفة سبب التأخير والتقدم", "Find why it is late", "تاخیر کی وجہ جاننا"), to: service("P6_MONTHLY_UPDATE") },
    { id: "tender", say: w("برنامج ومنهجية لمناقصة", "A programme for a tender", "ٹینڈر کے لیے پروگرام"), to: service("TENDER_PROGRAMME") },
    { id: "evm", say: w("القيمة المكتسبة (EVM)", "Earned value (EVM)", "حاصل شدہ قدر (EVM)"), to: service("EARNED_VALUE") },
  ] },
  feasibility: { id: "feasibility-what", ask: w("ما نوع المشروع؟", "What kind of project?", "منصوبہ کس قسم کا ہے؟"), choices: [
    { id: "housing", say: w("سكني: فلل أو شقق", "Housing: villas or flats", "رہائشی: ولاز یا فلیٹ"), to: service("FEASIBILITY_STUDY") },
    { id: "business", say: w("محل أو مطعم أو نشاط آخر", "A shop, a restaurant or another business", "دکان، ریستوران یا کوئی اور کاروبار"), to: tool("FEASIBILITY_BUILDER") },
  ] },
  more: { id: "more-what", ask: w("اختر الأقرب، أو اكتب ما تحتاجه بكلماتك.", "Pick the closest, or write what you need in your own words.", "قریب ترین چنیں، یا اپنے الفاظ میں لکھیں۔"), choices: [
    named("DATA_CLEANUP"), named("TECHNICAL_TRANSLATION"),
    named("AI_ADS"), named("MONTHLY_CONTENT"), named("MARKETING_STAFF"), named("SINNARA"), named("MONTH_PLAN"), named("MOTION_VIDEO"), named("MADE_FOR_YOU"), named("INVITATIONS"), named("MENU_DESIGN"), named("PRESENTATIONS"), named("PRODUCT_PICTURES"), named("CV_WRITING"),
  ] },
};

/** The questions that decide whether a written price holds. Each is asked only while its count is still unknown. */
const ROWS: Question = { id: "docs-rows", ask: w("كم صفاً تقريباً سيكون في الجدول؟ كل بند في الفاتورة صف.", "About how many rows will the table have? Each line of an invoice is a row.", "جدول میں تقریباً کتنی قطاریں ہوں گی؟ انوائس کی ہر مد ایک قطار ہے۔"), choices: [
  { id: "100", say: w("حتى 100 صف", "Up to 100 rows", "100 قطاروں تک"), facts: { rows: 100 } },
  { id: "500", say: w("من 101 إلى 500", "101 to 500", "101 سے 500"), facts: { rows: 500 } },
  { id: "over-500", say: w("أكثر من 500", "More than 500", "500 سے زیادہ"), facts: { rows: 501 } },
  { id: "rows-unsure", say: w("لا أعرف العدد", "I don't know", "معلوم نہیں"), facts: { rows: Infinity } },
] };
const SOURCE: Question = { id: "docs-source", ask: w("كيف تبدو أوراقك؟", "What are the papers like?", "کاغذات کیسے ہیں؟"), choices: [
  { id: "printed", say: w("مطبوعة وواضحة، وكلها بشكل واحد", "Printed and clear, all in one layout", "چھپے ہوئے، واضح، سب ایک ہی شکل کے"), facts: { layouts: 1, handwritten: 0 } },
  { id: "shapes", say: w("مطبوعة، بأكثر من شكل أو من عدة موردين", "Printed, several layouts or several suppliers", "چھپے ہوئے، ایک سے زیادہ شکلیں یا کئی سپلائر"), facts: { layouts: 2, handwritten: 0 } },
  { id: "hand", say: w("فيها خط يد", "Some handwriting", "کچھ ہاتھ سے لکھے"), facts: { layouts: 1, handwritten: 1 } },
] };
const ACTIVITIES: Question = { id: "p6-activities", ask: w("كم نشاطاً تقريباً في الجدول؟", "About how many activities in the schedule?", "شیڈول میں تقریباً کتنی سرگرمیاں ہیں؟"), choices: [
  { id: "300", say: w("حتى 300", "Up to 300", "300 تک"), facts: { activities: 300 } }, { id: "1000", say: w("من 301 إلى 1,000", "301 to 1,000", "301 سے 1,000"), facts: { activities: 1000 } },
  { id: "over-1000", say: w("أكثر من 1,000", "More than 1,000", "1,000 سے زیادہ"), facts: { activities: 1001 } }, { id: "activities-unsure", say: w("لا أعرف", "I don't know", "معلوم نہیں"), facts: { activities: Infinity } },
] };
const LOADED: Question = { id: "p6-loaded", ask: w("هل تريد الموارد والتكلفة على الأنشطة؟", "Do you want resources and cost on the activities?", "کیا سرگرمیوں پر وسائل اور لاگت چاہیے؟"), choices: [
  { id: "plain", say: w("لا، الجدول فقط", "No, the schedule only", "نہیں، صرف شیڈول"), facts: { loaded: 0 } }, { id: "loaded", say: w("نعم", "Yes", "جی ہاں"), facts: { loaded: 1 } },
] };
const VIEWS: Question = { id: "bi-pages", ask: w("كم صفحة تريد في اللوحة؟", "How many pages should the dashboard have?", "ڈیش بورڈ میں کتنے صفحے چاہییں؟"), choices: [
  { id: "view-1", say: w("صفحة واحدة", "One page", "ایک صفحہ"), facts: { views: 1 } }, { id: "view-5", say: w("من صفحتين إلى 5", "2 to 5 pages", "2 سے 5 صفحات"), facts: { views: 5 } }, { id: "view-over", say: w("أكثر من 5", "More than 5", "5 سے زیادہ"), facts: { views: 6 } },
] };
const DATA: Question = { id: "data", ask: w("أين بياناتك الآن؟", "Where is your data now?", "آپ کا ڈیٹا ابھی کہاں ہے؟"), choices: [
  { id: "one", say: w("ملف Excel واحد", "One Excel file", "ایک Excel فائل"), facts: { files: 1, systems: 0 } }, { id: "many", say: w("عدة ملفات", "Several files", "کئی فائلیں"), facts: { files: 2, systems: 0 } }, { id: "system", say: w("في نظام أو كاشير", "In a system or a till", "کسی سسٹم یا کاؤنٹر میں"), facts: { files: 1, systems: 1 } },
] };
const FORMS: Question = { id: "forms-count", ask: w("كم استمارة عندك؟", "How many forms do you have?", "آپ کے کتنے فارم ہیں؟"), choices: [
  { id: "forms-3", say: w("حتى 3", "Up to 3", "3 تک"), facts: { forms: 3 } }, { id: "forms-over", say: w("أكثر من 3", "More than 3", "3 سے زیادہ"), facts: { forms: 4 } },
] };
const JOBS: Question = { id: "jobs", ask: w("كم عملاً تريد أن يعمل وحده؟", "How many jobs should run by themselves?", "کتنے کام خود چلنے چاہییں؟"), choices: [
  { id: "job-1", say: w("عمل واحد", "One", "ایک"), facts: { jobs: 1 } }, { id: "job-more", say: w("أكثر من عمل", "More than one", "ایک سے زیادہ"), facts: { jobs: 2 } },
] };
const TEXT_PAGES: Question = { id: "translation-pages", ask: w("كم صفحة في المستند؟", "How many pages is the document?", "دستاویز میں کتنے صفحے ہیں؟"), choices: [
  { id: "text-10", say: w("حتى 10 صفحات", "Up to 10 pages", "10 صفحات تک"), facts: { pages: 10 } }, { id: "text-over", say: w("أكثر من 10", "More than 10", "10 سے زیادہ"), facts: { pages: 11 } }, { id: "text-unsure", say: w("لا أعرف", "I don't know", "معلوم نہیں"), facts: { pages: Infinity } },
] };
const STAMP: Question = { id: "translation-stamp", ask: w("هل تحتاجها معتمدة بختم مكتب ترجمة؟", "Do you need it certified with a translation office's stamp?", "کیا ترجمہ دفتر کی مہر والی تصدیق چاہیے؟"), choices: [
  { id: "no-stamp", say: w("لا", "No", "نہیں"), facts: { stamped: 0 } }, { id: "stamp", say: w("نعم", "Yes", "جی ہاں"), facts: { stamped: 1 } },
] };

const BRANCH_FILES: Question = { id: "branch-files", ask: w("كيف تصلك أرقام الفروع كل يوم؟", "How do the branches' figures reach you each day?", "شاخوں کے اعداد روز آپ تک کیسے پہنچتے ہیں؟"), choices: [
  { id: "branch-4", say: w("ملفات Excel أو CSV أو نص رسائل، حتى 4 أشكال", "Excel or CSV files or message text, up to 4 layouts", "Excel یا CSV فائلیں یا پیغام کا متن، 4 شکلوں تک"), facts: { layouts: 4, pictures: 0 } },
  { id: "branch-over", say: w("ملفات بأكثر من 4 أشكال", "Files in more than 4 layouts", "4 سے زیادہ شکلوں کی فائلیں"), facts: { layouts: 5, pictures: 0 } },
  { id: "branch-pictures", say: w("صور أو أوراق ممسوحة", "Pictures or scanned papers", "تصاویر یا اسکین شدہ کاغذ"), facts: { layouts: 1, pictures: 1 } },
] };

/** The most each written price covers, as the store's own pages say it (shared/storeServicePages.ts gets, needs and outside; storeServices.ts name; the line under the order
 *  form for documents). A test finds every number here in those words, so a page that changes its scope fails until this follows. A priced service that is missing here has no count written in the store. */
export const LIMITS: Readonly<Record<string, Facts>> = {
  DOCS_TO_EXCEL_100: { pages: 12, rows: 100, columns: 12, layouts: 1, handwritten: 0, recurring: 0 },
  DOCS_TO_EXCEL: { rows: 500, layouts: 1, handwritten: 0, recurring: 0 },
  P6_SMALL: { activities: 300, loaded: 0 }, P6_MEDIUM: { activities: 1000 }, P6_MONTHLY_UPDATE: { activities: 300, extension: 0 },
  POWER_BI_ONE_PAGE: { views: 1, files: 1, systems: 0 }, POWER_BI: { views: 5, files: 1, systems: 0 }, EXCEL_DASHBOARD: { files: 1, systems: 0 },
  DIGITAL_FORMS: { forms: 3 }, SMALL_AUTOMATION: { jobs: 1 }, APPS_SCRIPT_TASK: { jobs: 1 }, TECHNICAL_TRANSLATION: { pages: 10, stamped: 0 },
  BRANCH_CLOSING: { layouts: 4, pictures: 0 },
};
/** One work sold in two sizes, smaller first: the first size that covers everything the visitor said is the one shown. */
const SIZES: readonly (readonly string[])[] = [["DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"], ["P6_SMALL", "P6_MEDIUM"], ["POWER_BI_ONE_PAGE", "POWER_BI"]];
const ASKS: Readonly<Record<string, readonly Question[]>> = {
  DOCS_TO_EXCEL_100: [NEEDS.docs, ROWS, SOURCE], P6_SMALL: [ACTIVITIES, LOADED], P6_MONTHLY_UPDATE: [ACTIVITIES], POWER_BI_ONE_PAGE: [VIEWS, DATA], EXCEL_DASHBOARD: [DATA],
  DIGITAL_FORMS: [FORMS], SMALL_AUTOMATION: [JOBS], APPS_SCRIPT_TASK: [JOBS], TECHNICAL_TRANSLATION: [TEXT_PAGES, STAMP], BRANCH_CLOSING: [BRANCH_FILES],
};
const sizesOf = (id: string) => SIZES.find(sizes => sizes.includes(id)) ?? [id];
const over = (id: string, facts: Facts) => (Object.entries(LIMITS[id] ?? {}) as [Measure, number][]).filter(([measure, most]) => (facts[measure] ?? 0) > most).map(([measure]) => measure);

// ── Counts in the visitor's own words («80 فاتورة», «about 600 rows») ──────────────────────────────────────────────────────────────────────────────
const SPOKEN: Readonly<Record<string, number>> = Object.fromEntries(([["ثلاث", 3], ["ثلاثه", 3], ["اربع", 4], ["اربعه", 4], ["خمس", 5], ["خمسه", 5], ["ست", 6], ["سته", 6], ["سبع", 7], ["سبعه", 7], ["ثمان", 8], ["ثمانيه", 8], ["تسع", 9], ["تسعه", 9], ["three", 3], ["four", 4], ["five", 5], ["six", 6], ["seven", 7], ["eight", 8], ["nine", 9], ["ten", 10], ["عشر", 10], ["عشره", 10], ["عشرين", 20], ["ثلاثين", 30], ["اربعين", 40], ["خمسين", 50], ["ستين", 60], ["سبعين", 70], ["ثمانين", 80], ["تسعين", 90], ["ميه", 100], ["مئه", 100], ["مائه", 100], ["ميتين", 200], ["مئتين", 200], ["مئتي", 200], ["الف", 1000], ["الاف", 1000], ["الفين", 2000]] as const).map(([word, count]) => [fold(word), count]));
type Unit = "papers" | "documents" | "rows" | "columns" | "activities" | "forms";
const UNITS: readonly (readonly [Unit, readonly string[]])[] = ([
  ["papers", ["صفحة", "صفحات", "ورقة", "ورقه", "أوراق", "page", "pages", "sheet", "sheets", "صفحے", "صفحات"]],
  ["documents", ["فاتورة", "فواتير", "مستند", "مستندات", "ملف", "ملفات", "سند", "سندات", "إيصال", "إيصالات", "وصل", "عقد", "عقود", "invoice", "invoices", "receipt", "receipts", "document", "documents", "file", "files", "pdf", "pdfs", "انوائس", "فائلیں", "رسیدیں"]],
  ["rows", ["صف", "صفا", "صفوف", "سطر", "سطرا", "أسطر", "بند", "بندا", "بنود", "row", "rows", "line", "lines", "قطاریں"]],
  ["columns", ["عمود", "عمودا", "أعمدة", "column", "columns", "کالم"]],
  ["activities", ["نشاط", "نشاطا", "أنشطة", "activity", "activities", "سرگرمیاں"]],
  ["forms", ["استمارة", "استمارات", "form", "forms", "فارم"]],
] as const).map(([unit, words]) => [unit, words.map(fold)] as const);
/** What a visitor says without a number, and the count it means. */
const SAYS: readonly (readonly [Measure, number, readonly string[]])[] = ([
  ["layouts", 2, ["موردين مختلفين", "عدة موردين", "أكثر من مورد", "كل مورد", "أشكال مختلفة", "أكثر من شكل", "different suppliers", "several suppliers", "different layouts", "different formats", "many suppliers"]],
  ["handwritten", 1, ["خط يد", "بخط اليد", "خط اليد", "مكتوبة باليد", "handwritten", "handwriting", "hand written"]],
  ["recurring", 1, ["كل شهر", "شهريا", "كل أسبوع", "أسبوعيا", "كل يوم", "يوميا", "every month", "monthly", "every week", "weekly", "every day", "daily"]],
  ["extension", 1, ["تمديد", "مطالبة", "extension of time", "eot", "claim"]],
  ["stamped", 1, ["معتمدة", "معتمد", "ختم", "محكمة", "certified", "stamp", "court"]],
] as const).map(([measure, count, words]) => [measure, count, words.map(fold)] as const);

/** The largest count the visitor wrote for each unit: «80 فاتورة» is 80 documents, «مئتين صف» 200 rows. */
export function countsIn(text: string): Partial<Record<Unit, number>> {
  const tokens = fold(latinDigits(text).replace(/(\d)[,٬](?=\d{3})/g, "$1").replace(/(\d)(?=[^\d\s.])/g, "$1 ")).split(" ").filter(Boolean), found: Partial<Record<Unit, number>> = {};
  tokens.forEach((token, at) => {
    const count = /^\d{1,7}$/.test(token) ? Number(token) : SPOKEN[token.replace(/^و(?=.{3})/, "")];
    if (!count) return;
    // the unit stands right after the number, or one word later («80 pdf invoices», «200 تقريباً صف»)
    const unit = [1, 2].map(step => UNITS.find(([, words]) => words.includes((tokens[at + step] ?? "").replace(/^ال(?=.{3})/, "")))?.[0]);
    const scale = /^\d+$/.test(token) && ["الف", "الاف", "thousand"].includes(tokens[at + 1] ?? "") ? 1000 : 1, name = scale === 1 ? unit[0] === "documents" && unit[1] === "documents" ? unit[0] : unit[0] ?? unit[1] : unit[1];
    if (name) found[name] = Math.max(found[name] ?? 0, count * scale);
  });
  return found;
}
/** Everything the talk has settled, as the counts of one service: what was tapped, then what was written. */
function factsOf(talk: Talk, id: string): Facts {
  const said = talk.words.join(" \n "), counts = countsIn(said), heard = hear(said), facts: Facts = {};
  for (const [measure, count, words] of SAYS) if (words.some(word => has(heard, word))) facts[measure] = count;
  if (sizesOf(id).includes("DOCS_TO_EXCEL")) {
    // a document is at least one page and one row, so 80 invoices are more than 12 pages; 10 invoices may still be 30 pages, so the pages are asked
    const { papers, documents, rows, columns } = counts;
    if (papers !== undefined || (documents ?? 0) > LIMITS.DOCS_TO_EXCEL_100.pages!) facts.pages = Math.max(papers ?? 0, documents ?? 0);
    if (rows !== undefined || (documents ?? 0) > LIMITS.DOCS_TO_EXCEL.rows!) facts.rows = Math.max(rows ?? 0, documents ?? 0);
    if (columns !== undefined) facts.columns = columns;
  } else {
    if (counts.papers !== undefined) facts[id.startsWith("POWER_BI") ? "views" : "pages"] = counts.papers;
    if ((counts.documents ?? 0) > 1 && LIMITS[id]?.files) facts.files = counts.documents;
    if (counts.activities !== undefined) facts.activities = counts.activities;
    if (counts.forms !== undefined) facts.forms = counts.forms;
  }
  // a later tap answers the question on the screen, but never hides a larger count the visitor wrote
  for (const [measure, count] of Object.entries(talk.facts) as [Measure, number][]) facts[measure] = Math.max(count, facts[measure] ?? 0);
  return facts;
}

/** The item the talk has reached: the size that covers what they said; `over`: the counts no written price covers, so we write one; `cannot`: a thing we do not do. */
/** The key of a service target in LIMITS and ASKS: a job with a page of its own has its own limits. */
const scopeOf = (target: Extract<Target, { kind: "service" }>) => target.page ?? target.id;
export type Outcome = { target: Target; over: readonly Measure[]; cannot: boolean };
export function outcome(talk: Talk): Outcome | null {
  const target = talk.target && talk.target.kind === "need" && talk.target.id === "docs" ? service("DOCS_TO_EXCEL") : talk.target;
  if (!target || target.kind === "need") return null;
  if (target.kind !== "service") return { target, over: [], cannot: false };
  const facts = factsOf(talk, scopeOf(target)), sizes = sizesOf(scopeOf(target));
  const fits = sizes.find(id => !over(id, facts).length);
  const beyond = fits ? [] : over(sizes[sizes.length - 1], facts);
  return { target: target.page ? target : service(fits ?? sizes[sizes.length - 1]), over: beyond, cannot: beyond.includes("stamped") };
}

/** The free sample (shared/freeSample.ts) may be offered: they want papers in Excel and have not said that these are handwritten or of several layouts. Whether it is on is not decided here. */
export function freeSampleFits(talk: Talk): boolean {
  const reached = talk.custom ? null : outcome(talk);
  if (reached?.target.kind !== "service" || !sizesOf(reached.target.id).includes(FREE_SAMPLE.service)) return false;
  const facts = factsOf(talk, reached.target.id);
  return (facts.layouts ?? 1) <= 1 && !facts.handwritten;
}

// ── The conversation ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** What is known so far. `picks` are the taps in order, `facts` the counts they gave; `words` what the visitor typed. */
export type Talk = { target: Target | null; picks: readonly { question: string; choice: string }[]; facts: Facts; words: readonly string[]; custom: boolean };
export const NEW_TALK: Talk = { target: null, picks: [], facts: {}, words: [], custom: false };

/** The next question, or null when the talk has its result: an item, or a request described in the visitor's own words. */
export function nextQuestion(talk: Talk): Question | null {
  if (talk.custom) return null;
  const { target } = talk;
  if (!target) return FIRST;
  if (target.kind === "need" && target.id !== "docs") return NEEDS[target.id];
  const reached = outcome(talk);
  if (!reached || reached.target.kind !== "service" || reached.over.length) return null; // no written price covers it already: nothing more to ask, we write one
  const id = scopeOf(reached.target), facts = factsOf(talk, id);
  return (ASKS[sizesOf(id)[0]] ?? []).find(question => !talk.picks.some(pick => pick.question === question.id) && question.choices.some(choice => Object.keys(choice.facts ?? {}).some(measure => facts[measure as Measure] === undefined))) ?? null;
}
export function pick(talk: Talk, question: Question, choiceId: string): Talk {
  const choice = question.choices.find(one => one.id === choiceId);
  if (!choice) return talk;
  return { ...talk, target: choice.to ?? talk.target, facts: { ...talk.facts, ...choice.facts }, picks: [...talk.picks, { question: question.id, choice: choice.id }] };
}
/** A bare number typed at a question that asks «how many», as the answer it falls in: «200» or «٢٠٠ صف» at the rows. Any other question or longer words: null. */
export function numberFor(question: Question, words: string): string | null {
  const measure = Object.keys(question.choices[0].facts ?? {})[0] as Measure | undefined;
  const found = measure && !["layouts", "loaded", "stamped", "files"].includes(measure) ? /^\D{0,8}(\d[\d,]*)\s*[^\d\s]{0,10}\D{0,3}$/.exec(latinDigits(words).trim()) : null;
  if (!found || !measure) return null;
  const count = Number(found[1].replace(/,/g, ""));
  return count <= 0 ? null : question.choices.find(choice => Number.isFinite(choice.facts?.[measure]) && count <= choice.facts![measure]!)?.id ?? question.choices.filter(choice => Number.isFinite(choice.facts?.[measure])).at(-1)!.id;
}
/** A new need in the visitor's own words replaces the item, and keeps what they already wrote. */
export const aim = (talk: Talk, target: Target): Talk => ({ ...talk, target, custom: false, picks: [], facts: {} });
export const describe = (talk: Talk): Talk => ({ ...talk, target: null, custom: true });
export const QUESTIONS: readonly Question[] = [FIRST, ...Object.values(NEEDS), ROWS, SOURCE, ACTIVITIES, LOADED, VIEWS, DATA, FORMS, JOBS, TEXT_PAGES, STAMP, BRANCH_FILES];

/** The order's note, in the visitor's language: their own words first, then their taps, so the owner reads the whole request in one place. Never over the form's 500 letters. */
export function noteOf(talk: Talk, language: keyof ServiceWords, sayQuote = ""): string {
  const taps = talk.picks.flatMap(({ question, choice }) => { const found = QUESTIONS.find(one => one.id === question)?.choices.find(one => one.id === choice); return found && question !== "need" ? [found.say[language]] : []; });
  const comma = language === "en" ? ", " : "، ";
  return [talk.words.join(" / ").slice(0, 330), taps.join(comma), sayQuote].filter(Boolean).join("\n").slice(0, 500);
}

/** Every item the questions can lead to, for the tests: nothing here may name an item the store does not have. */
export const reachable = (): Target[] => [...QUESTIONS.flatMap(question => question.choices.flatMap(choice => (choice.to ? [choice.to] : []))), ...TOPICS.map(topic => topic.to)];
