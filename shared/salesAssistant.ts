// Owner's order 2026-12-26 («DASHIO AI Sales Agent»): the store's sales assistant, version one. It asks what the visitor needs, in chips or in their own words,
// then two short questions, and answers with the one service that fits, its approved price, days and sample, and the order form already filled in.
// It is NOT a language model and never says it is one: the rules below run in the visitor's own browser, with no request to a server and no cost for a
// conversation. Everything it says about an item (state, price, days, scope) is read from the store's own lists (shared/storeServices.ts, storeServicePages.ts,
// storeCatalog.ts), so it cannot quote a price the store does not show, and an item closed for sale is never led to an order.
// A language model can take the place of `understand` later (the same input and the same Understanding out); nothing else here would change.
import { latinDigits } from "./latinDigits";
import { fold } from "./storeSearch";
import { aiServiceById, serviceById, type ServiceWords } from "./storeServices";

export type Target =
  | { kind: "service"; id: string } // STORE_SERVICES: priced, ordered today
  | { kind: "ai"; id: string } // AI_SERVICES on quote or in development
  | { kind: "tool"; id: string } // a tool of the store, in its own state
  | { kind: "need"; id: NeedId } // understood, one question away from a service
  | { kind: "company" }; // the DASHIO and TASLEEM platforms, on a company's quote
export type NeedId = "docs" | "automation" | "dashboard" | "digital" | "engineering" | "schedule" | "feasibility" | "more";
export type AnswerId = "price" | "pay" | "refund" | "time" | "privacy" | "discount" | "human" | "bot" | "samples" | "revisions" | "files" | "order" | "hello" | "thanks";
/** `sure`: the words named the item; otherwise they only leaned towards it, and the visitor is asked «do you mean…?» before anything else. */
export type Understanding = { targets: Target[]; sure: boolean; answer: AnswerId | null; urgent: boolean };

export const ASSISTANT_PATH = "/assistant";
/** What is open today beside an item that is closed or only a tool: the service that does the same job, or the free tool. The assistant shows it under the item. */
export const INSTEAD: Readonly<Record<string, Target>> = {
  COLLECTIONS: { kind: "service", id: "APPS_SCRIPT_TASK" }, FOLLOW_UP_MANAGER: { kind: "service", id: "APPS_SCRIPT_TASK" }, ZERO_DATA_ENTRY: { kind: "service", id: "DOCS_TO_EXCEL_100" },
  INSTANT_DASHBOARD: { kind: "service", id: "EXCEL_DASHBOARD" }, SHOP_STOCK: { kind: "service", id: "EXCEL_DASHBOARD" }, BRANCH_CLOSING: { kind: "service", id: "SMALL_AUTOMATION" }, CV_WRITING: { kind: "tool", id: "CV_STUDIO" },
};
export const sameTarget = (a: Target, b: Target) => a.kind === b.kind && ("id" in a ? a.id : "") === ("id" in b ? b.id : "");
const service = (id: string): Target => ({ kind: "service", id }), ai = (id: string): Target => ({ kind: "ai", id }), tool = (id: string): Target => ({ kind: "tool", id }), need = (id: NeedId): Target => ({ kind: "need", id });

