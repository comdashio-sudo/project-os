// Owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services, apart from the tools. We do the work and the buyer receives a file.
// This file holds only what the store's list needs (names, groups, days, prices), so the first page stays light; each service's own words are in
// shared/storeServicePages.ts, loaded with the services pages.
//
// Prices: the owner's approved table (2026-12-21 «اعتمد الأسعار», «559 موافق», and 2026-12-22 «اعتمدها كلها»), in halalas before the 15% VAT. The services
// that already have a row in store_prices (`priced`) take the server's price wherever it has arrived, so a change he makes in the store's admin shows
// here; the others have no row yet and are held to the approved table by shared/storeServices.test.ts. Nothing here takes a payment.
import { FLAT_HELD, FLAT_OPEN } from "./flatOpen";
import { launchOf, oneLaunchEach, type LaunchRow } from "./launchOffers";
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
  { id: "EXCEL_DASHBOARD", group: "dashboards", halalas: 83900, days: 3, name: w("اعرف مبيعاتك ومصاريفك من صفحة واحدة", "See your sales and costs on one page", "اپنی فروخت اور اخراجات ایک صفحے پر دیکھیں") },
  { id: "REPORT_TEMPLATE", group: "dashboards", halalas: 83900, days: 3, name: w("تقريرك الأسبوعي يكتب نفسه من جدول تملؤه", "Your weekly report writes itself from a table you fill", "ہفتہ وار رپورٹ آپ کے بھرے ہوئے جدول سے خود بنتی ہے") },
  { id: "SMALL_AUTOMATION", group: "automation", halalas: 111900, days: 5, priced: true, name: w("عمل متكرر من أوله إلى آخره، يمشي وحده", "A repeated job, start to finish, that runs by itself", "دہرایا جانے والا کام، شروع سے آخر تک خود چلے") },
  { id: "APPS_SCRIPT_TASK", group: "automation", halalas: 41900, days: 2, name: w("مهمة تعيدها كل يوم، تنجز نفسها", "A task you repeat every day, done by itself", "روز دہرایا جانے والا ایک کام، جو خود ہو جائے") },
  { id: "APPSHEET_APP", group: "automation", halalas: 222900, days: 10, name: w("تطبيق لإدارة عملك من الجوال", "An app to run your work from the phone", "موبائل سے اپنا کام چلانے کی ایپ") },
  { id: "DIGITAL_FORMS", group: "automation", halalas: 55900, days: 3, name: w("أوراقك تُعبّأ من الجوال وتصل مرتبة", "Your paper forms, filled on the phone and kept in order", "آپ کے کاغذی فارم موبائل پر بھریں، ترتیب سے پہنچیں") },
  // the entry size (owner, 2026-12-25 «نعم، بالسعرين»: 199, and 279 urgent), after its cost was shown on a timed run
  { id: "DOCS_TO_EXCEL_100", group: "data", halalas: 19900, days: 2, name: w("فواتيرك وأوراقك في جدول واحد مرتب، حتى 100 سطر", "Your invoices and papers in one tidy table, up to 100 rows", "آپ کی انوائس اور کاغذات ایک مرتب جدول میں، 100 سطروں تک") },
  { id: "DOCS_TO_EXCEL", group: "data", halalas: 55900, days: 3, name: w("فواتيرك وأوراقك في جدول واحد مرتب، حتى 500 سطر", "Your invoices and papers in one tidy table, up to 500 rows", "آپ کی انوائس اور کاغذات ایک مرتب جدول میں، 500 سطروں تک") },
  { id: "DATA_CLEANUP", group: "data", halalas: 55900, days: 2, name: w("نظّف ملف عملائك من المكرر والأخطاء", "Your customer file, cleared of repeats and mistakes", "آپ کی کسٹمر فائل، دہرائے ہوئے ناموں اور غلطیوں سے پاک") },
  { id: "TECHNICAL_TRANSLATION", group: "data", halalas: 55900, days: 3, name: w("ملفاتك الفنية بالعربية والإنجليزية", "Your technical files in Arabic and English", "آپ کی تکنیکی فائلیں عربی اور انگریزی میں") },
  { id: "CLAIM_REVIEW", group: "cost", halalas: 59900, days: 3, name: w("اكتشف أخطاء المستخلصات والكميات قبل اعتماد الدفعة", "Find the errors in a contractor's claim before you approve the payment", "ادائیگی منظور کرنے سے پہلے ٹھیکیدار کے بل کی غلطیاں جانیں") },
  { id: "PROJECT_CASHFLOW", group: "cost", halalas: 83900, days: 3, name: w("هل تكفيك السيولة حتى نهاية المشروع؟", "Will your cash last to the end of the project?", "کیا نقد رقم پروجیکٹ کے آخر تک کافی رہے گی؟") },
  { id: "RISK_REGISTER", group: "cost", halalas: 69900, days: 3, name: w("ما الذي قد يؤخر مشروعك أو يخسّرك؟", "What could delay your project or cost you money?", "کیا چیز پروجیکٹ میں تاخیر یا نقصان کر سکتی ہے؟") },
  { id: "FEASIBILITY_STUDY", group: "real-estate", halalas: 138900, days: 5, priced: true, name: w("احسب ربح مشروعك السكني قبل أن تشتري الأرض", "Work out your housing project's profit before you buy the land", "زمین خریدنے سے پہلے رہائشی پروجیکٹ کا منافع جانیں") },
];

/** Where an AI service stands: `open` is ordered today, through priced services we already sell (`by`) or at a price of its own (FLAT_SERVICES below); `quote` is work we take on, its scope and price written
 *  for each buyer; `soon` is not sold yet, and the buyer may ask to be told. A state changes only when its proof is there (docs/STATE.md). */
