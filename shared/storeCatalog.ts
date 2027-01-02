// Owner's orders D121 / D125 / D126 (2026-12-21): ONE place to discover what DASHIO and TASLEEM sell, without merging their accounts. This file only lists and
// links: a DASHIO item opens its page here; a TASLEEM item opens TASLEEM's own page on its own site (a plain link, no shared account, database or key), in
// the visitor's language. It names no amount of money (prices are the owner's decision) and decides no access: access is server/productTrials.ts (DASHIO's
// tools), server/domain/authorization.ts (DASHIO's packages) and TASLEEM's own server.
import type { ClosedPeriod } from "./ownFilePause";
import { TRYOUTS } from "./storeTryouts";
import { PRODUCTS, PRODUCT_PAGES, productPath, type CatalogLanguage, type CatalogProductCode } from "./productCatalog";
import { urduOf } from "./storeCatalogUr";
import { urduWord } from "./storeUrdu";

export type StorePlatform = "DASHIO" | "TASLEEM";
export type StoreKind = "tool" | "package" | "product";
export type StoreTask = "data_entry" | "reports" | "money" | "planning" | "quality" | "investment" | "management";
export const STORE_TASKS: readonly StoreTask[] = ["data_entry", "reports", "money", "planning", "quality", "investment", "management"];

export type StoreItem = {
  id: string;
  platform: StorePlatform;
  kind: StoreKind;
  tasks: readonly StoreTask[];
  name: Record<CatalogLanguage, string>;
  /** One line: what the buyer gets. */
  benefit: Record<CatalogLanguage, string>;
  /** "ready": can be tried now; "preparing": the page is up, the tool is still being built (the button asks to be told when it is ready). */
  status: "ready" | "preparing";
  /** DASHIO tools are tried for 30 minutes of server time from the first successful result, Zero Data Entry for a week (server/productTrials.ts); TASLEEM sets its own. */
  trial: "thirty_minutes" | "company_trial" | "platform" | "in_browser";
  /** A DASHIO path (starts with /) or a TASLEEM page (built by tasleemUrl). */
  pagePath: (language: CatalogLanguage) => string;
  /** A DASHIO tool's own working screen, opened from /try once the person's identity is approved. */
  screenPath?: string;
  /** A ready solution that runs in the visitor's browser (client/public/tools/<slug>/index.html): opened directly, with no sign-in, on made-up data. A plain page of the
   *  site, not a route of the app, so it is opened with a full navigation. */
  staticPath?: string;
  /** The open try-out of a tool that runs on the server (its ready example, in the browser): where «try it» leads while the tool is closed to the buyer's own data. */
  examplePath?: string;
};

/** TASLEEM's public site. A link out, nothing more. */
export const TASLEEM_ORIGIN = "https://app.tasleemsa.com";
/** TASLEEM has Arabic and English pages; Urdu readers get the English one. */
export const tasleemUrl = (path: string, language: CatalogLanguage) => `${TASLEEM_ORIGIN}${language === "ar" ? "" : "/en"}${path}`;

/** A tool's page slug: ZERO_DATA_ENTRY → zero-data-entry. */
export const toolSlug = (id: string) => id.toLowerCase().replace(/_/g, "-");

/** Taken off the store by the owner («احذف هذه الاداة», 2026-12-31, of the Instant Dashboard): no card, page, search word, sitemap line or try-out, and its
 *  old addresses lead to the products (REMOVED_PATHS). Its files, its price row and its place in the trial layer (DASHIO_TOOLS, TOOL_SKU) stay as they are,
 *  so putting it back is taking its id out of this list and back into STORE_LISTED. */
export const STORE_REMOVED: readonly string[] = ["INSTANT_DASHBOARD"];
export const storeRemoved = (id: string) => STORE_REMOVED.includes(id);
/** Every address a removed tool had: its page, its sign-up and its own files (scripts/build-vercel.mjs, server/_core/vite.ts). */
export const REMOVED_PATHS: readonly string[] = STORE_REMOVED.flatMap(id => [`^/(?:products|try)/${toolSlug(id)}/?$`, `^/tools/${toolSlug(id)}(?:/.*)?$`]);

const tool = (id: string, tasks: StoreTask[], name: Record<CatalogLanguage, string>, benefit: Record<CatalogLanguage, string>, status: StoreItem["status"], screenPath?: string, examplePath?: string): StoreItem =>
  ({ ...(examplePath ? { examplePath } : {}), id, platform: "DASHIO", kind: "tool", tasks, name, benefit, status, trial: "thirty_minutes", pagePath: () => `/products/${toolSlug(id)}`, screenPath });

