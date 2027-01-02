// Coordinator's order 2026-12-24 (marketing review: «the store can't be found by search»; every page said only «Dashio», with no description): what
// search engines and link previews (WhatsApp, Instagram, X) read for each store page, in Arabic, English and Urdu.
//
// Build time only: scripts/build-vercel.mjs writes these into each page's <head> (scripts/lib/storePages.mjs seoHead). Nothing here enters the first
// browser load; the app reads the page's own copy from the HTML (ProductDetail, #store-seo) when the visitor switches language.
//
// To give a product its own search words, add it to STORE_SEO with its store id (shared/storeCatalog.ts, or a service's price SKU):
//   title       — what a buyer types into search, then the product, then «| DASHIO»; about 60 characters at most
//   description — one or two sentences, about 155 characters at most, saying what it does TODAY and nothing it has not earned
// A product without an entry gets its name and its outcome line (shared/storeMarketing.ts). Either way the build adds its honest state (OFFER_STATE):
// a tool closed to the buyer's own file says the sample works now and the own file opens later, a preview says preview, a coming product says soon.
import type { Words } from "./storeMarketing";

export type SeoWords = { ar: string; en: string; ur: string };
export type SeoEntry = { title: SeoWords; description: SeoWords };
export type SeoLanguage = keyof SeoWords;
export const SEO_LANGUAGES: readonly SeoLanguage[] = ["ar", "en", "ur"];

export const SITE_ORIGIN = "https://dashio.tasleemsa.com";
export const SITE_NAME = "DASHIO";
/** The picture a link preview shows when a product has none of its own (client/public/store/og, made by scripts/make-store-og.mjs). */
export const DEFAULT_OG_IMAGE = "/store/og/store.png";
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** The store's own pages. "/" and "/products" are the same page (the store's list); search engines are told "/" is the one to keep. */
export const STORE_PAGE_SEO: Readonly<Record<"/" | "/policies" | "/assistant" | "/free/vat-invoice-check", SeoEntry>> = {
  "/": {
    title: {
      ar: "متجر DASHIO | موقع وإعلان ومنيو لمحلك، ووكيل ذكاء لردودك",
      en: "DASHIO store | A website, ad, menu and AI replies for your shop",
      ur: "DASHIO اسٹور | آپ کی دکان کی ویب سائٹ، اشتہار، مینو اور AI جواب",
    },
    description: {
      ar: "نصنع لمحلك موقعاً من صفحة واحدة، وفيديو إعلانياً، ومنيو، ووكيل ذكاء يكتب ردودك بأسعارك، وجداول Excel من فواتيرك. السعر مكتوب وشامل الضريبة، وترى العينة قبل أن تطلب.",
      en: "We make your shop a one-page website, a video ad, a menu, an AI agent that writes replies with your prices, and Excel tables from invoices. Prices hold the VAT.",
      ur: "آپ کی دکان کے لیے ایک صفحے کی ویب سائٹ، ویڈیو اشتہار، مینو، آپ کی قیمتوں سے جواب لکھنے والا AI ایجنٹ، اور انوائسز سے Excel جدول۔ قیمت لکھی ہوئی، ٹیکس سمیت۔",
    },
  },
  "/policies": {
    title: {
      ar: "سياسات متجر DASHIO | الاسترجاع والتجربة والخصوصية",
      en: "DASHIO store policies | refunds, try-outs and privacy",
      ur: "DASHIO اسٹور کی پالیسیاں | رقم کی واپسی، ٹرائل اور رازداری",
    },
    description: {
      ar: "شروط البيع في متجر DASHIO: التجربة قبل الدفع، والاسترجاع خلال 7 أيام قبل أول استخدام، وإلغاء التجديد، وكيف نتعامل مع ملفاتك.",
      en: "How DASHIO sells: try before you pay, a refund within 7 days before first use, cancelling a renewal, and how your files are handled.",
      ur: "DASHIO کی فروخت کی شرائط: ادائیگی سے پہلے ٹرائل، پہلے استعمال سے پہلے 7 دن میں رقم کی واپسی، تجدید کی منسوخی، اور آپ کی فائلوں کا معاملہ۔",
    },
  },
  "/assistant": {
    title: {
      ar: "المساعد الآلي في متجر DASHIO | قل ما تحتاج واعرف سعره",
      en: "DASHIO store assistant | say what you need, see its price",
      ur: "DASHIO اسٹور کا خودکار معاون | ضرورت بتائیں، قیمت دیکھیں",
    },
    description: {
      ar: "أجب عن سؤالين أو ثلاثة، فيريك المساعد الآلي الخدمة المناسبة وسعرها شامل الضريبة ومدتها ونموذجها، ثم تطلبها إن أردت. ولا تدفع شيئاً قبل الاتفاق كتابةً.",
      en: "Answer two or three questions and the automatic assistant shows the service that fits, its price with VAT and a sample. Nothing to pay before a written agreement.",
      ur: "دو تین سوالوں کے جواب دیں، خودکار معاون مناسب سروس، ٹیکس سمیت قیمت، مدت اور نمونہ دکھاتا ہے۔ تحریری اتفاق سے پہلے کوئی ادائیگی نہیں۔",
    },
  },
  // critic's note 22 of 2026-12-29 (owner 2027-01-01 «اغلق كل ملاحظات الناقد»): a search engine read this page as empty
  "/free/vat-invoice-check": {
    title: {
      ar: "قالب Excel مجاني لفحص الفاتورة الضريبية 15% | DASHIO",
      en: "Free Excel template to check a VAT invoice (15%) | DASHIO",
      ur: "ٹیکس انوائس (15%) جانچنے کا مفت Excel سانچہ | DASHIO",
    },
    description: {
      ar: "نزّل قالب Excel بلا تسجيل: تكتب فيه فواتيرك فيفحص كل سطر، الضريبة 15%، والإجمالي، وصيغة الرقم الضريبي للبائع، ويلخص ما يحتاج مراجعة.",
      en: "Download an Excel template with no sign-up: type your invoices and it checks each row, the 15% VAT, the total and the seller's VAT number format.",
      ur: "بغیر رجسٹریشن Excel سانچہ ڈاؤن لوڈ کریں: انوائسز لکھیں، یہ ہر سطر، 15% ٹیکس، کل رقم اور فروخت کنندہ کے ٹیکس نمبر کی شکل جانچتا ہے۔",
    },
  },
};

