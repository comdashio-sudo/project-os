// Owner's order 2026-12-22 (P0, «إعادة تصميم المتجر من منظور تجاري وبيعي»): the store is arranged by what the CUSTOMER needs, not by how DASHIO and TASLEEM
// are built. This file holds only the words a buyer reads and how the store groups them: the need each item solves, who it is for, the sector, the
// outcome first, then the problem, the solution, what comes out, how it is used, and an honest state. It decides no access and holds no amount of money:
// items and links stay in shared/storeCatalog.ts, prices in store_prices (server/storeCommerce.ts), access on the servers.
//
// Honesty rules kept by shared/storeMarketing.test.ts:
//   · "live" only for what a visitor can open and use today; "preview" for what runs but is not yet on the live engine; "soon" for what is not built.
//   · a "soon" item has no trial or buy button, and no item claims instant online payment while PAYMENT.online is false.
//   · the only previews are ones made from the product itself on made-up data, and they say so.
import type { CatalogLanguage } from "./productCatalog";
import { TRYOUTS } from "./storeTryouts";
import { urduWord } from "./storeUrdu";

export type Words = { ar: string; en: string; ur?: string };
/** Urdu readers get the Urdu written beside the words, else the store's Urdu dictionary (shared/storeMarketingUr.ts), and English only where neither has it. */
export const say = (words: Words, language: CatalogLanguage) => (language === "ar" ? words.ar : language === "ur" ? words.ur ?? urduWord(words.en) ?? words.en : words.en);

export type StoreNeed = "education" | "business" | "careers" | "agents" | "automation" | "engineering";
export type StoreRole = "owner" | "finance" | "operations" | "sales";
export type StoreSector = "contracting" | "real_estate" | "consulting" | "project_owner" | "restaurants" | "retail" | "small_business";
export type Readiness = "live" | "preview" | "soon";

export type StoreSection = { id: StoreNeed; title: Words; pain: Words; example: Words; image: string; soon?: true };
export const STORE_NEEDS: readonly StoreSection[] = [
  // The six sections of the owner's list of thirty, in its order (2026-12-24, «بنفس الشكل المطلوب»; it replaces the six of 2026-12-23). The ids stay what the
  // store's links already use. A section whose first product is still being built is marked soon and is not shown (nothing «coming soon» on the first page).
  { id: "automation", image: "/store/sections/automation.svg", title: { ar: "أدوات الأعمال والإدارة", en: "Business and management tools", ur: "کاروبار اور انتظام کے ٹولز" }, pain: { ar: "ملفات تتحول إلى بيانات، ولوحات، ومقارنات، وتقارير.", en: "Files turned into data, dashboards, comparisons and reports.", ur: "فائلوں سے ڈیٹا، ڈیش بورڈز، موازنے اور رپورٹس۔" }, example: { ar: "مثال: فواتيرك جدول مراجَع في دقيقة", en: "Example: your invoices as a checked table in a minute", ur: "مثال: ایک منٹ میں آپ کی انوائسز کا جانچا ہوا جدول" } },
  { id: "business", image: "/store/sections/business.svg", title: { ar: "التجارة وأصحاب المشاريع", en: "Trade and business owners", ur: "تجارت اور کاروباری مالکان" }, pain: { ar: "ربح المتجر والمنيو، والمخزون، وعروض الأسعار.", en: "Store and menu profit, stock and quotations.", ur: "دکان اور مینیو کا منافع، اسٹاک اور قیمت کی پیشکشیں۔" }, example: { ar: "مثال: صافي ربح متجرك بعد العمولات والرسوم", en: "Example: your shop's net profit after commissions and fees", ur: "مثال: کمیشن اور فیس کے بعد دکان کا خالص منافع" } },
  { id: "agents", image: "/store/sections/agents.svg", title: { ar: "التشغيل والوكلاء الأذكياء", en: "Operations and smart agents", ur: "آپریشنز اور ذہین ایجنٹس" }, pain: { ar: "الحجوزات، والورديات، ومتابعة العملاء، والتوظيف.", en: "Bookings, shifts, customer follow-up and hiring.", ur: "بکنگ، شفٹیں، گاہکوں کا فالو اپ اور بھرتی۔" }, example: { ar: "مثال: جدول ورديات الأسبوع بلا تعارض", en: "Example: the week's shifts with no clash", ur: "مثال: ہفتے کی شفٹیں بغیر ٹکراؤ" } },
  { id: "careers", image: "/store/sections/careers.svg", title: { ar: "للأفراد", en: "For individuals", ur: "افراد کے لیے" }, pain: { ar: "سيرتك، وميزانيتك، وزواجك، ورحلتك.", en: "Your CV, budget, wedding and trip.", ur: "آپ کا سی وی، بجٹ، شادی اور سفر۔" }, example: { ar: "مثال: كم يبقى من راتبك بعد كل التزام", en: "Example: what is left of your salary after every commitment", ur: "مثال: ہر ذمہ داری کے بعد تنخواہ میں کیا بچتا ہے" } },
  { id: "education", image: "/store/sections/education.svg", title: { ar: "التعليم والعقارات والاستثمار", en: "Education, real estate and investment", ur: "تعلیم، رئیل اسٹیٹ اور سرمایہ کاری" }, pain: { ar: "دراسات الجدوى، ومخاطر الاستثمار، والعقار، والدروس.", en: "Feasibility, investment risk, property and lessons.", ur: "فزیبلٹی، سرمایہ کاری کا خطرہ، جائیداد اور اسباق۔" }, example: { ar: "مثال: الشهر الذي تسترد فيه رأس مالك", en: "Example: the month you get your capital back", ur: "مثال: وہ مہینہ جب آپ کا سرمایہ واپس آتا ہے" } },
  { id: "engineering", image: "/store/sections/engineering.svg", title: { ar: "المنصات المتخصصة", en: "Specialist platforms", ur: "خصوصی پلیٹ فارمز" }, pain: { ar: "TASLEEM وDASHIO للمقاولين والمكاتب وملاك المشاريع.", en: "TASLEEM and DASHIO for contractors, offices and project owners.", ur: "ٹھیکیداروں، دفاتر اور پروجیکٹ مالکان کے لیے TASLEEM اور DASHIO۔" }, example: { ar: "مثال: مستخلص يُراجَع مقابل العقد قبل اعتماده", en: "Example: a valuation checked against the contract before approval", ur: "مثال: منظوری سے پہلے معاہدے کے مقابل بل کی جانچ" } },
];

export const STORE_ROLES: readonly { id: StoreRole; title: Words }[] = [
  { id: "owner", title: { ar: "المالك والإدارة", en: "Owner and management", ur: "مالک اور انتظامیہ" } },
  { id: "finance", title: { ar: "المالية والمحاسبة", en: "Finance and accounting", ur: "مالیات اور اکاؤنٹنگ" } },
  { id: "operations", title: { ar: "العمليات والمشاريع", en: "Operations and projects", ur: "آپریشنز اور پروجیکٹس" } },
  { id: "sales", title: { ar: "المبيعات والمشتريات", en: "Sales and purchasing", ur: "فروخت اور خریداری" } },
];