// ── What the words mean ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Each topic: the words that name it (3 points), that belong to it (2) and that only lean towards it (1). A word of two parts is found as it is written.
type Topic = { to: Target; names: readonly string[]; belongs?: readonly string[]; leans?: readonly string[] };
const TOPICS: readonly Topic[] = [
  { to: need("docs"), names: ["خط الايد", "خط اليد", "دفتر", "دفاتر", "handwritten", "يكتبها على الكمبيوتر", "يكتبهولي", "تفريغ", "إلى اكسل", "إلى اكسل", "لاكسل", "على اكسل", "في اكسل", "جدول اكسل", "to excel", "into excel", "to a spreadsheet", "data entry", "إدخال بيانات", "إدخال البيانات", "retype", "ocr"],
    belongs: ["فاتورة", "فواتير", "فواتيري", "سندات", "سند", "إيصالات", "مستندات", "مستند", "أوراق", "ورق", "pdf", "بي دي اف", "ممسوحة", "سكان", "سكانر", "كشوف", "كشف حساب", "invoice", "invoices", "receipt", "receipts", "documents", "document", "scanned", "scan", "paper", "bank statement", "statements"],
    leans: ["اكسل", "excel", "تحويل", "نقل", "صور", "convert", "extract", "جدول", "type"] },
  { to: need("automation"), names: ["من غير ما حد", "بدون ما أحد", "نفس التقرير", "same report", "نفس الشغل", "أتمتة", "اتمتة", "أؤتمت", "نؤتمت", "اوتوميشن", "تلقائياً", "تلقائي", "اوتوماتيك", "أوتوماتيكي", "automate", "automation", "automated", "automatically", "workflow", "موظف رقمي", "digital employee"],
    belongs: ["نقل بيانات", "ينقل البيانات", "تنقل بيانات", "من برنامج لبرنامج", "من نظام لنظام", "copying", "copy paste", "copy and paste", "نسخ ولصق", "بدون تدخل", "يشتغل لحاله", "يعمل وحده", "by itself", "يتكرر", "متكرر", "متكررة", "نكرر", "أكرر", "تذكير", "تذكيرات", "يذكر العملاء", "repetitive", "repeat", "repeated", "reminder", "reminders", "دمج ملفات", "merge files"],
    leans: ["كل يوم", "كل أسبوع", "كل شهر", "يومياً", "أسبوعياً", "شهرياً", "every day", "every week", "every month", "daily", "weekly", "monthly", "يعيد", "نعيد", "طول اليوم", "ساعات", "hours", "يدوي", "يدوياً", "بيدي", "manual", "manually", "by hand", "مطابقة", "نسخ", "copy", "paste", "وقتي", "تقرير", "report"] },
  { to: service("SMALL_AUTOMATION"), names: ["كشف البنك", "مبيعات الكاشير", "card totals", "against the bank", "match the bank", "مطابقة البنك", "مطابقة الكاشير", "مطابقة بنكية", "الكاشير والبنك", "الكاشير مع البنك", "البنك والكاشير", "تسوية بنكية", "bank reconciliation", "reconcile", "reconciliation", "till and bank"], belongs: ["كاشير", "الشبكة", "شبكة مدى"], leans: ["مطابقة", "البنك", "bank"] },
  { to: service("APPS_SCRIPT_TASK"), names: ["شيتس", "قوقل شيتس", "جوجل شيتس", "زر داخل", "google sheet", "apps script", "ابس سكربت", "سكربت", "سكريبت", "google sheets", "جوجل شيت", "قوقل شيت", "جداول جوجل", "script", "macro", "ماكرو"], leans: ["شيت", "sheet", "sheets"] },
  { to: service("APPSHEET_APP"), names: ["appsheet", "اب شيت", "ابشيت"], belongs: ["يسجل من الجوال", "تسجيل ميداني", "فريق الموقع", "field team"], leans: ["من الجوال", "توقيع", "ميداني"] },
  { to: service("DIGITAL_FORMS"), names: ["نماذج الاستلام", "checklist", "checklists", "paper checklist", "عندنا ورق", "يعبيها", "تعبئة النماذج", "بدل الورق", "instead of paper", "استمارة", "استمارات", "نماذج ورقية", "نموذج ورقي", "google forms", "digital form", "digital forms", "paper forms", "نماذج رقمية"], leans: ["نموذج", "نماذج", "form", "forms"] },
  { to: need("dashboard"), names: ["dashbord", "dashbords", "dashbord", "وضعنا هالشهر", "الأرقام قدامه", "أشوف الأرقام", "رسوم", "رسم بياني", "شارت", "شارتات", "graphs", "graph", "شاشة وحدة", "شاشة واحدة", "صفحة وحدة", "one screen", "one page view", "لوحة", "داشبورد", "داش بورد", "لوحات", "dashboard", "dashboards"], belongs: ["مؤشرات", "مؤشر", "kpi", "kpis", "رسوم بيانية", "charts", "chart", "تحليل المبيعات", "تقرير مبيعات", "تقارير المبيعات", "sales report", "تحليل بيانات", "تحليل البيانات", "data analysis"], leans: ["اشوف", "targets", "costs", "الفروع", "الفرع", "مبيعات", "أرقامي", "أرقام", "sales", "تقارير", "figures", "تحليل"] },
  { to: service("EXCEL_DASHBOARD"), names: ["لوحة اكسل", "لوحة في اكسل", "داشبورد اكسل", "excel dashboard", "dashboard in excel"] },
  { to: service("POWER_BI_ONE_PAGE"), names: ["power bi", "powerbi", "باور بي", "باور بي اي", "بور بي اي", "pbix"] },
  { to: service("REPORT_TEMPLATE"), names: ["قالب تقرير", "نموذج تقرير", "report template"], belongs: ["قالب"], leans: ["template", "تقرير", "report"] },
  { to: service("DATA_CLEANUP"), names: ["بايظ", "ملخبط", "ملخبطة", "مو مرتبة", "غير مرتبة", "misspelled", "تنظيف", "تنظيف بيانات", "أسماء مكررة", "تكرارات", "duplicates", "duplicate", "clean data", "clean up", "cleanup", "cleaning", "clean", "توحيد الأسماء", "توحيد البيانات", "data cleaning"], belongs: ["خمس طرق", "بأكثر من طريقة", "بأكثر من شكل", "كل واحد بشكل", "نفس الصنف", "نفس الاسم", "different spellings", "typed differently", "الشيت", "مكرر", "مكررة", "مكررين", "توحيد", "messy"], leans: ["قائمة عملاء", "crm", "بيانات", "data"] },
  { to: service("TECHNICAL_TRANSLATION"), names: ["ترجمة", "اترجم", "تترجمون", "translate", "translation", "translated"], leans: ["انجليزي", "الإنجليزية", "english"] },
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
  { to: ai("AI_APPS"), names: ["تبنونه", "فكرة تطبيق", "تبنون تطبيق", "app for my", "booking app", "a simple app", "ما عندي موقع", "لينك نحجز منه", "موقع لشركتي", "موقع للمحل", "موقع لمطعمي", "إنشاء موقع", "إنشاء موقع", "تصميم موقع", "بناء موقع", "عمل موقع", "أبي موقع", "أريد موقع", "ابغى موقع", "تطوير تطبيق", "بناء تطبيق", "إنشاء تطبيق", "إنشاء تطبيق", "برمجة تطبيق", "أبغى تطبيق", "ابغى تطبيق", "أريد تطبيق", "build a website", "build me a website", "build an app", "build me an app", "create a website", "create an app", "make a website", "need a website", "need an app", "landing page", "صفحة هبوط", "متجر الكتروني", "web app", "website design"], leans: ["موقع", "تطبيق", "website", "app"] },
  { to: ai("AI_ADS"), names: ["مقاطع", "مقطع ترويجي", "ترويجية", "ترويجي", "promo", "promotional", "clips", "clip", "ينزل لي محتوى", "منشورات", "بوستات", "posts", "يتفاعل", "متابعين", "followers", "فيديو", "فيديوهات", "إعلان", "اعلان", "إعلانات", "اعلانات", "ريلز", "مونتاج", "موشن", "video", "videos", "reel", "reels", "advert", "ads", "ad video", "محتوى تيك توك", "محتوى انستقرام", "سوشيال ميديا", "إدارة حسابات", "social media", "content creation"], leans: ["محتوى", "تسويق", "marketing", "تيك توك", "انستقرام", "content"] },
  { to: ai("PRESENTATIONS"), names: ["بوربوينت", "باوربوينت", "بور بوينت", "باور بوينت", "عرض تقديمي", "عروض تقديمية", "powerpoint", "presentation", "slides", "pitch deck", "deck", "بروفايل شركة", "ملف تعريفي", "بروفايل", "company profile", "برزنتيشن", "شرائح"], leans: ["عرض"] },
  { to: ai("PRODUCT_PICTURES"), names: ["صور للشمع", "صور لمنتجي", "صور لبضاعتي", "صور تنفع", "التصوير", "صور المنتج", "photo of my product", "photos of my products", "background removal", "صور منتجات", "صور المنتجات", "صور منتجاتي", "صور منتجي", "تصوير منتجات", "تصوير المنتجات", "product photos", "product photo", "product pictures", "product images", "product photography"], leans: ["تصوير", "صور", "photos", "منتجات", "خلفية"] },
  { to: ai("CV_WRITING"), names: ["وظايف", "وظائف", "بقدم على", "أقدم على وظيفة", "خبراتي", "applying for jobs", "job applications", "سيرة ذاتية", "السيرة الذاتية", "سيرتي", "سي في", "cv", "resume"], leans: ["وظيفة", "job"] },
  { to: ai("AI_SUPPORT"), names: ["شات ذكي", "شات على موقعنا", "يرد على استفسارات", "استفسارات العملاء", "live chat", "يجاوبهم", "يجاوب الزباين", "يجاوب العملاء", "يرد على الزباين", "يرد على العملاء", "نفس الأسئلة", "same questions", "answers my customers", "answer customers", "reply to customers", "روبوت", "شات بوت", "شات بوتات", "بوت", "chatbot", "chat bot", "الرد على العملاء", "رد على العملاء", "رد آلي", "رد تلقائي", "customer service bot", "auto reply", "خدمة العملاء", "customer support"], leans: ["واتساب", "whatsapp"] },
  { to: ai("AI_VISIBILITY"), names: ["geo", "الظهور في chatgpt", "الظهور في إجابات", "appear in chatgpt", "ai search", "إجابات الذكاء"], leans: ["chatgpt", "seo"] },
  { to: ai("BRANCH_CLOSING"), names: ["إغلاق الفروع", "إغلاق الفروع", "تقفيل الفروع", "تقفيلة الفروع", "إغلاق الفرع", "branch closing", "branches closing", "close of day"], belongs: ["فروعي", "الفروع", "branches"], leans: ["تقفيل", "إغلاق"] },
  // the store's own tools: the visitor does it alone, free where the tool is open
  { to: tool("MENU_PROFIT"), names: ["أصناف نبيعها بخسارة", "تكلفة الوجبة", "المنيو", "منيو", "ربح الطبق", "تكلفة الطبق", "تكلفة الأطباق", "dish cost", "food cost", "menu profit", "menu pricing"], belongs: ["المطعم", "مطعم", "خسارة", "وجبة", "burger", "menu", "طبق", "أطباق", "وصفات", "dish", "dishes", "recipe"], leans: ["مطعم", "مقهى", "كافيه", "restaurant", "cafe"] },
  { to: tool("PROFIT_LENS"), names: ["المرتجعات", "رسوم المنصة", "platform fees", "after fees", "ربح المتجر", "صافي الربح", "الربح الحقيقي", "net profit", "true profit", "كم أربح", "كم اربح", "هل أنا رابح"], belongs: ["اونلاين", "أونلاين", "online store", "online shop", "الشحن", "shipping", "returns", "سلة", "زد", "عمولة", "عمولات", "salla", "zid", "commission"], leans: ["ربح", "أربح", "profit", "شحن", "متجري"] },
  { to: tool("COLLECTIONS"), names: ["لي فلوس عند", "اطالبهم", "days late", "late on their invoices", "chasing", "ما سددوا", "لم يسددوا", "يسددون", "السداد", "ما سدد", "عليهم فلوس", "لي عندهم", "حقي منهم", "احصل حقي", "بحصل", "owe me", "owes me", "haven't paid", "have not paid", "not paying", "chase", "تحصيل", "التحصيل", "ديون", "متأخرات", "مستحقات", "عملاء ما دفعوا", "فواتير متأخرة", "الفواتير المتأخرة", "overdue", "unpaid invoices", "collect payments", "debt collection", "late payments"], belongs: ["ما دفعوا", "لم يدفعوا", "ما يدفعون", "متأخرين"], leans: ["آجل", "unpaid"] },
  { to: tool("LIFE_BUDGET"), names: ["ميزانية البيت", "ميزانيتي", "ميزانية شخصية", "الراتب ما يكفي", "personal budget", "household budget", "family budget", "ميزانية الأسرة"], belongs: ["راتبي", "الراتب", "مصاريفي", "مصروفي", "salary"], leans: ["ميزانية", "مصاريف", "budget", "ادخار"] },
  { to: tool("EXAM_BUILDER"), names: ["اختبار للطلاب", "اختبارات الطلاب", "أسئلة اختبار", "نماذج اختبار", "امتحان", "exam", "exams", "quiz"], belongs: ["طلابي", "الطلاب", "معلم", "معلمة", "students", "teacher"], leans: ["اختبار", "أسئلة", "درس"] },
  { to: tool("SHIFT_PLANNER"), names: ["يداوم", "مين اجازته", "إجازات الموظفين", "توزيع الدوام", "توزيع عادل", "days off", "ورديات", "الورديات", "جدول الدوام", "شفتات", "جدول الموظفين", "shifts", "shift schedule", "rota", "roster", "staff schedule"], leans: ["دوام", "موظفين", "staff"] },
  { to: tool("BOOKING_AGENT"), names: ["حجوزات", "الحجوزات", "حجز مواعيد", "تنظيم المواعيد", "booking", "bookings", "appointments", "appointment"], belongs: ["مواعيد", "صالون", "salon"], leans: ["عيادة", "clinic", "حجز"] },
  { to: tool("SMART_COMPARE"), names: ["مقارنة عروض", "مقارنة أسعار", "عروض الموردين", "عروض موردين", "compare quotes", "compare suppliers", "supplier quotes"], leans: ["مقارنة", "موردين", "compare", "suppliers"] },
  { to: tool("SHOP_STOCK"), names: ["خالص من", "خلص الصنف", "ran out", "المخزن", "راكد", "راكدة", "ناقص على الرف", "يخلص على", "out of stock", "dead stock", "المخزون", "مخزون", "بضاعة راكدة", "جرد", "inventory", "stock"], leans: ["بضاعة"], belongs: ["بقالة", "الرف", "shelf", "warehouse"] },
  { to: tool("QUOTE_BUILDER"), names: ["عمل عرض سعر", "أعمل عرض سعر", "عروض أسعار لعملائي", "quotation maker", "make quotations", "make quotes", "create quotes"], leans: ["quotation"] },
  { to: tool("FOLLOW_UP_MANAGER"), names: ["متابعة العملاء", "أتابع العملاء", "متابعة عملائي", "follow up with customers", "follow-up", "lead tracking", "follow up customers"], leans: ["متابعة"] },
  { to: tool("RECRUITMENT_ASSISTANT"), names: ["فرز المتقدمين", "ترتيب المتقدمين", "فرز السير", "screen applicants", "rank applicants", "shortlist"], belongs: ["متقدمين", "applicants", "توظيف", "hiring"] },
  { to: tool("ZERO_DATA_ENTRY"), names: ["فاتورة إلكترونية", "الفواتير الإلكترونية", "فواتير زاتكا", "zatca", "زاتكا", "xml", "e-invoice", "e-invoices", "einvoice", "فحص الفواتير", "تدقيق الفواتير", "check invoices", "check my invoices"], leans: ["ضريبة", "vat", "هيئة الزكاة"] },
  { to: { kind: "company" }, names: ["نظام واحد", "للمقاولات", "نظام للمقاولات", "one system", "نظام إدارة مشاريع", "نظام إدارة مشاريع", "إدارة المشاريع", "إدارة المشاريع", "نظام للشركة", "منصة تسليم", "tasleem", "project management system", "project management software", "construction software", "طلبات الفحص", "عدم المطابقة", "wir", "ncr", "نظام مقاولات"], belongs: ["submittals", "inspections", "site inspections", "contracting company", "شركة مقاولات", "manage projects", "all projects", "كل المشاريع", "مشاريعنا"], leans: ["منصة", "platform", "software", "نظام", "system", "مقاولات", "شركتنا"] },
];

