// Owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services, apart from the tools. We do the work and the buyer receives a file.
// This file holds only what the store's list needs (names, groups, days, prices), so the first page stays light; each service's own words are in
// shared/storeServicePages.ts, loaded with the services pages.
//
// Prices: the owner's approved table (2026-12-21 «اعتمد الأسعار», «559 موافق», and 2026-12-22 «اعتمدها كلها»), in halalas before the 15% VAT. The services
// that already have a row in store_prices (`priced`) take the server's price wherever it has arrived, so a change he makes in the store's admin shows
// here; the others have no row yet and are held to the approved table by shared/storeServices.test.ts. Nothing here takes a payment.
import { FLAT_OPEN } from "./flatOpen";
import type { CatalogLanguage } from "./productCatalog";

export type ServiceWords = Record<CatalogLanguage, string>;
export type ServiceGroupId = "planning" | "dashboards" | "automation" | "data" | "cost" | "real-estate" | "ai";
export type StoreService = { id: string; group: ServiceGroupId; halalas: number; days: number; name: ServiceWords; priced?: true };
export type ServiceGroup = { id: ServiceGroupId; title: ServiceWords; line: ServiceWords };

const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });

// The groups any business can use come first, the engineering ones after them (owner, 2026-12-25 «ابدأ فوراً بالخدمات الخمس»).
export const SERVICE_GROUPS: readonly ServiceGroup[] = [
  { id: "automation", title: w("الأتمتة والتطبيقات", "Automation and apps", "آٹومیشن اور ایپس"), line: w("العمل الذي يتكرر كل أسبوع ينجز نفسه.", "The work you repeat every week does itself.", "ہر ہفتے دہرایا جانے والا کام خود ہو جاتا ہے۔") },
  { id: "data", title: w("البيانات والمستندات", "Data and documents", "ڈیٹا اور دستاویزات"), line: w("ملفات مبعثرة تصير جدولاً واحداً نظيفاً.", "Scattered files become one clean table.", "بکھری فائلیں ایک صاف جدول بن جاتی ہیں۔") },
  { id: "dashboards", title: w("اللوحات والتقارير", "Dashboards and reports", "ڈیش بورڈز اور رپورٹس"), line: w("أرقامك في صفحة تُقرأ في دقيقة.", "Your figures on a page you read in a minute.", "آپ کے اعداد ایک صفحے پر، ایک منٹ میں پڑھیں۔") },
  // the owner's order of 2026-12-23 («اريد ان تكون لدي هذه الخدمات»): its services are in AI_SERVICES below, each with its own state
  { id: "ai", title: w("خدمات الذكاء الاصطناعي", "AI services", "مصنوعی ذہانت کی خدمات"), line: w("كل خدمة بحالتها الحقيقية: ما تطلبه اليوم، وما نسعّره لك، وما نعمل عليه.", "Each service in its true state: what you can order today, what we price for you, and what we are working on.", "ہر سروس اپنی اصل حالت کے ساتھ: جو آج منگوا سکتے ہیں، جس کی قیمت لکھ کر دیتے ہیں، اور جس پر کام جاری ہے۔") },
  { id: "planning", title: w("التخطيط والجدولة", "Planning and scheduling", "منصوبہ بندی اور شیڈول"), line: w("جدول مشروعك يُبنى أو يُفحص أو يُحلَّل، على Primavera P6.", "Your project schedule built, checked or analysed, in Primavera P6.", "آپ کے پروجیکٹ کا شیڈول Primavera P6 میں بنایا، جانچا یا تجزیہ کیا جاتا ہے۔") },
  { id: "cost", title: w("التكلفة والمستخلصات", "Cost and payment claims", "لاگت اور ادائیگی کے بل"), line: w("تعرف الفرق بالريال قبل أن توقّع.", "Know the difference in riyals before you sign.", "دستخط سے پہلے ریال میں فرق جانیں۔") },
  { id: "real-estate", title: w("التطوير العقاري", "Real-estate development", "رئیل اسٹیٹ ڈیولپمنٹ"), line: w("كم تدفع في الأرض، ومتى يعود مالك.", "What to pay for the land, and when your money comes back.", "زمین کی کتنی قیمت دیں، اور رقم کب واپس آئے گی۔") },
];