export const DASHIO_TOOLS: readonly StoreItem[] = [
  tool("ZERO_DATA_ENTRY", ["data_entry", "reports"],
    { ar: "Zero Data Entry — بلا إدخال يدوي", en: "Zero Data Entry", ur: "Zero Data Entry — بغیر دستی اندراج" },
    { ar: "فاحص فواتير الشهر الإلكترونية (XML): يعيد حساب كل فاتورة بقواعد الهيئة، ويخبرك بما يُرد للمورد وبكم ريال.", en: "The month's e-invoice checker (XML): each invoice worked out again against ZATCA's rules, and what goes back to the supplier, by how many riyals.", ur: "مہینے کی ای انوائسز (XML) کا جانچ کار: ہر انوائس زکوٰۃ، ٹیکس اور کسٹمز اتھارٹی کے قواعد پر دوبارہ حساب، اور کیا سپلائر کو واپس جائے اور کتنے ریال سے۔" },
    "ready", "/zero-data-entry/xml"),
  tool("AUTOPILOT", ["data_entry", "reports"],
    { ar: "Autopilot — الموظف الرقمي", en: "Autopilot — the digital assistant", ur: "Autopilot — ڈیجیٹل معاون" },
    { ar: "تراه الآن على مثال جاهز: ما سيُكتب في جدولك والتنبيهات ومسودة الرد. الالتقاط التلقائي المجدول من بريدك إلى Drive وGoogle Sheets لم يُثبت بعد، ولا يُباع قبل أن يثبت.", en: "See it now on a ready example: what would be written to your sheet, the alerts and the reply draft. The scheduled pick-up from your mail into Drive and Google Sheets is not proven yet and is not sold until it is.", ur: "ابھی تیار مثال پر دیکھیں: شیٹ میں کیا لکھا جائے گا، الرٹس اور جواب کا مسودہ۔ میل سے Drive اور Google Sheets میں خودکار شیڈول ابھی ثابت نہیں ہوا اور ثابت ہونے تک نہیں بیچا جاتا۔" },
    "ready", "/autopilot/preview"),
  tool("INVEST", ["investment", "money"],
    { ar: "Investment Risk Simulator — محاكي مخاطر الاستثمار (Dashio Invest)", en: "Investment Risk Simulator (Dashio Invest)", ur: "سرمایہ کاری رسک سمیولیٹر (Dashio Invest)" },
    { ar: "حوّل دراسة Excel إلى محاكٍ: سعر التعادل وأقصى ثمن للأرض لهامش تختاره.", en: "Turn an Excel study into a simulator: the break-even price and the most you can pay for the land for the margin you choose.", ur: "Excel اسٹڈی کو سمیولیٹر بنائیں: بریک ایون قیمت اور زمین کی زیادہ سے زیادہ قیمت۔" },
    "ready", "/invest", "/tools/invest/index.html"),
  tool("COLLECTIONS", ["money"],
    { ar: "وكيل التحصيل", en: "The collections agent", ur: "وصولی ایجنٹ" },
    { ar: "من كشف الذمم إلى قائمة كل يوم: من تذكّر، وبكم، والرسالة جاهزة، وأنت من يرسلها. ويسألك عما لا يتضح في ملفك بدل أن يخمّن.", en: "From your receivables sheet to one list each day: who to remind, for how much, and the message ready for you to send. It asks about what isn't clear in your file instead of guessing.", ur: "آپ کی واجب الادا رقوم کی شیٹ سے ہر دن کی ایک فہرست: کس کو یاد دہانی کرنی ہے، کتنی رقم کی، اور پیغام تیار، جو آپ خود بھیجتے ہیں۔ فائل میں جو واضح نہ ہو وہ اندازے کے بجائے پوچھتا ہے۔" },
    "ready", "/collections/try", "/tools/collections/index.html"),
  // The eight ready solutions (owner 2026-12-23, drizzle/0086). Built and tested in /mnt/project-files/ready-solutions; their Urdu is in shared/storeMarketingUr.ts.
  ...([
    ["PROFIT_LENS", ["money"], "Profit Lens — الربح الحقيقي للمتجر", "Profit Lens — your store's true profit", "كم يبقى لك فعلاً من كل طلب بعد عمولة المنصة والشحن والإعلان والمرتجعات والضريبة، وما الذي يرفع ربحك أكثر.", "What you really keep from each order after the platform fee, shipping, ads, returns and VAT, and what lifts your profit most."],
    ["MENU_PROFIT", ["money", "reports"], "Menu Profit — ربح المنيو", "Menu Profit", "تكلفة كل طبق من مكوناته، وربحه في الصالة والتوصيل وكل تطبيق، والسعر الذي يصحح الخسارة.", "The cost of every dish from its ingredients, its profit in the hall, own delivery and each app, and the price that fixes a loss."],
    ["SHOP_STOCK", ["money", "management"], "Stock Intelligence — مخزون وأرباح المحل", "Stock Intelligence — shop stock & profit", "الأصناف الراكدة وكم تخفض سعرها، وماذا تطلب هذا الأسبوع وكم، وأين يربح المحل فعلاً.", "Dead stock and the markdown that clears it, what to reorder this week and how much, and where the shop really earns."],
    ["INSTANT_DASHBOARD", ["reports", "management"], "Instant Dashboard — الداشبورد الفوري", "Instant Dashboard", "ارفع ملف مبيعاتك كما هو، فيفهمه ويبني المؤشرات والرسوم والتوقع، ويقول لك من يقود المبيعات وأين التراجع.", "Drop your sales file as it is: it understands it, builds the figures, charts and forecast, and tells you what drives sales and where they fall."],
    ["REPORT_FACTORY", ["reports"], "Report Factory — مصنع التقارير", "Report Factory", "من جدول Excel إلى تقرير إداري بصفحات A4: ملخص وأرقام ورسوم ونتائج وتوصيات، وتعدّل أي فقرة.", "From an Excel table to an A4 management report: summary, figures, charts, findings and recommendations, every paragraph editable."],
    ["QUOTE_BUILDER", ["money", "data_entry"], "Quote Builder — منشئ عروض الأسعار", "Quote Builder", "اكتب البنود كما ترسلها على الواتساب، فيحسب الضريبة ويكتب المبلغ بالحروف ويراجع هامشك وشروطك قبل الإرسال.", "Type the items the way you send them on WhatsApp: it adds VAT, writes the amount in words and checks your margin and terms before you send."],
    ["SMART_COMPARE", ["money"], "Smart Compare — مقارنة عروض الموردين", "Smart Compare", "يطابق بنود عروض الموردين رغم اختلاف كتابتها، ويوحّد الوحدات والضريبة، ويقول لك من أين تشتري وكم توفر.", "It matches supplier quote lines however they are written, aligns units and VAT, and tells you where to buy and how much you save."],
    ["CASHFLOW_SIMULATOR", ["money", "planning"], "محاكي التدفق النقدي", "Cashflow Simulator", "رصيدك شهراً بشهر مع رمضان والصيف والرواتب والضريبة، ومتى يحدث العجز ولماذا، وأي إجراء يحميك أكثر.", "Your cash month by month with Ramadan, summer, salaries and VAT, when the shortfall comes and why, and which step protects you most."],
  ] as [string, StoreTask[], string, string, string, string][]).map(([id, tasks, ar, en, benefitAr, benefitEn]): StoreItem =>
    ({ ...tool(id, tasks, { ar, en, ur: urduOf(en) }, { ar: benefitAr, en: benefitEn, ur: urduOf(benefitEn) }, "ready"), trial: "in_browser" as const, staticPath: `/tools/${toolSlug(id)}/index.html` })),
];

