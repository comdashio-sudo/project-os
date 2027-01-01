import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { laterPrice, storeMoney } from "@/components/store/money";
import { useServiceRows } from "@/components/store/ServicesSection";
import { launchOf } from "@shared/launchOffers";
import { flatById, SAMPLE_PATHS } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// A one-page website for one business (coordinator, 2026-12-31: 399 with VAT for the first 10 paid orders, then 599; scope and limits in services-ai/one-page-sites/SERVICE.md). Both samples are whole
// pages of businesses that do not exist: the visitor orders or books in them, and the message that would open WhatsApp is only shown. Quality passed both. The two samples are what a buyer
// sees before paying: nothing is made for free without an order (owner, 2027-01-02).
const FROM = "/store/samples/site", SAMPLES = ["restaurant", "clinic"] as const;
type Sample = (typeof SAMPLES)[number];
type Words = FlatPageWords & { launchPrice: (now: string, after: string, first: number) => string; sample: string; made: string; open: Record<Sample, string>; about: Record<Sample, string>; bigger: string };

export default function ServiceSite() {
  const { language } = useLanguage();
  const words = pickLanguage(language, {
    ar: { title: "موقع لمحلك: أسعارك ودوامك وطلب جاهز", launchPrice: (now, after, first) => `سعر ${now}: لأول ${first} طلبات مدفوعة. وبعدها ${after}.`, name: "صفحة واحدة بالعربية والإنجليزية، للجوال أولاً", lead: "لمطعم أو مقهى أو عيادة أو صالون أو ورشة. يفتح زبونك رابطاً واحداً، فيرى ما عندك وبكم ومتى تفتح وأين، ثم يطلب أو يحجز، ويصلك طلبه رسالة جاهزة.", see: "جرّب النموذجين", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. المطعم والعيادة وأسعارهما في هذه الصفحة مختلقان.",
      honest: ["حتى 40 صنفاً و8 صور من صورك. وما زاد نكتب لك سعره قبل أن نبدأ.", "لا نسلّم الموقع قبل الدفع.", "ينشر الموقع على حساب استضافة تفتحه أنت باسمك وتوافق على شروطه، فيبقى لك. والخطة المجانية تكفي موقعاً من صفحة واحدة.", "اسم نطاق خاص بمحلك اختياري، وتشتريه أنت.", "الطلب والحجز يصلانك رسالة، ولا يحفظهما الموقع في قائمة. ولا دفع إلكتروني فيه.", "للعيادة: لا نكتب وعداً بنتيجة ولا «قبل وبعد»، ولا ننشر جملة طبية قبل أن تعتمدها.", "جرّبنا الطلب والحجز في النموذجين على مقاس شاشة الجوال، ولم نجرّبهما بعد على جوال في اليد.", "صور النموذجين من موقع Unsplash المجاني. وموقعك بصورك أنت. ونستخدم أدوات ذكاء اصطناعي في العمل.", "لا نعد بعدد زوار ولا بمبيعات."],
      sample: "موقعان كاملان، جرّبهما بنفسك", made: "نموذجان من صنعنا لمطعم وعيادة مختلقين، وليسا عملاء. اطلب أو احجز فيهما: ترى الرسالة التي تصل صاحب المحل، ولا تصل إلى أحد.", open: { restaurant: "افتح موقع المطعم", clinic: "افتح موقع العيادة" }, about: { restaurant: "مطعم مشاوي: تضغط + على ما تريد، ويتجمع الطلب ومجموعه في رسالة واحدة.", clinic: "عيادة أسنان: الخدمات بأسعارها، ثم حجز بالخدمة واليوم والوقت." }, bigger: "تحتاج حجزاً لا يتداخل فيه موعدان، ويُحفظ عندك؟ هذه خدمة أكبر، بسعر" },
    en: { title: "A website for your business: prices, hours, orders", launchPrice: (now, after, first) => `The price of ${now}: for the first ${first} paid orders. After them, ${after}.`, name: "One page in Arabic and English, designed for phones first", lead: "For a restaurant, café, clinic, salon or workshop. Your customer opens one link, sees what you have, for how much, when you open and where, then orders or books, and it reaches you as a ready message.", see: "Try both samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The restaurant, the clinic and their prices on this page are made up.",
      honest: ["Up to 40 items and 8 of your own photos. For anything more we write you a price before we start.", "We do not hand the website over before payment.", "The website is published on a hosting account that you open in your own name and whose terms you accept, so it stays yours. The free plan is enough for a one-page site.", "A domain name of your own is optional, and you buy it.", "Orders and bookings reach you as a message; the website keeps no list of them. It takes no online payment.", "For a clinic: we write no promised result and no before and after, and publish no medical sentence before you approve it.", "We tried ordering and booking in both samples at a phone's screen size, not yet on a phone in the hand.", "The samples' photos are from the free site Unsplash; your website uses your own. We use AI tools in the work.", "We promise no number of visitors and no sales."],
      sample: "Two whole websites, try them yourself", made: "Our own samples for a made-up restaurant and a made-up clinic, not customers. Order or book in them: you see the message the owner would get, and it reaches nobody.", open: { restaurant: "Open the restaurant's site", clinic: "Open the clinic's site" }, about: { restaurant: "A grill restaurant: press + on what you want, and the order and its total come together in one message.", clinic: "A dental clinic: services with prices, then a booking by service, day and time." }, bigger: "Need bookings that never overlap and are kept for you? That is a larger service, for" },
    ur: { title: "آپ کے کاروبار کی ویب سائٹ: قیمتیں، اوقات، آرڈر", launchPrice: (now, after, first) => `${now} کی قیمت: پہلے ${first} ادا شدہ آرڈرز کے لیے۔ ان کے بعد ${after}۔`, name: "عربی اور انگریزی میں ایک صفحہ، پہلے موبائل کے لیے", lead: "ریسٹورنٹ، کیفے، کلینک، سیلون یا ورکشاپ کے لیے۔ گاہک ایک لنک کھولتا ہے، دیکھتا ہے کہ کیا ہے، کتنے میں، کب اور کہاں، پھر آرڈر یا بکنگ کرتا ہے، جو تیار پیغام بن کر آپ تک پہنچتی ہے۔", see: "دونوں نمونے آزمائیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کا ریسٹورنٹ، کلینک اور قیمتیں فرضی ہیں۔",
      honest: ["40 آئٹمز اور آپ کی 8 تصاویر تک۔ اس سے زیادہ کی قیمت ہم شروع کرنے سے پہلے لکھ کر دیتے ہیں۔", "ادائیگی سے پہلے ہم ویب سائٹ حوالے نہیں کرتے۔", "ویب سائٹ اس ہوسٹنگ اکاؤنٹ پر شائع ہوتی ہے جو آپ اپنے نام سے کھولتے اور جس کی شرائط قبول کرتے ہیں، تاکہ یہ آپ کی رہے۔ ایک صفحے کے لیے مفت پلان کافی ہے۔", "اپنا ڈومین نام اختیاری ہے، اور آپ خود خریدتے ہیں۔", "آرڈر اور بکنگ پیغام کی شکل میں پہنچتے ہیں؛ ویب سائٹ ان کی فہرست نہیں رکھتی۔ آن لائن ادائیگی نہیں ہے۔", "کلینک کے لیے: ہم نتیجے کا وعدہ یا «پہلے اور بعد» نہیں لکھتے، اور آپ کی منظوری سے پہلے کوئی طبی جملہ شائع نہیں کرتے۔", "ہم نے دونوں نمونوں میں آرڈر اور بکنگ موبائل اسکرین کے سائز پر آزمائی، ابھی ہاتھ کے موبائل پر نہیں۔", "نمونوں کی تصاویر مفت سائٹ Unsplash سے ہیں؛ آپ کی ویب سائٹ آپ کی تصاویر سے بنتی ہے۔ کام میں ہم AI ٹولز استعمال کرتے ہیں۔", "ہم وزیٹرز کی تعداد یا فروخت کا وعدہ نہیں کرتے۔"],
      sample: "دو مکمل ویب سائٹس، خود آزمائیں", made: "یہ فرضی ریسٹورنٹ اور فرضی کلینک کے ہمارے نمونے ہیں، گاہک نہیں۔ ان میں آرڈر یا بکنگ کریں: مالک کو ملنے والا پیغام دیکھیں، یہ کسی تک نہیں پہنچتا۔", open: { restaurant: "ریسٹورنٹ کی سائٹ کھولیں", clinic: "کلینک کی سائٹ کھولیں" }, about: { restaurant: "گرل ریسٹورنٹ: جو چاہیے اس پر + دبائیں، آرڈر اور کل رقم ایک پیغام میں آ جاتی ہے۔", clinic: "دانتوں کا کلینک: قیمتوں کے ساتھ خدمات، پھر سروس، دن اور وقت سے بکنگ۔" }, bigger: "ایسی بکنگ چاہیے جو آپس میں نہ ٹکرائے اور محفوظ رہے؟ یہ بڑی سروس ہے، قیمت" },
  }) as Words;
  const site = flatById("SHOP_SITE_ONE")!, launch = launchOf(site.id, useServiceRows());
  const honest = [...(launch ? [words.launchPrice(laterPrice(launch.launchHalalas, language), laterPrice(site.totalHalalas, language), launch.first)] : []), ...words.honest];
  const t: Words = { ...words, honest };
  const shown = language === "en" ? "en" : "ar", app = flatById("BOOKING_APP");
  const peek = SAMPLES.map(id => ({ src: `${FROM}/${id}-${shown}.webp`, width: 540, height: 960 }));
  return (
    <FlatPage of="SHOP_SITE" words={t} picture={peek[0]} peek={peek} aside={app && SAMPLE_PATHS.AI_APPS ? <Link href={SAMPLE_PATHS.AI_APPS} data-cta="booking-app">{t.bigger} {storeMoney(app.totalHalalas, language)}</Link> : undefined}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-shots" data-sample="shop-website">
        <div className="fl-shots-done fl-screens" data-two="">{SAMPLES.map((id, index) => <figure key={id}><a href={`${FROM}/${id}/index.html`} target="_blank" rel="noopener" tabIndex={-1} aria-hidden="true"><img src={peek[index].src} alt="" width={540} height={960} loading="lazy" decoding="async" /></a><figcaption>{t.about[id]}<br /><a href={`${FROM}/${id}/index.html`} target="_blank" rel="noopener" className="sl-btn sl-btn-main" data-cta={`open-${id}`}>{t.open[id]}</a></figcaption></figure>)}</div>
      </div>
    </FlatPage>
  );
}