const ANSWERS: readonly { id: AnswerId; words: readonly string[] }[] = [
  { id: "refund", words: ["استرداد", "استرجاع", "ترجعون", "ارجع فلوسي", "أسترد", "استرد", "refund", "money back", "cancel", "ألغي", "إلغاء", "إلغاء"] },
  { id: "discount", words: ["سعر أحسن", "سعر افضل", "better price", "best price", "أكثر من خدمة", "اكتر من خدمة", "خصم", "تخفيض", "كوبون", "كود خصم", "أرخص", "ارخص", "غالي", "discount", "coupon", "cheaper", "promo", "too expensive", "نزل السعر"] },
  { id: "pay", words: ["ادفع", "أدفع", "الدفع", "طريقة الدفع", "تحويل بنكي", "مدى", "فيزا", "ابل باي", "تقسيط", "تابي", "تمارا", "pay", "payment", "bank transfer", "visa", "apple pay", "installments"] },
  { id: "human", words: ["رقم حد", "بدل الشات", "رقم أتواصل", "أتواصل معه", "اتواصل معاه", "موظف حقيقي", "أكلم شخص", "اكلم شخص", "أكلم موظف", "اكلم موظف", "أحد يكلمني", "احد يكلمني", "اتصلوا", "كلموني", "تواصلوا معي", "رقمكم", "human", "real person", "talk to someone", "speak to someone", "call me", "phone number", "contact you"] },
  { id: "bot", words: ["مع ذكاء", "أتحدث مع ذكاء", "حدا حقيقي", "شخص حقيقي", "رد آلي ولا", "إنسان ولا", "انسان ولا", "بشر", "human or", "bot or", "انت روبوت", "أنت روبوت", "هل انت بوت", "انت بوت", "انت انسان", "أنت إنسان", "انت ذكاء", "are you a bot", "are you human", "are you ai", "are you a robot", "are you real"] },
  { id: "privacy", words: ["تحذفوها", "بيانات عملائي", "مين يشوفها", "من يراها", "من يطلع", "تشاركون", "معلوماتي", "information safe", "share it", "safe with you", "who sees", "تسريب", "خصوصية", "سرية", "سري", "بياناتي", "أمان", "آمنة", "تحذفون", "privacy", "confidential", "secure", "nda", "my data", "is it safe"] },
  { id: "revisions", words: ["تعديلات", "تعديل", "تعديلين", "ما عجبني", "revision", "revisions", "changes", "not happy"] },
  { id: "samples", words: ["نماذج أعمال", "نموذج من أعمالكم", "أمثلة", "مثال", "أعمال سابقة", "عينة من شغلكم", "عينات", "sample", "samples", "example", "examples", "portfolio"] },
  { id: "files", words: ["كيف أرسل", "كيف ارسل", "ارسل الملف", "أرفع الملف", "ارفع الملف", "وين ارسل", "send the files", "send my files", "send you the file", "upload", "how do i send"] },
  { id: "order", words: ["وين طلبي", "أين طلبي", "طلبي السابق", "حالة الطلب", "where is my order", "my order", "order status"] },
  { id: "time", words: ["استلم امتى", "استلم متى", "امتى استلم", "متى يخلص", "متى تخلصون", "when will", "how fast", "how soon", "كم يوم", "كم ياخذ", "كم يأخذ", "كم المدة", "المدة", "متى تسلمون", "متى يجهز", "متى استلم", "how long", "how many days", "delivery time", "turnaround"] },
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
const READY = TOPICS.map(topic => ({ to: topic.to, words: [[3, folded(topic.names)], [2, folded(topic.belongs)], [1, folded(topic.leans)]] as const }));
const READY_ANSWERS = ANSWERS.map(answer => ({ id: answer.id, words: folded(answer.words) }));
const READY_URGENT = folded(URGENT);

/** What the visitor's own words ask for: the item (or the few it could be, best first), a question we answer from the store's policies, and whether they are in a hurry.
 *  Words that name nothing we know give no target: the visitor is asked again and never sent to a guess. */
export function understand(text: string): Understanding {
  const heard = hear(text.slice(0, 500));
  const scored = READY.map(({ to, words }) => {
    let score = 0;
    for (const [points, list] of words) for (const word of list) if (has(heard, word)) score += points + (word.includes(" ") ? 1 : 0);
    return { to, score };
  }).filter(hit => hit.score >= 2).sort((a, b) => b.score - a.score);
  const answer = READY_ANSWERS.find(({ words }) => words.some(word => has(heard, word)))?.id ?? null;
  // a service the words name exactly stands before the need it belongs to («match the till and the bank» is one service, not «automation» in general)
  for (const [exact, wide] of PARENTS) { const child = scored.find(hit => sameTarget(hit.to, service(exact))), parent = scored.findIndex(hit => sameTarget(hit.to, need(wide))); if (child && child.score >= 3 && parent >= 0) scored.splice(parent, 1); }
  const best = Math.max(0, ...scored.map(hit => hit.score));
  const targets = scored.filter(hit => hit.score >= Math.max(2, best - 1)).slice(0, 3).map(hit => hit.to);
  // the words of a question about us («is this a real person or an automatic reply?») are not an order for a bot
  return { targets: answer === "bot" ? [] : targets, sure: answer !== "bot" && targets.length === 1 && best >= 3, answer, urgent: READY_URGENT.some(word => has(heard, word)) };
}

// ── The questions ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** An answer to tap. `to`: where it leads; without it the answer only goes into the order's note. `quote`: outside a fixed price, so a price is written for it. */
export type Choice = { id: string; say: ServiceWords; to?: Target; quote?: true };
export type Question = { id: string; ask: ServiceWords; choices: readonly Choice[] };
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });
const named = (id: string): Choice => ({ id, say: (serviceById(id) ?? aiServiceById(id))!.name, to: serviceById(id) ? service(id) : ai(id) });