/** Words whose Urdu is looked up when it is read, not when the catalogue loads: the dictionary reaches the browser only for an Urdu reader (storeUrdu.ts). */
const lateUrdu = (words: { ar: string; en: string }): Record<CatalogLanguage, string> => ({ ar: words.ar, en: words.en, get ur() { return urduWord(words.en) ?? words.en; } });
/** The newer try-outs of the owner's list of thirty (2026-12-24, shared/storeTryouts.ts): the same kind of page as a ready solution, but no server tool, no
 *  price and no sale. Kept apart from DASHIO_TOOLS, which is exactly the list the trial layer knows (server/productTrials.ts TOOL_CODES). */
export const DASHIO_TRYOUTS: readonly StoreItem[] = TRYOUTS.map(({ id, name, outcome }) =>
  ({ ...tool(id, ["management"], lateUrdu(name), lateUrdu(outcome), "ready"), trial: "in_browser" as const, staticPath: `/tools/${toolSlug(id)}/index.html` }));
const BROWSER_TOOLS = () => [...DASHIO_TOOLS, ...DASHIO_TRYOUTS].filter(item => !storeRemoved(item.id));

/** Where a ready solution opens (a full navigation to its static page), or null for a tool that runs behind the server trial. A server tool closed to the
 *  buyer's own data opens its ready example instead, where it has one; once it is opened again «try it» goes back to its own screen. */
export const toolStaticPath = (id: string) => { const item = BROWSER_TOOLS().find(entry => entry.id === id); return item?.staticPath ?? (item?.examplePath && !ownFileOpen(id) ? item.examplePath : null); };
/** Bought files that have a page of their own and are not a tool of the catalogue: the trial layer knows their code (server/productTrials.ts TOOL_CODES), so a payment
 *  opens them like any tool, but they are in no list of tools. CV_NOW: the instant designed CV (owner, 2026-12-31, client/public/cv-now). */
export const PAGE_PRODUCT_CODES = ["CV_NOW", "TABAQI"] as const;
export const PAGE_PRODUCTS: Readonly<Record<(typeof PAGE_PRODUCT_CODES)[number], { path: string; file: string; name: Record<CatalogLanguage, string> }>> =
  { CV_NOW: { path: "/cv-now", file: "cv-now/index.html", name: { ar: "سيرة ذاتية فورية", en: "Instant designed CV", ur: "فوری ڈیزائن شدہ سی وی" } },
    // طبقي (owner, 2027-01-02): the app is served to its buyer only (server/tabaqiApp.ts); its public page is /tabaqi
    TABAQI: { path: "/tabaqi/app", file: "tabaqi/index.html", name: { ar: "طبقي", en: "Tabaqi", ur: "طبقی" } } };
/** Where a bought tool is used: its page in the browser for a ready solution, its screen for the others (null for an id that is not a DASHIO tool). */
export const toolWorkPath = (id: string) => { if (id in PAGE_PRODUCTS) return `${PAGE_PRODUCTS[id as keyof typeof PAGE_PRODUCTS].path}?paid=1`; const item = BROWSER_TOOLS().find(entry => entry.id === id); return item?.staticPath ?? item?.screenPath ?? null; };