export const STORE_SERVICES: readonly StoreService[] = [
  { id: "SCHEDULE_CHECK", group: "planning", halalas: 41900, days: 2, name: w("مراجعة جودة الجدول الزمني (P6) قبل التقديم", "Project schedule (P6) quality check before you submit", "جمع کرانے سے پہلے پروجیکٹ شیڈول (P6) کے معیار کی جانچ") },
  { id: "P6_MONTHLY_UPDATE", group: "planning", halalas: 41900, days: 3, priced: true, name: w("تحليل الجدول وتقرير التقدم والتأخير", "Schedule analysis with a progress and delay report", "شیڈول کا تجزیہ اور پیش رفت و تاخیر کی رپورٹ") },
  { id: "P6_SMALL", group: "planning", halalas: 111900, days: 5, priced: true, name: w("جدول P6 أساسي حتى 300 نشاط", "P6 baseline schedule, up to 300 activities", "P6 بنیادی شیڈول، 300 سرگرمیوں تک") },
  { id: "P6_MEDIUM", group: "planning", halalas: 277900, days: 10, priced: true, name: w("جدول P6 حتى 1,000 نشاط بالموارد والتكلفة", "P6 schedule up to 1,000 activities, with resources and cost", "P6 شیڈول 1,000 سرگرمیوں تک، وسائل اور لاگت کے ساتھ") },
  { id: "TENDER_PROGRAMME", group: "planning", halalas: 166900, days: 5, name: w("برنامج زمني ومنهجية لملف مناقصة", "Tender programme and method statement", "ٹینڈر کے لیے پروگرام اور طریقہ کار") },
  { id: "EARNED_VALUE", group: "planning", halalas: 83900, days: 3, name: w("تحليل القيمة المكتسبة (EVM)", "Earned value analysis (EVM)", "حاصل شدہ قدر کا تجزیہ (EVM)") },
  { id: "POWER_BI", group: "dashboards", halalas: 166900, days: 5, priced: true, name: w("لوحة Power BI حتى 5 صفحات", "Power BI dashboard, up to 5 pages", "Power BI ڈیش بورڈ، 5 صفحات تک") },
  { id: "POWER_BI_ONE_PAGE", group: "dashboards", halalas: 55900, days: 2, name: w("لوحة Power BI من صفحة واحدة", "One-page Power BI dashboard", "ایک صفحے کا Power BI ڈیش بورڈ") },
  { id: "EXCEL_DASHBOARD", group: "dashboards", halalas: 83900, days: 3, name: w("لوحة تفاعلية في Excel", "Interactive Excel dashboard", "Excel میں انٹرایکٹو ڈیش بورڈ") },
  { id: "REPORT_TEMPLATE", group: "dashboards", halalas: 83900, days: 3, name: w("قالب تقرير المشروع الأسبوعي أو الشهري", "Weekly or monthly project report template", "ہفتہ وار یا ماہانہ پروجیکٹ رپورٹ کا سانچہ") },
  { id: "SMALL_AUTOMATION", group: "automation", halalas: 111900, days: 5, priced: true, name: w("أتمتة سير عمل واحد", "One workflow automated", "ایک ورک فلو کی آٹومیشن") },
  { id: "APPS_SCRIPT_TASK", group: "automation", halalas: 41900, days: 2, name: w("سكربت Apps Script لمهمة واحدة", "Apps Script for one task", "ایک کام کے لیے Apps Script") },
  { id: "APPSHEET_APP", group: "automation", halalas: 222900, days: 10, name: w("تطبيق AppSheet صغير", "Small AppSheet app", "چھوٹی AppSheet ایپ") },
  { id: "DIGITAL_FORMS", group: "automation", halalas: 55900, days: 3, name: w("تحويل الاستمارات الورقية إلى نماذج رقمية", "Paper forms turned into digital forms", "کاغذی فارم کو ڈیجیٹل فارم میں بدلنا") },
  // the entry size (owner, 2026-12-25 «نعم، بالسعرين»: 199, and 279 urgent), after its cost was shown on a timed run
  { id: "DOCS_TO_EXCEL_100", group: "data", halalas: 19900, days: 2, name: w("تحويل المستندات إلى Excel حتى 100 صف", "Documents to Excel, up to 100 rows", "دستاویزات سے Excel، 100 قطاروں تک") },
  { id: "DOCS_TO_EXCEL", group: "data", halalas: 55900, days: 3, name: w("تحويل المستندات إلى Excel حتى 500 صف", "Documents to Excel, up to 500 rows", "دستاویزات سے Excel، 500 قطاروں تک") },
  { id: "DATA_CLEANUP", group: "data", halalas: 55900, days: 2, name: w("تنظيف وتوحيد ملف بيانات", "Data file cleaned and standardised", "ڈیٹا فائل کی صفائی اور یکسانیت") },
  { id: "TECHNICAL_TRANSLATION", group: "data", halalas: 55900, days: 3, name: w("ترجمة مستند فني بين العربية والإنجليزية", "Technical document translated, Arabic and English", "تکنیکی دستاویز کا ترجمہ، عربی اور انگریزی") },
  { id: "CLAIM_REVIEW", group: "cost", halalas: 59900, days: 3, name: w("مراجعة مستخلص مقاول", "Contractor payment claim review", "ٹھیکیدار کے بل کا جائزہ") },
  { id: "PROJECT_CASHFLOW", group: "cost", halalas: 83900, days: 3, name: w("نموذج التدفق النقدي للمشروع", "Project cash flow forecast", "پروجیکٹ کے نقد بہاؤ کا ماڈل") },
  { id: "RISK_REGISTER", group: "cost", halalas: 69900, days: 3, name: w("سجل المخاطر وخطة الاستجابة", "Risk register and response plan", "خطرات کا رجسٹر اور جوابی منصوبہ") },
  { id: "FEASIBILITY_STUDY", group: "real-estate", halalas: 138900, days: 5, priced: true, name: w("دراسة جدوى مبدئية لمشروع سكني", "Preliminary feasibility study, residential project", "رہائشی پروجیکٹ کی ابتدائی فزیبلٹی اسٹڈی") },
];

