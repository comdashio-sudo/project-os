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

export type StoreNeed = "stop_retyping" | "get_paid" | "invest" | "see_progress" | "approvals" | "done_for_you";
export type StoreRole = "project_manager" | "finance" | "owner" | "planning" | "quality";
export type StoreSector = "contracting" | "real_estate" | "consulting" | "project_owner";
export type Readiness = "live" | "preview" | "soon";

export const STORE_NEEDS: readonly { id: StoreNeed; title: Words; pain: Words }[] = [
  { id: "stop_retyping", title: { ar: "أوقف إعادة الكتابة اليدوية", en: "Stop retyping site paperwork" }, pain: { ar: "تقارير الموقع تُنسخ يدوياً إلى Excel، والأخطاء تظهر بعد فوات الأوان.", en: "Site reports are copied into Excel by hand, and the mistakes show up too late." } },
  { id: "get_paid", title: { ar: "راجع المستخلص قبل أن تدفع أو تقبض", en: "Check a valuation before you pay or get paid" }, pain: { ar: "كميات فوق العقد، وأسعار مختلفة، وأعمال منفذة لم تُفوتر.", en: "Quantities over the contract, rates that differ, and finished work never billed." } },
  { id: "invest", title: { ar: "قرّر الاستثمار بالأرقام", en: "Decide on an investment with numbers" }, pain: { ar: "دراسة جدوى ثابتة في Excel لا تجيب: ما أقصى ثمن للأرض؟", en: "A fixed Excel study can't answer: what is the most I can pay for the land?" } },
  { id: "see_progress", title: { ar: "اعرف الإنجاز الحقيقي لمشاريعك", en: "See the real progress of your projects" }, pain: { ar: "التقرير الأسبوعي يأخذ يوماً من الجمع، وأرقامه لا يتفق عليها أحد.", en: "The weekly report takes a day to collect, and nobody agrees on its figures." } },
  { id: "approvals", title: { ar: "اعتمادات وجودة بلا ضياع", en: "Approvals and quality without loose ends" }, pain: { ar: "طلبات الفحص والمواد والملاحظات تضيع بين البريد والورق.", en: "Inspection, material and snag requests get lost between e-mail and paper." } },
  { id: "done_for_you", title: { ar: "ينجزها لك خبير", en: "Have an expert do it for you" }, pain: { ar: "جدول P6 أو لوحة Power BI أو دراسة جدوى تحتاجها هذا الشهر.", en: "A P6 schedule, a Power BI dashboard or a feasibility study you need this month." } },
];

export const STORE_ROLES: readonly { id: StoreRole; title: Words }[] = [
  { id: "project_manager", title: { ar: "مدير المشروع والموقع", en: "Project and site manager", ur: "پروجیکٹ اور سائٹ مینیجر" } },
  { id: "finance", title: { ar: "المالية والتكاليف", en: "Finance and cost control", ur: "مالیات اور لاگت" } },
  { id: "owner", title: { ar: "المالك والإدارة العليا", en: "Owner and senior management", ur: "مالک اور اعلیٰ انتظامیہ" } },
  { id: "planning", title: { ar: "التخطيط ومكتب المشاريع", en: "Planning and PMO", ur: "منصوبہ بندی اور PMO" } },
  { id: "quality", title: { ar: "الجودة وضبط المستندات", en: "Quality and document control", ur: "کوالٹی اور دستاویزات" } },
];