const PACKAGE_TASKS: Record<CatalogProductCode, StoreTask[]> = { PROJECT: ["planning", "quality", "reports"], PMO: ["management", "reports"], EXECUTIVE: ["management"] };
export const DASHIO_PACKAGES: readonly StoreItem[] = PRODUCTS.map(product => ({
  id: product.code, platform: "DASHIO" as const, kind: "package" as const, tasks: PACKAGE_TASKS[product.code], name: product.name,
  benefit: PRODUCT_PAGES[product.code].solution, status: "ready" as const, trial: "company_trial" as const, pagePath: () => productPath(product.code),
}));

/**
 * Where a TASLEEM product sends a visitor. D126 journey, checked as a visitor on 2026-12-22: TASLEEM's /products/tsl-* pages and /money are not published
 * yet (TASLEEM PR #94 waits on its database changes), so each of those links landed on TASLEEM's sign-in page. Until they are, a product the TASLEEM
 * platform already runs opens TASLEEM's public free-trial page (/trial, which works for a visitor), and a product that is not open to visitors yet
 * (TASLEEM Money) opens TASLEEM's contact page and is shown as being prepared. When #94 is live, `page` goes back to `/products/<sku>`.
 */
export const TASLEEM_TRIAL_PATH = "/trial";
export const TASLEEM_CONTACT_PATH = "/contact";
const tasleem = (sku: string, tasks: StoreTask[], name: Record<CatalogLanguage, string>, benefit: Record<CatalogLanguage, string>, status: StoreItem["status"] = "ready"): StoreItem =>
  ({ id: sku, platform: "TASLEEM", kind: "product", tasks, name, benefit, status, trial: "platform", pagePath: language => tasleemUrl(status === "ready" ? TASLEEM_TRIAL_PATH : TASLEEM_CONTACT_PATH, language) });

/** TASLEEM's products that are shown ready on TASLEEM's own catalogue (its isReady), as TASLEEM writes them. */
export const TASLEEM_PRODUCTS: readonly StoreItem[] = [
  tasleem("TSL-DOCS", ["quality"], { ar: "TASLEEM DMS — الطلبات والاعتمادات", en: "TASLEEM DMS — requests and approvals", ur: "درخواستیں اور منظوریاں" },
    { ar: "طلبات الفحص والمواد وعدم المطابقة في مسار واحد يُعرف فيه عند من الطلب الآن.", en: "Inspection, material and non-conformance requests in one flow that shows who holds each one.", ur: "معائنہ، مواد اور عدم مطابقت کی درخواستیں ایک بہاؤ میں۔" }),
  tasleem("TSL-ITP", ["quality", "planning"], { ar: "خطة الفحص والأوزان", en: "Inspection plan and weights", ur: "معائنہ منصوبہ اور وزن" },
    { ar: "نسبة إنجاز يتفق عليها الطرفان، محسوبة من الاعتمادات لا من جداول يدوية.", en: "A progress figure both sides agree on, computed from approvals, not hand-made sheets.", ur: "ایسی پیش رفت جس پر دونوں فریق متفق ہوں۔" }),
  tasleem("TSL-DAILY", ["reports", "data_entry"], { ar: "التقرير اليومي للموقع", en: "Site daily report", ur: "روزانہ سائٹ رپورٹ" },
    { ar: "تقرير يوم يُعتمد ويُجمَّد ويُجمع أسبوعياً وشهرياً.", en: "A day's report that is approved, frozen and rolled up weekly and monthly.", ur: "روزانہ رپورٹ جو منظور ہو کر ہفتہ وار اور ماہانہ جمع ہوتی ہے۔" }),
  tasleem("TSL-CONTROL", ["reports", "management"], { ar: "TASLEEM Project Controls — لوحة التحكم والتقارير", en: "TASLEEM Project Controls — dashboard and reports", ur: "کنٹرول ڈیش بورڈ اور رپورٹیں" },
    { ar: "تقرير الإنجاز الأسبوعي من المصدر نفسه، بلا يوم من الجمع اليدوي.", en: "The weekly progress report from the same source, without a day of manual collection.", ur: "ہفتہ وار پیش رفت رپورٹ اسی ماخذ سے۔" }),
  tasleem("TSL-VALUATIONS", ["money"], { ar: "المستخلصات", en: "Progress valuations", ur: "پیش رفت کی ادائیگیاں" },
    { ar: "مستخلص يُبنى من الأعمال المعتمدة ويُراجع ويُختم بلا إعادة.", en: "A valuation built from approved work, reviewed and stamped without going back and forth.", ur: "منظور شدہ کام سے بنا ہوا بل۔" }),
  tasleem("TSL-CLOSEOUT", ["quality"], { ar: "التسليم النهائي وقائمة الملاحظات", en: "Closeout and snag list", ur: "حتمی حوالگی اور نوٹس" },
    { ar: "الملاحظات المفتوحة وعدم المطابقة مجمّعة قبل التسليم للمالك.", en: "Open snags and non-conformances gathered before handover to the owner.", ur: "حوالگی سے پہلے کھلے نوٹس جمع۔" }),
  tasleem("TSL-MONEY", ["money"], { ar: "TASLEEM Money — مراجعة المستخلصات", en: "TASLEEM Money — valuation review", ur: "TASLEEM Money — بل کا جائزہ" },
    { ar: "يكشف الأعمال غير المفوترة والتكرار وفروق الكميات والأسعار قبل الاعتماد. قيد الاختبار ولا يُباع بعد.", en: "Finds unbilled work, duplicates and quantity or rate differences before approval. Under test, and not on sale yet.", ur: "غیر بل شدہ کام، تکرار اور فرق منظوری سے پہلے۔ ابھی زائرین کے لیے نہیں کھلا: تسلیم سے مانگیں۔" }, "preparing"),
];