/** Where an AI service stands: `open` is ordered today, through priced services we already sell (`by`) or at a price of its own (FLAT_SERVICES below); `quote` is work we take on, its scope and price written
 *  for each buyer; `soon` is not sold yet, and the buyer may ask to be told. A state changes only when its proof is there (docs/STATE.md). */
export type AiState = "open" | "quote" | "soon";
export type AiService = { id: string; state: AiState; name: ServiceWords; by?: readonly string[] };
const flatState = (id: string): AiState => (FLAT_OPEN.includes(id) ? "open" : "soon");
export const AI_SERVICES: readonly AiService[] = [
  { id: "AI_EMPLOYEE", state: "open", by: ["APPS_SCRIPT_TASK", "SMALL_AUTOMATION"], name: w("موظف رقمي ينجز مهمة متكررة", "A digital employee for one repeated job", "دہرائے جانے والے کام کے لیے ڈیجیٹل ملازم") },
  { id: "AI_DOCUMENTS", state: "open", by: ["DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL", "DATA_CLEANUP", "POWER_BI_ONE_PAGE", "EXCEL_DASHBOARD"], name: w("تحليل البيانات وتحويل المستندات", "Data analysis and documents turned into tables", "ڈیٹا کا تجزیہ اور دستاویزات کی تبدیلی") },
  { id: "AI_APPS", state: FLAT_OPEN.includes("AI_APPS") ? "open" : "quote", name: w("تطبيق حجز أو موقع صغير لعملك", "A booking app or small website for your business", "آپ کے کاروبار کے لیے بکنگ ایپ یا چھوٹی ویب سائٹ") },
  { id: "AI_APP_REPAIR", state: "quote", name: w("إصلاح تطبيق بُني بالذكاء ونشره", "An AI-built app repaired and published", "AI سے بنی ایپ کی مرمت اور اشاعت") },
  { id: "AI_SITE_TEST", state: "quote", name: w("اختبار موقعك أو تطبيقك", "Your website or app tested", "آپ کی ویب سائٹ یا ایپ کی جانچ") },
  { id: "BRANCH_CLOSING", state: "open", by: ["SMALL_AUTOMATION"], name: w("إغلاق الفروع في تقرير واحد", "Every branch's closing in one report", "تمام شاخوں کی کلوزنگ ایک رپورٹ میں") },
  { id: "AI_ADS", state: flatState("AI_ADS"), name: w("فيديو إعلاني قصير لمنتجك أو خدمتك", "A short video ad for your product or service", "آپ کی پروڈکٹ یا سروس کا مختصر ویڈیو اشتہار") },
  // the owner's order of 2026-12-26 («Cash-In First»): ad videos, PowerPoint and product pictures are among its six lead services; each opens once it wins its
  // comparison with the general tools and has an approved price. The company profile stands alone (344, approved the same day); every other deck stays in development
  { id: "COMPANY_PROFILES", state: flatState("COMPANY_PROFILES"), name: w("ملف تعريفي لشركتك في PowerPoint", "Your company profile in PowerPoint", "آپ کی کمپنی کا پروفائل، PowerPoint میں") },
  { id: "PRESENTATIONS", state: "soon", name: w("عروض PowerPoint من ملفاتك", "PowerPoint decks from your files", "آپ کی فائلوں سے PowerPoint پریزنٹیشن") },
  { id: "PRODUCT_PICTURES", state: flatState("PRODUCT_PICTURES"), name: w("صور منتجاتك للمتجر والإعلان", "Product pictures for your store and ads", "اسٹور اور اشتہار کے لیے پروڈکٹ کی تصاویر") },
  { id: "CV_WRITING", state: flatState("CV_WRITING"), name: w("سيرة ذاتية جاهزة للتقديم", "A CV ready to send", "بھیجنے کے لیے تیار سی وی") },
  { id: "AI_SUPPORT", state: flatState("AI_SUPPORT"), name: w("مساعد يجيب عملاء متجرك بأجوبتك", "An assistant that answers your shop's customers with your answers", "اسسٹنٹ جو آپ کے گاہکوں کو آپ کے جوابات دے") },
  { id: "AI_VISIBILITY", state: "soon", name: w("الظهور في إجابات الذكاء (GEO)", "Being found in AI answers (GEO)", "AI کے جوابات میں ظاہر ہونا (GEO)") },
];
/** The services sold at one price that already holds the VAT, at one speed (owner, 2026-12-26: «موافق على الجميع» to a CV at 79 for one language and 129 for two,
 *  and a video ad at 99, three at 249 and a company profile at 344 in the order he passed on that evening): the figure he approved is the total the buyer pays,
 *  so it is written here as it stands and nothing adds to it. Each belongs to an AI service (`of`), whose page sells it. */