/** Products with their own search words, by store id. The 30-products thread adds its new ones here. */
export const STORE_SEO: Readonly<Record<string, SeoEntry>> = {
  ZERO_DATA_ENTRY: {
    title: {
      ar: "استخراج بيانات الفواتير إلى Excel من PDF وWord | DASHIO",
      en: "Invoice data from PDF and Word into Excel | DASHIO",
      ur: "PDF اور Word انوائس کا ڈیٹا Excel میں | DASHIO",
    },
    description: {
      ar: "تُقرأ الفاتورة الضريبية: رقمها وتاريخها ومورّدها ورقمها الضريبي ومبالغها، وتُراجع ضريبة 15% والإجمالي. لا يُحفظ ملفك.",
      en: "A tax invoice read for you: number, date, supplier, VAT number and amounts, with the 15% VAT and the total checked. Your file is not kept.",
      ur: "ٹیکس انوائس پڑھی جاتی ہے: نمبر، تاریخ، سپلائر، VAT نمبر اور رقمیں، اور 15% VAT اور کل جانچا جاتا ہے۔ آپ کی فائل محفوظ نہیں ہوتی۔",
    },
  },
  // Zero Data Entry's page while it offers the e-invoice month checker (PAGE_GATE in shared/storeCatalog.ts): the reader of PDF and Word above stays for
  // the day that gate closes again (coordinator, 2026-12-25: the shared link still promised PDF and Word and «the trial on your file opens soon»)
  ZDE_XML: {
    title: {
      ar: "فحص فواتير الشهر الإلكترونية XML بقواعد الهيئة | DASHIO",
      en: "Month's e-invoice XML checked by ZATCA rules | DASHIO",
      ur: "مہینے کی XML ای انوائسز ZATCA اصولوں سے جانچ | DASHIO",
    },
    description: {
      ar: "ارفع ملفات XML لفواتير الشهر، فتُحسب كل فاتورة من أسطرها بقواعد الهيئة: أيها تُرد للمورد وبكم ريال. لا تُحفظ ملفاتك.",
      en: "Upload the month's XML e-invoices: each is recomputed from its lines by ZATCA's rules, showing which go back to the supplier and by how much. Files are not kept.",
      ur: "مہینے کی XML ای انوائسز اپ لوڈ کریں: ہر انوائس اپنی سطروں سے ZATCA کے اصولوں پر دوبارہ حساب ہوتی ہے، کون سی سپلائر کو واپس جائے اور کتنے کی۔ فائلیں محفوظ نہیں ہوتیں۔",
    },
  },
  INSTANT_DASHBOARD: {
    title: {
      ar: "داشبورد مبيعات من ملف Excel بلا قوالب | DASHIO",
      en: "Sales dashboard from an Excel file, no template | DASHIO",
      ur: "Excel فائل سے سیلز ڈیش بورڈ، بغیر ٹیمپلیٹ | DASHIO",
    },
    description: {
      ar: "ملف المبيعات كما يخرج من نظامك يصبح مؤشرات ورسوماً: الأعلى مبيعاً، وأين التراجع، وتوقع الشهر القادم.",
      en: "Your sales file, as your system exports it, becomes figures and charts: what sells most, where sales drop, and next month's forecast.",
      ur: "آپ کے سسٹم سے نکلی سیلز فائل اعداد و شمار اور چارٹس بن جاتی ہے: سب سے زیادہ کیا بکتا ہے، کہاں کمی ہے، اور اگلے مہینے کا اندازہ۔",
    },
  },
  PROFIT_LENS: {
    title: {
      ar: "حساب صافي ربح الطلب بعد عمولة المنصة والشحن والضريبة | DASHIO",
      en: "Net profit per order after platform fees, shipping and VAT | DASHIO",
      ur: "پلیٹ فارم فیس، شپنگ اور VAT کے بعد فی آرڈر خالص منافع | DASHIO",
    },
    description: {
      ar: "أدخل سعر منتجك وتكاليفه واختر منصتك: صافي ربحك من كل طلب وفي الشهر، وأقل سعر بلا خسارة، وأكبر ما يرفع ربحك.",
      en: "Enter your product's price and costs and pick your platform: net profit per order and per month, the lowest price with no loss, and what raises it most.",
      ur: "اپنی پروڈکٹ کی قیمت اور لاگت درج کریں اور پلیٹ فارم چنیں: فی آرڈر اور ماہانہ خالص منافع، بغیر نقصان کم از کم قیمت، اور منافع سب سے زیادہ کیا بڑھاتا ہے۔",
    },
  },
  MENU_PROFIT: {
    title: {
      ar: "حساب ربح قائمة المطعم وتكلفة الطبق على تطبيقات التوصيل | DASHIO",
      en: "Restaurant menu profit and dish cost on delivery apps | DASHIO",
      ur: "ریستوران مینو کا منافع اور ڈیلیوری ایپس پر ڈش کی لاگت | DASHIO",
    },
    description: {
      ar: "مكونات كل طبق بأسعار شرائك تصبح تكلفته وربحه في الصالة وعلى كل تطبيق توصيل بعمولة عقدك، مع السعر الذي يصحح الخسارة.",
      en: "Each dish's ingredients at your purchase prices give its cost and profit in the hall and on each delivery app at your fees, with the price that fixes a loss.",
      ur: "ہر ڈش کے اجزا آپ کی خریداری کی قیمتوں پر اس کی لاگت اور ہال اور ہر ڈیلیوری ایپ پر منافع دیتے ہیں، نقصان ٹھیک کرنے والی قیمت کے ساتھ۔",
    },
  },
  SHIFT_PLANNER: {
    title: { ar: "عمل جدول ورديات الموظفين بلا تعارض | DASHIO", en: "Staff shift schedule with no clashes | DASHIO", ur: "عملے کی شفٹوں کا شیڈول بغیر ٹکراؤ | DASHIO" },
    description: { ar: "يملأ ورديات الأسبوع بحسب إجازة كل موظف وساعات راحته، ويسمّي كل تعارض وسببه، ويقترح من يغطي الغائب.", en: "Fills the week's shifts around each person's day off and rest hours, names every clash with its reason, and suggests who covers an absence.", ur: "ہر فرد کی چھٹی اور آرام کے مطابق ہفتے کی شفٹیں بھرتا ہے، ہر ٹکراؤ کی وجہ بتاتا ہے، اور غیر حاضر کی جگہ کون آئے یہ تجویز کرتا ہے۔" },
  },
  BOOKING_AGENT: {
    title: { ar: "تنظيم مواعيد الصالون والعيادة بلا تعارض | DASHIO", en: "Salon and clinic bookings with no clashes | DASHIO", ur: "سیلون اور کلینک کی بکنگ بغیر ٹکراؤ | DASHIO" },
    description: { ar: "يقترح لكل عميل موعداً يصلح فعلاً للموظف والمدة، ويعيد ترتيب اليوم حين يغيب أحد أو يُلغى موعد، ومع كل نقل رسالته.", en: "Offers each customer a time that fits the staff and the length of the service, and rearranges the day after an absence or a cancellation, with the message ready.", ur: "ہر گاہک کو ایسا وقت دیتا ہے جو عملے اور سروس کے دورانیے کے مطابق ہو، اور غیر حاضری یا منسوخی پر دن دوبارہ ترتیب دیتا ہے۔" },
  },
  FOLLOW_UP_MANAGER: {
    title: { ar: "متابعة العملاء يومياً: من تكلم ولماذا | DASHIO", en: "Daily customer follow-up list with messages | DASHIO", ur: "گاہکوں کا روزانہ فالو اپ اور پیغامات | DASHIO" },
    description: { ar: "يخبرك كل صباح بمن سأل ولم يشترِ: من تراسل اليوم ولماذا، والرسالة جاهزة، ومتى تتوقف، وحساب الشهر بالأسماء.", en: "Each morning, the people who asked and did not buy: who to write to today and why, the message ready, when to stop, and the month by name.", ur: "ہر صبح وہ لوگ جنہوں نے پوچھا اور خریدا نہیں: آج کس کو لکھیں اور کیوں، پیغام تیار، کب رکنا ہے، اور مہینے کا حساب ناموں کے ساتھ۔" },
  },
  RECRUITMENT_ASSISTANT: {
    title: { ar: "ترتيب المتقدمين للوظيفة بحسب الشروط | DASHIO", en: "Rank job applicants by your own needs | DASHIO", ur: "امیدواروں کی ترتیب آپ کی شرائط پر | DASHIO" },
    description: { ar: "يقارن المتقدمين بشروطك ووزن كل شرط، ويكتب سبب كل ترتيب ومن ينقصه شرط لازم، ويجهز أسئلة المقابلة. القرار لك.", en: "Compares applicants with your needs and their weights, writes the reason for each place and who lacks a must, and prepares interview questions. You decide.", ur: "امیدواروں کا آپ کی شرائط اور ان کے وزن سے موازنہ کرتا ہے، ہر ترتیب کی وجہ لکھتا ہے اور انٹرویو کے سوال تیار کرتا ہے۔ فیصلہ آپ کا۔" },
  },
  SUPPORT_AGENT: {
    title: { ar: "الرد على أسئلة عملاء المتجر من سياستك | DASHIO", en: "Answer store customers from your own rules | DASHIO", ur: "اسٹور کے گاہکوں کو آپ کے اصولوں سے جواب | DASHIO" },
    description: { ar: "يجيب عن الاسترجاع والاستبدال والتوصيل من سياستك المكتوبة ويذكر القاعدة، ويحوّل ما يحتاج قراراً إلى موظفك. يعمل الآن بأسئلة جاهزة.", en: "Answers returns, exchanges and delivery from your written rules, names the rule, and passes decisions to your staff. It works on ready questions for now.", ur: "واپسی، تبدیلی اور ڈیلیوری کے جواب آپ کے لکھے اصولوں سے دیتا ہے اور فیصلے عملے کو بھیجتا ہے۔ فی الحال تیار سوالوں پر چلتا ہے۔" },
  },
  MEETING_TO_ACTION: {
    title: { ar: "تحويل نص الاجتماع إلى محضر ومهام | DASHIO", en: "Meeting text into minutes and tasks | DASHIO", ur: "میٹنگ کے متن سے روداد اور کام | DASHIO" },
    description: { ar: "يلتقط الوعود والقرارات من نص الاجتماع، وتؤكد أنت صاحب كل مهمة وموعدها، وينبهك إلى ما ينقصه أحدهما.", en: "Picks out promises and decisions from the meeting's text; you confirm each task's owner and day, and it flags whatever lacks one.", ur: "میٹنگ کے متن سے وعدے اور فیصلے نکالتا ہے؛ آپ ہر کام کا ذمہ دار اور دن طے کرتے ہیں، اور جو کم ہو وہ بتاتا ہے۔" },
  },
  CV_STUDIO: {
    title: { ar: "كتابة سيرة ذاتية تناسب الوظيفة بالعربي | DASHIO", en: "CV matched to the job, Arabic and English | DASHIO", ur: "نوکری کے مطابق سی وی، عربی اور انگریزی | DASHIO" },
    description: { ar: "يقارن سيرتك بمطالب الوظيفة، ويرتب سطورك بحسب ما يهمها، ويخبرك بما ينقص بدل أن يخترعه. ملف Word وPDF وخطاب تقديم.", en: "Compares your CV with what the job asks, orders your lines by what matters to it, and tells you what is missing instead of inventing it. Word, PDF and a cover letter.", ur: "آپ کی سی وی کا نوکری کی ضرورتوں سے موازنہ کرتا ہے، سطریں ترتیب دیتا ہے، اور جو کم ہو وہ بتاتا ہے۔ Word، PDF اور خط۔" },
  },
  INTERVIEW_SIMULATOR: {
    title: { ar: "تدريب على أسئلة المقابلة الشخصية | DASHIO", en: "Practise job interview questions aloud | DASHIO", ur: "نوکری کے انٹرویو کے سوالوں کی مشق | DASHIO" },
    description: { ar: "أسئلة لثلاث وظائف تجيب عنها والوقت يعمل، وسؤال متابعة عن الجزء الذي نسيته، وتقرير يقول من أين تبدأ.", en: "Questions for three jobs that you answer against the clock, a follow-up on the part you forgot, and a report on where to start.", ur: "تین نوکریوں کے سوال جن کا جواب آپ وقت کے ساتھ دیتے ہیں، بھولے ہوئے حصے پر اگلا سوال، اور رپورٹ کہ کہاں سے شروع کریں۔" },
  },
  ENGLISH_COACH: {
    title: { ar: "تمارين إنجليزي لأخطاء المتحدث بالعربية | DASHIO", en: "English exercises for Arabic speakers | DASHIO", ur: "عربی بولنے والوں کے لیے انگریزی مشقیں | DASHIO" },
    description: { ar: "تمارين كتابية على الأخطاء الشائعة عند المتحدث بالعربية، مع سبب كل إجابة في سطر، وتعود إليك ما أخطأت فيه حتى تتقنه.", en: "Written exercises on the slips Arabic speakers make, one line of why after each answer, and what you missed comes back until you have it.", ur: "ان غلطیوں کی تحریری مشقیں جو عربی بولنے والے کرتے ہیں، ہر جواب کی وجہ ایک سطر میں، اور جو چھوٹا وہ دوبارہ سامنے آتا ہے۔" },
  },
  LIFE_BUDGET: {
    title: { ar: "حساب ميزانية الراتب الشهرية لسنة كاملة | DASHIO", en: "Salary budget planner for the whole year | DASHIO", ur: "تنخواہ کا بجٹ پورے سال کے لیے | DASHIO" },
    description: { ar: "يوزع راتبك على 12 شهراً مع المدارس والسفر والأقساط، ويسمّي الشهر الذي ينكسر فيه الرصيد وأصغر تغيير يمنعه.", en: "Spreads your salary over 12 months with school, travel and instalments, names the month the balance breaks, and the smallest change that stops it.", ur: "آپ کی تنخواہ کو اسکول، سفر اور قسطوں کے ساتھ 12 مہینوں پر پھیلاتا ہے، اور بیلنس ٹوٹنے کا مہینہ اور اس کا حل بتاتا ہے۔" },
  },
  WEDDING_PLANNER: {
    title: { ar: "حساب تكاليف الزواج وعدد الضيوف | DASHIO", en: "Wedding budget, guest count and seating | DASHIO", ur: "شادی کا بجٹ، مہمان اور نشستیں | DASHIO" },
    description: { ar: "يحسب كم ضيفاً تتحمله ميزانيتك، ومتى تبدأ كل مهمة قبل الحفل، ويوزع الضيوف على الطاولات بحسب قواعدك.", en: "Works out how many guests your budget can take, when to start each task before the day, and seats the guests by your rules.", ur: "بتاتا ہے کہ آپ کا بجٹ کتنے مہمان سنبھال سکتا ہے، ہر کام کب شروع ہو، اور مہمانوں کو آپ کے اصولوں سے بٹھاتا ہے۔" },
  },
  TRAVEL_PLANNER: {
    title: { ar: "ترتيب برنامج رحلة بأقل تنقل بين الأماكن | DASHIO", en: "Trip itinerary in order, least travel | DASHIO", ur: "سفر کا پروگرام کم سے کم آمدورفت میں | DASHIO" },
    description: { ar: "يرتب أماكن رحلتك على الأيام بأقل تنقل، ويراعي ساعات عمل كل مكان ويوم إغلاقه، ويجمع التذاكر والمواصلات.", en: "Puts your places into days with the least travel, keeps each one inside its opening hours and closing day, and adds up tickets and rides.", ur: "آپ کی جگہوں کو کم سے کم سفر کے ساتھ دنوں میں ترتیب دیتا ہے، کھلنے کے اوقات کا خیال رکھتا ہے، اور ٹکٹوں کا خرچ جوڑتا ہے۔" },
  },
  EXAM_BUILDER: {
    title: { ar: "اختبار رياضيات سادس بنماذج ومفتاح إجابة | DASHIO", en: "Grade 6 maths exam versions with key | DASHIO", ur: "چھٹی جماعت ریاضی امتحان کے نسخے | DASHIO" },
    description: { ar: "ورقة Word لكل طالب بأرقام مختلفة ودرجات متساوية، ومفتاح محسوب، لدروس رياضيات الصف السادس في فصولها العشرة.", en: "A Word paper per pupil with different numbers and equal marks, and a worked-out key. Sixth-grade maths, all ten chapters.", ur: "ہر طالب علم کے لیے الگ Word پرچہ، نمبر برابر اور حل شدہ کلید۔ چھٹی جماعت کی ریاضی، تمام دس ابواب۔" },
  },
  TEACHER_KIT: {
    title: { ar: "تحليل درجات الطلاب وخطة علاجية للحصة | DASHIO", en: "Analyse pupils' marks and plan the lesson | DASHIO", ur: "طلبہ کے نمبروں کا تجزیہ اور کل کا سبق | DASHIO" },
    description: { ar: "يقرأ درجات الاختبار بحسب المهارة، ويقول ماذا تعيد شرحه ولمن، ويوزع دقائق الحصة، ويقسم الطلاب إلى مجموعات متوازنة.", en: "Reads test marks by skill, says what to teach again and to whom, splits the lesson's minutes, and makes balanced groups.", ur: "نمبروں کو مہارت کے حساب سے پڑھتا ہے، بتاتا ہے کیا اور کسے دوبارہ پڑھائیں، سبق کے منٹ بانٹتا ہے اور متوازن گروپ بناتا ہے۔" },
  },
  PROPERTY_SIMULATOR: {
    title: { ar: "حساب عائد شقة للإيجار مع القسط والمخاطر | DASHIO", en: "Rental flat return with loan and risks | DASHIO", ur: "کرائے کے فلیٹ کا منافع قسط اور خطرات سمیت | DASHIO" },
    description: { ar: "يحسب ما يبقى لك كل شهر بعد القسط والمصاريف، والعائد السنوي على ما دفعته، وماذا يحدث لو فرغ العقار أو نزل السعر.", en: "Works out what you keep each month after the loan and costs, the yearly return on your own money, and what happens if it stands empty or the price falls.", ur: "قسط اور خرچ کے بعد ہر مہینے کی بچت، آپ کی رقم پر سالانہ منافع، اور خالی رہنے یا قیمت گرنے کا اثر بتاتا ہے۔" },
  },
  FEASIBILITY_BUILDER: {
    title: { ar: "دراسة جدوى مشروع صغير ونقطة التعادل | DASHIO", en: "Small business feasibility and break-even | DASHIO", ur: "چھوٹے کاروبار کی فزیبلٹی اور برابری کا نقطہ | DASHIO" },
    description: { ar: "من أرقام مشروعك: كم رأس مال تحتاج، ومتى تتعادل، ومتى تسترد مالك، وأصعب شهر في 36 شهراً، وماذا لو نزل السعر أو المبيعات.", en: "From your figures: the capital you need, when you break even, when you get your money back, and the hardest month of the first 36.", ur: "آپ کے اعداد سے: کتنا سرمایہ چاہیے، برابری کب، رقم کب واپس، اور پہلے 36 مہینوں کا سب سے مشکل مہینہ۔" },
  },
  DECK_BUILDER: {
    title: { ar: "عرض PowerPoint لتقرير حالة المشروع من ملف Excel | DASHIO", en: "Project status PowerPoint from an Excel file | DASHIO", ur: "ایکسل فائل سے پروجیکٹ کی صورتِ حال کا PowerPoint | DASHIO" },
    description: { ar: "املأ قالب المتابعة الشهري فتنزّل عرضاً لإدارتك: الأرقام مفحوصة بين الأوراق، والقرار المطلوب والنقد والمخاطر والخطوات التالية. داخل متصفحك.", en: "Fill in the monthly tracking template and download a deck for management: figures checked across sheets, the decision asked for, cash, risks, next steps.", ur: "ماہانہ ٹریکنگ ٹیمپلیٹ بھریں اور اپنی انتظامیہ کے لیے پریزنٹیشن ڈاؤن لوڈ کریں: شیٹوں میں جانچے گئے اعداد، مطلوبہ فیصلہ، نقدی، خطرات اور اگلے اقدامات۔ آپ کے براؤزر میں۔" },
  },
  VIEWER_3D: {
    title: { ar: "عرض ثلاثي الأبعاد لفيلا داخل موقعك | DASHIO", en: "3D villa viewer inside your website | DASHIO", ur: "آپ کی سائٹ میں ولا کا تھری ڈی ماڈل | DASHIO" },
    description: { ar: "نموذج يدوّره المشتري على الجوال أو الكمبيوتر، ويفتح الأدوار ويقطعها، ويعرف مساحة كل غرفة من أبعاد النموذج نفسه.", en: "A model the buyer turns on a phone or computer, lifting and cutting the floors, with each room's area taken from the model's own dimensions.", ur: "ایک ماڈل جسے خریدار فون یا کمپیوٹر پر گھماتا ہے، منزلیں کھولتا ہے، اور ہر کمرے کا رقبہ ماڈل کی پیمائش سے دیکھتا ہے۔" },
  },
};