export const STORE_ITEMS: readonly StoreItem[] = [...DASHIO_TOOLS.filter(item => !storeRemoved(item.id)), ...DASHIO_TRYOUTS, ...DASHIO_PACKAGES, ...TASLEEM_PRODUCTS];

/** A tool's code from its page slug (zero-data-entry → ZERO_DATA_ENTRY), or null. */
export const toolFromSlug = (slug: string | undefined) => BROWSER_TOOLS().find(item => item.id === (slug ?? "").toUpperCase().replace(/-/g, "_")) ?? null;

/**
 * Owner's rule 2026-12-23 («لا إعلان عن جاهزية منتج لم يجتز الاختبارات»): nothing is sold before it passed. These price rows stay in store_prices (hidden,
 * not deleted) and are left out of the storefront, the quote and a recorded transfer until what they hold is proven.
 *   · DASHIO_THREE (169 a month): it holds Autopilot, whose scheduled run from the mail is still a preview.
 */
export const OFF_SALE_SKUS: readonly string[] = ["DASHIO_THREE"];
/** Tools that can be previewed but are not sold yet: no price is shown for them and no price row names them to the buyer. */
export const PREVIEW_ONLY_TOOLS: readonly string[] = ["AUTOPILOT"];
/** The name a price is shown under while its row's own name (store_prices) still names a tool that is not sold. */
export const SALE_NAMES: Readonly<Record<string, { ar: string; en: string }>> = {
  DOCS_EMPLOYEE: { ar: "موظف المستندات (Zero Data Entry)", en: "The documents employee (Zero Data Entry)" },
};

/** Owner, 2026-12-23 («اي خطأ يحرق المتجر بالكامل… لا يوجد قبول لاي خطأ»): until the quality thread records a tool's pass, a buyer cannot run their own
 *  file through it (nor, in Profit Lens, their own typed numbers). The tool keeps its ready example, said to be one, with the line below and the contact
 *  form. ONE setting per tool: take its id out of this list to open it again; nothing else changes. The server refuses the closed tool's reading of a
 *  file (server/zeroDataEntry.ts), the store's pages promise no result on the buyer's file, and each browser-only tool's page is committed closed
 *  (<html data-own="closed">, locked by tools/kit/kit.js or own-lock.js) and the build opens only the ones out of this list (scripts/build-vercel.mjs). */
export const OWN_FILE_CLOSED: readonly string[] = [
  // the store's first page (dashio/quality/beat-ai.md, section 6)
  // Profit Lens is open to typed figures: its frozen version 2026-12-24a passed 50 hidden cases with no wrong figure (coordinator, 2026-12-25); it is not sold yet (SALE_HELD)
  // Instant Dashboard was open to the visitor's own sales file until the owner took it off the store (2026-12-31, STORE_REMOVED): its frozen version 7.9 (07829bf2) passed 278 files and six months in a row with no wrong total (coordinator, 2026-12-25); it is not sold yet (SALE_HELD)
  "ZERO_DATA_ENTRY", "QUOTE_BUILDER",
  // every other tool that computes numbers from what the buyer types or uploads
  // Menu Profit is open to typed figures and pasted sales lists: v7 (2026-12-25l, 953790e7) passed quality and beat the strong AI on the café month
  // (coordinator, 2026-12-25); this page is v7.1 (2026-12-25m), the same figures. It is not sold yet (SALE_HELD): the first product of the payment test
  // Smart Compare is open to the buyer's own quotes: its fixed version 26e (1fdd961a) passed quality's new hidden files with 0 wrong on 80 comparisons
  // (coordinator, 2026-12-27), after the 25j copy was closed on 2026-12-26. It is not sold (SALE_HELD)
  // Shop Stock is open to the buyer's own stock file: v5.2 (2026-12-27e, 883d231b) passed the owner's gate of 50 hidden files with no wrong figure
  // (quality, 2026-12-27; coordinator, 2026-12-27). It is a free try, not sold (SALE_HELD)
  "REPORT_FACTORY", "CASHFLOW_SIMULATOR", "INVEST", "AUTOPILOT",
  // COLLECTIONS left this list on 2026-12-25: its new reader passed the quality thread's hidden files; it is tried for a week and not sold yet (storeHeldTrial.ts)
  // the instant designed CV (2026-12-31): closed until its own quality card passes, then held from sale until the owner's yes (SALE_HELD)
  "CV_NOW",
  // taken off the store: closed on every route, the server's too
  ...STORE_REMOVED,
  // the newer try-outs: closed from their first day, each opened by its own quality card
  ...TRYOUTS.filter(item => !item.open).map(item => item.id),
];
export const ownFileOpen = (toolId: string) => !OWN_FILE_CLOSED.includes(toolId);
/** Tools open to the buyer's own figures that are not on sale yet (coordinator, 2026-12-25: «No sale yet: a free try, the price shown as it is»): the page
 *  works on what the buyer types, free; the product page shows the price as the opening price, with no payment panel and the form to leave a number. */