export type AiState = "open" | "quote" | "soon";
export type AiService = { id: string; state: AiState; name: ServiceWords; by?: readonly string[] };
const flatState = (id: string): AiState => (FLAT_OPEN.includes(id) ? "open" : "soon");
export const AI_SERVICES: readonly AiService[] = [
  { id: "AI_EMPLOYEE", state: "open", by: ["APPS_SCRIPT_TASK", "SMALL_AUTOMATION"], name: w("مهمة تعيدها كل يوم، تنجز نفسها", "A task you repeat every day, done by itself", "روز دہرایا جانے والا ایک کام، جو خود ہو جائے") },
  { id: "AI_DOCUMENTS", state: "open", by: ["DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL", "DATA_CLEANUP", "POWER_BI_ONE_PAGE", "EXCEL_DASHBOARD"], name: w("فواتيرك وأوراقك في جدول واحد مرتب", "Your invoices and papers in one tidy table", "آپ کی انوائس اور کاغذات ایک مرتب جدول میں") },
  { id: "AI_APPS", state: FLAT_OPEN.includes("AI_APPS") ? "open" : "quote", name: w("زبونك يحجز موعده بنفسه من الجوال", "Your customers book their own appointments from a phone", "آپ کا گاہک موبائل سے خود وقت بک کرے") },
  { id: "AI_APP_REPAIR", state: "quote", name: w("تطبيق بنيته بالذكاء الاصطناعي ولا يعمل لعملائك؟ نصلحه وننشره", "Built an app with AI and it fails your customers? We repair and publish it", "AI سے بنی ایپ گاہکوں کے لیے نہیں چلتی؟ ہم ٹھیک کر کے شائع کرتے ہیں") },
  { id: "AI_SITE_TEST", state: "quote", name: w("نجرّب موقعك كأننا زبون، ونعطيك أعطاله بالصور", "We try your website as a customer and show you its faults in pictures", "ہم گاہک بن کر آپ کی ویب سائٹ آزماتے ہیں اور خرابیاں تصاویر میں دیتے ہیں") },
  { id: "BRANCH_CLOSING", state: "open", by: ["SMALL_AUTOMATION"], name: w("مبيعات كل فروعك في تقرير واحد كل ليلة", "All your branches' sales in one report every night", "آپ کی تمام شاخوں کی فروخت ہر رات ایک رپورٹ میں") },
  { id: "AI_ADS", state: flatState("AI_ADS"), name: w("فيديو إعلاني من صور جوالك", "A video ad from your phone photos", "موبائل کی تصاویر سے ویڈیو اشتہار") },
  // the owner's order of 2026-12-26 («Cash-In First»): ad videos, PowerPoint and product pictures are among its six lead services; each opens once it wins its
  // comparison with the general tools and has an approved price. The company profile stands alone (344, approved the same day); every other deck stays in development
  { id: "COMPANY_PROFILES", state: flatState("COMPANY_PROFILES"), name: w("ملف تعريفي لشركتك في PowerPoint", "Your company profile in PowerPoint", "آپ کی کمپنی کا پروفائل، PowerPoint میں") },
  { id: "PRESENTATIONS", state: flatState("PRESENTATIONS"), name: w("عروض PowerPoint من ملفاتك", "PowerPoint decks from your files", "آپ کی فائلوں سے PowerPoint پریزنٹیشن") },
  { id: "PRODUCT_PICTURES", state: flatState("PRODUCT_PICTURES"), name: w("ثلاث صور احترافية من صورة جوالك", "Three professional pictures from your phone photo", "موبائل کی ایک تصویر سے تین پیشہ ورانہ تصاویر") },
  { id: "MONTHLY_CONTENT", state: flatState("MONTHLY_CONTENT"), name: w("محتوى شهر كامل لمحلك", "A month of content for your shop", "آپ کی دکان کے لیے پورے مہینے کا مواد") },
  { id: "SHOP_SITE", state: flatState("SHOP_SITE"), name: w("موقع لمحلك من صفحة واحدة", "A one-page website for your business", "آپ کے کاروبار کی ایک صفحے کی ویب سائٹ") },
  { id: "MONTH_PLAN", state: flatState("MONTH_PLAN"), name: w("خطة شهر لتيك توك محلك، 12 منشوراً", "A month's TikTok plan for your shop, 12 posts", "آپ کی دکان کے لیے TikTok کا ماہانہ پلان، 12 پوسٹس") },
  { id: "MARKETING_STAFF", state: flatState("MARKETING_STAFF"), name: w("مغناطيس: موظف التسويق لمتجرك", "Magnet: the AI marketing worker for your shop", "مقناطیس: آپ کی دکان کا AI مارکیٹنگ ملازم") },
  // owner, 2027-01-02 (the two agents on the site): closed, and in no list at all, until its blind test is won and its price has his own yes. flatOpen.ts opens it
  ...(FLAT_OPEN.includes("SINNARA") ? [{ id: "SINNARA", state: flatState("SINNARA"), name: w("صنّارة: طلبات العمل الحر المناسبة لك كل يوم", "Sinnara: the freelance requests that fit you, every day", "صنّارہ: ہر روز آپ کے لیے مناسب فری لانس کام") }] : []),
  { id: "MOTION_VIDEO", state: flatState("MOTION_VIDEO"), name: w("فيديو موشن حتى دقيقة", "A motion video of up to a minute", "ایک منٹ تک کی موشن ویڈیو") },
  { id: "MADE_FOR_YOU", state: flatState("MADE_FOR_YOU"), name: w("فيديو أو عرض تقديمي حسب طلبك", "A video or presentation made to your request", "آپ کی فرمائش پر ویڈیو یا پریزنٹیشن") },
  { id: "INVITATIONS", state: flatState("INVITATIONS"), name: w("دعوة أو بروشور أو إعلان، فيديو وصورة", "An invitation, brochure or short ad, as a video and a picture", "دعوت، بروشر یا مختصر اشتہار، ویڈیو اور تصویر") },
  { id: "MENU_DESIGN", state: flatState("MENU_DESIGN"), name: w("منيو مطعمك أو مقهاك، جاهز للطباعة والجوال", "Your restaurant or café menu, ready to print and share", "آپ کے ریستوران یا کیفے کا مینو، پرنٹ اور موبائل کے لیے تیار") },
  { id: "CV_WRITING", state: flatState("CV_WRITING"), name: w("سيرتك الذاتية، مكتوبة من خبرتك", "Your CV, written from your own experience", "آپ کی سی وی، آپ کے تجربے سے لکھی ہوئی") },
  { id: "AI_SUPPORT", state: flatState("AI_SUPPORT"), name: w("مساعد يرد على أسئلة زبائن متجرك", "An assistant that answers your shop's customers", "آپ کے اسٹور کے گاہکوں کو جواب دینے والا اسسٹنٹ") },
  { id: "AI_REPLIES", state: flatState("AI_REPLIES"), name: w("وكيل ذكاء يحسب السعر ويكتب ردودك", "An AI agent that prices and writes your replies", "AI ایجنٹ جو قیمت نکالے اور جواب لکھے") },
  { id: "AI_VISIBILITY", state: flatState("AI_VISIBILITY"), name: w("موقعك يعطي الذكاء والزبون جواباً واحداً", "Your website gives AI and customers one answer", "آپ کی ویب سائٹ AI اور گاہک کو ایک ہی جواب دے") },
];
/** The services sold at one price that already holds the VAT, at one speed (owner, 2026-12-26: «موافق على الجميع» to a CV at 79 for one language and 129 for two,
 *  and a video ad at 99, three at 249 and a company profile at 344 in the order he passed on that evening): the figure he approved is the total the buyer pays,
 *  so it is written here as it stands and nothing adds to it. Each belongs to an AI service (`of`), whose page sells it. */
