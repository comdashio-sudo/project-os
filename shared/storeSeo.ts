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
export const STORE_PAGE_SEO: Readonly<Record<"/" | "/policies", SeoEntry>> = {
  "/": {
    title: {
      ar: "متجر DASHIO | أدوات عربية لاستخراج البيانات إلى Excel وحساب الربح",
      en: "DASHIO store | Arabic tools for data to Excel and true profit",
      ur: "DASHIO اسٹور | ڈیٹا کو Excel میں لانے اور اصل منافع کے ٹولز",
    },
    description: {
      ar: "متجر أدوات عربية للأعمال: فواتير وتقارير إلى جدول مراجَع، وداشبورد مبيعات من ملفك، وربح كل طلب بعد العمولات والضريبة. جرّب كل أداة على مثال قبل أن تقرر.",
      en: "Arabic business tools: invoices and reports into a checked table, a sales dashboard from your file, and each order's profit after fees and VAT. Try each on a sample.",
      ur: "کاروبار کے لیے عربی ٹولز: انوائسز اور رپورٹس جانچی گئی جدول میں، آپ کی فائل سے سیلز ڈیش بورڈ، اور فیس اور VAT کے بعد ہر آرڈر کا منافع۔ پہلے نمونے پر آزمائیں۔",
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
};

export type OfferState = "open" | "sample_only" | "preview" | "soon" | "testing";

/** The honest state, added after the description (and to the title when it is not open), so a search result never promises what the page cannot do. */
export const OFFER_STATE: Readonly<Record<Exclude<OfferState, "open">, { title: SeoWords; line: SeoWords }>> = {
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
export const pageUrl = (path: string, language: SeoLanguage) => `${SITE_ORIGIN}${path}${language === "ar" ? "" : `?lang=${language}`}`;