export const FIRST: Question = {
  id: "need", ask: w("ماذا تريد أن ننجز لك؟", "What do you want done?", "آپ کیا کروانا چاہتے ہیں؟"),
  choices: [
    { id: "docs", say: w("فواتير أو مستندات إلى Excel", "Invoices or documents into Excel", "انوائس یا دستاویزات Excel میں"), to: need("docs") },
    { id: "automation", say: w("عمل يتكرر، أريده يعمل وحده", "Repeated work that should run itself", "دہرایا جانے والا کام خود چلے"), to: need("automation") },
    { id: "dashboard", say: w("لوحة لأرقامي", "A dashboard for my figures", "میرے اعداد کا ڈیش بورڈ"), to: need("dashboard") },
    { id: "digital", say: w("موقع أو تطبيق", "A website or an app", "ویب سائٹ یا ایپ"), to: need("digital") },
    { id: "engineering", say: w("مشروع إنشائي أو عقاري", "A construction or real-estate project", "تعمیراتی یا رئیل اسٹیٹ منصوبہ"), to: need("engineering") },
    { id: "more", say: w("شيء آخر", "Something else", "کچھ اور"), to: need("more") },
  ],
};
export const NEEDS: Readonly<Record<NeedId, Question>> = {
  docs: { id: "docs-size", ask: w("كم صفاً تقريباً سيكون في الجدول؟ كل بند في الفاتورة صف.", "About how many rows will the table have? Each line of an invoice is a row.", "جدول میں تقریباً کتنی قطاریں ہوں گی؟ انوائس کی ہر مد ایک قطار ہے۔"), choices: [
    { id: "100", say: w("حتى 100 صف", "Up to 100 rows", "100 قطاروں تک"), to: service("DOCS_TO_EXCEL_100") },
    { id: "500", say: w("من 101 إلى 500", "101 to 500", "101 سے 500"), to: service("DOCS_TO_EXCEL") },
    { id: "over", say: w("أكثر من 500", "More than 500", "500 سے زیادہ"), to: service("DOCS_TO_EXCEL"), quote: true },
    { id: "unsure", say: w("لا أعرف العدد", "I don't know", "معلوم نہیں"), to: service("DOCS_TO_EXCEL_100") },
  ] },
  automation: { id: "automation-what", ask: w("أي هذه أقرب إلى عملك؟", "Which of these is closest to your work?", "ان میں سے کون سا آپ کے کام کے قریب ہے؟"), choices: [
    { id: "flow", say: w("عمل كامل: فواتير أو طلبات أو مطابقة شهرية", "A whole job: invoices, requests or a monthly match", "پورا کام: انوائس، درخواستیں یا ماہانہ ملاپ"), to: service("SMALL_AUTOMATION") },
    { id: "task", say: w("مهمة واحدة في Google Sheets، مثل إرسال تقرير", "One task in Google Sheets, such as sending a report", "Google Sheets میں ایک کام، جیسے رپورٹ بھیجنا"), to: service("APPS_SCRIPT_TASK") },
    { id: "forms", say: w("استمارات ورقية تصير رقمية", "Paper forms made digital", "کاغذی فارم ڈیجیٹل بنیں"), to: service("DIGITAL_FORMS") },
    { id: "field", say: w("تطبيق جوال يسجل منه فريقي", "A phone app my team records with", "موبائل ایپ جس سے میری ٹیم اندراج کرے"), to: service("APPSHEET_APP") },
  ] },
  dashboard: { id: "dashboard-where", ask: w("أين تريد أن ترى اللوحة؟", "Where do you want to see it?", "آپ ڈیش بورڈ کہاں دیکھنا چاہتے ہیں؟"), choices: [
    { id: "excel", say: w("في Excel", "In Excel", "Excel میں"), to: service("EXCEL_DASHBOARD") },
    { id: "bi1", say: w("Power BI، صفحة واحدة", "Power BI, one page", "Power BI، ایک صفحہ"), to: service("POWER_BI_ONE_PAGE") },
    { id: "bi5", say: w("Power BI، حتى 5 صفحات", "Power BI, up to 5 pages", "Power BI، 5 صفحات تک"), to: service("POWER_BI") },
    { id: "report", say: w("تقرير ثابت كل أسبوع أو شهر", "A fixed report every week or month", "ہر ہفتے یا مہینے ایک مقررہ رپورٹ"), to: service("REPORT_TEMPLATE") },
    { id: "you-pick", say: w("لا يهم، اختاروا أنتم", "No preference, you choose", "کوئی فرق نہیں، آپ چنیں"), to: service("EXCEL_DASHBOARD") },
  ] },
  digital: { id: "digital-what", ask: w("ماذا تحتاج في الموقع أو التطبيق؟", "What do you need for the website or app?", "ویب سائٹ یا ایپ میں کیا چاہیے؟"), choices: [
    { id: "test", say: w("تختبرونه وتكشفون عيوبه", "Test it and find its faults", "اسے جانچیں اور خرابیاں ڈھونڈیں"), to: ai("AI_SITE_TEST") },
    { id: "repair", say: w("تصلحونه وتنشرونه", "Repair and publish it", "اسے ٹھیک کر کے شائع کریں"), to: ai("AI_APP_REPAIR") },
    { id: "build", say: w("تبنونه من البداية", "Build it from scratch", "اسے شروع سے بنائیں"), to: ai("AI_APPS") },
  ] },
  engineering: { id: "engineering-what", ask: w("أي عمل في المشروع؟", "Which part of the project?", "منصوبے کا کون سا کام؟"), choices: [
    { id: "schedule", say: w("الجدول الزمني (P6)", "The schedule (P6)", "شیڈول (P6)"), to: need("schedule") },
    named("CLAIM_REVIEW"), named("PROJECT_CASHFLOW"), named("RISK_REGISTER"),
    { id: "feasibility", say: w("دراسة جدوى", "A feasibility study", "فزیبلٹی اسٹڈی"), to: need("feasibility") },
  ] },
  schedule: { id: "schedule-what", ask: w("ماذا تحتاج في الجدول؟", "What does the schedule need?", "شیڈول میں کیا چاہیے؟"), choices: [
    { id: "small", say: w("بناء جدول حتى 300 نشاط", "Build one, up to 300 activities", "بنانا، 300 سرگرمیوں تک"), to: service("P6_SMALL") },
    { id: "medium", say: w("بناء جدول حتى 1,000 نشاط بالموارد", "Build one, up to 1,000 activities with resources", "بنانا، 1,000 سرگرمیوں تک وسائل کے ساتھ"), to: service("P6_MEDIUM") },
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
    named("AI_ADS"), named("PRESENTATIONS"), named("PRODUCT_PICTURES"), named("CV_WRITING"),
  ] },
};