export type FlatService = { id: string; of: string; totalHalalas: number; days: number; name: ServiceWords; kind: ServiceWords };
export const FLAT_PRICES: readonly FlatService[] = [
  { id: "VIDEO_AD_ONE", of: "AI_ADS", totalHalalas: 9900, days: 2, name: w("فيديو إعلاني واحد", "One video ad", "ایک ویڈیو اشتہار"), kind: w("فيديو واحد", "One video", "ایک ویڈیو") },
  { id: "VIDEO_AD_THREE", of: "AI_ADS", totalHalalas: 24900, days: 3, name: w("ثلاثة فيديوهات إعلانية لمتجر واحد", "Three video ads for one store", "ایک اسٹور کے لیے تین ویڈیو اشتہار"), kind: w("ثلاثة فيديوهات لمتجر واحد", "Three videos, one store", "تین ویڈیوز، ایک اسٹور") },
  { id: "COMPANY_PROFILE", of: "COMPANY_PROFILES", totalHalalas: 34400, days: 4, name: w("ملف تعريفي لشركة، حتى 15 شريحة", "Company profile, up to 15 slides", "کمپنی پروفائل، 15 سلائیڈز تک"), kind: w("ملف تعريفي حتى 15 شريحة", "Company profile, up to 15 slides", "کمپنی پروفائل، 15 سلائیڈز تک") },
  { id: "CV_ONE_LANGUAGE", of: "CV_WRITING", totalHalalas: 7900, days: 2, name: w("سيرة ذاتية بلغة واحدة", "CV in one language", "ایک زبان میں سی وی"), kind: w("بلغة واحدة", "One language", "ایک زبان") },
  { id: "CV_TWO_LANGUAGES", of: "CV_WRITING", totalHalalas: 12900, days: 2, name: w("سيرة ذاتية بالعربية والإنجليزية", "CV in Arabic and English", "عربی اور انگریزی میں سی وی"), kind: w("بالعربية والإنجليزية", "Arabic and English", "عربی اور انگریزی") },
  // owner, 2026-12-27 «اكمل وطور موافق» to the services thread's prices: 79 for one product's three pictures, 249 for four products' twelve (drizzle/0092)
  { id: "PRODUCT_PICTURE_ONE", of: "PRODUCT_PICTURES", totalHalalas: 7900, days: 2, name: w("صور منتج واحد للمتجر والإعلان", "Pictures of one product for your store and ads", "اسٹور اور اشتہار کے لیے ایک پروڈکٹ کی تصاویر"), kind: w("منتج واحد، 3 صور", "One product, 3 pictures", "ایک پروڈکٹ، 3 تصاویر") },
  { id: "PRODUCT_PICTURES_FOUR", of: "PRODUCT_PICTURES", totalHalalas: 24900, days: 3, name: w("صور أربعة منتجات للمتجر والإعلان", "Pictures of four products for your store and ads", "اسٹور اور اشتہار کے لیے چار پروڈکٹس کی تصاویر"), kind: w("أربعة منتجات، 12 صورة", "Four products, 12 pictures", "چار پروڈکٹس، 12 تصاویر") },
  // owner, 2026-12-27 21:36 («موافق» to the four prices put to him): the assistant at 1,119 before VAT, 1,339 urgent; the booking app at 2,229, with no urgent order. Each speed is a row of its own
  { id: "SHOP_ASSISTANT", of: "AI_SUPPORT", totalHalalas: 128685, days: 5, name: w("مساعد يجيب عملاء متجرك", "Assistant that answers your shop's customers", "آپ کے اسٹور کے گاہکوں کو جواب دینے والا اسسٹنٹ"), kind: w("عادي", "Standard", "عام رفتار") },
  { id: "SHOP_ASSISTANT_URGENT", of: "AI_SUPPORT", totalHalalas: 153985, days: 3, name: w("مساعد يجيب عملاء متجرك، مستعجل", "Assistant that answers your shop's customers, urgent", "آپ کے اسٹور کے گاہکوں کو جواب دینے والا اسسٹنٹ، فوری"), kind: w("مستعجل", "Urgent", "فوری رفتار") },
  { id: "BOOKING_APP", of: "AI_APPS", totalHalalas: 256335, days: 10, name: w("تطبيق حجز أو موقع صغير، حتى 3 شاشات", "Booking app or small website, up to 3 screens", "بکنگ ایپ یا چھوٹی ویب سائٹ، 3 اسکرینوں تک"), kind: w("تطبيق أو موقع واحد", "One app or website", "ایک ایپ یا ویب سائٹ") },
];
/** Those a buyer can order today (flatOpen.ts); every list, price and form reads this one, so a closed service's price shows nowhere. */
export const FLAT_SERVICES: readonly FlatService[] = FLAT_PRICES.filter(service => FLAT_OPEN.includes(service.of));
export const FLAT_PAGES = [{ of: "AI_ADS", path: "/services/video-ad" }, { of: "COMPANY_PROFILES", path: "/services/company-profile" }, { of: "PRODUCT_PICTURES", path: "/services/product-pictures" }, { of: "AI_SUPPORT", path: "/services/shop-assistant" }, { of: "AI_APPS", path: "/services/booking-app" }, { of: "CV_WRITING", path: "/services/cv" }] as const;
export const flatById = (id: string | null | undefined) => FLAT_SERVICES.find(service => service.id === id) ?? null;
export const flatsOf = (ai: string | null | undefined) => FLAT_SERVICES.filter(service => service.of === ai);
/** The part of such a price that stands before the VAT, to the halala: the store says both beside every price (the approved /policies). */
export const flatBefore = (service: Pick<FlatService, "totalHalalas">) => Math.round((service.totalHalalas * 100) / 115);
export const aiServiceById = (id: string | null | undefined) => AI_SERVICES.find(service => service.id === id) ?? null;