// COLLECTIONS: open for its one-week trial on the buyer's own file (#994), not sold until card payment through Moyasar works (coordinator, 2026-12-25)
// INSTANT_DASHBOARD: 7.9 passed 278 files, open to try, not sold yet (#1012). ZDE_XML: Zero Data Entry's e-invoice month checker (ZATCA XML), open after quality passed freeze 365906ac, not sold yet (coordinator, 2026-12-25)
// CV_NOW: once its quality card passes, the instant designed CV still waits for the owner's own yes to its live price row and its release (2026-12-31); its page then says that card payment opens soon
export const SALE_HELD: readonly string[] = ["PROFIT_LENS", "COLLECTIONS", "MENU_PROFIT", "INSTANT_DASHBOARD", "ZDE_XML", "SMART_COMPARE", "SHOP_STOCK", "CV_NOW", ...TRYOUTS.filter(item => item.open && !item.sold).map(item => item.id)];
/** A product page whose try is another gate's than the product's own: Zero Data Entry's page offers its e-invoice checker (ZDE_XML, open), while the
 *  reader of PDF and Word files stays closed under ZERO_DATA_ENTRY until its own quality card passes. */
/** What Zero Data Entry's page says of its free try: what it takes, what it doesn't check, where the files go (server/zatcaTry.ts) */
/** The three facts under the price on Zero Data Entry's page while it offers the e-invoice month checker: free, no card, the workbook in the full version. */
export const XML_FACTS: Record<"ar" | "en" | "ur", readonly [string, string, string]> = {
  ar: ["مجاناً على ملفات XML لشهرك", "بلا بطاقة ولا خصم تلقائي", "ملف Excel للشهر في النسخة الكاملة"],
  en: ["Free on your month's XML files", "No card, no automatic charge", "The month's Excel file in the full version"],
  ur: ["آپ کے مہینے کی XML فائلوں پر مفت", "نہ کارڈ، نہ خودکار کٹوتی", "مہینے کی Excel فائل مکمل ورژن میں"],
};
/** The try button on that page: no timer, the files are the visitor's own month. */
export const XML_TRY_CTA: Record<"ar" | "en" | "ur", string> = { ar: "جرّبه مجاناً على ملفات شهرك", en: "Try it free on your month's files", ur: "اپنے مہینے کی فائلوں پر مفت آزمائیں" };
export const XML_TRY_LINE: Readonly<Record<"ar" | "en" | "ur", string>> = {
  ar: "جرّبه مجاناً على فواتير شهرك الإلكترونية: ملفات XML، أو PDF/A-3 فيه ملف XML، وإيصالات برمز QR‏. لا نتحقق من صحة التوقيع الرقمي ولا من ترتيب العناصر. بلا حساب: يجري الفحص على جهازك، ولا تغادر ملفاتك جهازك ولا تُحفظ.",
  en: "Try it free on your month's e-invoices: XML files, PDF/A-3 with the XML inside, and QR receipts. It doesn't check the digital signature's validity or the order of elements. No account: the check runs on your device, and your files never leave it and are not kept.",
  ur: "اپنے مہینے کی ای انوائسز پر مفت آزمائیں: XML فائلیں، اندر XML والی PDF/A-3، اور QR رسیدیں۔ یہ ڈیجیٹل دستخط کی درستگی اور عناصر کی ترتیب نہیں جانچتا۔ کوئی اکاؤنٹ نہیں: جانچ آپ کے آلے پر ہوتی ہے، آپ کی فائلیں آلے سے باہر نہیں جاتیں اور محفوظ نہیں ہوتیں۔",
};
export const PAGE_GATE: Readonly<Record<string, { gate: string; path: string }>> = { ZERO_DATA_ENTRY: { gate: "ZDE_XML", path: "/zero-data-entry/xml" } };
/** The gate a product page's try runs under: Zero Data Entry's page offers the e-invoice checker while ZDE_XML is open, and its own reader otherwise. */
export const pageGate = (toolId: string) => (PAGE_GATE[toolId] && ownFileOpen(PAGE_GATE[toolId].gate) ? PAGE_GATE[toolId].gate : toolId);
/** True when a tool may be offered for sale: open to the buyer's own data and not held. */
export const saleOpen = (toolId: string) => ownFileOpen(toolId) && !SALE_HELD.includes(toolId);
/** What the product page of a held tool says above the form (SALE_HELD). */
export const SALE_HELD_LINE: Readonly<Record<"ar" | "en" | "ur", string>> = {
  ar: "جرّب الأداة الآن على أرقامك، مجاناً. البيع لم يُفتح بعد، والسعر المعروض هو سعر الافتتاح. اترك بريدك ونخبرك حين يُفتح.",
  en: "Try the tool now on your own figures, free. Sale has not opened yet, and the price shown is the opening price. Leave your e-mail and we will tell you when it opens.",
  ur: "ٹول ابھی اپنے اعداد پر مفت آزمائیں۔ فروخت ابھی شروع نہیں ہوئی، اور دکھائی گئی قیمت افتتاحی قیمت ہے۔ اپنی ای میل چھوڑیں، فروخت شروع ہونے پر ہم آپ کو بتائیں گے۔",
};
/** The same line for a try-out that is open to use and has no price yet (Tryout.open): it never speaks of a price that is not on the page. */
export const TRYOUT_OPEN_LINE: Readonly<Record<"ar" | "en" | "ur", string>> = {
  ar: "جرّب الأداة الآن مجاناً. البيع لم يُفتح بعد، ونعلن السعر حين يُفتح. اترك بريدك ونخبرك.",
  en: "Try the tool now, free. Sale has not opened yet, and we announce the price when it does. Leave your e-mail and we will tell you.",
  ur: "ٹول ابھی مفت آزمائیں۔ فروخت ابھی شروع نہیں ہوئی، اور قیمت اسی وقت بتائیں گے۔ اپنی ای میل چھوڑیں، ہم آپ کو بتا دیں گے۔",
};
/** True for a try-out that is open to use, free, with no price and no sale. */
export const tryoutOpen = (toolId: string) => TRYOUTS.some(item => item.id === toolId && Boolean(item.open) && !item.sold);
/** When each tool was closed to buyers' own files on the live site, and opened again (shared/ownFilePause.ts): the days of a try-out or of paid access
 *  running at the closing stand still for that time. A period is added when a release closes a tool and ends (`to`) when a release opens it again; it is
 *  never removed, so a window that spanned it keeps the days it was owed. `from` is the time the release that closed the tool went live. */
