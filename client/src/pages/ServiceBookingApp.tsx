import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { storeMoney } from "@/components/store/money";
import { useServiceRows } from "@/components/store/ServicesSection";
import { totalNow } from "@shared/launchOffers";
import { flatById, SAMPLE_PATHS } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// A booking app or a small website for one business (owner, 2026-12-27: 2,563.35 with VAT, 10 working days, no urgent order). The visitor books in the sample itself: made-up padel courts,
// in Arabic and English, kept on their own device (services-ai/app-sample/order-example-padel). It passed an independent check; the sample keeps its bookings on one device, while a
// buyer's copy keeps them on a server under the buyer's own account, and the page says which is which.
export const BOOKING_SAMPLE = "/store/samples/booking-app/index.html";

export default function ServiceBookingApp() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "يحجز زبونك بنفسه، ولا يتداخل موعدان", name: "تطبيق حجز أو موقع صغير، حتى 3 شاشات", lead: "رابط يفتح على الجوال والكمبيوتر: يختار الزبون الوقت المتاح ويحجز، وترى أنت يومك في شاشة واحدة. وبالسعر نفسه موقع حتى 3 شاشات يستقبل الطلبات.", see: "شاهد الشاشات", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الملاعب وأسعارها وزبائنها في هذه الصفحة مختلقون.",
      honest: ["ثلاث شاشات على الأكثر، وقاعدة عمل رئيسية واحدة، بالعربية أو الإنجليزية أو كلتيهما. وما زاد نكتب لك سعره قبل أن نبدأ.", "ننشره على حساب استضافة باسمك أنت، فيبقى لك. ورسوم الاستضافة والنطاق عليك، ونكتبها لك قبل أن تدفع.", "جرّبنا منع التداخل في 400 تجربة على النموذج، ولم يتداخل موعدان في الملعب نفسه.", "النموذج هنا يحفظ الحجز على جهازك فقط. أما نسختك فتحفظ على خادم ليراها كل من تأذن له، ونجرّبها من جهازين معاً قبل التسليم.", "جرّبناه على مقاس شاشة الجوال وعلى الكمبيوتر، ولم نجرّبه بعد على جوال في اليد.", "لا دفع إلكتروني فيه: يدفع الزبون عندك.", "لا نستلم مشروعاً فيه بيانات صحية أو أرقام هويات.", "النموذج لملاعب مختلقة. ونستخدم أدوات ذكاء اصطناعي في العمل."],
      sample: "احجز في النموذج بنفسك", made: "نموذج كامل لملاعب بادل مختلقة. احجز وقتاً، ثم افتح شاشة الملاعب لترى ما يراه صاحب المحل. لا يصل الحجز إلى أحد.", open: "افتح النموذج واحجز", pictures: { customer: "ما يراه الزبون: المدة وسعرها، ثم الأوقات المتاحة فقط.", owner: "ما يراه صاحب المحل: حجوزات اليوم والمتوقع منها، ومن وصل ومن لم يحضر." }, one: "يكفيك موقع من صفحة واحدة بأسعارك ودوامك وزر طلب؟ بسعر", also: "وبالطريقة نفسها: صالون، أو مغسلة سيارات، أو ورشة، أو استراحة. اكتب لنا ما الذي يُحجز عندك." },
    en: { title: "Your customers book for themselves, and no two bookings overlap", name: "A booking app or small website, up to 3 screens", lead: "A link that opens on phone and computer: the customer picks a free time and books, and you see your day on one screen. For the same price, a website of up to 3 screens that takes requests.", see: "See the screens", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The courts, their prices and their customers on this page are made up.",
      honest: ["Three screens at most and one main rule, in Arabic, English or both. For anything more we write you a price before we start.", "We publish it on a hosting account in your own name, so it stays yours. Hosting and domain fees are yours, and we write them to you before you pay.", "We tried the no-overlap rule in 400 trials on the sample, and no two bookings overlapped on the same court.", "The sample here keeps a booking on your device only. Your own copy keeps them on a server, for everyone you allow to see them, and we try it from two devices at once before we deliver.", "We tried it at a phone's screen size and on a computer, not yet on a phone in the hand.", "It takes no online payment: your customer pays at your place.", "We take no project that holds health data or ID numbers.", "The sample is for made-up courts. We use AI tools in the work."],
      sample: "Book in the sample yourself", made: "A complete sample for made-up padel courts. Book a time, then open the court screen to see what the owner sees. Your booking reaches nobody.", open: "Open the sample and book", pictures: { customer: "What the customer sees: the playing time and its price, then only the free times.", owner: "What the owner sees: the day's bookings and what they should bring in, who arrived and who did not." }, one: "Is one page with your prices, hours and an order button enough? For", also: "The same way: a salon, a car wash, a workshop or a rest house. Tell us what your customers book." },
    ur: { title: "گاہک خود بکنگ کرے، اور دو بکنگ آپس میں نہ ٹکرائیں", name: "بکنگ ایپ یا چھوٹی ویب سائٹ، 3 اسکرینوں تک", lead: "ایسا لنک جو موبائل اور کمپیوٹر پر کھلے: گاہک خالی وقت چن کر بکنگ کرے، اور آپ اپنا دن ایک اسکرین پر دیکھیں۔ اسی قیمت میں 3 اسکرینوں تک کی ویب سائٹ جو درخواستیں لے۔", see: "اسکرینیں دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے کورٹ، قیمتیں اور گاہک فرضی ہیں۔",
      honest: ["زیادہ سے زیادہ تین اسکرینیں اور ایک بنیادی اصول، عربی، انگریزی یا دونوں میں۔ اس سے زیادہ کی قیمت ہم شروع کرنے سے پہلے لکھ کر دیتے ہیں۔", "ہم اسے آپ کے اپنے نام کے ہوسٹنگ اکاؤنٹ پر شائع کرتے ہیں، تاکہ یہ آپ کی رہے۔ ہوسٹنگ اور ڈومین کی فیس آپ کی ہے، اور ادائیگی سے پہلے لکھ کر بتاتے ہیں۔", "ہم نے نمونے پر 400 آزمائشیں کیں، اور ایک ہی کورٹ پر دو بکنگ نہیں ٹکرائیں۔", "یہاں کا نمونہ بکنگ صرف آپ کے آلے پر رکھتا ہے۔ آپ کی کاپی سرور پر رکھتی ہے تاکہ جسے آپ اجازت دیں وہ دیکھ سکے، اور حوالگی سے پہلے ہم اسے ایک ساتھ دو آلات سے آزماتے ہیں۔", "ہم نے اسے موبائل اسکرین کے سائز اور کمپیوٹر پر آزمایا، ابھی ہاتھ کے موبائل پر نہیں۔", "اس میں آن لائن ادائیگی نہیں: گاہک آپ کے ہاں ادا کرتا ہے۔", "ہم صحت کے ڈیٹا یا شناختی نمبروں والا پروجیکٹ نہیں لیتے۔", "نمونہ فرضی کورٹس کا ہے۔ کام میں ہم AI ٹولز استعمال کرتے ہیں۔"],
      sample: "نمونے میں خود بکنگ کریں", made: "فرضی پیڈل کورٹس کا مکمل نمونہ، عربی اور انگریزی میں۔ وقت بک کریں، پھر کورٹ کی اسکرین کھولیں اور دیکھیں مالک کیا دیکھتا ہے۔ بکنگ کسی تک نہیں پہنچتی۔", open: "نمونہ کھولیں اور بکنگ کریں", pictures: { customer: "گاہک کیا دیکھتا ہے: کھیل کا وقت اور قیمت، پھر صرف خالی اوقات۔", owner: "مالک کیا دیکھتا ہے: دن کی بکنگ اور متوقع آمدنی، کون آیا اور کون نہیں۔" }, one: "کیا قیمتوں، اوقات اور آرڈر بٹن والا ایک صفحہ کافی ہے؟ قیمت", also: "اسی طرح: سیلون، کار واش، ورکشاپ یا ریسٹ ہاؤس۔ بتائیں آپ کے ہاں کیا بک ہوتا ہے۔" },
  }) as FlatPageWords & { sample: string; made: string; open: string; pictures: Record<"customer" | "owner", string>; also: string; one: string }, small = flatById("SHOP_SITE_ONE"), rows = useServiceRows();
  const from = "/store/samples/booking-app", shown = language === "en" ? "en" : "ar";
  const sizes = { customer: shown === "en" ? 1090 : 982, owner: 982 } as const;
  return (
    <FlatPage of="AI_APPS" words={t} picture={{ src: `${from}/customer-${shown}.webp`, width: 540, height: sizes.customer }} others={small && SAMPLE_PATHS.SHOP_SITE ? <Link href={SAMPLE_PATHS.SHOP_SITE} data-cta="one-page-site">{t.one} {storeMoney(totalNow(small, rows), language)}</Link> : undefined}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-shots" data-sample="booking-app">
        <div className="sl-ctas"><a href={BOOKING_SAMPLE} target="_blank" rel="noopener" className="sl-btn sl-btn-main" data-cta="try-sample">{t.open}</a></div>
        <div className="fl-shots-done fl-screens" data-two="">{(["customer", "owner"] as const).map(id => <figure key={id}><img src={`${from}/${id}-${shown}.webp`} alt={t.pictures[id]} width={540} height={sizes[id]} loading="lazy" decoding="async" /><figcaption>{t.pictures[id]}</figcaption></figure>)}</div>
        <p>{t.also}</p>
      </div>
    </FlatPage>
  );
}