export type FlatService = { id: string; of: string; /** Priced by the page's calculator (shared/postsPlan.ts), not a choice of its own: its row lets an order be confirmed at the approved total, and it shows in no list. */ calculator?: true; /** A second page that sells the same row: «اطلب ما تحتاجه» offers the video beside the deck. */ also?: string; totalHalalas: number; days: number; name: ServiceWords; kind: ServiceWords; /** Several of another one: while that one's launch price stands, buying it singly costs less, so this waits. */ several?: string; /** What the set asks for and gives beyond the single one, said beside its price. */ terms?: ServiceWords; /** Delivered in batches: `days` is when the first one arrives. */ batches?: true; /** Counted in hours on any day of the week, so `days` is not what the buyer reads. */ hours?: number };
export const FLAT_PRICES: readonly FlatService[] = [
  // owner, 2026-12-28 20:54 («أوافق على اعتماد الأسعار التسعة»): the launch offers. Each one's launch total and its number of places are in shared/launchOffers.ts; here is its price after them
  { id: "AD_TEMPLATE", of: "AI_ADS", totalHalalas: 4900, days: 1, name: w("إعلان جاهز باسم متجرك", "A ready-made ad in your shop's name", "آپ کے اسٹور کے نام سے تیار اشتہار"), kind: w("إعلان على تصميم جاهز", "An ad on a ready design", "تیار ڈیزائن پر اشتہار") },
  { id: "VIDEO_AD_ONE", of: "AI_ADS", totalHalalas: 9900, days: 2, name: w("فيديو إعلاني واحد", "One video ad", "ایک ویڈیو اشتہار"), kind: w("فيديو واحد مصمم لمنتجك", "One video designed for your product", "آپ کی پروڈکٹ کے لیے بنی ایک ویڈیو") },
  { id: "VIDEO_AD_THREE", of: "AI_ADS", totalHalalas: 24900, days: 3, name: w("ثلاثة فيديوهات إعلانية لمتجر واحد", "Three video ads for one store", "ایک اسٹور کے لیے تین ویڈیو اشتہار"), kind: w("ثلاثة فيديوهات لمتجر واحد", "Three videos, one store", "تین ویڈیوز، ایک اسٹور"), several: "VIDEO_AD_ONE", terms: w("ثلاثة منتجات، أو منتج واحد بثلاث بدايات مختلفة، وموادها كلها دفعة واحدة. وجولتا تعديل للثلاثة معاً.", "Three products, or one product with three different openings, everything sent at once. Two revision rounds for the three together.", "تین پروڈکٹس، یا ایک پروڈکٹ تین مختلف آغاز کے ساتھ، سب مواد ایک ساتھ۔ تینوں پر ملا کر دو بار ترمیم۔") },
  { id: "COMPANY_PROFILE", of: "COMPANY_PROFILES", totalHalalas: 34400, days: 4, name: w("ملف تعريفي لشركة، حتى 15 شريحة", "Company profile, up to 15 slides", "کمپنی پروفائل، 15 سلائیڈز تک"), kind: w("ملف تعريفي حتى 15 شريحة", "Company profile, up to 15 slides", "کمپنی پروفائل، 15 سلائیڈز تک") },
  { id: "DECK_FROM_FILES", of: "PRESENTATIONS", totalHalalas: 34400, days: 3, name: w("عرض PowerPoint من ملفاتك، حتى 15 شريحة", "A PowerPoint deck from your files, up to 15 slides", "آپ کی فائلوں سے پریزنٹیشن، 15 سلائیڈز تک"), kind: w("عرض حتى 15 شريحة", "A deck of up to 15 slides", "15 سلائیڈز تک کی پریزنٹیشن") },
  { id: "CV_ONE_LANGUAGE", of: "CV_WRITING", totalHalalas: 4900, days: 1, hours: 24 /* owner, 2027-01-01: 24 hours from the money and the complete answers, any day of the week */, name: w("سيرة ذاتية بلغة واحدة", "CV in one language", "ایک زبان میں سی وی"), kind: w("بلغة واحدة", "One language", "ایک زبان") },
  { id: "CV_TWO_LANGUAGES", of: "CV_WRITING", totalHalalas: 12900, days: 2, name: w("سيرة ذاتية بالعربية والإنجليزية", "CV in Arabic and English", "عربی اور انگریزی میں سی وی"), kind: w("بالعربية والإنجليزية", "Arabic and English", "عربی اور انگریزی") },
  // owner, 2026-12-27 «اكمل وطور موافق» to the services thread's prices: 79 for one product's three pictures, 249 for four products' twelve (drizzle/0092)
  { id: "PRODUCT_PICTURE_ONE", of: "PRODUCT_PICTURES", totalHalalas: 7900, days: 2, name: w("صور منتج واحد للمتجر والإعلان", "Pictures of one product for your store and ads", "اسٹور اور اشتہار کے لیے ایک پروڈکٹ کی تصاویر"), kind: w("منتج واحد، 3 صور", "One product, 3 pictures", "ایک پروڈکٹ، 3 تصاویر") },
  { id: "PRODUCT_PICTURES_FOUR", of: "PRODUCT_PICTURES", totalHalalas: 24900, days: 3, name: w("صور أربعة منتجات للمتجر والإعلان", "Pictures of four products for your store and ads", "اسٹور اور اشتہار کے لیے چار پروڈکٹس کی تصاویر"), kind: w("أربعة منتجات، 12 صورة", "Four products, 12 pictures", "چار پروڈکٹس، 12 تصاویر"), several: "PRODUCT_PICTURE_ONE", terms: w("متجر واحد، وصور المنتجات الأربعة وأسعارها دفعة واحدة.", "One store, with the four products' photos and prices sent at once.", "ایک ہی اسٹور، اور چاروں پروڈکٹس کی تصاویر اور قیمتیں ایک ساتھ۔") },
  // owner, 2026-12-27 21:36 («موافق» to the four prices put to him): the assistant at 1,119 before VAT, 1,339 urgent; the booking app at 2,229, with no urgent order. Each speed is a row of its own
  { id: "SHOP_ASSISTANT", of: "AI_SUPPORT", totalHalalas: 128685, days: 5, name: w("مساعد يجيب عملاء متجرك", "Assistant that answers your shop's customers", "آپ کے اسٹور کے گاہکوں کو جواب دینے والا اسسٹنٹ"), kind: w("عادي", "Standard", "عام رفتار") },
  { id: "SHOP_ASSISTANT_URGENT", of: "AI_SUPPORT", totalHalalas: 153985, days: 3, name: w("مساعد يجيب عملاء متجرك، مستعجل", "Assistant that answers your shop's customers, urgent", "آپ کے اسٹور کے گاہکوں کو جواب دینے والا اسسٹنٹ، فوری"), kind: w("مستعجل", "Urgent", "فوری رفتار") },
  // owner, 2026-12-30 20:35 UTC («نعم، أضف الثلاثة»): the reply agent and the website put right at 199 for their first 10 paid orders, then 349; the deck from files at 344 (drizzle/0096)
  { id: "SHOP_REPLY_AGENT", of: "AI_REPLIES", totalHalalas: 34900, days: 3, name: w("وكيل ذكاء يكتب ردود محلك بأسعارك", "AI agent that writes your shop's replies with your prices", "AI ایجنٹ جو آپ کی قیمتوں سے جواب لکھے"), kind: w("مهمة واحدة: الرد والسعر", "One job: the reply and the price", "ایک کام: جواب اور قیمت") },
  { id: "AI_READABLE_SITE", of: "AI_VISIBILITY", totalHalalas: 34900, days: 3, name: w("إصلاح موقعك ليقرأه الذكاء صحيحاً، حتى 10 صفحات", "Your website fixed so AI reads it correctly, up to 10 pages", "ویب سائٹ کی درستی تاکہ AI صحیح پڑھے، 10 صفحات تک"), kind: w("موقع واحد حتى 10 صفحات", "One website, up to 10 pages", "ایک ویب سائٹ، 10 صفحات تک") },
  { id: "BOOKING_APP", of: "AI_APPS", totalHalalas: 256335, days: 10, name: w("تطبيق حجز أو موقع صغير، حتى 3 شاشات", "Booking app or small website, up to 3 screens", "بکنگ ایپ یا چھوٹی ویب سائٹ، 3 اسکرینوں تک"), kind: w("تطبيق أو موقع واحد", "One app or website", "ایک ایپ یا ویب سائٹ") },
  // owner, 2026-12-30 13:38 («اي فيديو مدة دقيقة مثلاً بسعر كذا، اي برزنتيشن من ٥-٧ صفحات بسعر كذا»), at the prices his coordinator set on his word that day
  // 399 for the first 10 paid orders, then 599 (coordinator, 2026-12-31). Its row in the live price list waits for the owner's own yes: until then the page takes requests, and an order of it cannot be confirmed in the admin
  { id: "SHOP_SITE_ONE", of: "SHOP_SITE", totalHalalas: 59900, days: 3, name: w("موقع من صفحة واحدة لمحلك، بالعربية والإنجليزية", "One-page website for your business, in Arabic and English", "آپ کے کاروبار کی ایک صفحے کی ویب سائٹ، عربی اور انگریزی میں"), kind: w("موقع واحد", "One website", "ایک ویب سائٹ") },
  // coordinator, 2026-12-31: 49 with the VAT, one price, no launch; opened only by the owner's yes to its row in the store's database
  { id: "MONTH_PLAN_ONE", of: "MONTH_PLAN", totalHalalas: 4900, days: 2, name: w("خطة شهر لتيك توك محلك، 12 منشوراً", "A month's TikTok plan for your shop, 12 posts", "آپ کی دکان کے لیے TikTok کا ماہانہ پلان، 12 پوسٹس"), kind: w("خطة شهر واحد", "One month's plan", "ایک مہینے کا پلان") },
  // coordinator, 2026-12-31, the owner's word: 39 with the VAT, one price, no launch; its row is not in the store's database yet
  { id: "INVITATION_ONE", of: "INVITATIONS", totalHalalas: 3900, days: 2, name: w("دعوة أو بروشور أو إعلان، فيديو وصورة", "An invitation, brochure or short ad, as a video and a picture", "دعوت، بروشر یا مختصر اشتہار، ویڈیو اور تصویر"), kind: w("قطعة واحدة", "One piece", "ایک ڈیزائن") },
  // one month and an extra week, paid first, never renewed by itself (dashio/sayyad/service/4-PAGE.md). It exists only while flatOpen.ts holds it open
  ...(FLAT_OPEN.includes("SINNARA") ? [{ id: "SINNARA_MONTH", of: "SINNARA", totalHalalas: 9900, days: 1, batches: true as const, name: w("صنّارة، شهر واحد", "Sinnara, one month", "صنّارہ، ایک مہینہ"), kind: w("شهر واحد", "One month", "ایک مہینہ"), terms: w("رسالة كل يوم في ساعتك، وأسبوع إضافي مجاناً", "A mail every day at your hour, and one extra week free", "ہر روز آپ کے وقت پر ایک ای میل، اور ایک اضافی ہفتہ مفت") }] : []),
  { id: "VIDEO_MINUTE", of: "MOTION_VIDEO", also: "MADE_FOR_YOU", totalHalalas: 19900, days: 2, name: w("فيديو موشن حتى دقيقة، حسب طلبك", "A motion video of up to a minute, to your request", "آپ کی فرمائش پر ایک منٹ تک کی موشن ویڈیو"), kind: w("فيديو حتى دقيقة", "A video of up to a minute", "ایک منٹ تک کی ویڈیو") },
  { id: "DECK_SMALL", of: "MADE_FOR_YOU", totalHalalas: 7900, days: 2, name: w("عرض تقديمي من 5 إلى 7 شرائح", "A presentation of 5 to 7 slides", "5 سے 7 سلائیڈز کی پریزنٹیشن"), kind: w("عرض من 5 إلى 7 شرائح", "A deck of 5 to 7 slides", "5 سے 7 سلائیڈز") },
  // owner, 2026-12-30 16:44 UTC («نعم، أضف الستة»): three print and post designs, each closed until its samples pass quality (the menu passed that evening), and the short video for one thing at home, sold to its first 20 paid orders only (drizzle/0095)
  { id: "MENU_TWO_SIDES", of: "MENU_DESIGN", totalHalalas: 9900, days: 2, name: w("تصميم منيو من وجهين، حتى 30 صنفاً", "A two-sided menu design, up to 30 dishes", "دو طرفہ مینو ڈیزائن، 30 کھانوں تک"), kind: w("منيو من وجهين", "A two-sided menu", "دو طرفہ مینو") },
  { id: "BROCHURE_THREE_FOLD", of: "MADE_FOR_YOU", totalHalalas: 14900, days: 2, name: w("تصميم بروشور ثلاث طيات", "A three-fold brochure design", "تین تہوں والا بروشر ڈیزائن"), kind: w("بروشور بستة وجوه", "A brochure with six panels", "چھ حصوں والا بروشر") },
  { id: "POSTS_THREE", of: "MADE_FOR_YOU", totalHalalas: 7900, days: 2, name: w("ثلاثة منشورات بشكل واحد", "Three posts in one look", "ایک انداز میں تین پوسٹس"), kind: w("3 منشورات", "3 posts", "3 پوسٹس") },
  { id: "VIDEO_LUXURY", of: "MADE_FOR_YOU", totalHalalas: 900, days: 2, name: w("فيديو قصير فخم لغرض من بيتك", "A short, grand video of one thing at home", "گھر کی ایک چیز کی مختصر شاندار ویڈیو"), kind: w("فيديو من 8 إلى 12 ثانية", "A video of 8 to 12 seconds", "8 سے 12 سیکنڈ کی ویڈیو") },
  // owner, 2026-12-30 14:18 («نعم، أضف الباقات»): a month of content for one shop, paid once for each month, with no renewal (drizzle/0094). The middle one leads
  { id: "MONTHLY_VIDEOS_GROWTH", of: "MONTHLY_CONTENT", totalHalalas: 79900, days: 3, batches: true, name: w("محتوى شهر لمحلك: 8 فيديوهات و8 تصاميم", "A month for your shop: 8 videos and 8 designs", "آپ کی دکان کا مہینہ: 8 ویڈیوز اور 8 ڈیزائن"), kind: w("8 فيديوهات و8 تصاميم", "8 videos and 8 designs", "8 ویڈیوز اور 8 ڈیزائن"), terms: w("كل أسبوع: فيديوهان وتصميمان", "Every week: 2 videos and 2 designs", "ہر ہفتے: 2 ویڈیوز اور 2 ڈیزائن") },
  { id: "MONTHLY_VIDEOS_START", of: "MONTHLY_CONTENT", totalHalalas: 31900, days: 3, batches: true, name: w("محتوى شهر لمحلك: 4 فيديوهات", "A month for your shop: 4 videos", "آپ کی دکان کا مہینہ: 4 ویڈیوز"), kind: w("4 فيديوهات", "4 videos", "4 ویڈیوز"), terms: w("كل أسبوعين: فيديوهان", "Every two weeks: 2 videos", "ہر دو ہفتے: 2 ویڈیوز") },
  { id: "MONTHLY_VIDEOS_PRO", of: "MONTHLY_CONTENT", totalHalalas: 117900, days: 3, batches: true, name: w("محتوى شهر لمحلك: 12 فيديو و12 تصميماً وخطة الشهر", "A month for your shop: 12 videos, 12 designs and the month's plan", "آپ کی دکان کا مہینہ: 12 ویڈیوز، 12 ڈیزائن اور مہینے کا منصوبہ"), kind: w("12 فيديو و12 تصميماً", "12 videos and 12 designs", "12 ویڈیوز اور 12 ڈیزائن"), terms: w("كل أسبوع: 3 فيديوهات و3 تصاميم، ومعها خطة الشهر", "Every week: 3 videos and 3 designs, with the month's plan", "ہر ہفتے: 3 ویڈیوز اور 3 ڈیزائن، ساتھ مہینے کا منصوبہ") },
  // owner, 2026-12-31: three monthly packages at 299, 449 and 899 with the VAT, paid once for each month with no renewal. Their rows in the store's database wait for his own yes naming it: until then the page takes requests, and an order of one cannot be confirmed in the admin
  { id: "MARKETING_BASIC", of: "MARKETING_STAFF", totalHalalas: 29900, days: 3, batches: true, name: w("موظف تسويق لمتجرك، أساسي: 12 منشوراً وخطة النشر", "AI marketing worker, Basic: 12 posts and the posting plan", "AI مارکیٹنگ ملازم، بنیادی: 12 پوسٹس اور پوسٹنگ پلان"), kind: w("أساسي، 12 منشوراً وخطة النشر", "Basic, 12 posts and the posting plan", "بنیادی، 12 پوسٹس اور پوسٹنگ پلان"), terms: w("كل أسبوع: 3 منشورات", "Every week: 3 posts", "ہر ہفتے: 3 پوسٹس") },
  { id: "MARKETING_GROWTH", of: "MARKETING_STAFF", totalHalalas: 44900, days: 3, batches: true, name: w("موظف تسويق لمتجرك، نمو: ومعه المنافسون ورسالة عرض", "AI marketing worker, Growth: competitors and an offer message too", "AI مارکیٹنگ ملازم، گروتھ: حریف اور پیشکش کا پیغام بھی"), kind: w("نمو، ومعه 3 منافسين ورسالة عرض", "Growth, with 3 competitors and an offer message", "گروتھ، 3 حریفوں اور پیشکش کے پیغام کے ساتھ"), terms: w("كل أسبوع: 3 منشورات، وما تغيّر عند منافسيك، ورسالة عرض", "Every week: 3 posts, what changed at your competitors, and an offer message", "ہر ہفتے: 3 پوسٹس، حریفوں میں کیا بدلا، اور پیشکش کا پیغام") },
  { id: "MARKETING_FULL", of: "MARKETING_STAFF", totalHalalas: 89900, days: 3, batches: true, name: w("موظف تسويق لمتجرك، كامل: ومعه موقع من صفحة واحدة", "AI marketing worker, Full: a one-page website too", "AI مارکیٹنگ ملازم، مکمل: ایک صفحے کی ویب سائٹ بھی"), kind: w("كامل، ومعه موقع من صفحة واحدة", "Full, with a one-page website", "مکمل، ایک صفحے کی ویب سائٹ کے ساتھ"), terms: w("كل أسبوع: ما في نمو. والموقع خلال أول شهر", "Every week: all of Growth. The website within the first month", "ہر ہفتے: گروتھ کا سب کچھ۔ ویب سائٹ پہلے مہینے میں") },
  // owner, 2027-01-02 04:25 («موافق»): Instagram and TikTok together, each with its own posts, 499 for 3 a week on each and 999 for one a day on each (drizzle/0102). The page sells them in its calculator (TOGETHER, shared/postsPlan.ts)
  // the calculator's own single price for a post a day (owner's yes, 2027-01-02, 02:29), which had no row to fix an order at until drizzle/0104
  { id: "MARKETING_ONE_D1", of: "MARKETING_STAFF", calculator: true, totalHalalas: 59900, days: 3, batches: true, name: w("مغناطيس لتطبيق واحد: منشور كل يوم", "Magnet for one app: one post a day", "مقناطیس، ایک ایپ کے لیے: روزانہ ایک پوسٹ"), kind: w("تطبيق واحد، يومياً", "One app, daily", "ایک ایپ، روزانہ") },
  { id: "MARKETING_BOTH_W3", of: "MARKETING_STAFF", calculator: true, totalHalalas: 49900, days: 3, batches: true, name: w("مغناطيس لإنستغرام وتيك توك معاً: 3 منشورات أسبوعياً لكل منهما", "Magnet for Instagram and TikTok together: 3 posts a week on each", "مقناطیس، انسٹاگرام اور ٹک ٹاک ایک ساتھ: ہر ایک پر ہفتے میں 3 پوسٹس"), kind: w("التطبيقان معاً، 3 أسبوعياً", "Both apps, 3 a week", "دونوں ایپس، ہفتے میں 3") },
  { id: "MARKETING_BOTH_D1", of: "MARKETING_STAFF", calculator: true, totalHalalas: 99900, days: 3, batches: true, name: w("مغناطيس لإنستغرام وتيك توك معاً: منشور يومياً لكل منهما", "Magnet for Instagram and TikTok together: one post a day on each", "مقناطیس، انسٹاگرام اور ٹک ٹاک ایک ساتھ: ہر ایک پر روزانہ ایک پوسٹ"), kind: w("التطبيقان معاً، يومياً", "Both apps, daily", "دونوں ایپس، روزانہ") },
  { id: "INVOICES_TO_EXCEL_30", of: "SMALL_TABLE", totalHalalas: 9900, days: 2, name: w("فواتيرك في جدول واحد مرتب، حتى 30 سطراً", "Your invoices in one tidy table, up to 30 rows", "آپ کی انوائس ایک مرتب جدول میں، 30 سطروں تک"), kind: w("حتى 30 سطراً", "Up to 30 rows", "30 سطروں تک") },
  { id: "SALES_FILE_ANALYSIS", of: "SALES_ANSWER", totalHalalas: 48185, days: 3, name: w("ماذا تقول مبيعاتك؟ الجواب في صفحة", "What do your sales say? The answer on one page", "آپ کی فروخت کیا کہتی ہے؟ جواب ایک صفحے پر"), kind: w("ملف مبيعات واحد", "One sales file", "فروخت کی ایک فائل") },
  { id: "CLAIM_REVIEW_SMALL", of: "SMALL_CLAIM", totalHalalas: 29900, days: 3, name: w("تدقيق فاتورة المقاول قبل الدفع، حتى 30 بنداً", "A contractor's bill checked before you pay, up to 30 items", "ادائیگی سے پہلے ٹھیکیدار کے بل کی جانچ، 30 مدوں تک"), kind: w("حتى 30 بنداً", "Up to 30 items", "30 مدوں تک") },
  { id: "READY_SALES_DASHBOARD", of: "SALES_FILE", totalHalalas: 9900, days: 1, name: w("لوحة مبيعاتك الجاهزة: املأها بنفسك", "A ready sales dashboard you fill in yourself", "فروخت کا تیار ڈیش بورڈ، خود بھریں"), kind: w("ملف جاهز", "A ready file", "تیار فائل") },
  { id: "READY_REPORT_TEMPLATE", of: "REPORT_FILE", totalHalalas: 7900, days: 1, name: w("قالب تقريرك الأسبوعي: املأه بنفسك", "A weekly report template you fill in yourself", "ہفتہ وار رپورٹ کا سانچہ، خود بھریں"), kind: w("ملف جاهز", "A ready file", "تیار فائل") },
];
/** The small services of the launch, each on a page of its own in its group (not in the AI list). The two ready files wait closed until they have opened in real Excel. */
export type OfferService = AiService & { group: ServiceGroupId };
export const OFFER_SERVICES: readonly OfferService[] = [
  { id: "SMALL_TABLE", group: "data", state: flatState("SMALL_TABLE"), name: w("فواتيرك في جدول واحد مرتب", "Your invoices in one tidy table", "آپ کی انوائس ایک مرتب جدول میں") },
  { id: "SALES_ANSWER", group: "dashboards", state: flatState("SALES_ANSWER"), name: w("ماذا تقول مبيعاتك؟ الجواب في صفحة", "What do your sales say? The answer on one page", "آپ کی فروخت کیا کہتی ہے؟ جواب ایک صفحے پر") },
  { id: "SMALL_CLAIM", group: "cost", state: flatState("SMALL_CLAIM"), name: w("تدقيق فاتورة المقاول قبل الدفع", "A contractor's bill checked before you pay", "ادائیگی سے پہلے ٹھیکیدار کے بل کی جانچ") },
  { id: "SALES_FILE", group: "dashboards", state: flatState("SALES_FILE"), name: w("لوحة مبيعاتك الجاهزة: املأها بنفسك", "A ready sales dashboard you fill in yourself", "فروخت کا تیار ڈیش بورڈ، خود بھریں") },
  { id: "REPORT_FILE", group: "dashboards", state: flatState("REPORT_FILE"), name: w("قالب تقريرك الأسبوعي: املأه بنفسك", "A weekly report template you fill in yourself", "ہفتہ وار رپورٹ کا سانچہ، خود بھریں") },
];
export const offersOf = (group: ServiceGroupId) => OFFER_SERVICES.filter(service => service.group === group && service.state === "open");
/** Those a buyer can order today (flatOpen.ts); every list, price and form reads this one, so a closed service's price shows nowhere. */
export const FLAT_SERVICES: readonly FlatService[] = FLAT_PRICES.filter(service => FLAT_OPEN.includes(service.of) && !FLAT_HELD.includes(service.id) && !service.calculator);
export const FLAT_PAGES = [{ of: "AI_ADS", path: "/services/video-ad" }, { of: "COMPANY_PROFILES", path: "/services/company-profile" }, { of: "PRESENTATIONS", path: "/services/presentations" }, { of: "PRODUCT_PICTURES", path: "/services/product-pictures" }, { of: "AI_SUPPORT", path: "/services/shop-assistant" }, { of: "AI_REPLIES", path: "/services/ai-agent" }, { of: "AI_VISIBILITY", path: "/services/ai-reading" }, { of: "AI_APPS", path: "/services/booking-app" }, { of: "CV_WRITING", path: "/services/cv" }, { of: "MONTHLY_CONTENT", path: "/services/month-content" }, { of: "SHOP_SITE", path: "/services/shop-website" }, { of: "MONTH_PLAN", path: "/services/month-plan" }, { of: "MARKETING_STAFF", path: "/services/marketing-employee" }, { of: "SINNARA", path: "/services/sinnara" }, { of: "INVITATIONS", path: "/services/invitations" }, { of: "MOTION_VIDEO", path: "/services/motion-video" }, { of: "MADE_FOR_YOU", path: "/services/made-for-you" }, { of: "MENU_DESIGN", path: "/services/menu" }, { of: "SMALL_TABLE", path: "/services/invoices-to-table" }, { of: "SALES_ANSWER", path: "/services/sales-analysis" }, { of: "SMALL_CLAIM", path: "/services/contractor-bill" }] as const;
export const flatById = (id: string | null | undefined) => FLAT_SERVICES.find(service => service.id === id) ?? null;
export const flatsOf = (ai: string | null | undefined) => FLAT_SERVICES.filter(service => Boolean(ai) && (service.of === ai || service.also === ai));
/** Those of a service that make sense to buy today: a set of several waits while one alone costs less at its launch price; where that price is for a buyer's first one only, the set costs less than the same number one by one and stands beside it. The first is the one its page leads with. */
export const flatsNow = (ai: string | null | undefined, rows: readonly LaunchRow[] = []) => flatsOf(ai).filter(service => !service.several || oneLaunchEach(service.several) || !launchOf(service.several, rows));
/** The part of such a price that stands before the VAT, to the halala: the store says both beside every price (the approved /policies). */
export const flatBefore = (service: Pick<FlatService, "totalHalalas">) => Math.round((service.totalHalalas * 100) / 115);
export const offerById = (id: string | null | undefined) => OFFER_SERVICES.find(service => service.id === id) ?? null;
export const aiServiceById = (id: string | null | undefined): AiService | null => AI_SERVICES.find(service => service.id === id) ?? offerById(id);