export const STORE_SECTORS: readonly { id: StoreSector; title: Words }[] = [
  { id: "small_business", title: { ar: "المنشآت الصغيرة والمستقلون", en: "Small businesses and freelancers", ur: "چھوٹے کاروبار اور فری لانسرز" } },
  { id: "retail", title: { ar: "المتاجر والمحلات", en: "Shops and stores", ur: "دکانیں اور اسٹورز" } },
  { id: "restaurants", title: { ar: "المطاعم والكافيهات", en: "Restaurants and cafés", ur: "ریستوران اور کیفے" } },
  { id: "contracting", title: { ar: "المقاولات", en: "Contracting", ur: "ٹھیکیداری" } },
  { id: "real_estate", title: { ar: "التطوير العقاري", en: "Real-estate development", ur: "رئیل اسٹیٹ ڈیولپمنٹ" } },
  { id: "consulting", title: { ar: "الاستشارات والإشراف", en: "Consulting and supervision", ur: "مشاورت اور نگرانی" } },
  { id: "project_owner", title: { ar: "ملاك المشاريع", en: "Project owners", ur: "پروجیکٹ مالکان" } },
];

/**
 * How buying works today. The checkout (storeCommerce.testCheckout) is a TEST one that production refuses, and the live provider is not switched on;
 * real collection is by bank transfer, outside the store. Until the customer-journey work proves a live, server-verified payment with activation, the
 * store says plainly that online buying is not open and that a subscription is asked for from Support. Flip `online` in the pull request that proves it.
 */
export const PAYMENT = { online: false } as const;

/** TASLEEM's public product pages are not on its live site yet (its catalogue pull request is open), so the store links to the pages that are live. */
export const TASLEEM_PRODUCT_PAGES_LIVE = false;

export type StorePreview = "zero-data-entry-example" | "money-screens" | "invest-report";

export type StorePitch = {
  /** A store item id (shared/storeCatalog.ts) or a store price SKU for a done-for-you service. */
  id: string;
  needs: readonly StoreNeed[];
  roles: readonly StoreRole[];
  sectors: readonly StoreSector[];
  readiness: Readiness;
  /** The business result, in one short line, read before the product's name. */
  outcome: Words;
  problem: Words;
  solution: Words;
  outputs: readonly Words[];
  how: readonly Words[];
  /** Store price SKUs (store_prices) that cover this item; empty when it is priced on quote or on TASLEEM's own site. */
  priceSkus: readonly string[];
  preview?: StorePreview;
  /** One plain line on what is not ready yet, shown on a "preview" or "soon" item. */
  limits?: Words;
  /** A landing page's extras (the marketing copy of 2026-12-22, held to what the product does today): the search title and summary, who it is for,
   *  and the questions a buyer asks first. What it reads and its limits are on the page already (ZeroDataEntryScope). */
  seo?: { title: Words; description: Words };
  audience?: Words;
  faq?: readonly { q: Words; a: Words }[];
  /** What the tool covers today and nothing more, said by the page's title (shared/storeTryoutPages.ts). */
  covers?: Words;
};

const ALL_SECTORS: StoreSector[] = ["small_business", "retail", "restaurants", "contracting", "real_estate", "consulting", "project_owner"];