export type OfferState = "open" | "free_try" | "trial_only" | "sample_only" | "preview" | "soon" | "testing";

/** The honest state, added after the description (and to the title when it is not open), so a search result never promises what the page cannot do. */
export const OFFER_STATE: Readonly<Record<Exclude<OfferState, "open">, { title: SeoWords; line: SeoWords }>> = {
  // open to the buyer's own figures or files, free, and held from sale (SALE_HELD): the page says the same (SALE_HELD_LINE, TRYOUT_OPEN_LINE)
  free_try: {
    title: { ar: "تجربة مجانية", en: "free try", ur: "مفت ٹرائل" },
    line: { ar: "جرّبه الآن مجاناً. البيع لم يُفتح بعد.", en: "Try it now, free. Sale has not opened yet.", ur: "ابھی مفت آزمائیں۔ فروخت ابھی شروع نہیں ہوئی۔" },
  },
  trial_only: {
    title: { ar: "تجربة أسبوع على ملفك", en: "one-week trial on your file", ur: "اپنی فائل پر ایک ہفتے کا ٹرائل" },
    line: { ar: "جرّبه أسبوعاً على ملفك بلا بطاقة. الاشتراك لم يُفتح بعد.", en: "Try it on your own file for a week, with no card. Subscriptions are not open yet.", ur: "بغیر کارڈ اپنی فائل پر ایک ہفتہ آزمائیں۔ سبسکرپشن ابھی نہیں کھلی۔" },
  },
  sample_only: {
    title: { ar: "تجربة على مثال", en: "try a sample", ur: "نمونے پر ٹرائل" },
    line: { ar: "جرّبها الآن على مثال جاهز، والتجربة على ملفك قريباً.", en: "Try it now on a ready sample; the trial on your own file opens soon.", ur: "ابھی تیار نمونے پر آزمائیں؛ آپ کی اپنی فائل پر ٹرائل جلد کھلے گا۔" },
  },
  preview: {
    title: { ar: "معاينة", en: "preview", ur: "پیش نظارہ" },
    line: { ar: "معاينة: لم تُفتح للبيع بعد.", en: "Preview: not on sale yet.", ur: "پیش نظارہ: ابھی فروخت کے لیے نہیں۔" },
  },
  soon: {
    title: { ar: "قريباً", en: "coming soon", ur: "جلد آ رہا ہے" },
    line: { ar: "قريباً: لم تُفتح بعد.", en: "Coming soon: not open yet.", ur: "جلد آ رہا ہے: ابھی کھلا نہیں۔" },
  },
  testing: {
    title: { ar: "قيد الاختبار", en: "in testing", ur: "جانچ میں" },
    line: { ar: "قيد الاختبار: لم تُفتح للبيع بعد.", en: "In testing: not on sale yet.", ur: "جانچ میں: ابھی فروخت کے لیے نہیں۔" },
  },
};