export const SERVICES_PATH = "/services";
export const serviceGroupPath = (group: ServiceGroupId) => `${SERVICES_PATH}/${group}`;
/** A service's place on its group's page: P6_SMALL → p6-small. */
export const serviceAnchor = (id: string) => id.toLowerCase().replace(/_/g, "-");
export const servicePath = (service: Pick<StoreService, "id" | "group">) => `${serviceGroupPath(service.group)}#${serviceAnchor(service.id)}`;
/** The order form with this service already chosen in it; on the services page the same words come back as the service (orderedBy). */
export const serviceOrderPath = (service: Pick<StoreService, "id" | "group">) => `${serviceGroupPath(service.group)}#order-${serviceAnchor(service.id)}`;
export const orderedBy = (hash: string) => STORE_SERVICES.find(service => hash === `#order-${serviceAnchor(service.id)}`) ?? null;
export const aiServicePath = (service: Pick<AiService, "id">) => { const offer = offerById(service.id); return offer ? serviceGroupPath(offer.group) : `${serviceGroupPath("ai")}#${serviceAnchor(service.id)}`; };
/** The services with a page of their own: a worked sample the buyer can try and open (input beside output). */
export const SAMPLE_PATHS: Readonly<Record<string, string>> = { DOCS_TO_EXCEL_100: "/services/documents-to-excel", DOCS_TO_EXCEL: "/services/documents-to-excel", EXCEL_DASHBOARD: "/services/sales-dashboard", APPS_SCRIPT_TASK: "/services/invoice-reminders", AI_EMPLOYEE: "/services/invoice-reminders", AI_DOCUMENTS: "/services/documents-to-excel", AI_SITE_TEST: "/services/website-test", AI_APP_REPAIR: "/services/app-repair", BRANCH_CLOSING: "/services/branch-closing", ...Object.fromEntries(FLAT_PAGES.filter(page => FLAT_OPEN.includes(page.of)).map(page => [page.of, page.path])) };
/** The monthly match of till, bank and delivery app: an example of SMALL_AUTOMATION on its group's page. */
export const MONTH_MATCH_PATH = "/services/automation#month-match";
/** «موظفك الرقمي»: three of the services above shown as a team of three (staffTeam.ts), open only while each of the three can be ordered. */
export const TEAM_PATH = "/services/digital-team";
export const TEAM_OPEN = ["AI_REPLIES", "SMALL_TABLE", "MENU_DESIGN"].every(of => FLAT_OPEN.includes(of));
export const SAMPLE_PAGE_PATHS: readonly string[] = Array.from(new Set([...Object.values(SAMPLE_PATHS), ...(TEAM_OPEN ? [TEAM_PATH] : [])]));
/** The services the store leads with. First only what can be ordered now, in the order of what buyers are seen to buy (marketing/marketplaces/buyer-proof, 2026-12-30): the CV first;
 *  the month of content second, by the coordinator's order; then the video ad, the deck, the menu and the shop's own work. Each opens its own page. What is in development (LEAD_SOON: his «Cash-In First» services of 2026-12-26 and
 *  the CV) stands lower on the same page, with no price, and moves up by itself when it opens (flatOpen.ts). A Power BI dashboard joins once its final check is over (UNDER_CHECK).
 *  A priced one names the services its lowest price is read from; an AI one takes its price from FLAT_SERVICES, or its state from AI_SERVICES (`ai`). */