export const STORE_SECTORS: readonly { id: StoreSector; title: Words }[] = [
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

const ALL_SECTORS: StoreSector[] = ["contracting", "real_estate", "consulting", "project_owner"];

export const STORE_PITCHES: readonly StorePitch[] = [
  {
    id: "ZERO_DATA_ENTRY", needs: ["stop_retyping"], roles: ["finance", "owner", "project_manager", "planning", "quality"], sectors: ALL_SECTORS, readiness: "live",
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
    id: "AUTOPILOT", needs: ["stop_retyping"], roles: ["project_manager", "quality", "planning"], sectors: ALL_SECTORS, readiness: "preview",
    outcome: { ar: "مرفقات البريد تُحفظ وتُرتّب في Sheets وحدها", en: "Mail attachments filed and laid out in Sheets by themselves" },
    problem: { ar: "تقارير ومستندات تصل بالبريد كل يوم، ويحفظها أحدهم يدوياً أو لا يحفظها.", en: "Reports and documents arrive by mail every day, and someone files them by hand, or doesn't." },
    solution: { ar: "يلتقط المرفقات من Gmail ويحفظها في Drive ويرتّب بياناتها في Google Sheets.", en: "Picks the attachments from Gmail, keeps them in Drive and lays their data out in Google Sheets." },
    outputs: [{ ar: "مجلد Drive مرتب لكل مستند", en: "A tidy Drive folder for every document" }, { ar: "صف في Google Sheets لكل مرفق", en: "A Google Sheets row for every attachment" }],
    how: [{ ar: "اربط بريدك وجدولك", en: "Connect your mail and your sheet" }, { ar: "حدّد نوع المرفقات", en: "Choose which attachments" }, { ar: "يعمل على جدول زمني", en: "It runs on a schedule" }],
    priceSkus: ["DOCS_EMPLOYEE", "DASHIO_THREE"],
    limits: { ar: "معاينة: التشغيل المجدول على المحرك الحي لم يُثبت بعد.", en: "Preview: the scheduled run on the live engine is not proven yet." },
  },
  {
    id: "INVEST", needs: ["invest"], roles: ["owner", "finance"], sectors: ["real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "اعرف أقصى ثمن للأرض قبل أن تفاوض", en: "Know the most you can pay for the land before you negotiate" },
    problem: { ar: "دراسة الجدوى ملف ثابت؛ كل سؤال «ماذا لو» يحتاج نسخة جديدة ويوماً من العمل.", en: "A feasibility study is a fixed file: every “what if” needs a new copy and a day of work." },
    solution: { ar: "استورد دراستك من Excel فتصبح محاكياً: سعر التعادل، وأقصى ثمن للأرض لهامش تختاره، والتدفق الشهري وIRR وNPV، ومقارنة الخيارات.", en: "Import your Excel study and it becomes a simulator: break-even price, the most you can pay for the land for the margin you choose, monthly cash flow, IRR and NPV, and options compared." },
    outputs: [{ ar: "تقرير جدوى PDF بالعربية والإنجليزية", en: "A feasibility report as PDF, in Arabic and English" }, { ar: "حساسية السعر والتكلفة والمدة", en: "Sensitivity to price, cost and duration" }, { ar: "متابعة الدراسة أمام الأرقام الفعلية", en: "The study followed against the actual figures" }],
    how: [{ ar: "استورد ملف الدراسة أو أدخل الأرقام", en: "Import the study file or enter the figures" }, { ar: "حرّك الهامش والسعر وشاهد الأثر", en: "Move the margin and the price and watch the effect" }, { ar: "صدّر التقرير بعد الاشتراك", en: "Export the report once subscribed" }],
    priceSkus: ["INVEST", "INVEST_STUDY", "DASHIO_THREE"], preview: "invest-report",
  },
  {
    id: "TSL-MONEY", needs: ["get_paid"], roles: ["finance", "owner", "project_manager"], sectors: ["contracting", "consulting", "project_owner"], readiness: "preview",
    outcome: { ar: "اكتشف ما سيكلفك في المستخلص قبل اعتماده", en: "Catch what a valuation would cost you before it is approved" },
    problem: { ar: "مستخلص بمئات البنود يُراجع بالعين: كمية فوق العقد أو سعر مختلف يمر دون أن يلاحظه أحد.", en: "A valuation of hundreds of lines is checked by eye: a quantity over the contract or a different rate slips through." },
    solution: { ar: "ارفع المستخلص فيُطابق مع العقد والأعمال المعتمدة، ويُعلَّم كل بند فيه زيادة أو تكرار أو فرق سعر أو عمل غير مفوتر.", en: "Upload the valuation: it is matched against the contract and the approved work, and every line with an excess, a duplicate, a rate difference or unbilled work is flagged." },
    outputs: [{ ar: "تقرير مراجعة بالبنود المعلّمة وسبب كل منها", en: "A review report of flagged lines, each with its reason" }, { ar: "المبلغ الموصى باعتماده مقابل المُطالَب به", en: "The amount recommended for approval against the amount claimed" }, { ar: "شهادة دفع PDF وExcel باللغتين بعد الاشتراك", en: "A payment certificate as PDF and Excel, in both languages, once subscribed" }],
    how: [{ ar: "املأ قالب Excel: العقد والبنود والمستخلص", en: "Fill the Excel template: contract, items and the valuation" }, { ar: "تعمل 13 قاعدة مراجعة فوراً", en: "13 review rules run at once" }, { ar: "اعتمد أو أعد المستخلص بالأسباب", en: "Approve, or send it back with the reasons" }],
    priceSkus: [], preview: "money-screens",
    limits: { ar: "لم تُفتح تجربته للزوار بعد: شاشاته هنا ببيانات اصطناعية، ويُطلب تفعيله من تسليم.", en: "Its trial is not open to visitors yet: its screens are shown here with synthetic data, and TASLEEM turns it on for you on request." },
  },
  {
    id: "TSL-VALUATIONS", needs: ["get_paid"], roles: ["finance", "project_manager"], sectors: ["contracting", "consulting"], readiness: "live",
    outcome: { ar: "مستخلص يُبنى من الأعمال المعتمدة ويُختم بلا ذهاب وإياب", en: "A valuation built from approved work and stamped without back and forth" },
    problem: { ar: "إعداد المستخلص الشهري يجمع أوراقاً من كل الأطراف، ثم يُعاد للتصحيح.", en: "The monthly valuation gathers papers from every party, then comes back to be fixed." },
    solution: { ar: "المستخلص يُبنى من الأعمال المعتمدة في المنصة نفسها، ويراجعه الاستشاري ويختمه.", en: "The valuation is built from the work approved on the platform itself, then reviewed and stamped by the consultant." },
    outputs: [{ ar: "مستخلص مختوم بالكميات المعتمدة", en: "A stamped valuation of approved quantities" }],
    how: [{ ar: "اعتمد الأعمال خلال الشهر", en: "Approve the work during the month" }, { ar: "أنشئ المستخلص منها", en: "Create the valuation from it" }, { ar: "يُراجع ويُختم", en: "It is reviewed and stamped" }],
    priceSkus: [],
  },
  {
    id: "TSL-DAILY", needs: ["stop_retyping", "see_progress"], roles: ["project_manager", "planning"], sectors: ["contracting", "consulting"], readiness: "live",
    outcome: { ar: "تقرير يومي يُعتمد ويُجمع أسبوعياً وشهرياً وحده", en: "A daily report that is approved and rolls up weekly and monthly by itself" },
    problem: { ar: "تقارير يومية في ملفات متفرقة لا تُجمع إلا بيوم عمل كامل.", en: "Daily reports in scattered files that take a full day to roll up." },
    solution: { ar: "تقرير الموقع يُكتب في المنصة، ويُعتمد ويُجمَّد، ثم يُجمع أسبوعياً وشهرياً.", en: "The site report is written on the platform, approved and frozen, then rolled up weekly and monthly." },
    outputs: [{ ar: "تقرير يومي معتمد", en: "An approved daily report" }, { ar: "ملخص أسبوعي وشهري", en: "A weekly and monthly summary" }],
    how: [{ ar: "يكتبه فريق الموقع من الجوال", en: "The site team writes it from a phone" }, { ar: "يعتمده المسؤول", en: "The person in charge approves it" }, { ar: "يُجمع تلقائياً", en: "It rolls up by itself" }],
    priceSkus: [],
  },
  {
    id: "TSL-CONTROL", needs: ["see_progress"], roles: ["owner", "planning", "project_manager"], sectors: ["contracting", "project_owner", "consulting"], readiness: "live",
    outcome: { ar: "تقرير الإنجاز الأسبوعي من مصدر واحد، بلا يوم جمع", en: "The weekly progress report from one source, without a day of collecting" },
    problem: { ar: "كل طرف يقدم رقماً مختلفاً للإنجاز، والإدارة لا تعرف أيها الصحيح.", en: "Each party gives a different progress figure, and management can't tell which is right." },
    solution: { ar: "لوحة وتقارير تُحسب من الاعتمادات نفسها التي يوقعها الأطراف.", en: "A dashboard and reports computed from the approvals the parties themselves sign." },
    outputs: [{ ar: "لوحة إنجاز للمشروع", en: "A project progress dashboard" }, { ar: "تقرير أسبوعي قابل للمشاركة", en: "A weekly report you can share" }],
    how: [{ ar: "تُسجَّل الاعتمادات في المنصة", en: "Approvals are recorded on the platform" }, { ar: "تُحسب اللوحة منها", en: "The dashboard is computed from them" }, { ar: "يُشارك التقرير", en: "The report is shared" }],
    priceSkus: [],
  },
  {
    id: "TSL-ITP", needs: ["see_progress", "approvals"], roles: ["quality", "planning", "project_manager"], sectors: ["contracting", "consulting", "project_owner"], readiness: "live",
    outcome: { ar: "نسبة إنجاز يتفق عليها المقاول والاستشاري والمالك", en: "A progress figure the contractor, the consultant and the owner agree on" },
    problem: { ar: "الإنجاز يُقدَّر بجداول يدوية، فيختلف عليه الأطراف عند كل مستخلص.", en: "Progress is estimated in hand-made sheets, so the parties disagree on it at every valuation." },
    solution: { ar: "خطة الفحص بأوزانها تُستورد، وتُحسب النسبة من الفحوص المعتمدة فعلاً.", en: "The inspection plan and its weights are imported, and the figure is computed from the inspections actually approved." },
    outputs: [{ ar: "نسبة إنجاز موزونة لكل وحدة ومرحلة", en: "A weighted progress figure for every unit and stage" }],
    how: [{ ar: "استورد خطة الفحص والأوزان", en: "Import the inspection plan and weights" }, { ar: "تُعتمد الفحوص في المنصة", en: "Inspections are approved on the platform" }, { ar: "تتحدث النسبة وحدها", en: "The figure updates by itself" }],
    priceSkus: [],
  },
  {
    id: "TSL-DOCS", needs: ["approvals"], roles: ["quality", "project_manager"], sectors: ["contracting", "consulting", "project_owner"], readiness: "live",
    outcome: { ar: "اعرف عند من كل طلب الآن، ولا يضيع اعتماد", en: "Know who holds each request right now, and lose no approval" },
    problem: { ar: "طلبات الفحص والمواد وعدم المطابقة بين البريد والورق، ولا أحد يعرف أين توقف الطلب.", en: "Inspection, material and non-conformance requests sit between mail and paper, and nobody knows where one stopped." },
    solution: { ar: "مسار واحد لكل الطلبات بأرقام وتواريخ وصاحب كل خطوة.", en: "One flow for every request, with numbers, dates and the owner of each step." },
    outputs: [{ ar: "سجل طلبات بحالة كل طلب", en: "A request log with each request's state" }, { ar: "تنبيه بالمتأخر", en: "Alerts on what is overdue" }],
    how: [{ ar: "يرفع المقاول الطلب", en: "The contractor raises the request" }, { ar: "يراجعه الاستشاري ويعتمده", en: "The consultant reviews and approves it" }, { ar: "يبقى السجل للتسليم", en: "The record stays for handover" }],
    priceSkus: [],
  },
  {
    id: "TSL-CLOSEOUT", needs: ["approvals"], roles: ["quality", "project_manager", "owner"], sectors: ["contracting", "project_owner"], readiness: "live",
    outcome: { ar: "سلّم المشروع وكل ملاحظة مقفلة بدليلها", en: "Hand the project over with every snag closed and proven" },
    problem: { ar: "الملاحظات المفتوحة تظهر يوم التسليم وتؤخره أسابيع.", en: "Open snags surface on handover day and delay it by weeks." },
    solution: { ar: "قائمة الملاحظات وعدم المطابقة مجمّعة قبل التسليم، وكل إقفال بصورته.", en: "The snag and non-conformance list gathered before handover, each close-out with its photo." },
    outputs: [{ ar: "قائمة ملاحظات مقفلة جاهزة للمالك", en: "A closed snag list, ready for the owner" }],
    how: [{ ar: "تُسجَّل الملاحظات بالموقع", en: "Snags are logged on site" }, { ar: "تُقفل بصورة", en: "Each is closed with a photo" }, { ar: "يُسلَّم السجل", en: "The record is handed over" }],
    priceSkus: [],
  },
  {
    id: "PROJECT", needs: ["see_progress"], roles: ["project_manager", "planning"], sectors: ["contracting"], readiness: "live",
    outcome: { ar: "الموقع والجودة والتوريد والعقود في منصة واحدة", en: "Site, quality, supply and contracts on one platform" },
    problem: { ar: "تقدّم الموقع والجودة والتوريد والعقود في ملفات متفرقة، فيصل التقرير متأخراً.", en: "Site progress, quality, supply and contracts live in separate files, so the report arrives late." },
    solution: { ar: "منصة إدارة المشروع والموقع لشركة المقاولات، يفعّلها فريق داشيو بعد الاتفاق.", en: "The contractor's project and site platform, activated by the DASHIO team once agreed." },
    outputs: [{ ar: "تقارير أسبوعية وشهرية", en: "Weekly and monthly reports" }, { ar: "الجدول الحي والربحية", en: "The live schedule and profitability" }],
    how: [{ ar: "ابدأ تجربة الشركة", en: "Start the company trial" }, { ar: "يُهيّأ مشروعك الأول", en: "Your first project is set up" }, { ar: "يُفعَّل الاشتراك بعد الاتفاق", en: "The subscription is activated once agreed" }],
    priceSkus: [],
  },
  {
    id: "PMO", needs: ["see_progress"], roles: ["planning", "owner"], sectors: ["contracting", "real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "رؤية واحدة لتأخر ومخاطر كل مشاريعك", en: "One view of the delay and risk of all your projects" },
    problem: { ar: "لا رؤية واحدة للتأخر والمخاطر والإنتاجية عبر المحفظة.", en: "No single view of delay, risk and productivity across the portfolio." },
    solution: { ar: "لوحة المحفظة وسجل المخاطر لمكتب إدارة المشاريع.", en: "The portfolio board and the risk register for the PMO." },
    outputs: [{ ar: "لوحة المحفظة", en: "The portfolio board" }, { ar: "سجل المخاطر", en: "The risk register" }],
    how: [{ ar: "ابدأ تجربة الشركة", en: "Start the company trial" }, { ar: "أضف مشاريعك", en: "Add your projects" }, { ar: "يُفعَّل بعد الاتفاق", en: "Activated once agreed" }],
    priceSkus: [],
  },
  {
    id: "EXECUTIVE", needs: ["see_progress"], roles: ["owner"], sectors: ["contracting", "real_estate", "project_owner"], readiness: "live",
    outcome: { ar: "قرارات الإدارة العليا من لوحة استثناءات واحدة", en: "Senior management decisions from one board of exceptions" },
    problem: { ar: "القرارات الكبرى تُتخذ بلا لوحة واحدة للاستثناءات والافتراضات.", en: "Big decisions are made without one board of exceptions and assumptions." },
    solution: { ar: "اللوحة التنفيذية والاستراتيجية وإدارة الشركة.", en: "The executive board, strategy and company administration." },
    outputs: [{ ar: "لوحة الاستثناءات", en: "The exceptions board" }, { ar: "افتراضات الاستراتيجية", en: "The strategy assumptions" }],
    how: [{ ar: "ابدأ تجربة الشركة", en: "Start the company trial" }, { ar: "اربط مشاريعك", en: "Link your projects" }, { ar: "يُفعَّل بعد الاتفاق", en: "Activated once agreed" }],
    priceSkus: [],
  },
  {
    id: "COLLECTIONS", needs: ["get_paid"], roles: ["finance", "owner"], sectors: ["contracting", "consulting", "real_estate"], readiness: "live",
    outcome: { ar: "اعرف من يدين لك ومتى، ورسالة التذكير جاهزة", en: "Know who owes you and since when, with the reminder ready" },
    problem: { ar: "فواتير ومستخلصات متأخرة لا يتابعها أحد حتى يضيق النقد.", en: "Overdue invoices and claims nobody chases until cash gets tight." },
    solution: { ar: "ارفع فواتيرك أو مستخلصاتك فيرتّب المتأخرات حسب العمر ويجهّز رسالة التذكير لكل عميل، وأنت من يرسلها.", en: "Upload your invoices or claims: it sorts what is overdue by age and prepares each customer's reminder, which you send yourself." },
    outputs: [{ ar: "أعمار المتأخرات لكل عميل", en: "The age of what each customer owes" }, { ar: "رسالة تذكير جاهزة لكل عميل", en: "A ready reminder for each customer" }],
    how: [{ ar: "ارفع ملف الفواتير", en: "Upload the invoices file" }, { ar: "راجع الأعمار والأولويات", en: "Review the ages and priorities" }, { ar: "أرسل التذكير بنفسك", en: "Send the reminder yourself" }],
    priceSkus: ["COLLECTIONS"],
  },
  // Done for you: the owner's approved service prices (store_prices). Delivered by a person, ordered from Support after sign-in.
  ...([
    ["P6_MONTHLY_UPDATE", { ar: "جدولك محدَّث كل شهر بلا أن يشغلك", en: "Your schedule updated every month, off your desk" }, { ar: "تحديث شهري لجدول Primavera P6 بالتقدم الفعلي وتقرير التأخير.", en: "A monthly Primavera P6 update with actual progress and a delay report." }, ["planning", "project_manager"]],
    ["P6_SMALL", { ar: "جدول P6 جاهز للتقديم حتى 300 نشاط", en: "A P6 schedule ready to submit, up to 300 activities" }, { ar: "جدول زمني بخط أساس وعلاقات ومسار حرج.", en: "A baseline schedule with logic and a critical path." }, ["planning", "project_manager"]],
    ["P6_MEDIUM", { ar: "جدول P6 حتى 1,000 نشاط بالموارد والتكلفة", en: "A P6 schedule up to 1,000 activities with resources and cost" }, { ar: "جدول محمّل بالموارد والتكلفة جاهز لطلب العرض أو المالك.", en: "A resource- and cost-loaded schedule ready for a tender or the owner." }, ["planning", "project_manager"]],
    ["POWER_BI", { ar: "لوحة Power BI لإدارتك في أيام", en: "A Power BI dashboard for your management in days" }, { ar: "لوحة حتى 5 صفحات من مصدر بيانات واحد.", en: "A dashboard of up to 5 pages from one data source." }, ["owner", "planning", "finance"]],
    ["FEASIBILITY_STUDY", { ar: "دراسة جدوى عقارية منفذة لك", en: "A real-estate feasibility study, done for you" }, { ar: "دراسة جدوى كاملة بالتدفق النقدي والحساسية.", en: "A full feasibility study with cash flow and sensitivity." }, ["owner", "finance"]],
    ["SMALL_AUTOMATION", { ar: "أتمتة عمل يتكرر عندك كل أسبوع", en: "Automate a job your team repeats every week" }, { ar: "أتمتة صغيرة بـ Apps Script أو Excel.", en: "A small automation in Apps Script or Excel." }, ["project_manager", "finance", "planning"]],
  ] as [string, Words, Words, StoreRole[]][]).map(([id, outcome, solution, roles]): StorePitch => ({
    id, needs: id === "FEASIBILITY_STUDY" ? ["done_for_you", "invest"] : id === "POWER_BI" || id.startsWith("P6_") ? ["done_for_you", "see_progress"] : ["done_for_you"], roles, sectors: id === "FEASIBILITY_STUDY" ? ["real_estate", "project_owner"] : ALL_SECTORS, readiness: "live", outcome,
    problem: { ar: "عمل متخصص يحتاج خبرة ووقتاً لا يملكهما فريقك هذا الشهر.", en: "Specialist work that needs expertise and time your team doesn't have this month." },
    solution, outputs: [solution], how: [{ ar: "اطلب الخدمة من حسابك", en: "Order the service from your account" }, { ar: "نتفق على النطاق والموعد", en: "We agree the scope and the date" }, { ar: "تستلم الملف", en: "You receive the file" }],
    priceSkus: [id],
  })),
  {
    id: "FOLLOW_UP_WHATSAPP", needs: ["see_progress"], roles: ["project_manager", "owner"], sectors: ["contracting"], readiness: "soon",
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
export const SERVICE_IDS = STORE_PITCHES.filter(pitch => pitch.needs.includes("done_for_you")).map(pitch => pitch.id);