/** The second question of a priced service: what decides whether its written price holds, or what we need to know to start. Its answer goes into the order's note. */
const SOURCE: Question = { id: "docs-source", ask: w("كيف تبدو أوراقك؟", "What are the papers like?", "کاغذات کیسے ہیں؟"), choices: [
  { id: "printed", say: w("نص مطبوع وواضح", "Printed and clear", "چھپے ہوئے اور واضح") },
  { id: "shapes", say: w("مطبوعة، بأكثر من شكل للجدول", "Printed, more than one table layout", "چھپے ہوئے، ایک سے زیادہ شکلیں"), quote: true },
  { id: "hand", say: w("فيها خط يد", "Some handwriting", "کچھ ہاتھ سے لکھے"), quote: true },
] };
const OFTEN: Question = { id: "often", ask: w("كم مرة تكرره؟", "How often do you repeat it?", "آپ اسے کتنی بار دہراتے ہیں؟"), choices: [
  { id: "daily", say: w("كل يوم", "Every day", "ہر روز") }, { id: "weekly", say: w("كل أسبوع", "Every week", "ہر ہفتے") }, { id: "monthly", say: w("كل شهر", "Every month", "ہر مہینے") },
] };
const DATA: Question = { id: "data", ask: w("أين بياناتك الآن؟", "Where is your data now?", "آپ کا ڈیٹا ابھی کہاں ہے؟"), choices: [
  { id: "one", say: w("ملف Excel واحد", "One Excel file", "ایک Excel فائل") }, { id: "many", say: w("عدة ملفات", "Several files", "کئی فائلیں") }, { id: "system", say: w("في نظام أو كاشير", "In a system or a till", "کسی سسٹم یا کاؤنٹر میں") },
] };
const SECOND: Readonly<Record<string, Question>> = { DOCS_TO_EXCEL_100: SOURCE, DOCS_TO_EXCEL: SOURCE, SMALL_AUTOMATION: OFTEN, APPS_SCRIPT_TASK: OFTEN, EXCEL_DASHBOARD: DATA, POWER_BI_ONE_PAGE: DATA, POWER_BI: DATA, REPORT_TEMPLATE: DATA };