export const STORE_PITCHES: readonly StorePitch[] = [
  {
    id: "ZERO_DATA_ENTRY", needs: ["automation"], roles: ["finance", "owner", "operations"], sectors: ALL_SECTORS, readiness: "live",
    // coordinator 2026-12-25: what the page offers is the e-invoice month checker (ZATCA XML), which passed quality (freeze 365906ac); the reader of PDF,
    // Word and photos has not passed and is not promised here (it stays closed, shared/storeCatalog.ts OWN_FILE_CLOSED)
    outcome: { ar: "فواتير الشهر الإلكترونية مفحوصة بقواعد الهيئة، فاتورةً فاتورة", en: "A month of e-invoices checked against ZATCA's rules, invoice by invoice" },
    problem: { ar: "تصلك فواتير إلكترونية كثيرة كل شهر، وفيها أحياناً ضريبة أو إجمالي محسوب خطأ أو حقل ينقصه المعيار، ولا يراه أحد حتى تُخصم الضريبة أو تُدفع الفاتورة.", en: "Many e-invoices arrive each month, and some carry a wrong VAT or total, or a field the standard requires is missing, and nobody sees it until the VAT is claimed or the invoice is paid." },
    solution: { ar: "ارفع ملفات XML لفواتير الشهر كلها مرة واحدة (أو PDF/A-3 فيه ملف XML). يُعاد حساب كل فاتورة من أسطرها بقواعد معيار الهيئة، فترى كم فاتورة لم نجد فيها خطأ، وأي فاتورة تُرد للمورد وبكم ريال، مع رسالة جاهزة له.", en: "Upload the month's XML invoices all at once (or PDF/A-3 with the XML inside). Each invoice is worked out again from its lines with ZATCA's standard, so you see how many have no error we found, which ones go back to the supplier and by how many riyals, with a message ready for the supplier." },
    outputs: [{ ar: "عدد الفواتير التي لم نجد فيها خطأ، والتي تُرد، والأسئلة لك", en: "How many invoices have no error we found, how many go back, and the questions for you" }, { ar: "لكل فاتورة تُرد: السبب، وما في الفاتورة وما الصحيح، ورسالة للمورد", en: "For each invoice to send back: the cause, what it says and what is right, and a message for the supplier" }, { ar: "ملف Excel للشهر في النسخة الكاملة", en: "The month's Excel file in the full version" }],
    how: [{ ar: "ارفع ملفات XML لفواتير الشهر", en: "Upload the month's XML invoices" }, { ar: "راجع ما يُرد للمورد والأسئلة", en: "Review what goes back to suppliers, and the questions" }, { ar: "انسخ رسالة المورد، وصدّر الشهر في النسخة الكاملة", en: "Copy the supplier's message, and export the month in the full version" }],
    priceSkus: ["DOCS_EMPLOYEE"],
    limits: { ar: "يفحص ملفات XML للفاتورة الإلكترونية فقط، ولا يقرأ ملفات PDF العادية أو الصور. لا يتحقق من صحة التوقيع الرقمي ولا من ترتيب العناصر.", en: "It checks e-invoice XML files only, and doesn't read ordinary PDFs or photos. It doesn't check the digital signature's validity or the order of elements." },
    // server/zatcaTry.ts: the files are read in memory on the server and never kept
    seo: {
      title: { ar: "فحص فواتير الشهر الإلكترونية (XML) بقواعد هيئة الزكاة والضريبة والجمارك | داشيو", en: "Check a month of ZATCA e-invoices (XML) | DASHIO" },
      description: { ar: "ارفع ملفات XML لفواتير الشهر، فيُعاد حساب كل فاتورة من أسطرها بقواعد معيار الهيئة، وتعرف ما يُرد للمورد وبكم ريال، مع رسالة جاهزة له.", en: "Upload a month's XML e-invoices: each is worked out again from its lines against ZATCA's standard, and you see what goes back to the supplier and by how much, with a message ready." },
    },
    audience: { ar: "المحاسبون وأصحاب الشركات والمتاجر الذين تصلهم فواتير إلكترونية من الموردين كل شهر.", en: "Accountants and business owners who receive e-invoices from suppliers every month." },
    faq: [
      { q: { ar: "هل تُحفظ ملفاتي؟", en: "Are my files kept?" }, a: { ar: "لا. يجري الفحص على جهازك، فلا تغادر ملفاتك جهازك ولا تُحفظ. أما ملف Excel للشهر في النسخة الكاملة فتُرسل لبنائه إلى خادمنا وتُقرأ في الذاكرة ولا تُحفظ.", en: "No. The check runs on your device, so your files never leave it and are not kept. For the month's Excel file in the full version they are sent to our server, read in memory and not kept." } },
      { q: { ar: "هل يقرأ ملفات PDF أو صور الفواتير؟", en: "Does it read PDFs or photos of invoices?" }, a: { ar: "لا. يفحص ملف XML للفاتورة الإلكترونية، أو PDF/A-3 المضمّن فيه XML. أما إيصال برمز QR فيُقرأ رمزه فقط، والملف بلا XML يُسمّى ومعه رسالة تطلبه من المورد.", en: "No. It checks the e-invoice's XML file, or a PDF/A-3 with the XML inside. A receipt with a QR code has only its code read, and a file with no XML is named, with a message asking the supplier for it." } },
      { q: { ar: "هل يعني أن الهيئة تقبل الفاتورة؟", en: "Does it mean ZATCA accepts the invoice?" }, a: { ar: "لا. يفحص قواعد المعيار وحقول UBL 2.1 وأنواع قيمها، ولا يتحقق من صحة التوقيع الرقمي ولا من ترتيب العناصر، فلا يغني عن فحص الهيئة.", en: "No. It checks the standard's rules and UBL 2.1's fields and data types, not the digital signature's validity or the order of elements, so it doesn't replace ZATCA's own checks." } },
    ],
  },
  {
    id: "AUTOPILOT", needs: ["automation"], roles: ["operations"], sectors: ALL_SECTORS, readiness: "preview",
    outcome: { ar: "مرفقات البريد تُحفظ وتُرتّب في Sheets وحدها", en: "Mail attachments filed and laid out in Sheets by themselves" },
    problem: { ar: "تقارير ومستندات تصل بالبريد كل يوم، ويحفظها أحدهم يدوياً أو لا يحفظها.", en: "Reports and documents arrive by mail every day, and someone files them by hand, or doesn't." },
    solution: { ar: "يلتقط المرفقات من Gmail ويحفظها في Drive ويرتّب بياناتها في Google Sheets.", en: "Picks the attachments from Gmail, keeps them in Drive and lays their data out in Google Sheets." },
    outputs: [{ ar: "مجلد Drive مرتب لكل مستند", en: "A tidy Drive folder for every document" }, { ar: "صف في Google Sheets لكل مرفق", en: "A Google Sheets row for every attachment" }],
    how: [{ ar: "اربط بريدك وجدولك", en: "Connect your mail and your sheet" }, { ar: "حدّد نوع المرفقات", en: "Choose which attachments" }, { ar: "يعمل على جدول زمني", en: "It runs on a schedule" }],
    priceSkus: [],
    limits: { ar: "معاينة: التشغيل المجدول على المحرك الحي لم يُثبت بعد.", en: "Preview: the scheduled run on the live engine is not proven yet." },
  },
  {
    id: "INVEST", needs: ["education"], roles: ["owner", "finance"], sectors: ["real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "اعرف أقصى ثمن للأرض قبل أن تفاوض", en: "Know the most you can pay for the land before you negotiate" },
    problem: { ar: "دراسة الجدوى ملف ثابت؛ كل سؤال «ماذا لو» يحتاج نسخة جديدة ويوماً من العمل.", en: "A feasibility study is a fixed file: every “what if” needs a new copy and a day of work." },
    solution: { ar: "استورد دراستك من Excel فتصبح محاكياً: سعر التعادل، وأقصى ثمن للأرض لهامش تختاره، والتدفق الشهري وIRR وNPV، ومقارنة الخيارات.", en: "Import your Excel study and it becomes a simulator: break-even price, the most you can pay for the land for the margin you choose, monthly cash flow, IRR and NPV, and options compared." },
    outputs: [{ ar: "تقرير جدوى PDF بالعربية والإنجليزية", en: "A feasibility report as PDF, in Arabic and English" }, { ar: "حساسية السعر والتكلفة والمدة", en: "Sensitivity to price, cost and duration" }, { ar: "متابعة الدراسة أمام الأرقام الفعلية", en: "The study followed against the actual figures" }],
    how: [{ ar: "استورد ملف الدراسة أو أدخل الأرقام", en: "Import the study file or enter the figures" }, { ar: "حرّك الهامش والسعر وشاهد الأثر", en: "Move the margin and the price and watch the effect" }, { ar: "صدّر التقرير في النسخة الكاملة", en: "Export the report in the full version" }],
    priceSkus: ["INVEST", "INVEST_STUDY"], preview: "invest-report",
  },
  {
    id: "TSL-MONEY", needs: ["engineering"], roles: ["finance", "owner", "operations"], sectors: ["contracting", "consulting", "project_owner"], readiness: "preview",
    outcome: { ar: "اكتشف ما سيكلفك في المستخلص قبل اعتماده", en: "Catch what a valuation would cost you before it is approved" },
    problem: { ar: "مستخلص بمئات البنود يُراجع بالعين: كمية فوق العقد أو سعر مختلف يمر دون أن يلاحظه أحد.", en: "A valuation of hundreds of lines is checked by eye: a quantity over the contract or a different rate slips through." },
    solution: { ar: "ارفع المستخلص فيُطابق مع العقد والأعمال المعتمدة، ويُعلَّم كل بند فيه زيادة أو تكرار أو فرق سعر أو عمل غير مفوتر.", en: "Upload the valuation: it is matched against the contract and the approved work, and every line with an excess, a duplicate, a rate difference or unbilled work is flagged." },
    outputs: [{ ar: "تقرير مراجعة بالبنود المعلّمة وسبب كل منها", en: "A review report of flagged lines, each with its reason" }, { ar: "المبلغ الموصى باعتماده مقابل المُطالَب به", en: "The amount recommended for approval against the amount claimed" }, { ar: "شهادة دفع PDF وExcel باللغتين بعد الاشتراك", en: "A payment certificate as PDF and Excel, in both languages, once subscribed" }],
    how: [{ ar: "املأ قالب Excel: العقد والبنود والمستخلص", en: "Fill the Excel template: contract, items and the valuation" }, { ar: "تعمل 13 قاعدة مراجعة فوراً", en: "13 review rules run at once" }, { ar: "اعتمد أو أعد المستخلص بالأسباب", en: "Approve, or send it back with the reasons" }],
    priceSkus: [], preview: "money-screens",
    limits: { ar: "قيد الاختبار ولا يُباع بعد. شاشاته هنا ببيانات اصطناعية، وتجربته لم تُفتح للزوار.", en: "Under test, and not on sale yet. Its screens are shown here with synthetic data, and its trial is not open to visitors." },
    faq: [
      { q: { ar: "هل أستطيع شراءه اليوم؟", en: "Can I buy it today?" }, a: { ar: "ليس بعد. هو قيد الاختبار، ويُفتح للبيع بعد أن يجتازه. اترك بريدك في النموذج ونخبرك.", en: "Not yet. It is under test, and goes on sale once it passes. Leave your e-mail in the form and we will tell you." } },
      { q: { ar: "كم سيكون سعره؟", en: "What will it cost?" }, a: { ar: "99 ريالاً شهرياً لكل مشروع، أو 45 ريالاً لكل مستخلص، قبل الضريبة (113.85 أو 51.75 شامل الضريبة).", en: "SAR 99 a month per project, or SAR 45 per valuation, before VAT (113.85 or 51.75 with VAT)." } },
      { q: { ar: "أين سيعمل؟", en: "Where will it run?" }, a: { ar: "على منصة تسليم، بحساب شركتك هناك.", en: "On the TASLEEM platform, with your company's account there." } },
    ],
  },
  {
    id: "TSL-VALUATIONS", needs: ["engineering"], roles: ["finance", "operations"], sectors: ["contracting", "consulting"], readiness: "live",
    outcome: { ar: "مستخلص يُبنى من الأعمال المعتمدة ويُختم بلا ذهاب وإياب", en: "A valuation built from approved work and stamped without back and forth" },
    problem: { ar: "إعداد المستخلص الشهري يجمع أوراقاً من كل الأطراف، ثم يُعاد للتصحيح.", en: "The monthly valuation gathers papers from every party, then comes back to be fixed." },
    solution: { ar: "المستخلص يُبنى من الأعمال المعتمدة في المنصة نفسها، ويراجعه الاستشاري ويختمه.", en: "The valuation is built from the work approved on the platform itself, then reviewed and stamped by the consultant." },
    outputs: [{ ar: "مستخلص مختوم بالكميات المعتمدة", en: "A stamped valuation of approved quantities" }],
    how: [{ ar: "اعتمد الأعمال خلال الشهر", en: "Approve the work during the month" }, { ar: "أنشئ المستخلص منها", en: "Create the valuation from it" }, { ar: "يُراجع ويُختم", en: "It is reviewed and stamped" }],
    priceSkus: [],
  },
  {
    id: "TSL-DAILY", needs: ["engineering"], roles: ["operations"], sectors: ["contracting", "consulting"], readiness: "live",
    outcome: { ar: "تقرير يومي يُعتمد ويُجمع أسبوعياً وشهرياً وحده", en: "A daily report that is approved and rolls up weekly and monthly by itself" },
    problem: { ar: "تقارير يومية في ملفات متفرقة لا تُجمع إلا بيوم عمل كامل.", en: "Daily reports in scattered files that take a full day to roll up." },
    solution: { ar: "تقرير الموقع يُكتب في المنصة، ويُعتمد ويُجمَّد، ثم يُجمع أسبوعياً وشهرياً.", en: "The site report is written on the platform, approved and frozen, then rolled up weekly and monthly." },
    outputs: [{ ar: "تقرير يومي معتمد", en: "An approved daily report" }, { ar: "ملخص أسبوعي وشهري", en: "A weekly and monthly summary" }],
    how: [{ ar: "يكتبه فريق الموقع من الجوال", en: "The site team writes it from a phone" }, { ar: "يعتمده المسؤول", en: "The person in charge approves it" }, { ar: "يُجمع تلقائياً", en: "It rolls up by itself" }],
    priceSkus: [],
  },
  {
    id: "TSL-CONTROL", needs: ["engineering"], roles: ["owner", "operations"], sectors: ["contracting", "project_owner", "consulting"], readiness: "live",
    outcome: { ar: "تقرير الإنجاز الأسبوعي من مصدر واحد، بلا يوم جمع", en: "The weekly progress report from one source, without a day of collecting" },
    problem: { ar: "كل طرف يقدم رقماً مختلفاً للإنجاز، والإدارة لا تعرف أيها الصحيح.", en: "Each party gives a different progress figure, and management can't tell which is right." },
    solution: { ar: "لوحة وتقارير تُحسب من الاعتمادات نفسها التي يوقعها الأطراف.", en: "A dashboard and reports computed from the approvals the parties themselves sign." },
    outputs: [{ ar: "لوحة إنجاز للمشروع", en: "A project progress dashboard" }, { ar: "تقرير أسبوعي قابل للمشاركة", en: "A weekly report you can share" }],
    how: [{ ar: "تُسجَّل الاعتمادات في المنصة", en: "Approvals are recorded on the platform" }, { ar: "تُحسب اللوحة منها", en: "The dashboard is computed from them" }, { ar: "يُشارك التقرير", en: "The report is shared" }],
    priceSkus: [],
  },
  {
    id: "TSL-ITP", needs: ["engineering"], roles: ["operations"], sectors: ["contracting", "consulting", "project_owner"], readiness: "live",
    outcome: { ar: "نسبة إنجاز يتفق عليها المقاول والاستشاري والمالك", en: "A progress figure the contractor, the consultant and the owner agree on" },
    problem: { ar: "الإنجاز يُقدَّر بجداول يدوية، فيختلف عليه الأطراف عند كل مستخلص.", en: "Progress is estimated in hand-made sheets, so the parties disagree on it at every valuation." },
    solution: { ar: "خطة الفحص بأوزانها تُستورد، وتُحسب النسبة من الفحوص المعتمدة فعلاً.", en: "The inspection plan and its weights are imported, and the figure is computed from the inspections actually approved." },
    outputs: [{ ar: "نسبة إنجاز موزونة لكل وحدة ومرحلة", en: "A weighted progress figure for every unit and stage" }],
    how: [{ ar: "استورد خطة الفحص والأوزان", en: "Import the inspection plan and weights" }, { ar: "تُعتمد الفحوص في المنصة", en: "Inspections are approved on the platform" }, { ar: "تتحدث النسبة وحدها", en: "The figure updates by itself" }],
    priceSkus: [],
  },
  {
    id: "TSL-DOCS", needs: ["engineering"], roles: ["operations"], sectors: ["contracting", "consulting", "project_owner"], readiness: "live",
    outcome: { ar: "اعرف عند من كل طلب الآن، ولا يضيع اعتماد", en: "Know who holds each request right now, and lose no approval" },
    problem: { ar: "طلبات الفحص والمواد وعدم المطابقة بين البريد والورق، ولا أحد يعرف أين توقف الطلب.", en: "Inspection, material and non-conformance requests sit between mail and paper, and nobody knows where one stopped." },
    solution: { ar: "مسار واحد لكل الطلبات بأرقام وتواريخ وصاحب كل خطوة.", en: "One flow for every request, with numbers, dates and the owner of each step." },
    outputs: [{ ar: "سجل طلبات بحالة كل طلب", en: "A request log with each request's state" }, { ar: "تنبيه بالمتأخر", en: "Alerts on what is overdue" }],
    how: [{ ar: "يرفع المقاول الطلب", en: "The contractor raises the request" }, { ar: "يراجعه الاستشاري ويعتمده", en: "The consultant reviews and approves it" }, { ar: "يبقى السجل للتسليم", en: "The record stays for handover" }],
    priceSkus: [],
  },
  {
    id: "TSL-CLOSEOUT", needs: ["engineering"], roles: ["operations", "owner"], sectors: ["contracting", "project_owner"], readiness: "live",
    outcome: { ar: "سلّم المشروع وكل ملاحظة مقفلة بدليلها", en: "Hand the project over with every snag closed and proven" },
    problem: { ar: "الملاحظات المفتوحة تظهر يوم التسليم وتؤخره أسابيع.", en: "Open snags surface on handover day and delay it by weeks." },
    solution: { ar: "قائمة الملاحظات وعدم المطابقة مجمّعة قبل التسليم، وكل إقفال بصورته.", en: "The snag and non-conformance list gathered before handover, each close-out with its photo." },
    outputs: [{ ar: "قائمة ملاحظات مقفلة جاهزة للمالك", en: "A closed snag list, ready for the owner" }],
    how: [{ ar: "تُسجَّل الملاحظات بالموقع", en: "Snags are logged on site" }, { ar: "تُقفل بصورة", en: "Each is closed with a photo" }, { ar: "يُسلَّم السجل", en: "The record is handed over" }],
    priceSkus: [],
  },
  {
    id: "PROJECT", needs: ["engineering"], roles: ["operations"], sectors: ["contracting"], readiness: "live",
    outcome: { ar: "الموقع والجودة والتوريد والعقود في منصة واحدة", en: "Site, quality, supply and contracts on one platform" },
    problem: { ar: "تقدّم الموقع والجودة والتوريد والعقود في ملفات متفرقة، فيصل التقرير متأخراً.", en: "Site progress, quality, supply and contracts live in separate files, so the report arrives late." },
    solution: { ar: "منصة إدارة المشروع والموقع لشركة المقاولات، يفعّلها فريق داشيو بعد الاتفاق.", en: "The contractor's project and site platform, activated by the DASHIO team once agreed." },
    outputs: [{ ar: "تقارير أسبوعية وشهرية", en: "Weekly and monthly reports" }, { ar: "الجدول الحي والربحية", en: "The live schedule and profitability" }],
    how: [{ ar: "ابدأ تجربة الشركة", en: "Start the company trial" }, { ar: "يُهيّأ مشروعك الأول", en: "Your first project is set up" }, { ar: "يُفعَّل الاشتراك بعد الاتفاق", en: "The subscription is activated once agreed" }],
    priceSkus: [],
  },
  {
    id: "PMO", needs: ["engineering"], roles: ["operations", "owner"], sectors: ["contracting", "real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "رؤية واحدة لتأخر ومخاطر كل مشاريعك", en: "One view of the delay and risk of all your projects" },
    problem: { ar: "لا رؤية واحدة للتأخر والمخاطر والإنتاجية عبر المحفظة.", en: "No single view of delay, risk and productivity across the portfolio." },
    solution: { ar: "لوحة المحفظة وسجل المخاطر لمكتب إدارة المشاريع.", en: "The portfolio board and the risk register for the PMO." },
    outputs: [{ ar: "لوحة المحفظة", en: "The portfolio board" }, { ar: "سجل المخاطر", en: "The risk register" }],
    how: [{ ar: "ابدأ تجربة الشركة", en: "Start the company trial" }, { ar: "أضف مشاريعك", en: "Add your projects" }, { ar: "يُفعَّل بعد الاتفاق", en: "Activated once agreed" }],
    priceSkus: [],
  },
  {
    id: "EXECUTIVE", needs: ["engineering"], roles: ["owner"], sectors: ["contracting", "real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "قرارات الإدارة العليا من لوحة استثناءات واحدة", en: "Senior management decisions from one board of exceptions" },
    problem: { ar: "القرارات الكبرى تُتخذ بلا لوحة واحدة للاستثناءات والافتراضات.", en: "Big decisions are made without one board of exceptions and assumptions." },
    solution: { ar: "اللوحة التنفيذية والاستراتيجية وإدارة الشركة.", en: "The executive board, strategy and company administration." },
    outputs: [{ ar: "لوحة الاستثناءات", en: "The exceptions board" }, { ar: "افتراضات الاستراتيجية", en: "The strategy assumptions" }],
    how: [{ ar: "ابدأ تجربة الشركة", en: "Start the company trial" }, { ar: "اربط مشاريعك", en: "Link your projects" }, { ar: "يُفعَّل بعد الاتفاق", en: "Activated once agreed" }],
    priceSkus: [],
  },
  {
    id: "COLLECTIONS", needs: ["business"], roles: ["finance", "owner"], sectors: ["contracting", "consulting", "real_estate"], readiness: "live",
    outcome: { ar: "اعرف من يدين لك ومتى، ورسالة التذكير جاهزة", en: "Know who owes you and since when, with the reminder ready" },
    problem: { ar: "فواتير ومستخلصات متأخرة لا يتابعها أحد حتى يضيق النقد.", en: "Overdue invoices and claims nobody chases until cash gets tight." },
    solution: { ar: "أعطه كشف الذمم كما هو. يسألك عما لا يتضح ولا يخمّن، وتؤكد أنت ما قرأه، ثم يقول لك كل يوم من تذكّر وبكم، والرسالة جاهزة، وأنت من يرسلها.", en: "Give it your receivables sheet as it is. It asks about what isn't clear instead of guessing, you confirm what it read, and then every day it tells you who to remind and for how much, with the message ready for you to send." },
    outputs: [{ ar: "قائمة اليوم: من تذكّر، وبكم، وبأي نبرة", en: "Today's list: who to remind, for how much, in what tone" }, { ar: "رسالة جاهزة لكل عميل بالعربي أو الإنجليزي", en: "A ready message for each customer, in Arabic or English" }, { ar: "ما تغيّر بين ملف وآخر: من سدد، ومن زاد دينه", en: "What changed from one file to the next: who paid, who owes more" }],
    how: [{ ar: "أعطه ملف Excel أو CSV", en: "Give it an Excel or CSV file" }, { ar: "أجب عن أسئلته بلمسة، وأكّد ما قرأه", en: "Answer its questions with a tap, and confirm what it read" }, { ar: "افتح الرسالة في واتسابك أو بريدك وأرسلها", en: "Open the message in your WhatsApp or email and send it" }],
    priceSkus: ["COLLECTIONS"],
  },
  // The eight ready solutions (owner 2026-12-23, drizzle/0086): they open in the browser on made-up data; a purchase unlocks the full version.
  {
    id: "PROFIT_LENS", needs: ["business"], roles: ["owner", "finance", "sales"], sectors: ["retail", "small_business"], readiness: "live",
    outcome: { ar: "اعرف كم يبقى لك فعلاً من كل طلب في متجرك", en: "Know what you really keep from every order in your store" },
    problem: { ar: "عمولة المنصة والشحن والإعلان والمرتجعات والضريبة تأكل الربح، فتبيع كثيراً ويبقى لك قليل.", en: "Platform fees, shipping, ads, returns and VAT eat the margin, so you sell a lot and keep little." },
    solution: { ar: "أدخل سعر منتجك وتكاليفه واختر منصتك، فيُحسب صافي ربحك من كل طلب وفي الشهر، وأين يذهب سعر البيع، وأقل سعر بلا خسارة، وأكبر ثلاثة تغييرات ترفع ربحك.", en: "Enter your product's price and costs and pick your platform: your net profit per order and per month, where the price goes, the lowest price without a loss, and the three changes that lift profit most are worked out." },
    outputs: [{ ar: "صافي الربح من كل طلب وفي الشهر", en: "Net profit per order and per month" }, { ar: "أين يذهب سعر البيع", en: "Where the selling price goes" }, { ar: "أقل سعر بلا خسارة وأقصى ما تدفعه للإعلان", en: "The lowest price without a loss and the most you can spend on ads" }, { ar: "ملف Excel بكل الأرقام في النسخة الكاملة", en: "An Excel file with every figure in the full version" }],
    how: [{ ar: "أدخل السعر والتكاليف", en: "Enter the price and costs" }, { ar: "اختر منصتك", en: "Pick your platform" }, { ar: "طبّق التغيير الأقوى", en: "Apply the strongest change" }],
    priceSkus: ["PROFIT_LENS"],
  },
  {
    id: "MENU_PROFIT", needs: ["business"], roles: ["owner", "finance", "sales"], sectors: ["restaurants", "small_business"], readiness: "live",
    outcome: { ar: "اعرف كم تربح من كل طبق في الصالة وعلى كل تطبيق توصيل", en: "Know what each dish earns in the hall and on every delivery app" },
    problem: { ar: "عمولة التطبيقات والتغليف والخصومات تأكل الربح، وقد يُباع طبق بخسارة على التطبيق دون أن يلاحظ أحد.", en: "App commissions, packaging and discounts eat the margin, and a dish can sell at a loss on an app without anyone noticing." },
    solution: { ar: "اكتب مكونات كل طبق بأسعار شرائك والصق قائمة مبيعاتك بتاريخيها، فتُحسب تكلفته وربحه على كل قناة بعمولة عقدك، والشهر من فتراته بأسعار الموردين يوم كل فترة، وخطوات «ماذا أغيّر» مرتبة بالريال.", en: "Enter each dish's ingredients at your purchase prices and paste your sales list with its dates: its cost and its profit on every channel at your contract's fees, the month from its periods at each period's supplier prices, and the moves of «What to change» ranked in riyals." },
    outputs: [{ ar: "تكلفة كل طبق ونسبة تكلفة الطعام", en: "Each dish's cost and food-cost share" }, { ar: "ربح الطبق في الصالة والتوصيل وكل تطبيق", en: "The dish's profit in the hall, own delivery and each app" }, { ar: "هندسة المنيو: النجوم والخاسرة", en: "Menu engineering: stars and dead weight" }, { ar: "ماذا أغيّر: خطوات مرتبة بالريال على مبيعاتك", en: "What to change: moves ranked in riyals on your sales" }, { ar: "الشهر من قوائم مبيعاتك بتواريخها", en: "The month from your sales lists and their dates" }],
    how: [{ ar: "جرّب على منيو المثال أو أدخل أطباقك", en: "Try the sample menu or enter your dishes" }, { ar: "اكتب عمولة كل تطبيق كما في عقدك", en: "Type each app's fee as in your contract" }, { ar: "الصق قائمة مبيعاتك واحفظها بتاريخيها", en: "Paste your sales list and save it with its dates" }],
    priceSkus: ["MENU_PROFIT"],
  },
  {
    id: "SHOP_STOCK", needs: ["business"], roles: ["owner", "finance", "sales"], sectors: ["retail", "small_business"], readiness: "live",
    outcome: { ar: "اعرف ما الراكد في محلك وماذا تطلب هذا الأسبوع", en: "See what sits unsold in your shop and what to reorder this week" },
    problem: { ar: "مال مجمّد في أصناف لا تُباع، وأصناف مطلوبة تنفد قبل وصول الطلبية.", en: "Cash frozen in items that don't sell, and best sellers that run out before the order arrives." },
    solution: { ar: "ارفع ملف أصنافك كما هو أو أدخلها، فيُحسب ربح كل صنف وتغطية المخزون، ويُقترح ما تطلبه وكم، وكم تخفض سعر الراكد لتستعيد نقدك.", en: "Upload your item list as it is or type it in: each item's profit and stock cover are worked out, with what to reorder and how much, and the markdown that turns dead stock back into cash." },
    outputs: [{ ar: "قائمة الطلب لهذا الأسبوع بالكميات", en: "This week's order list with quantities" }, { ar: "الأصناف الراكدة والتخفيض المقترح", en: "Dead items and the suggested markdown" }, { ar: "ربح كل فئة لكل ريال مخزون", en: "Profit per riyal of stock for each category" }],
    how: [{ ar: "ارفع ملف الأصناف أو جرّب المثال", en: "Upload the item file or try the sample" }, { ar: "راجع فهم الأعمدة", en: "Check how the columns were read" }, { ar: "نفّذ خطة الأسبوع", en: "Act on the week's plan" }],
    priceSkus: ["SHOP_STOCK"],
  },
  {
    id: "INSTANT_DASHBOARD", needs: ["automation"], roles: ["owner", "finance", "operations"], sectors: ["retail", "small_business", "restaurants"], readiness: "live",
    outcome: { ar: "داشبورد مبيعات من ملفك في ثوانٍ، بلا قوالب", en: "A sales dashboard from your own file in seconds, with no template" },
    problem: { ar: "ملف المبيعات كبير وفوضوي، وبناء لوحة له يأخذ أياماً أو يحتاج خبيراً.", en: "The sales file is big and messy, and building a dashboard for it takes days or an expert." },
    solution: { ar: "ارفع ملف المبيعات كما يخرج من نظامك، فيفهم أعمدته وحده ويبني المؤشرات والرسوم وتوقع الشهر القادم، ويكتب لك من يقود المبيعات وأين التراجع.", en: "Drop the sales file as it comes out of your system: it reads the columns on its own, builds the figures, charts and next month's forecast, and writes who drives sales and where they fall." },
    outputs: [{ ar: "مؤشرات المبيعات والنمو", en: "Sales and growth figures" }, { ar: "الاتجاه الشهري مع توقع الشهر القادم", en: "The monthly trend with next month's forecast" }, { ar: "أعلى المنتجات والفروع والعملاء", en: "Top products, branches and customers" }, { ar: "قراءة مكتوبة بالأسباب والإجراءات", en: "A written reading with causes and actions" }],
    how: [{ ar: "ارفع ملف Excel أو CSV", en: "Drop an Excel or CSV file" }, { ar: "راجع فهم الأعمدة", en: "Check how the columns were read" }, { ar: "صفِّ حسب الفرع أو الفترة", en: "Filter by branch or period" }],
    priceSkus: ["INSTANT_DASHBOARD"],
  },
  {
    id: "REPORT_FACTORY", needs: ["automation"], roles: ["owner", "finance", "operations"], sectors: ["small_business", "consulting"], readiness: "live",
    outcome: { ar: "تقريرك الشهري نفسه من ملف الشهر، يُضبط مرة واحدة", en: "The same monthly report from the month's file, set up once" },
    problem: { ar: "كل شهر تُبنى تقارير المبيعات أو المصروفات بيدك من جديد: عمود تغيّر اسمه، وفرع كُتب بشكل آخر، وسطر وصل متأخراً فتغيّر به شهر أرسلته.", en: "Every month the sales or expenses report is built by hand again: a column renamed, a branch written another way, a late line that changes a month you already sent." },
    solution: { ar: "تقول مرة واحدة ما كل عمود. بعدها تضع ملف الشهر الجديد، فيسألك عما تغيّر فقط، ويقارنه بالشهر السابق ويقول من أي فرع أو قسم جاء الفرق، ثم تكتب تعليقك وتقفل الشهر. المقفل لا يتغير، وإن اختلفت أرقامه في ملف لاحق ظهر ذلك تصحيحاً بتاريخه.", en: "You say once what each column is. After that you drop the new month's file: it asks only what changed, compares it with the month before and says which branch or department the change came from; you write your comment and close the month. A closed month never changes, and if a later file gives it other figures, that shows as a dated correction." },
    outputs: [{ ar: "الأرقام الرئيسية مقارنةً بالفترة السابقة وبالسنة الماضية وبالمستهدف", en: "Key figures against the period before, last year and your target" }, { ar: "من أين جاء الفرق، فرعاً فرعاً، ومجموعه يطابق الفرق كله", en: "Where the change came from, branch by branch, adding up to the whole change" }, { ar: "ملف Word وملف Excel بمعادلاته، وطباعة أو PDF من متصفحك", en: "A Word file, an Excel file with its formulas, and print or PDF from your browser" }],
    how: [{ ar: "قل ما كل عمود، مرة واحدة", en: "Say what each column is, once" }, { ar: "ضع ملف كل شهر وأجب عما تغيّر", en: "Drop each month's file and answer what changed" }, { ar: "اكتب تعليقك وأقفل الشهر ونزّل الملفات", en: "Write your comment, close the month and download the files" }],
    priceSkus: ["REPORT_FACTORY"],
  },
  {
    id: "QUOTE_BUILDER", needs: ["business"], roles: ["owner", "finance", "operations", "sales"], sectors: ["small_business", "retail", "contracting", "consulting"], readiness: "live",
    outcome: { ar: "عرض سعر احترافي من كلامك كما تكتبه على الواتساب", en: "A professional quotation from your words, as you'd type them on WhatsApp" },
    problem: { ar: "عروض الأسعار تُكتب يدوياً، وتخرج بأخطاء في الضريبة أو بلا شروط دفع أو بسعر تحت التكلفة.", en: "Quotes are written by hand and go out with VAT mistakes, without payment terms or below cost." },
    solution: { ar: "اكتب البنود كما تكتبها عادة، فتُفهم الكمية والوحدة والسعر، وتُحسب الضريبة ويُكتب المبلغ بالحروف، وتُراجع جاهزية العرض وهامشك قبل الإرسال.", en: "Type the items the way you usually do: quantity, unit and price are read, VAT is added and the amount written in words, and the quote's readiness and your margin are checked before you send." },
    outputs: [{ ar: "عرض سعر بصفحة A4 بالعربية والإنجليزية", en: "An A4 quotation in Arabic and English" }, { ar: "المبلغ بالحروف", en: "The amount in words" }, { ar: "درجة جاهزية العرض وتنبيهات الهامش", en: "A readiness score and margin warnings" }],
    how: [{ ar: "الصق البنود أو اكتبها", en: "Paste or type the items" }, { ar: "راجع ما فهمه", en: "Check what it read" }, { ar: "أضف الشروط ثم صدّر", en: "Add the terms, then export" }],
    priceSkus: ["QUOTE_BUILDER"],
  },
  {
    id: "SMART_COMPARE", needs: ["automation"], roles: ["finance", "owner", "operations", "sales"], sectors: ["contracting", "restaurants", "retail"], readiness: "live",
    outcome: { ar: "اعرف أي عروض الموردين أوفر فعلاً، وعلى ماذا تفاوض", en: "Know which supplier quote is really cheaper, and what to negotiate" },
    problem: { ar: "كل مورد يكتب عرضه بطريقته ووحداته، بعضها شامل الضريبة وبعضها لا، فتضيع المقارنة.", en: "Every supplier writes the quote their own way and in their own units, some with VAT and some without, so comparing gets lost." },
    solution: { ar: "الصق العروض أو ارفعها، فتُطابق البنود رغم اختلاف كتابتها وتُوحّد الوحدات والضريبة، ويُحسب أفضل مورد وأفضل تقسيم ونقاط التفاوض.", en: "Paste or upload the quotes: the lines are matched however they are written, units and VAT aligned, and the best supplier, the best split and the points to negotiate worked out." },
    outputs: [{ ar: "جدول مقارنة موحّد لكل البنود", en: "One comparison table for every line" }, { ar: "أفضل مورد وأفضل تقسيم والتوفير", en: "The best supplier, the best split and the saving" }, { ar: "بنود التفاوض مع كل مورد", en: "The lines to negotiate with each supplier" }],
    how: [{ ar: "الصق عرض كل مورد أو ارفعه", en: "Paste or upload each supplier's quote" }, { ar: "راجع مطابقة البنود", en: "Check how the lines were matched" }, { ar: "اختر وفاوض", en: "Decide and negotiate" }],
    priceSkus: ["SMART_COMPARE"],
  },
  {
    id: "CASHFLOW_SIMULATOR", needs: ["business"], roles: ["owner", "finance"], sectors: ["small_business", "contracting", "consulting"], readiness: "live",
    outcome: { ar: "اعرف متى ينفد النقد من شركتك قبل أن يحدث", en: "Know when your company runs out of cash, before it happens" },
    problem: { ar: "الشركة رابحة على الورق، لكن النقد يضيق في أشهر الرواتب والإيجار والضريبة ودفعات العملاء المتأخرة.", en: "The company is profitable on paper, but cash gets tight in the months of salaries, rent, VAT and late customer payments." },
    solution: { ar: "أدخل مبيعاتك ومواعيد التحصيل ومصاريفك، فيُرسم رصيدك شهراً بشهر بثلاثة سيناريوهات، ويُحدَّد متى يحدث العجز ولماذا، وأي إجراء يحميك أكثر بالريال.", en: "Enter your sales, collection timing and costs: your cash is drawn month by month in three scenarios, with when the shortfall comes, why, and which step protects you most, in riyals." },
    outputs: [{ ar: "رصيد النقد شهراً بشهر", en: "Cash balance month by month" }, { ar: "أدنى رصيد والتمويل اللازم", en: "The lowest balance and the financing needed" }, { ar: "أقوى الإجراءات محسوبة بالريال", en: "The strongest steps, worked out in riyals" }],
    how: [{ ar: "أدخل أرقامك أو جرّب المثال", en: "Enter your figures or try the sample" }, { ar: "حرّك السيناريوهات", en: "Move the scenarios" }, { ar: "طبّق الإجراء الأقوى", en: "Apply the strongest step" }],
    priceSkus: ["CASHFLOW_SIMULATOR"],
  },
  // Done for you: the owner's approved service prices (store_prices). Delivered by a person, ordered from Support after sign-in.
  ...([
    ["P6_MONTHLY_UPDATE", { ar: "جدولك محدَّث كل شهر بلا أن يشغلك", en: "Your schedule updated every month, off your desk" }, { ar: "تحديث شهري لجدول Primavera P6 بالتقدم الفعلي وتقرير التأخير.", en: "A monthly Primavera P6 update with actual progress and a delay report." }, ["operations"]],
    ["P6_SMALL", { ar: "جدول P6 جاهز للتقديم حتى 300 نشاط", en: "A P6 schedule ready to submit, up to 300 activities" }, { ar: "جدول زمني بخط أساس وعلاقات ومسار حرج.", en: "A baseline schedule with logic and a critical path." }, ["operations"]],
    ["P6_MEDIUM", { ar: "جدول P6 حتى 1,000 نشاط بالموارد والتكلفة", en: "A P6 schedule up to 1,000 activities with resources and cost" }, { ar: "جدول محمّل بالموارد والتكلفة جاهز لطلب العرض أو المالك.", en: "A resource- and cost-loaded schedule ready for a tender or the owner." }, ["operations"]],
    ["POWER_BI", { ar: "لوحة Power BI لإدارتك في أيام", en: "A Power BI dashboard for your management in days" }, { ar: "لوحة حتى 5 صفحات من مصدر بيانات واحد.", en: "A dashboard of up to 5 pages from one data source." }, ["owner", "operations", "finance"]],
    ["FEASIBILITY_STUDY", { ar: "دراسة جدوى عقارية منفذة لك", en: "A real-estate feasibility study, done for you" }, { ar: "دراسة جدوى كاملة بالتدفق النقدي والحساسية.", en: "A full feasibility study with cash flow and sensitivity." }, ["owner", "finance"]],
    ["SMALL_AUTOMATION", { ar: "أتمتة عمل يتكرر عندك كل أسبوع", en: "Automate a job your team repeats every week" }, { ar: "أتمتة صغيرة بـ Apps Script أو Excel.", en: "A small automation in Apps Script or Excel." }, ["operations", "finance", "operations"]],
  ] as [string, Words, Words, StoreRole[]][]).map(([id, outcome, solution, roles]): StorePitch => ({
    id, needs: id === "FEASIBILITY_STUDY" ? ["business"] : id.startsWith("P6_") ? ["engineering"] : ["automation"], roles, sectors: id === "FEASIBILITY_STUDY" ? ["real_estate", "project_owner"] : ALL_SECTORS, readiness: "live", outcome,
    problem: { ar: "عمل متخصص يحتاج خبرة ووقتاً لا يملكهما فريقك هذا الشهر.", en: "Specialist work that needs expertise and time your team doesn't have this month." },
    solution, outputs: [solution], how: [{ ar: "اطلب الخدمة من حسابك", en: "Order the service from your account" }, { ar: "نتفق على النطاق والموعد", en: "We agree the scope and the date" }, { ar: "تستلم الملف", en: "You receive the file" }],
    priceSkus: [id],
  })),
  // The newer try-outs of the owner's list (shared/storeTryouts.ts): the card's words here; the page's own words are joined on the page (shared/storeTryoutPages.ts)
  ...TRYOUTS.map((item): StorePitch => ({ id: item.id, needs: [item.need], roles: item.roles, sectors: item.sectors, readiness: "live", outcome: item.outcome, problem: item.outcome, solution: item.outcome, outputs: item.outputs, how: item.outputs, priceSkus: item.sold ? [item.id] : [] })),
  {
    id: "FOLLOW_UP_WHATSAPP", needs: ["automation"], roles: ["operations", "owner"], sectors: ["contracting"], readiness: "soon",
    outcome: { ar: "متابعة فريق الموقع على واتساب دون مكالمات", en: "Follow the site team up on WhatsApp without phone calls" },
    problem: { ar: "متابعة المتأخر تأخذ ساعات من الاتصالات كل يوم.", en: "Chasing what is late takes hours of calls every day." },
    solution: { ar: "مدير متابعة يسأل ويذكّر ويجمع الردود على واتساب.", en: "A follow-up manager that asks, reminds and gathers the answers on WhatsApp." },
    outputs: [{ ar: "ملخص يومي بالردود والمتأخر", en: "A daily summary of answers and what is late" }],
    how: [{ ar: "قريباً", en: "Coming soon" }],
    priceSkus: [],
    limits: { ar: "قيد البناء: النسخة الحالية محاكاة فقط ولا تُباع بعد.", en: "Being built: today's version is a simulation and is not on sale yet." },
  },
];

export const pitchOf = (id: string) => STORE_PITCHES.find(pitch => pitch.id === id) ?? null;
/** Services are sold by price SKU (no item in shared/storeCatalog.ts). */
export const SERVICE_IDS = ["P6_MONTHLY_UPDATE", "P6_SMALL", "P6_MEDIUM", "POWER_BI", "FEASIBILITY_STUDY", "SMALL_AUTOMATION"];