export type LeadService = { id: string; group: ServiceGroupId; from?: readonly string[]; ai?: string; path: string; name: ServiceWords; line: ServiceWords };
const lead = (id: string, ai: string, line: ServiceWords): LeadService => { const service = aiServiceById(ai)!; return { id, group: offerById(ai)?.group ?? "ai", ai, path: SAMPLE_PATHS[ai] ?? aiServicePath(service), name: service.name, line }; };
const LEADS: readonly LeadService[] = [
  ...(FLAT_OPEN.includes("SHOP_SITE") ? [lead("shop-website", "SHOP_SITE", w("منيو أو خدمات بأسعارها، ودوامك وموقعك، والطلب أو الحجز يصلك رسالة جاهزة.", "Your menu or services with prices, your hours and location, and orders or bookings that reach you as a ready message.", "قیمتوں کے ساتھ مینو یا خدمات، اوقات اور مقام، اور آرڈر یا بکنگ تیار پیغام کی شکل میں آپ تک۔"))] : []),
  ...(FLAT_OPEN.includes("MONTHLY_CONTENT") ? [lead("month-content", "MONTHLY_CONTENT", w("4 فيديوهات من 319، ومع التصاميم من 799. جاهزة للنشر، بشكل واحد لمحلك.", "4 videos from 319, with designs too from 799. Ready to post, in one look for your shop.", "4 ویڈیوز 319 سے، ڈیزائن کے ساتھ 799 سے۔ پوسٹ کے لیے تیار، آپ کی دکان کے ایک ہی انداز میں۔"))] : []),
  ...(FLAT_OPEN.includes("MONTH_PLAN") ? [lead("month-plan", "MONTH_PLAN", w("نكتب لك ماذا تصوّر بجوالك وماذا تكتب ومتى تنشر، منشوراً منشوراً.", "We write what to film on your phone, what to write and when to post, post by post.", "ہم لکھ کر دیتے ہیں کہ موبائل سے کیا فلمائیں، کیا لکھیں اور کب پوسٹ کریں، ہر پوسٹ کے لیے۔"))] : []),
  ...(FLAT_OPEN.includes("MARKETING_STAFF") ? [lead("marketing-employee", "MARKETING_STAFF", w("ترسل صور منتجاتك وأسعارها، ويصلك كل أسبوع 3 منشورات بنصوصها ومواعيدها. من 299 في الشهر.", "Send your products' photos and prices, and get 3 posts every week with captions and times. From 299 a month.", "پروڈکٹس کی تصاویر اور قیمتیں بھیجیں، ہر ہفتے متن اور اوقات کے ساتھ 3 پوسٹس لیں۔ 299 ماہانہ سے۔"))] : []),
  lead("ad-videos", "AI_ADS", w("ترسل صور منتجك وسعره، وتستلم فيديو جاهزاً للنشر بثلاثة مقاسات.", "Send your product's photos and price, and get a video ready to post in three sizes.", "پروڈکٹ کی تصاویر اور قیمت بھیجیں، تین سائز میں پوسٹ کے لیے تیار ویڈیو لیں۔")),
  ...(FLAT_OPEN.includes("MOTION_VIDEO") ? [lead("motion-video", "MOTION_VIDEO", w("رسوم وكلام يتحركان، يشرحان خدمتك أو متجرك. بموسيقى، بلا تعليق صوتي.", "Moving drawings and words that explain your service or store. With music, no voice-over.", "حرکت کرتی ڈرائنگ اور الفاظ جو آپ کی سروس یا اسٹور سمجھائیں۔ موسیقی کے ساتھ، بغیر آواز کے تبصرے کے۔"))] : []),
  ...(FLAT_OPEN.includes("MADE_FOR_YOU") ? [lead("made-for-you", "MADE_FOR_YOU", w("لمدرسة أو عمل أو محل أو مناسبة: تكتب ما تريد، وننفذه لك.", "For a school, work, a shop or an occasion: write what you want, and we make it.", "اسکول، کام، دکان یا تقریب کے لیے: جو چاہیے لکھیں، ہم بناتے ہیں۔"))] : []),
  ...(FLAT_OPEN.includes("INVITATIONS") ? [lead("invitations", "INVITATIONS", w("زواج أو تخرّج أو افتتاح أو عرض في محلك: كلامك في تصميم يتحرك، وصورة مطابقة.", "A wedding, a graduation, an opening or an offer in your shop: your words in a design that moves, and a matching picture.", "شادی، گریجویشن، افتتاح یا آپ کی دکان کی پیشکش: آپ کے الفاظ متحرک ڈیزائن میں، اور ملتی تصویر۔"))] : []),
  ...(FLAT_OPEN.includes("MENU_DESIGN") ? [lead("menu", "MENU_DESIGN", w("ترسل أصنافك وأسعارك وصورك، وتستلم منيو من وجهين حتى 30 صنفاً.", "Send your dishes, prices and photos, and get a two-sided menu of up to 30 dishes.", "کھانے، قیمتیں اور تصاویر بھیجیں، اور 30 کھانوں تک کا دو طرفہ مینو لیں۔"))] : []),
  lead("cv", "CV_WRITING", w("نكتبها لإعلان الوظيفة الذي تريده: نسخة مصممة، ونسخة لمواقع التوظيف.", "Written for the job advert you want: one designed copy, and one for job sites.", "آپ کی مطلوبہ ملازمت کے اشتہار کے لیے: ایک ڈیزائن شدہ نقل، اور ایک ملازمت کی سائٹس کے لیے۔")),
  ...(FLAT_OPEN.includes("PRESENTATIONS") ? [lead("deck-from-files", "PRESENTATIONS", w("ترسل ملف Excel وملاحظاتك، وتستلم عرضاً لاجتماعك حتى 15 شريحة تعدّلها بنفسك.", "Send your Excel sheet and notes, and get a deck for your meeting, up to 15 slides you can edit.", "Excel فائل اور نوٹس بھیجیں، اور میٹنگ کے لیے 15 تک قابلِ ترمیم سلائیڈز لیں۔"))] : []),
  ...(FLAT_OPEN.includes("AI_REPLIES") ? [lead("ai-agent", "AI_REPLIES", w("تلصق رسالة الزبون، ويكتب لك الرد بالسعر من قائمتك. تراجعه وترسله أنت.", "Paste a customer's message, and get the reply with the price from your list. You check it and send it.", "گاہک کا پیغام پیسٹ کریں، اور آپ کی فہرست کی قیمت کے ساتھ جواب لیں۔ آپ دیکھ کر خود بھیجیں۔"))] : []),
  ...(FLAT_OPEN.includes("AI_VISIBILITY") ? [lead("ai-reading", "AI_VISIBILITY", w("نقرأ صفحات موقعك، ونصلح السعر والدوام المتعارضين، ونريك قبل وبعد.", "We read your site's pages, fix prices and hours that disagree, and show you before and after.", "ہم آپ کے صفحات پڑھتے ہیں، متضاد قیمتیں اور اوقات ٹھیک کرتے ہیں، اور پہلے اور بعد دکھاتے ہیں۔"))] : []),
  lead("product-pictures", "PRODUCT_PICTURES", w("صورة منتجك كما هو، بخلفية تصلح للمتجر والإعلان.", "Your product as it is, on a background fit for a store or an ad.", "آپ کی پروڈکٹ جیسی ہے، اسٹور یا اشتہار کے لائق پس منظر پر۔")),
  ...(FLAT_OPEN.includes("SMALL_TABLE") ? [lead("small-table", "SMALL_TABLE", w("ترسل حتى 5 صفحات مطبوعة، وتستلم جدول Excel حتى 30 سطراً.", "Send up to 5 printed pages, and get an Excel table of up to 30 rows.", "5 چھپے صفحات تک بھیجیں، اور 30 سطروں تک کا Excel جدول لیں۔"))] : []),
  { id: "documents", group: "data", from: ["DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"], path: SAMPLE_PATHS.DOCS_TO_EXCEL, name: w("فواتيرك وأوراقك في جدول واحد مرتب", "Your invoices and papers in one tidy table", "آپ کی انوائس اور کاغذات ایک مرتب جدول میں"), line: w("ترسل صوراً أو مسحاً لأوراق مطبوعة، وتستلم جدول Excel كل صنف فيه بسطر.", "Send photos or scans of printed papers, and get an Excel table with a row for every item.", "چھپے کاغذات کی تصاویر یا اسکین بھیجیں، اور ایسا Excel جدول لیں جس میں ہر چیز کی الگ سطر ہو۔") },
  ...(FLAT_OPEN.includes("SALES_ANSWER") ? [lead("sales-answer", "SALES_ANSWER", w("ترسل ملف مبيعاتك، وتستلم صفحة تقول ما يربح وما يخسر وماذا تفعل.", "Send your sales file, and get a page that says what earns, what loses and what to do.", "فروخت کی فائل بھیجیں، اور ایک صفحہ لیں کہ کیا کما رہا ہے، کیا نقصان دے رہا ہے اور کیا کریں۔"))] : []),
  { id: "branch-closing", group: "automation", from: ["SMALL_AUTOMATION"], path: SAMPLE_PATHS.BRANCH_CLOSING, name: aiServiceById("BRANCH_CLOSING")!.name, line: w("إقفالات فروعك كل ليلة في تقرير واحد.", "Your branches' closings each night, in one report.", "آپ کی شاخوں کی ہر رات کی کلوزنگ، ایک رپورٹ میں۔") },
  { id: "automation", group: "automation", from: ["APPS_SCRIPT_TASK", "SMALL_AUTOMATION"], path: "/services/automation", name: w("مهمة تعيدها كل يوم، تنجز نفسها", "A task you repeat every day, done by itself", "روز دہرایا جانے والا ایک کام، جو خود ہو جائے"), line: w("فواتير الموردين، والكاشير والبنك، وتذكير من تأخر في الدفع.", "Suppliers' invoices, till and bank, and reminders to those who pay late.", "سپلائرز کی انوائس، کاؤنٹر اور بینک، اور دیر سے ادائیگی کرنے والوں کو یاد دہانی۔") },
  ...(FLAT_OPEN.includes("SMALL_CLAIM") ? [lead("small-claim", "SMALL_CLAIM", w("ترسل فاتورة المقاول وجدول أسعار العقد، وتستلم كل بند فيه زيادة وكم ريالاً.", "Send the contractor's bill and the contract's rates, and get every overcharged item and by how much.", "ٹھیکیدار کا بل اور معاہدے کے نرخ بھیجیں، اور ہر زائد مد اور رقم جانیں۔"))] : []),
  { id: "dashboards", group: "dashboards", from: ["EXCEL_DASHBOARD"], path: SAMPLE_PATHS.EXCEL_DASHBOARD, name: w("اعرف مبيعاتك ومصاريفك من صفحة واحدة", "See your sales and costs on one page", "اپنی فروخت اور اخراجات ایک صفحے پر دیکھیں"), line: w("ترسل ملفك كما هو، وتستلم صفحة تختار فيها الفرع والشهر فتتغير الأرقام.", "Send your file as it is, and get a page where you pick the branch and month and the figures follow.", "اپنی فائل جیسی ہے بھیجیں، اور ایسا صفحہ لیں جہاں شاخ اور مہینہ چننے سے اعداد بدل جائیں۔") },
  FLAT_OPEN.includes("COMPANY_PROFILES")
    ? lead("presentations", "COMPANY_PROFILES", w("نراجع أرقامك مع بعضها، ثم نصمم ملفاً تعدّله بنفسك.", "We check your figures against each other, then design a profile you can edit.", "ہم آپ کے اعداد آپس میں ملاتے ہیں، پھر ایسا پروفائل بناتے ہیں جسے آپ بدل سکیں۔"))
    : lead("presentations", "PRESENTATIONS", w("عرض مرتب من ملفك، لاجتماع أو دورة أو درس.", "An ordered deck from your file, for a meeting, a course or a lesson.", "آپ کی فائل سے مرتب پریزنٹیشن، میٹنگ، کورس یا سبق کے لیے۔")),
  ...(FLAT_OPEN.includes("AI_SUPPORT") ? [lead("shop-assistant", "AI_SUPPORT", w("يجيب زبائنك عن التوصيل والإرجاع بأجوبتك، ويحيل الباقي إليك.", "Answers your customers on delivery and returns with your answers, and passes the rest to you.", "گاہکوں کو ڈیلیوری اور واپسی پر آپ کے جوابات دے، اور باقی آپ تک پہنچائے۔"))] : []),
  ...(FLAT_OPEN.includes("AI_APPS") ? [lead("booking-app", "AI_APPS", w("يحجز زبونك الوقت المتاح بنفسه، وترى يومك في شاشة واحدة.", "Your customer books a free time, and you see your day on one screen.", "گاہک خالی وقت خود بک کرے، اور آپ اپنا دن ایک اسکرین پر دیکھیں۔"))] : []),
];
const today = (service: LeadService) => Boolean(service.from || flatsOf(service.ai).length);
export const LEAD_SERVICES: readonly LeadService[] = LEADS.filter(today);
/** «موظفك الرقمي» (coordinator, 2026-12-30): the AI agent that writes a shop's replies, then one repeating task of a business, done for it, out of what is already sold; the daily task stays last until its script has run inside a real Google account. */
export const STAFF_LEADS: readonly LeadService[] = ["ai-agent", "small-table", "documents", "sales-answer", "branch-closing", "automation"].flatMap(id => LEAD_SERVICES.filter(service => service.id === id));
export const LEAD_SOON: readonly LeadService[] = LEADS.filter(service => !today(service));
export const serviceById = (id: string | null | undefined) => STORE_SERVICES.find(service => service.id === id) ?? null;
export const servicesOf = (group: ServiceGroupId) => STORE_SERVICES.filter(service => service.group === group);