/** The release that closed every tool in OWN_FILE_CLOSED at once (#972 with #977, main bc491a5e): production served it from this time, as the
 *  promotion's log shows (run 51526413471, «dashio was promoted to … dpl_4M2WGredPTxEpiaQUJVGyLdyGgQb» at 06:36:41 UTC). */
const CLOSED_BY_972 = "2026-12-24T06:36:41Z";
export const OWN_FILE_CLOSED_PERIODS: Readonly<Record<string, readonly ClosedPeriod[]>> = {
  ZERO_DATA_ENTRY: [{ from: CLOSED_BY_972 }],
  PROFIT_LENS: [{ from: CLOSED_BY_972, to: "2026-12-25T16:00:00Z" }], // `to`: the release that opens it to typed figures (#999), with #994
  QUOTE_BUILDER: [{ from: CLOSED_BY_972 }],
  INSTANT_DASHBOARD: [{ from: CLOSED_BY_972, to: "2026-12-26T03:00:00Z" }, { from: "2026-12-31T07:21:38Z" }], // `to`: the release that opens it to the visitor's own file (coordinator, 2026-12-25), taken late so nobody loses an hour; then the owner's word to take it off
  MENU_PROFIT: [{ from: CLOSED_BY_972, to: "2026-12-25T18:30:00Z" }], // `to`: about an hour after #1003 merges (coordinator, 2026-12-25), taken late so nobody loses an hour
  SHOP_STOCK: [{ from: CLOSED_BY_972, to: "2026-12-28T15:30:00Z" }], // `to`: about an hour after the release of 2026-12-28 goes live (coordinator, 2026-12-27), taken late so nobody loses an hour
  REPORT_FACTORY: [{ from: CLOSED_BY_972 }],
  // opened by release 184bfa7f (live about 05:22 UTC on 2026-12-26), closed again by the release after it (coordinator, 2026-12-26), both taken so nobody loses an hour
  SMART_COMPARE: [{ from: CLOSED_BY_972, to: "2026-12-26T06:00:00Z" }, { from: "2026-12-26T09:00:00Z", to: "2026-12-28T15:30:00Z" }], // the second `to`: the release that opens fix 26e (coordinator, 2026-12-27), taken late so nobody loses an hour
  CASHFLOW_SIMULATOR: [{ from: CLOSED_BY_972 }],
  INVEST: [{ from: CLOSED_BY_972 }],
  COLLECTIONS: [{ from: CLOSED_BY_972, to: "2026-12-25T16:00:00Z" }], // `to`: the release that opens it (#994), taken a little late, so nobody loses an hour
  AUTOPILOT: [{ from: CLOSED_BY_972 }],
  CV_NOW: [{ from: "2026-12-31T22:00:00Z" }], // closed from its first day; it has no try-out, so no days are owed
};
/** What every screen and file of a closed tool says when the store owner opens it on his own account by his own code (server/storeAccessCodes.ts ownerPreviewOpen). */
export const EXPERIMENTAL_WORDS = { ar: "تجريبي، لم يجتز فحص الدقة", en: "EXPERIMENTAL: not yet passed its accuracy check", ur: "تجرباتی، درستگی کی جانچ پاس نہیں ہوئی", sheet: "تجريبي" } as const;
export const OWN_FILE_CLOSED_LINE: Readonly<Record<"ar" | "en" | "ur", string>> = {
  ar: "نراجع دقة الأداة على ملفات أكثر، ونفتح التجربة على ملفك قريباً. اترك بريدك ونخبرك.",
  en: "We are checking the tool's accuracy on more files, and will open the trial on your own file soon. Leave your e-mail and we will tell you.",
  ur: "ہم ٹول کی درستگی مزید فائلوں پر جانچ رہے ہیں، اور جلد آپ کی اپنی فائل پر ٹرائل کھولیں گے۔ اپنی ای میل چھوڑیں، ہم آپ کو بتائیں گے۔",
};
/** Owner, 2026-12-24 17:46 («علي بكل المنتجات اللذي رشحها تكون بالمتجر», «وبنفس الكفاءة والمواصفات… اللتي اتفقنا عليها»): the store shows his whole list of
 *  thirty, in its six sections and its order, each with its ready example and its honest state (this replaces «only three» of 2026-12-23 22:05). Showing is not
 *  selling: what is in OWN_FILE_CLOSED has no price button and no payment until its quality card passes. A product of the list joins here with its built
 *  try-out; an offer not listed keeps its page for a direct link, said to be in testing. */