export const SERVICES_PATH = "/services";
export const serviceGroupPath = (group: ServiceGroupId) => `${SERVICES_PATH}/${group}`;
/** A service's place on its group's page: P6_SMALL → p6-small. */
export const serviceAnchor = (id: string) => id.toLowerCase().replace(/_/g, "-");
export const servicePath = (service: Pick<StoreService, "id" | "group">) => `${serviceGroupPath(service.group)}#${serviceAnchor(service.id)}`;
/** The order form with this service already chosen in it; on the services page the same words come back as the service (orderedBy). */
export const serviceOrderPath = (service: Pick<StoreService, "id" | "group">) => `${serviceGroupPath(service.group)}#order-${serviceAnchor(service.id)}`;
export const orderedBy = (hash: string) => STORE_SERVICES.find(service => hash === `#order-${serviceAnchor(service.id)}`) ?? null;
export const aiServicePath = (service: Pick<AiService, "id">) => `${serviceGroupPath("ai")}#${serviceAnchor(service.id)}`;
/** The services with a page of their own: a worked sample the buyer can try and open (input beside output). */
export const SAMPLE_PATHS: Readonly<Record<string, string>> = { DOCS_TO_EXCEL_100: "/services/documents-to-excel", DOCS_TO_EXCEL: "/services/documents-to-excel", EXCEL_DASHBOARD: "/services/sales-dashboard", APPS_SCRIPT_TASK: "/services/invoice-reminders", AI_EMPLOYEE: "/services/invoice-reminders", AI_DOCUMENTS: "/services/documents-to-excel", AI_SITE_TEST: "/services/website-test", AI_APP_REPAIR: "/services/app-repair", BRANCH_CLOSING: "/services/branch-closing", ...Object.fromEntries(FLAT_PAGES.filter(page => FLAT_OPEN.includes(page.of)).map(page => [page.of, page.path])) };
/** The monthly match of till, bank and delivery app: an example of SMALL_AUTOMATION on its group's page. */
export const MONTH_MATCH_PATH = "/services/automation#month-match";
export const SAMPLE_PAGE_PATHS: readonly string[] = Array.from(new Set(Object.values(SAMPLE_PATHS)));
/** The services the store leads with. First only what can be ordered now: the 99 SAR video ad first, the store's lead offer until Jan 4 (owner's Cash-In First order, 2026-12-26; critic, 2026-12-28), then documents (its worked sample and lowest price),
 *  automation, the Excel dashboard, the video ad (99, opened that day), branch closing; each opens its own page. What is in development (LEAD_SOON: his «Cash-In First» services of 2026-12-26 and
 *  the CV) stands lower on the same page, with no price, and moves up by itself when it opens (flatOpen.ts). A Power BI dashboard joins once its final check is over (UNDER_CHECK).
 *  A priced one names the services its lowest price is read from; an AI one takes its price from FLAT_SERVICES, or its state from AI_SERVICES (`ai`). */
