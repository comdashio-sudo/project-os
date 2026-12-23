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

export type Words = { ar: string; en: string; ur?: string };
/** Urdu readers get the English words where no Urdu is written (the store's own buttons and headings are in all three languages). */
export const say = (words: Words, language: CatalogLanguage) => (language === "ar" ? words.ar : language === "ur" ? words.ur ?? words.en : words.en);

export type StoreNeed = "education" | "business" | "careers" | "design" | "automation" | "engineering";
export type StoreRole = "owner" | "finance" | "operations" | "sales";
export type StoreSector = "contracting" | "real_estate" | "consulting" | "project_owner" | "restaurants" | "retail" | "small_business";
export type Readiness = "live" | "preview" | "soon";

export type StoreSection = { id: StoreNeed; title: Words; pain: Words; example: Words; image: string; soon?: true };
export const STORE_NEEDS: readonly StoreSection[] = [
  // «مصنع النتائج الرقمية» (owner, 2026-12-23, his screenshot): six sections by what the buyer wants done, the non-engineering ones first and engineering last.
  // A section with nothing ready yet is marked soon: it shows «قريباً» and the request-contact form, never a made-up product.
  { id: "education", soon: true, image: "/store/sections/education.svg", title: { ar: "التعليم والتدريب", en: "Education and training", ur: "تعلیم اور تربیت" }, pain: { ar: "عروض دروس، أوراق عمل، ملفات إنجاز وحقائب تدريبية.", en: "Lesson presentations, worksheets, portfolios and training packs.", ur: "اسباق کی پریزنٹیشنز، ورک شیٹس، پورٹ فولیو اور تربیتی پیکس۔" }, example: { ar: "مثال: عرض درس من 12 شريحة جاهز للطباعة", en: "Example: a 12-slide lesson ready to print", ur: "مثال: 12 سلائیڈ کا سبق، پرنٹ کے لیے تیار" } },
  { id: "business", image: "/store/sections/business.svg", title: { ar: "الأعمال والتجارة", en: "Business and trade", ur: "کاروبار اور تجارت" }, pain: { ar: "دراسات جدوى، حاسبات أرباح، عروض أسعار وإدارة مخزون.", en: "Feasibility studies, profit calculators, quotes and stock control.", ur: "فزیبلٹی اسٹڈیز، منافع کیلکولیٹر، قیمت کی پیشکشیں اور اسٹاک۔" }, example: { ar: "مثال: صافي ربح متجرك بعد العمولات والرسوم", en: "Example: your shop's net profit after commissions and fees", ur: "مثال: کمیشن اور فیس کے بعد دکان کا خالص منافع" } },
  { id: "careers", soon: true, image: "/store/sections/careers.svg", title: { ar: "الوظائف والتطوير المهني", en: "Jobs and careers", ur: "ملازمتیں اور کیریئر" }, pain: { ar: "السير الذاتية، ملفات الأعمال والاستعداد للمقابلات.", en: "CVs, work portfolios and interview preparation.", ur: "سی وی، کام کا پورٹ فولیو اور انٹرویو کی تیاری۔" }, example: { ar: "مثال: سيرة ذاتية بالعربية والإنجليزية", en: "Example: a CV in Arabic and English", ur: "مثال: عربی اور انگریزی میں سی وی" } },
  { id: "design", image: "/store/sections/design.svg", title: { ar: "التصميم والإبداع", en: "Design and creativity", ur: "ڈیزائن اور تخلیق" }, pain: { ar: "عروض PowerPoint احترافية، فيديوهات إعلانية ومحتوى بصري.", en: "Professional PowerPoint, promo videos and visual content.", ur: "پروفیشنل PowerPoint، تشہیری ویڈیوز اور بصری مواد۔" }, example: { ar: "مثال: عرض تقديمي لشركتك بهويتها", en: "Example: a company deck in your own brand", ur: "مثال: آپ کی برانڈنگ میں کمپنی ڈیک" } },
  { id: "automation", image: "/store/sections/automation.svg", title: { ar: "الذكاء الاصطناعي والأتمتة", en: "AI and automation", ur: "مصنوعی ذہانت اور آٹومیشن" }, pain: { ar: "Zero Data Entry، تحليل الملفات، التقارير الآلية ولوحات البيانات.", en: "Zero Data Entry, file analysis, automatic reports and dashboards.", ur: "Zero Data Entry، فائلوں کا تجزیہ، خودکار رپورٹس اور ڈیش بورڈز۔" }, example: { ar: "مثال: فواتيرك جدول مراجَع في دقيقة", en: "Example: your invoices as a checked table in a minute", ur: "مثال: ایک منٹ میں آپ کی انوائسز کا جانچا ہوا جدول" } },
  { id: "engineering", image: "/store/sections/engineering.svg", title: { ar: "الهندسة وإدارة المشاريع", en: "Engineering and project management", ur: "انجینئرنگ اور پروجیکٹ مینجمنٹ" }, pain: { ar: "منتجات TASLEEM وDASHIO المتخصصة للمقاولين والمكاتب.", en: "TASLEEM and DASHIO specialist products for contractors and offices.", ur: "ٹھیکیداروں اور دفاتر کے لیے TASLEEM اور DASHIO کی خصوصی پروڈکٹس۔" }, example: { ar: "مثال: مستخلص يُراجَع مقابل العقد قبل اعتماده", en: "Example: a valuation checked against the contract before approval", ur: "مثال: منظوری سے پہلے معاہدے کے مقابل بل کی جانچ" } },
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
};