/** Services in their final check (owner's priorities, 2026-12-26: Primavera P6 and Power BI «فحص واعتماد عاجل», cost control «فحص واعتماد»): their pages say so, and take requests for a quote, until the
 *  quality verdict. A service leaves this list only when that verdict is in. The approved prices stay as they are. */
export const UNDER_CHECK: readonly string[] = ["SCHEDULE_CHECK", "P6_MONTHLY_UPDATE", "P6_SMALL", "P6_MEDIUM", "TENDER_PROGRAMME", "EARNED_VALUE", "POWER_BI", "POWER_BI_ONE_PAGE"];
export const underCheck = (id: string | null | undefined) => Boolean(id) && UNDER_CHECK.includes(id!);

type PriceRow = LaunchRow & { amountHalalas: number | null; offer?: { netHalalas: number | null } | null };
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

/** «يومان من أيام العمل», «3 أيام عمل»: working days in the reader's language. The dual is written out, because readers took «يوما عمل» for one day and «يوما عمل (2)» for a fault. */
export function workingDays(days: number, language: CatalogLanguage): string {
  if (language === "en") return `${days} working ${days === 1 ? "day" : "days"}`;
  if (language === "ur") return `${days} کاروباری دن`;
  return days === 1 ? "يوم عمل واحد" : days === 2 ? "يومان من أيام العمل" : days <= 10 ? `${days} أيام عمل` : `${days} يوم عمل`;
}
/** When a service at one price arrives: its hours or its working days, or for one delivered in batches, when the first arrives. */
export function flatDays(service: Pick<FlatService, "days" | "batches" | "hours">, language: CatalogLanguage): string {
  if (service.hours) return language === "en" ? `Within ${service.hours} hours` : language === "ur" ? `${service.hours} گھنٹوں میں` : `خلال ${service.hours} ساعة`;
  const days = workingDays(service.days, language);
  if (!service.batches) return days;
  return language === "en" ? `First batch within ${days}` : language === "ur" ? `پہلی قسط ${days} میں` : `الدفعة الأولى خلال ${service.days === 2 ? "يومي عمل" : days}`;
}
