// Owner's review 2026-12-25 («تسوق حسب احتياجك»): the nine sections a buyer shops by, across the tools, the digital employees, the company platforms and
// the done-for-you services. An item may sit in more than one section. A section shows only what it really holds, with its real count, and a section with
// nothing in it is not shown. The words a buyer may type for each section feed the store's search (shared/storeSearch.ts).
export type StoreCategory = "ai" | "commerce" | "files" | "code" | "learning" | "design" | "engineering" | "invest" | "life";
type W = { ar: string; en: string; ur: string };

export const STORE_CATEGORIES: readonly { id: StoreCategory; title: W; items: readonly string[]; words: readonly string[] }[] = [
  {
    id: "ai", title: { ar: "الذكاء والأتمتة", en: "AI and automation", ur: "مصنوعی ذہانت اور آٹومیشن" },
    items: ["BOOKING_AGENT", "FOLLOW_UP_MANAGER", "RECRUITMENT_ASSISTANT", "SHIFT_PLANNER", "SUPPORT_AGENT", "MEETING_TO_ACTION", "COLLECTIONS", "AUTOPILOT",
      "SMALL_AUTOMATION", "APPS_SCRIPT_TASK", "DIGITAL_FORMS", "AI_EMPLOYEE", "AI_REPLIES", "AI_SUPPORT", "AI_VISIBILITY"],
    words: ["ذكاء", "ذكاء اصطناعي", "اتمتة", "أتمتة", "موظف رقمي", "بوت", "روبوت", "وكيل", "تلقائي", "مهام متكررة", "ai", "automation", "agent", "bot", "chatbot", "employee", "اے آئی", "آٹومیشن", "بوٹ", "خودکار"],
  },
  {
    id: "commerce", title: { ar: "التجارة والأرباح", en: "Trade and profit", ur: "تجارت اور منافع" },
    items: ["PROFIT_LENS", "MENU_PROFIT", "SHOP_STOCK", "QUOTE_BUILDER", "SMART_COMPARE", "CASHFLOW_SIMULATOR", "BRANCH_CLOSING"],
    words: ["ربح", "أرباح", "ارباح", "متجر", "محل", "مطعم", "منيو", "مخزون", "عرض سعر", "تسعير", "مورد", "موردين", "عمولة", "سلة", "profit", "shop", "store", "restaurant", "menu", "stock", "inventory", "quote", "price", "supplier", "منافع", "دکان", "ریستوران", "اسٹاک", "قیمت"],
  },
  {
    id: "files", title: { ar: "الملفات والتقارير", en: "Files and reports", ur: "فائلیں اور رپورٹس" },
    items: ["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "REPORT_FACTORY", "DECK_BUILDER", "DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL", "DATA_CLEANUP", "TECHNICAL_TRANSLATION", "POWER_BI",
      "POWER_BI_ONE_PAGE", "EXCEL_DASHBOARD", "REPORT_TEMPLATE", "AI_DOCUMENTS"],
    words: ["ملف", "ملفات", "فاتورة", "فواتير", "pdf", "وورد", "word", "اكسل", "إكسل", "excel", "جدول", "تقرير", "تقارير", "داشبورد", "لوحة", "power bi", "بيانات", "إدخال", "ترجمة",
      "file", "invoice", "invoices", "report", "dashboard", "data", "spreadsheet", "table", "translation", "فائل", "انوائس", "رپورٹ", "ڈیش بورڈ", "ڈیٹا", "ترجمہ"],
  },
  {
    id: "code", title: { ar: "البرمجة والتطبيقات", en: "Code and apps", ur: "پروگرامنگ اور ایپس" },
    items: ["SHOP_SITE", "APPSHEET_APP", "AI_APPS", "AI_APP_REPAIR", "AI_SITE_TEST"],
    words: ["برمجة", "تطبيق", "تطبيقات", "موقع", "مواقع", "كود", "خطأ برمجي", "اصلاح تطبيق", "app", "apps", "website", "site", "code", "bug", "fix", "appsheet", "ایپ", "ویب سائٹ", "کوڈ"],
  },
  {
    id: "learning", title: { ar: "التعليم والوظائف", en: "Learning and jobs", ur: "تعلیم اور ملازمت" },
    items: ["EXAM_BUILDER", "TEACHER_KIT", "CV_STUDIO", "CV_WRITING", "INTERVIEW_SIMULATOR", "ENGLISH_COACH", "SINNARA"],
    words: ["معلم", "معلمة", "مدرسة", "طالب", "اختبار", "امتحان", "تعليم", "سيرة ذاتية", "سيرة", "cv", "وظيفة", "مقابلة", "انجليزي", "إنجليزي", "teacher", "school", "exam", "test", "resume", "job", "interview", "english", "عمل حر", "فريلانس", "freelance",
      "استاد", "امتحان", "سی وی", "نوکری", "انٹرویو", "انگریزی"],
  },
  {
    id: "design", title: { ar: "التصميم والمحتوى", en: "Design and content", ur: "ڈیزائن اور مواد" },
    items: ["MONTHLY_CONTENT", "MARKETING_STAFF", "MONTH_PLAN", "AI_ADS", "MOTION_VIDEO", "MADE_FOR_YOU", "INVITATIONS", "MENU_DESIGN", "PRESENTATIONS", "PRODUCT_PICTURES", "VIEWER_3D"],
    words: ["تصميم", "بوربوينت", "باوربوينت", "powerpoint", "شرائح", "صور منتجات", "پاورپوائنٹ", "محتوى", "فيديو", "إعلان", "اعلان", "ثلاثي الأبعاد", "3d", "design", "content", "video", "ad", "ads", "ڈیزائن", "ویڈیو", "اشتہار"],
  },
  {
    id: "engineering", title: { ar: "الهندسة والمشاريع", en: "Engineering and projects", ur: "انجینئرنگ اور منصوبے" },
    items: ["TSL-CONTROL", "TSL-DOCS", "TSL-MONEY", "PMO", "DECK_BUILDER", "SCHEDULE_CHECK", "P6_MONTHLY_UPDATE", "P6_SMALL", "P6_MEDIUM", "TENDER_PROGRAMME", "EARNED_VALUE", "CLAIM_REVIEW",
      "PROJECT_CASHFLOW", "RISK_REGISTER"],
    words: ["مشروع", "مشاريع", "مقاولات", "مقاول", "هندسة", "جدول زمني", "p6", "primavera", "بريمافيرا", "مستخلص", "مستخلصات", "مناقصة", "مخاطر", "موقع العمل", "تسليم",
      "project", "construction", "contractor", "schedule", "claim", "tender", "risk", "engineering", "پروجیکٹ", "تعمیر", "ٹھیکیدار", "شیڈول"],
  },
  {
    id: "invest", title: { ar: "العقارات والاستثمار", en: "Property and investment", ur: "جائیداد اور سرمایہ کاری" },
    items: ["INVEST", "PROPERTY_SIMULATOR", "FEASIBILITY_BUILDER", "FEASIBILITY_STUDY"],
    words: ["عقار", "عقارات", "استثمار", "أرض", "ارض", "جدوى", "دراسة جدوى", "شقة", "إيجار", "ايجار", "تمويل", "property", "real estate", "investment", "feasibility", "land", "rent",
      "جائیداد", "سرمایہ", "فزیبلٹی", "کرایہ"],
  },
  {
    id: "life", title: { ar: "الحياة والأفراد", en: "Life and personal", ur: "زندگی اور ذاتی" },
    items: ["LIFE_BUDGET", "WEDDING_PLANNER", "TRAVEL_PLANNER"],
    words: ["راتب", "ميزانية", "مصروف", "مصاريف", "ادخار", "زواج", "عرس", "سفر", "رحلة", "budget", "salary", "saving", "wedding", "travel", "trip", "تنخواہ", "بجٹ", "شادی", "سفر"],
  },
];

export const categoriesOf = (id: string) => STORE_CATEGORIES.filter(category => category.items.includes(id)).map(category => category.id);

/** The store's old six sections (?need= in links already shared and on the product pages' bar) open the nearest of the nine. */
export const LEGACY_NEED: Readonly<Record<string, StoreCategory>> = { automation: "files", business: "commerce", agents: "ai", careers: "life", education: "learning", engineering: "engineering" };
export const categoryFromQuery = (search: string): StoreCategory | null => {
  const query = new URLSearchParams(search);
  const asked = query.get("section") ?? query.get("need") ?? "";
  return STORE_CATEGORIES.some(category => category.id === asked) ? asked as StoreCategory : LEGACY_NEED[asked] ?? null;
};