// ── The conversation ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** What is known so far. `picks` are the taps in order; `words` what the visitor typed; `quote`: some answer lies outside the written price. */
export type Talk = { target: Target | null; picks: readonly { question: string; choice: string }[]; words: readonly string[]; quote: boolean; urgent: boolean; custom: boolean };
export const NEW_TALK: Talk = { target: null, picks: [], words: [], quote: false, urgent: false, custom: false };

/** The next question, or null when the talk has its result: an item, or a request described in the visitor's own words. */
export function nextQuestion(talk: Talk): Question | null {
  if (talk.custom) return null;
  const { target } = talk;
  if (!target) return FIRST;
  if (target.kind === "need") return NEEDS[target.id];
  const second = target.kind === "service" && !talk.quote ? SECOND[target.id] : undefined;
  return second && !talk.picks.some(pick => pick.question === second.id) ? second : null;
}
export function pick(talk: Talk, question: Question, choiceId: string): Talk {
  const choice = question.choices.find(one => one.id === choiceId);
  if (!choice) return talk;
  return { ...talk, target: choice.to ?? talk.target, quote: talk.quote || choice.quote === true, picks: [...talk.picks, { question: question.id, choice: choice.id }] };
}
/** A bare number typed at a question about size, as the answer it falls in: «200» or «٢٠٠ صف» at «how many rows». Any other question or longer words: null. */
export function numberFor(question: Question, words: string): string | null {
  if (question.id !== "docs-size") return null;
  const found = /^\D{0,8}(\d[\d,]*)\s*(?:صف|صفا|سطر|سطرا|rows?|lines?)?\D{0,4}$/i.exec(latinDigits(words).trim());
  if (!found) return null;
  const rows = Number(found[1].replace(/,/g, ""));
  return rows <= 0 ? null : rows <= 100 ? "100" : rows <= 500 ? "500" : "over";
}
/** A new need in the visitor's own words replaces the item, and keeps what they already wrote. */
export const aim = (talk: Talk, target: Target): Talk => ({ ...talk, target, quote: false, custom: false, picks: [] });
export const describe = (talk: Talk): Talk => ({ ...talk, target: null, custom: true });
export const QUESTIONS: readonly Question[] = [FIRST, ...Object.values(NEEDS), SOURCE, OFTEN, DATA];

/** The order's note, in the visitor's language: their own words first, then their taps, so the owner reads the whole request in one place. Never over the form's 500 letters. */
export function noteOf(talk: Talk, language: keyof ServiceWords, sayQuote: string): string {
  const taps = talk.picks.flatMap(({ question, choice }) => { const found = QUESTIONS.find(one => one.id === question)?.choices.find(one => one.id === choice); return found && question !== "need" ? [found.say[language]] : []; });
  const comma = language === "en" ? ", " : "، ";
  return [talk.words.join(" / ").slice(0, 330), taps.join(comma), talk.quote ? sayQuote : ""].filter(Boolean).join("\n").slice(0, 500);
}

/** Every item the questions can lead to, for the tests: nothing here may name an item the store does not have. */
export const reachable = (): Target[] => [...QUESTIONS.flatMap(question => question.choices.flatMap(choice => (choice.to ? [choice.to] : []))), ...TOPICS.map(topic => topic.to)];