const ALL_SECTORS: StoreSector[] = ["small_business", "retail", "restaurants", "contracting", "real_estate", "consulting", "project_owner"];

export const STORE_PITCHES: readonly StorePitch[] = [
  {
    id: "ZERO_DATA_ENTRY", needs: ["automation", "business"], roles: ["finance", "owner", "operations"], sectors: ALL_SECTORS, readiness: "live",
    // owner 2026-12-22 «وسع دائرة ZDE للجميع»: for any business, the tax invoice first (its reader is not construction-specific); the site documents follow
    outcome: { ar: "فواتيرك وتقاريرك جدولٌ مراجَع في دقيقة، بلا كتابة يدوية", en: "Your invoices and reports become a checked table in a minute, with no typing" },
    problem: { ar: "في أي نشاط تجاري، يقضي أحدهم ساعات في نسخ الفواتير والتقارير إلى Excel، ويمر خطأ في الضريبة أو المجموع دون أن يلاحظه أحد.", en: "In any business, someone spends hours copying invoices and reports into Excel, and a wrong VAT or total slips through unnoticed." },
    solution: { ar: "ارفع الفاتورة كما هي بصيغة Word أو PDF: يُقرأ رقمها وتاريخها ومورّدها ورقمها الضريبي ومبالغها، وتُراجع ضريبة 15% والإجمالي، ويُعلَّم كل فرق قبل أن تُدفع. ويقرأ كذلك التقرير اليومي للموقع وطلب الفحص والمستخلص.", en: "Upload the invoice as it is, in Word or PDF: its number, date, supplier, VAT number and amounts are read, the 15% VAT and the total checked, and every difference flagged before it is paid. It also reads site daily reports, inspection requests and payment claims." },
    outputs: [{ ar: "حقول الفاتورة مرتبة: الرقم والتاريخ والمورد والرقم الضريبي والمبالغ", en: "The invoice's fields in order: number, date, supplier, VAT number and amounts" }, { ar: "قائمة الفروق بين المكتوب والمحسوب", en: "A list of differences between what was written and what adds up" }, { ar: "ملف Excel بعد الاشتراك", en: "An Excel file once subscribed" }],
    how: [{ ar: "ارفع فاتورة أو تقريراً بصيغة Word أو PDF", en: "Upload an invoice or a report, in Word or PDF" }, { ar: "راجع الجدول والفروق المعلّمة", en: "Review the table and the flagged differences" }, { ar: "اشترك لتصدّر وتحتفظ بالنتائج", en: "Subscribe to export and keep the results" }],
    priceSkus: ["DOCS_EMPLOYEE", "DASHIO_THREE"], preview: "zero-data-entry-example",
    limits: { ar: "الملفات الممسوحة ضوئياً (صور) لا تُقرأ بعد؛ Word وPDF النصي فقط.", en: "Scanned image files are not read yet: Word and text PDF only." },
    // server/zeroDataEntry.ts: the file is read in memory and never kept, and nothing is written
    seo: {
      title: { ar: "تحويل الفواتير والتقارير من PDF وWord إلى جدول Excel مراجَع | موظف المستندات من داشيو", en: "Turn PDF and Word invoices and reports into checked Excel tables | DASHIO" },
      description: { ar: "ارفع فاتورة أو تقريراً بصيغة PDF أو Word، وشاهد جدولاً مراجَعاً: الحقول مستخرجة، والضريبة والمجاميع محسوبة، والمكرر والناقص معلّم قبل أي إدخال.", en: "Upload a PDF or Word invoice or report and see a checked table: the fields read, the VAT and totals worked out, and what is duplicated or missing flagged before anything is entered." },
    },
    audience: { ar: "أي نشاط تجاري: المحاسبون وأصحاب المحلات والشركات الصغيرة والمكاتب، ومهندسو المواقع ومديرو المشاريع، وكل من تصله فواتير أو تقارير يعيد كتابتها في Excel.", en: "Any business: accountants, shop owners, small companies and offices, site engineers and project managers, and anyone who receives invoices or reports and retypes them into Excel." },
    faq: [
      { q: { ar: "هل يُحفظ ملفي؟", en: "Is my file kept?" }, a: { ar: "لا. يُقرأ الملف في الذاكرة أثناء الطلب ولا يُحفظ على الخادم، ونسختك تبقى عندك.", en: "No. The file is read in memory during the request and is not kept on the server; your own copy stays with you." } },
      { q: { ar: "هل هو للمقاولات فقط؟", en: "Is it only for contracting?" }, a: { ar: "لا. الفاتورة الضريبية تُقرأ لأي نشاط تجاري. التقرير اليومي وطلب الفحص والمستخلص مستندات المقاولات، ويقرؤها كذلك. أي مستند غير هذه الأنواع الأربعة يُرفض اليوم برسالة واضحة.", en: "No. A tax invoice is read for any business. Site daily reports, inspection requests and payment claims are contracting documents, and it reads them too. Any other kind of document is refused today with a clear message." } },
      { q: { ar: "هل يكتب في نظامي أو يغيّر التقرير؟", en: "Does it write into my system or change the report?" }, a: { ar: "لا. يعرض لك ما قرأه وما لا يتطابق، وأنت تقرر. التصدير إلى Excel يُفتح بعد الاشتراك.", en: "No. It shows you what it read and what does not add up, and you decide. Export to Excel opens once you subscribe." } },
    ],
  },
  {
    id: "AUTOPILOT", needs: ["automation"], roles: ["operations"], sectors: ALL_SECTORS, readiness: "preview",
    outcome: { ar: "مرفقات البريد تُحفظ وتُرتّب في Sheets وحدها", en: "Mail attachments filed and laid out in Sheets by themselves" },
    problem: { ar: "تقارير ومستندات تصل بالبريد كل يوم، ويحفظها أحدهم يدوياً أو لا يحفظها.", en: "Reports and documents arrive by mail every day, and someone files them by hand, or doesn't." },
    solution: { ar: "يلتقط المرفقات من Gmail ويحفظها في Drive ويرتّب بياناتها في Google Sheets.", en: "Picks the attachments from Gmail, keeps them in Drive and lays their data out in Google Sheets." },
    outputs: [{ ar: "مجلد Drive مرتب لكل مستند", en: "A tidy Drive folder for every document" }, { ar: "صف في Google Sheets لكل مرفق", en: "A Google Sheets row for every attachment" }],
    how: [{ ar: "اربط بريدك وجدولك", en: "Connect your mail and your sheet" }, { ar: "حدّد نوع المرفقات", en: "Choose which attachments" }, { ar: "يعمل على جدول زمني", en: "It runs on a schedule" }],
    priceSkus: ["DOCS_EMPLOYEE", "DASHIO_THREE"],
    limits: { ar: "معاينة: التشغيل المجدول على المحرك الحي لم يُثبت بعد.", en: "Preview: the scheduled run on the live engine is not proven yet." },
  },
  {
    id: "INVEST", needs: ["business"], roles: ["owner", "finance"], sectors: ["real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "اعرف أقصى ثمن للأرض قبل أن تفاوض", en: "Know the most you can pay for the land before you negotiate" },
    problem: { ar: "دراسة الجدوى ملف ثابت؛ كل سؤال «ماذا لو» يحتاج نسخة جديدة ويوماً من العمل.", en: "A feasibility study is a fixed file: every “what if” needs a new copy and a day of work." },
    solution: { ar: "استورد دراستك من Excel فتصبح محاكياً: سعر التعادل، وأقصى ثمن للأرض لهامش تختاره، والتدفق الشهري وIRR وNPV، ومقارنة الخيارات.", en: "Import your Excel study and it becomes a simulator: break-even price, the most you can pay for the land for the margin you choose, monthly cash flow, IRR and NPV, and options compared." },
    outputs: [{ ar: "تقرير جدوى PDF بالعربية والإنجليزية", en: "A feasibility report as PDF, in Arabic and English" }, { ar: "حساسية السعر والتكلفة والمدة", en: "Sensitivity to price, cost and duration" }, { ar: "متابعة الدراسة أمام الأرقام الفعلية", en: "The study followed against the actual figures" }],
    how: [{ ar: "استورد ملف الدراسة أو أدخل الأرقام", en: "Import the study file or enter the figures" }, { ar: "حرّك الهامش والسعر وشاهد الأثر", en: "Move the margin and the price and watch the effect" }, { ar: "صدّر التقرير بعد الاشتراك", en: "Export the report once subscribed" }],
    priceSkus: ["INVEST", "INVEST_STUDY", "DASHIO_THREE"], preview: "invest-report",
  },
  {
    id: "TSL-MONEY", needs: ["engineering"], roles: ["finance", "owner", "operations"], sectors: ["contracting", "consulting", "project_owner"], readiness: "preview",
    outcome: { ar: "اكتشف ما سيكلفك في المستخلص قبل اعتماده", en: "Catch what a valuation would cost you before it is approved" },
    problem: { ar: "مستخلص بمئات البنود يُراجع بالعين: كمية فوق العقد أو سعر مختلف يمر دون أن يلاحظه أحد.", en: "A valuation of hundreds of lines is checked by eye: a quantity over the contract or a different rate slips through." },
    solution: { ar: "ارفع المستخلص فيُطابق مع العقد والأعمال المعتمدة، ويُعلَّم كل بند فيه زيادة أو تكرار أو فرق سعر أو عمل غير مفوتر.", en: "Upload the valuation: it is matched against the contract and the approved work, and every line with an excess, a duplicate, a rate difference or unbilled work is flagged." },
    outputs: [{ ar: "تقرير مراجعة بالبنود المعلّمة وسبب كل منها", en: "A review report of flagged lines, each with its reason" }, { ar: "المبلغ الموصى باعتماده مقابل المُطالَب به", en: "The amount recommended for approval against the amount claimed" }, { ar: "شهادة دفع PDF وExcel باللغتين بعد الاشتراك", en: "A payment certificate as PDF and Excel, in both languages, once subscribed" }],
    how: [{ ar: "املأ قالب Excel: العقد والبنود والمستخلص", en: "Fill the Excel template: contract, items and the valuation" }, { ar: "تعمل 13 قاعدة مراجعة فوراً", en: "13 review rules run at once" }, { ar: "اعتمد أو أعد المستخلص بالأسباب", en: "Approve, or send it back with the reasons" }],
    priceSkus: [], preview: "money-screens",
    limits: { ar: "لم تُفتح تجربته للزوار بعد: شاشاته هنا ببيانات اصطناعية، ويُطلب تفعيله من تسليم.", en: "Its trial is not open to visitors yet: its screens are shown here with synthetic data, and TASLEEM turns it on for you on request." },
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
    solution: { ar: "ارفع فواتيرك أو مستخلصاتك فيرتّب المتأخرات حسب العمر ويجهّز رسالة التذكير لكل عميل، وأنت من يرسلها.", en: "Upload your invoices or claims: it sorts what is overdue by age and prepares each customer's reminder, which you send yourself." },
    outputs: [{ ar: "أعمار المتأخرات لكل عميل", en: "The age of what each customer owes" }, { ar: "رسالة تذكير جاهزة لكل عميل", en: "A ready reminder for each customer" }],
    how: [{ ar: "ارفع ملف الفواتير", en: "Upload the invoices file" }, { ar: "راجع الأعمار والأولويات", en: "Review the ages and priorities" }, { ar: "أرسل التذكير بنفسك", en: "Send the reminder yourself" }],
    priceSkus: ["COLLECTIONS"],
  },
  // The eight ready solutions (owner 2026-12-23, drizzle/0086): they open in the browser on made-up data; a purchase unlocks the full version.
  {
    id: "PROFIT_LENS", needs: ["business"], roles: ["owner", "finance", "sales"], sectors: ["retail", "small_business"], readiness: "live",
    outcome: { ar: "اعرف كم يبقى لك فعلاً من كل طلب في متجرك", en: "Know what you really keep from every order in your store" },
    problem: { ar: "عمولة المنصة والشحن والإعلان والمرتجعات والضريبة تأكل الربح، فتبيع كثيراً ويبقى لك قليل.", en: "Platform fees, shipping, ads, returns and VAT eat the margin, so you sell a lot and keep little." },
    solution: { ar: "أدخل سعر منتجك وتكاليفه واختر منصتك، فيُحسب صافي ربحك من كل طلب وفي الشهر، وأين يذهب سعر البيع، وأقل سعر بلا خسارة، وأكبر ثلاثة تغييرات ترفع ربحك.", en: "Enter your product's price and costs and pick your platform: your net profit per order and per month, where the price goes, the lowest price without a loss, and the three changes that lift profit most are worked out." },
    outputs: [{ ar: "صافي الربح من كل طلب وفي الشهر", en: "Net profit per order and per month" }, { ar: "أين يذهب سعر البيع", en: "Where the selling price goes" }, { ar: "أقل سعر بلا خسارة وأقصى ما تدفعه للإعلان", en: "The lowest price without a loss and the most you can spend on ads" }, { ar: "ملف Excel كامل بعد الشراء", en: "A full Excel file after purchase" }],
    how: [{ ar: "أدخل السعر والتكاليف", en: "Enter the price and costs" }, { ar: "اختر منصتك", en: "Pick your platform" }, { ar: "طبّق التغيير الأقوى", en: "Apply the strongest change" }],
    priceSkus: ["PROFIT_LENS"],
  },
  {
    id: "MENU_PROFIT", needs: ["business"], roles: ["owner", "finance", "sales"], sectors: ["restaurants", "small_business"], readiness: "live",
    outcome: { ar: "اعرف كم تربح من كل طبق في الصالة وعلى كل تطبيق توصيل", en: "Know what each dish earns in the hall and on every delivery app" },
    problem: { ar: "عمولة التطبيقات والتغليف والخصومات تأكل الربح، وقد يُباع طبق بخسارة على التطبيق دون أن يلاحظ أحد.", en: "App commissions, packaging and discounts eat the margin, and a dish can sell at a loss on an app without anyone noticing." },
    solution: { ar: "اكتب مكونات كل طبق بأسعار شرائك، فتُحسب تكلفته وربحه على كل قناة بعمولة عقدك، ويُقترح السعر الذي يصحح الخسارة وأثره على ربح الشهر.", en: "Enter each dish's ingredients at your purchase prices: its cost and its profit on every channel at your contract's fees are worked out, with the price that fixes a loss and its effect on the month." },
    outputs: [{ ar: "تكلفة كل طبق ونسبة تكلفة الطعام", en: "Each dish's cost and food-cost share" }, { ar: "ربح الطبق في الصالة والتوصيل وكل تطبيق", en: "The dish's profit in the hall, own delivery and each app" }, { ar: "هندسة المنيو: النجوم والخاسرة", en: "Menu engineering: stars and dead weight" }, { ar: "أفضل 3 إجراءات بأثرها على الشهر", en: "The top 3 actions and their effect on the month" }],
    how: [{ ar: "جرّب على منيو المثال أو أدخل أطباقك", en: "Try the sample menu or enter your dishes" }, { ar: "اكتب عمولة كل تطبيق كما في عقدك", en: "Type each app's fee as in your contract" }, { ar: "طبّق السعر المقترح", en: "Apply the suggested price" }],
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
    outcome: { ar: "التقرير الشهري جاهز من جدولك، بلا كتابة من الصفر", en: "The monthly report ready from your table, without writing from scratch" },
    problem: { ar: "كتابة تقرير المبيعات أو المصروفات أو سير العمل كل شهر تأخذ يوماً من وقت الفريق.", en: "Writing the sales, expenses or progress report every month takes a day of the team's time." },
    solution: { ar: "ارفع جدولك أو الصقه، فيُختار نوع التقرير ويُكتب ملخص ونتائج وتوصيات ورسوم في صفحات A4، وتعدّل أي فقرة قبل التصدير.", en: "Drop or paste your table: the report type is chosen and a summary, findings, recommendations and charts are written on A4 pages, and you can edit any paragraph before export." },
    outputs: [{ ar: "ملخص تنفيذي وأرقام رئيسية", en: "An executive summary and key figures" }, { ar: "رسوم وجداول مرتبة", en: "Charts and clean tables" }, { ar: "نتائج وتوصيات وملاحظات جودة البيانات", en: "Findings, recommendations and data-quality notes" }],
    how: [{ ar: "ارفع الجدول أو الصقه", en: "Drop or paste the table" }, { ar: "اختر نوع التقرير وأسلوبه", en: "Choose the report type and style" }, { ar: "عدّل ثم صدّر", en: "Edit, then export" }],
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
    id: "SMART_COMPARE", needs: ["business"], roles: ["finance", "owner", "operations", "sales"], sectors: ["contracting", "restaurants", "retail"], readiness: "live",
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
  {
    // skill factory 2026-12-23 (STORE-CLAIMS.md in /mnt/project-files/ready-solutions/deck-builder: every line here is one its tests prove). Its price is pending.
    id: "DECK_BUILDER", needs: ["engineering", "design"], roles: ["operations", "owner"], sectors: ["contracting", "consulting", "project_owner", "real_estate"], readiness: "live",
    outcome: { ar: "عرض الإدارة الشهري من ملف المتابعة، بأرقام راجعناها قبل أن تُعرض", en: "The monthly management deck from your tracking file, with figures checked before they are shown" },
    problem: { ar: "تقرير الحالة الشهري يأخذ يوماً من النسخ إلى PowerPoint، ورقم واحد لا يتفق بين ورقتين في ملف المتابعة يصل إلى الإدارة دون أن يلاحظه أحد.", en: "The monthly status report takes a day of copying into PowerPoint, and one figure that disagrees between two sheets of the tracking file reaches management unnoticed." },
    solution: { ar: "ارفع ملف المتابعة كما هو: تُعرف أوراقه من عناوين أعمدتها، وتُطابق أرقامه بين الأوراق قبل أي شريحة، وتُسمّى الخلية التي لا تتفق. ثم يُبنى عرض فيه القرار المطلوب وأثر كل خيار، والأسباب ونصيبها من الفجوة، والمؤشرات ورسوم PowerPoint أصلية، وملحق يذكر مصدر كل رقم.", en: "Upload the tracking file as it is: its sheets are recognised from their column headings, its figures checked across the sheets before any slide, and the cell that disagrees named. Then a deck is built with the decision asked for and each option's effect, the causes and their share of the gap, the indicators in native PowerPoint charts, and an appendix that gives every figure's source." },
    outputs: [
      { ar: "فحص الملف أولاً: ما يتفق وما لا يتفق، بالورقة والخلية", en: "The file check first: what agrees and what does not, by sheet and cell" },
      { ar: "عرض PowerPoint قابل للتعديل، برسوم تُعدَّل بياناتها من داخله", en: "An editable PowerPoint, with charts whose data you edit inside it" },
      { ar: "شريحة «ما تغيّر» حين ترفع ملف الشهر الماضي", en: "A “what changed” slide when you add last month's file" },
      { ar: "بالعربية من اليمين أو بالإنجليزية", en: "In right-to-left Arabic or in English" },
    ],
    how: [{ ar: "جرّب المثال، أو ارفع ملف متابعة مشروعك", en: "Try the sample, or upload your project's tracking file" }, { ar: "راجع فحص الملف والشرائح", en: "Review the file check and the slides" }, { ar: "نزّل العرض كاملاً بعد الشراء", en: "Download the whole deck once you buy" }],
    priceSkus: ["DECK_BUILDER"],
    audience: { ar: "مديرو المشاريع ومكاتب إدارة المشاريع ومهندسو التخطيط والمراقبة، ومن يقدّم تقرير حالة شهرياً لإدارة أو مالك مشروع.", en: "Project managers, PMOs, planning and project-control engineers, and anyone who presents a monthly status report to management or a project owner." },
    faq: [
      { q: { ar: "هل يُرفع ملفي إلى خادم؟", en: "Is my file uploaded to a server?" }, a: { ar: "لا. يُقرأ الملف ويُبنى العرض داخل متصفحك، ولا يُرسل ملفك إلى أي مكان.", en: "No. The file is read and the deck built inside your browser, and your file is not sent anywhere." } },
      { q: { ar: "وإن كانت أوراق ملفي بأسماء أو ترتيب آخر، أو تنقصه ورقة؟", en: "What if my sheets have other names or order, or one is missing?" }, a: { ar: "تُعرف الأوراق من عناوين أعمدتها لا من أسمائها. وإن نقصت ورقة أو قيمة تقول القراءة ما الذي ينقص وما الذي لن يظهر في العرض، ولا يُبنى رقم من عندها.", en: "Sheets are recognised by their column headings, not their names. If a sheet or a value is missing, the reading says what is missing and what the deck leaves out; no figure is made up." } },
      { q: { ar: "هل هو ذكاء اصطناعي يكتب عني؟", en: "Is it an AI that writes for me?" }, a: { ar: "لا. قواعد وحسابات واضحة في متصفحك ترتب ملفك وملاحظاتك وتطابق أرقامهما. الأسباب تؤخذ من ملاحظاتك وسجل المخاطر في ملفك.", en: "No. Clear rules and arithmetic in your browser lay out your file and notes and check their figures. The causes come from your notes and your file's risk register." } },
    ],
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