export type LeadService = { id: string; group: ServiceGroupId; from?: readonly string[]; ai?: string; path: string; name: ServiceWords; line: ServiceWords };
const lead = (id: string, ai: string, line: ServiceWords): LeadService => { const service = aiServiceById(ai)!; return { id, group: "ai", ai, path: SAMPLE_PATHS[ai] ?? aiServicePath(service), name: service.name, line }; };
const LEADS: readonly LeadService[] = [
  lead("ad-videos", "AI_ADS", w("ترسل صور منتجك وسعره، وتستلم فيديو جاهزاً للنشر بثلاثة مقاسات.", "Send your product's photos and price, and get a video ready to post in three sizes.", "پروڈکٹ کی تصاویر اور قیمت بھیجیں، تین سائز میں پوسٹ کے لیے تیار ویڈیو لیں۔")),
  { id: "documents", group: "data", from: ["DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"], path: SAMPLE_PATHS.DOCS_TO_EXCEL, name: w("تحويل المستندات إلى Excel", "Documents to Excel", "دستاویزات سے Excel"), line: w("فواتير وسندات ممسوحة تصير جدولاً مطابقاً لمصدره.", "Scanned invoices and notes become a table matched to its source.", "اسکین شدہ انوائس اور رسیدیں ماخذ سے ملا ہوا جدول بنتی ہیں۔") },
  { id: "automation", group: "automation", from: ["APPS_SCRIPT_TASK", "SMALL_AUTOMATION"], path: "/services/automation", name: w("أتمتة مهمة متكررة", "A repeated job, automated", "دہرائے جانے والے کام کی آٹومیشن"), line: w("فواتير مورديك كل أسبوع، ومطابقة الكاشير والبنك كل شهر.", "Your suppliers' invoices each week, and till and bank matched each month.", "سپلائرز کی انوائس ہر ہفتے، اور کاؤنٹر اور بینک کا ملاپ ہر ماہ۔") },
  { id: "dashboards", group: "dashboards", from: ["EXCEL_DASHBOARD"], path: SAMPLE_PATHS.EXCEL_DASHBOARD, name: w("لوحة تفاعلية في Excel", "An interactive Excel dashboard", "Excel میں انٹرایکٹو ڈیش بورڈ"), line: w("أرقامك في صفحة واحدة تُقرأ في دقيقة.", "Your figures on one page you read in a minute.", "آپ کے اعداد ایک صفحے پر، ایک منٹ میں پڑھے جائیں۔") },
  { id: "branch-closing", group: "automation", from: ["SMALL_AUTOMATION"], path: SAMPLE_PATHS.BRANCH_CLOSING, name: aiServiceById("BRANCH_CLOSING")!.name, line: w("إقفالات فروعك كل ليلة في تقرير واحد.", "Your branches' closings each night, in one report.", "آپ کی شاخوں کی ہر رات کی کلوزنگ، ایک رپورٹ میں۔") },
  FLAT_OPEN.includes("COMPANY_PROFILES")
    ? lead("presentations", "COMPANY_PROFILES", w("نراجع أرقامك مع بعضها، ثم نصمم ملفاً تعدّله بنفسك.", "We check your figures against each other, then design a profile you can edit.", "ہم آپ کے اعداد آپس میں ملاتے ہیں، پھر ایسا پروفائل بناتے ہیں جسے آپ بدل سکیں۔"))
    : lead("presentations", "PRESENTATIONS", w("عرض مرتب من ملفك، لاجتماع أو دورة أو درس.", "An ordered deck from your file, for a meeting, a course or a lesson.", "آپ کی فائل سے مرتب پریزنٹیشن، میٹنگ، کورس یا سبق کے لیے۔")),
  lead("product-pictures", "PRODUCT_PICTURES", w("صورة منتجك كما هو، بخلفية تصلح للمتجر والإعلان.", "Your product as it is, on a background fit for a store or an ad.", "آپ کی پروڈکٹ جیسی ہے، اسٹور یا اشتہار کے لائق پس منظر پر۔")),
  ...(FLAT_OPEN.includes("AI_SUPPORT") ? [lead("shop-assistant", "AI_SUPPORT", w("يجيب زبائنك عن التوصيل والإرجاع بأجوبتك، ويحيل الباقي إليك.", "Answers your customers on delivery and returns with your answers, and passes the rest to you.", "گاہکوں کو ڈیلیوری اور واپسی پر آپ کے جوابات دے، اور باقی آپ تک پہنچائے۔"))] : []),
  ...(FLAT_OPEN.includes("AI_APPS") ? [lead("booking-app", "AI_APPS", w("يحجز زبونك الوقت المتاح بنفسه، وترى يومك في شاشة واحدة.", "Your customer books a free time, and you see your day on one screen.", "گاہک خالی وقت خود بک کرے، اور آپ اپنا دن ایک اسکرین پر دیکھیں۔"))] : []),
  lead("cv", "CV_WRITING", w("خبرتك مرتبة في صفحة أو صفحتين، بالعربية أو الإنجليزية.", "Your experience in order on one or two pages, in Arabic or English.", "آپ کا تجربہ ایک یا دو صفحوں پر مرتب، عربی یا انگریزی میں۔")),
];
const today = (service: LeadService) => Boolean(service.from || flatsOf(service.ai).length);
export const LEAD_SERVICES: readonly LeadService[] = LEADS.filter(today);
export const LEAD_SOON: readonly LeadService[] = LEADS.filter(service => !today(service));
export const serviceById = (id: string | null | undefined) => STORE_SERVICES.find(service => service.id === id) ?? null;
export const servicesOf = (group: ServiceGroupId) => STORE_SERVICES.filter(service => service.group === group);