export const STORE_LISTED: readonly string[] = [
  "ZERO_DATA_ENTRY", "SMART_COMPARE", "REPORT_FACTORY", // 1 business and management tools
  "PROFIT_LENS", "MENU_PROFIT", "SHOP_STOCK", "QUOTE_BUILDER", // 2 trade and business owners
  "COLLECTIONS", // 2 as well: a product of the store before the list; its new try-out reads a sheet and asks before any figure shows (2026-12-25)
  ...TRYOUTS.map(item => item.id), // 3 to 5, as each one's try-out is finished
  "INVEST", // 5 (the list's Investment Risk Simulator)
  "TSL-DOCS", "TSL-CONTROL", "PMO", "TSL-MONEY", // 6 the specialist platforms
];
export const storeListed = (id: string) => STORE_LISTED.includes(id);
/** The same setting by a browser-only tool's folder name (client/public/tools/<slug>), for the build. */
/** The same for sale: a tool page learns from the build alone (scripts/build-vercel.mjs, `data-sale`) that it is sold and may ask for the purchase. */
export const saleOpenSlug = (slug: string) => saleOpen(slug.toUpperCase().replace(/-/g, "_"));
export const ownFileOpenSlug = (slug: string) => ownFileOpen(slug.toUpperCase().replace(/-/g, "_"));

/** The buyer's view of a storefront answer, applied wherever one is drawn: on the server, and on the copy the build takes from the live server
 *  (scripts/build-vercel.mjs seeds the drawn pages from whatever the live server answers, which may be the release before this one). So a row off sale,
 *  a preview tool or an old name never reaches the first paint of a page and then disappears under the buyer. */
export function forBuyers<T extends { items?: readonly { sku: string; tools?: unknown; name?: unknown }[] }>(storefront: T): T {
  if (!storefront || !Array.isArray(storefront.items)) return storefront;
  return { ...storefront, items: storefront.items.filter(row => !OFF_SALE_SKUS.includes(row.sku)).map(row => ({
    ...row,
    name: SALE_NAMES[row.sku] ?? row.name,
    tools: Array.isArray(row.tools) ? (row.tools as string[]).filter(tool => !PREVIEW_ONLY_TOOLS.includes(tool)) : row.tools,
  })) };
}

/** D126-STORE: which store price a tool's checkout uses (store_prices, drizzle/0081). Zero Data Entry and Autopilot are sold together as «the documents employee». */
/** The tools whose try-out lasts a week instead of 30 minutes (owner's decision 2026-12-22 for Zero Data Entry). One list for the server's clock
 * (server/productTrials.ts trialLengthMs) and for the try-out page's first paint, so the page never says «30 minutes» before the server answers. */
export const WEEK_TRIAL_TOOLS: readonly string[] = ["ZERO_DATA_ENTRY", "COLLECTIONS"]; // COLLECTIONS: owner's «موافق» 2026-12-23 20:37, via the coordinator
export const TOOL_SKU: Record<"ZERO_DATA_ENTRY" | "AUTOPILOT" | "INVEST" | "COLLECTIONS" | "PROFIT_LENS" | "MENU_PROFIT" | "SHOP_STOCK" | "INSTANT_DASHBOARD" | "REPORT_FACTORY" | "QUOTE_BUILDER" | "SMART_COMPARE" | "CASHFLOW_SIMULATOR" | "CV_NOW" | "TABAQI", string> = {
  ZERO_DATA_ENTRY: "DOCS_EMPLOYEE", AUTOPILOT: "DOCS_EMPLOYEE", INVEST: "INVEST", COLLECTIONS: "COLLECTIONS",
  // drizzle/0086: each ready solution is its own one-time price
  PROFIT_LENS: "PROFIT_LENS", MENU_PROFIT: "MENU_PROFIT", SHOP_STOCK: "SHOP_STOCK", INSTANT_DASHBOARD: "INSTANT_DASHBOARD", REPORT_FACTORY: "REPORT_FACTORY", QUOTE_BUILDER: "QUOTE_BUILDER", SMART_COMPARE: "SMART_COMPARE", CASHFLOW_SIMULATOR: "CASHFLOW_SIMULATOR",
  CV_NOW: "CV_NOW", // drizzle/0098: one payment, 29 with the VAT
  TABAQI: "TABAQI", // drizzle/0101: one payment, 49 with the VAT, no renewal
};