const fill = (words: Words, fallback = ""): SeoWords => ({ ar: words.ar || fallback, en: words.en || fallback, ur: words.ur ?? words.en ?? fallback });
const sentence = (text: string) => (/[.!?؟۔]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/** A product page's title and description in the three languages, with its state. */
export function offerSeo(input: { id: string; name: Words; outcome: Words; state: OfferState }): SeoEntry {
  const own = STORE_SEO[input.id];
  const name = fill(input.name);
  const base: SeoEntry = own ?? {
    title: { ar: `${name.ar} | ${SITE_NAME}`, en: `${name.en} | ${SITE_NAME}`, ur: `${name.ur} | ${SITE_NAME}` },
    description: { ar: sentence(input.outcome.ar), en: sentence(input.outcome.en), ur: sentence(input.outcome.ur ?? input.outcome.en) },
  };
  if (input.state === "open") return base;
  const state = OFFER_STATE[input.state];
  const title = {} as SeoWords; const description = {} as SeoWords;
  for (const language of SEO_LANGUAGES) {
    // the state goes before «| DASHIO», so a cut title still shows it
    const [head, ...tail] = base.title[language].split(" | ");
    title[language] = `${head} (${state.title[language]})${tail.length ? ` | ${tail.join(" | ")}` : ""}`;
    description[language] = `${sentence(base.description[language])} ${state.line[language]}`;
  }
  return { title, description };
}

/** The address of a store page in one language: Arabic is the plain address, English and Urdu add ?lang= (client/src/contexts/LanguageContext.tsx). */
/** The day each page's words or pictures last really changed, for the sitemap's lastmod (coordinator, 2026-12-31). Write the day with the change itself; a page that is not here
 *  says no date, which is better than the day of a build that changed nothing on it. */
export const PAGE_CHANGED: Readonly<Record<string, string>> = Object.fromEntries(["/", "/services", "/services/cv", "/services/month-content", "/services/video-ad", "/services/shop-website", "/services/month-plan", "/services/marketing-employee", "/services/invitations", "/services/motion-video", "/services/made-for-you", "/services/menu", "/services/company-profile",
  "/services/product-pictures", "/services/ai-agent", "/services/presentations", "/services/ai-reading", "/free/vat-invoice-check", "/free/cv"].map(path => [path, ["/", "/services", "/services/cv", "/services/marketing-employee", "/services/invitations", "/free/vat-invoice-check", "/free/cv"].includes(path) ? "2027-01-01" : "2026-12-31"]));
export const pageUrl = (path: string, language: SeoLanguage) => `${SITE_ORIGIN}${path}${language === "ar" ? "" : `?lang=${language}`}`;