/** Services in their final check (owner's priorities, 2026-12-26: Primavera P6 and Power BI «فحص واعتماد عاجل», cost control «فحص واعتماد»): their pages say so, and take requests for a quote, until the
 *  quality verdict. A service leaves this list only when that verdict is in. The approved prices stay as they are. */
export const UNDER_CHECK: readonly string[] = ["SCHEDULE_CHECK", "P6_MONTHLY_UPDATE", "P6_SMALL", "P6_MEDIUM", "TENDER_PROGRAMME", "EARNED_VALUE", "POWER_BI", "POWER_BI_ONE_PAGE"];
export const underCheck = (id: string | null | undefined) => Boolean(id) && UNDER_CHECK.includes(id!);

type PriceRow = { sku: string; amountHalalas: number | null; offer?: { netHalalas: number | null } | null };
/** What a service costs today, before VAT: the server's price (after an open offer) where it sells the service by a price row, else the approved price. */
export function serviceHalalas(service: StoreService, rows: readonly PriceRow[] = []): number {
  const row = service.priced ? rows.find(candidate => candidate.sku === service.id) : undefined;
  return row?.offer?.netHalalas ?? row?.amountHalalas ?? service.halalas;
}

// Two speeds for every priced service (owner, 2026-12-24 20:42 UTC «اعتمدها», after refusing 50% as too much): urgent is about a fifth more, in a price ending
// in 9, and never less than 80 SAR more. The nine prices of the services today are written out: five are his own words, four follow them in the same
// proportion (the list sent to him the same evening). A price he changes in the store's admin gets its urgent price from the rule. The clock of both speeds
// starts when the payment and all the files have arrived.
export type ServiceSpeed = "normal" | "urgent";
export const SERVICE_SPEEDS: readonly ServiceSpeed[] = ["normal", "urgent"];
const URGENT_PRICES: Readonly<Record<number, number>> = { 19900: 27900, 41900: 49900, 55900: 66900, 69900: 83900, 83900: 99900, 111900: 133900, 138900: 166900, 166900: 199900, 222900: 266900, 277900: 332900 };
const URGENT_LEAST = 8000;
export const urgentHalalas = (halalas: number) => URGENT_PRICES[halalas] ?? Math.max(halalas + URGENT_LEAST, (Math.floor((Math.floor((halalas * 12) / 1000) - 9) / 10) * 10 + 9) * 100);
/** Two or three days become one; five become three, ten become five. */
export const urgentDays = (days: number) => (days <= 3 ? 1 : Math.ceil(days / 2));
export const speedHalalas = (service: StoreService, speed: ServiceSpeed, rows: readonly PriceRow[] = []) => { const halalas = serviceHalalas(service, rows); return speed === "urgent" ? urgentHalalas(halalas) : halalas; };
export const speedDays = (service: Pick<StoreService, "days">, speed: ServiceSpeed) => (speed === "urgent" ? urgentDays(service.days) : service.days);

/** «يومان», «3 أيام», «10 أيام»: a number of working days in the reader's language. */
export function workingDays(days: number, language: CatalogLanguage): string {
  if (language === "en") return `${days} working ${days === 1 ? "day" : "days"}`;
  if (language === "ur") return `${days} کاروباری دن`;
  return days === 1 ? "يوم عمل واحد" : days === 2 ? "يومان (2) من أيام العمل" : days <= 10 ? `${days} أيام عمل` : `${days} يوم عمل`;
}
