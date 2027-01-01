import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { storeMoney } from "@/components/store/money";
import { useServiceRows } from "@/components/store/ServicesSection";
import { totalNow } from "@shared/launchOffers";
import { flatById, SAMPLE_PATHS } from "@shared/storeServices";
import React, { useState } from "react";
import { Link } from "wouter";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// The motion video on a page of its own (coordinator, 2026-12-31): the price row is the one that «a video of up to a minute» already had, so a buyer sees one offer. Both samples
// are drawn and moved in code (services-ai/motion-videos/2026-12-31; quality passed these two only, 2026-12-31). Both businesses are made up. A video loads only when it is played. The music is under CC BY 4.0, which asks for its credit line beside it.
const FILMS = { shop: { film: "/store/samples/motion/shop", music: "Start Menu Screen" }, estate: { film: "/store/samples/motion/estate", music: "Cat's-Eye Waltz" } } as const;
type Film = keyof typeof FILMS;
const IDS: readonly Film[] = ["shop", "estate"];
// the first screen of a phone: the samples, then the price and the order button
const PEEK = IDS.map(id => ({ src: `${FILMS[id].film}.webp`, width: 540, height: 960, film: true }));

export default function ServiceMotion() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "فيديو موشن يشرح خدمتك في دقيقة", name: "رسوم وكلام يتحركان بألوانك، بموسيقى وبلا تعليق صوتي", lead: "اكتب لنا ماذا يقول الفيديو ولمن، ونرسمه ونحرّكه لك: كيف يطلب زبونك، أو كيف يحجز، أو ماذا تقدّم. ونعرض فيه طريقة طلبك أو حجزك أنت، مهما كانت. لا تحتاج صوراً ولا تصويراً.", see: "شاهد النماذج", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. المحلات والأسماء والأسعار في نماذج هذه الصفحة مختلقة.",
      honest: ["بموسيقى، بلا تعليق صوتي. وإن أرسلت تسجيلاً بصوتك وضعناه في الفيديو.", "الأسماء والأسعار والتواريخ كما ترسلها. وحين لا يتفق رقمان نسألك.", "الرسوم ثنائية الأبعاد. لا نصنع رسوماً ثلاثية الأبعاد بهذا السعر.", "لا نغيّر وجه شخص حقيقي ولا صوته، ولا نضعه في مكان لم يكن فيه.", "إن ظهر وجه طفل نحتاج موافقة مكتوبة من ولي أمره. وبدونها نصنع فيديو المدرسة بلا وجوه.", "لا نستعمل أغنية معروفة أو شعاراً أو شخصية كرتون ليست لك.", "الكلام في الفيديو بالعربية.", "نستخدم أدوات ذكاء اصطناعي في العمل. ولا نعد بمشاهدات ولا مبيعات."],
      sample: "نموذجان، شغّل أيهما شئت", made: "نماذج من صنعنا، وليست شغل عملاء. المحلات وأسعارها مختلقة.", pick: "النموذج", films: { shop: "متجر عطور منزلية", estate: "مكتب عقار" }, about: { shop: "24 ثانية: كيف يختار الزبون ريحته ويضيفها للسلة ويكمل طلبه. كله مرسوم.", estate: "24 ثانية: خريطة تمشي من حي إلى حي، ثم حجز المعاينة. كله مرسوم." }, video: "فيديو", credit: "الموسيقى مقصوصة من", ad: "تريد إعلاناً قصيراً من صور منتجك؟ من 13 إلى 15 ثانية، بسعر", photos: "هذا الفيديو رسوم نرسمها لك، بلا صور. عندك صور وتريدها هي في الفيديو؟ اطلب الفيديو من صورك، بالسعر نفسه" },
    en: { title: "A motion video that explains your service in a minute", name: "Drawings and words that move, in your colours, with music and no voice-over", lead: "Tell us what the video says and to whom, and we draw it and set it moving: how a customer orders or books, or what you offer. It shows your own way of ordering or booking, whatever it is. You need no photos and no filming.", see: "See the samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The shops, names and prices in this page's samples are made up.",
      honest: ["Music, no voice-over. If you send a recording of your own voice, we put it in the video.", "Names, prices and dates as you send them. Where two figures disagree we ask you.", "The drawings are two-dimensional. This price does not cover 3D animation.", "We do not change a real person's face or voice, or put them somewhere they were not.", "If a child's face appears we need a guardian's written consent. Without it we make the school video with no faces.", "We use no well-known song, logo or cartoon character that is not yours.", "The words in the video are in Arabic.", "We use AI tools in the work. We promise no views and no sales."],
      sample: "Two samples: play either one", made: "Our own samples, not customers' work. The shops and their prices are made up, and the words are in Arabic.", pick: "The sample", films: { shop: "A home-scents store", estate: "A property office" }, about: { shop: "24 seconds: how a customer picks a scent, adds it to the cart and completes the order. All drawn.", estate: "24 seconds: a map that moves from district to district, then booking a viewing. All drawn." }, video: "Video", credit: "Music, shortened, from", ad: "Want a short advert from your product's photos? 13 to 15 seconds, for", photos: "This video is drawn for you, with no photos. Have photos you want in it? Order the video made from your photos, at the same price" },
    ur: { title: "ایک منٹ میں آپ کی سروس سمجھانے والی موشن ویڈیو", name: "آپ کے رنگوں میں حرکت کرتی ڈرائنگ اور الفاظ، موسیقی کے ساتھ، بغیر آواز کے تبصرے کے", lead: "بتائیں ویڈیو کیا کہے اور کس سے، ہم اسے بناتے اور حرکت دیتے ہیں: گاہک کیسے آرڈر کرے، کیسے بکنگ کرے، یا آپ کیا پیش کرتے ہیں۔ ویڈیو میں آرڈر یا بکنگ کا آپ کا اپنا طریقہ دکھاتے ہیں، جو بھی ہو۔ نہ تصاویر چاہئیں نہ فلم بندی۔", see: "نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے نمونوں کی دکانیں، نام اور قیمتیں فرضی ہیں۔",
      honest: ["موسیقی کے ساتھ، بغیر آواز کے تبصرے کے۔ اپنی آواز کی ریکارڈنگ بھیجیں تو ہم اسے ویڈیو میں لگا دیتے ہیں۔", "نام، قیمتیں اور تاریخیں جیسی آپ بھیجیں۔ دو اعداد نہ ملیں تو ہم پوچھتے ہیں۔", "ڈرائنگ دو جہتی ہے۔ اس قیمت میں 3D اینیمیشن شامل نہیں۔", "ہم کسی حقیقی شخص کا چہرہ یا آواز نہیں بدلتے، نہ اسے ایسی جگہ دکھاتے ہیں جہاں وہ نہیں تھا۔", "کسی بچے کا چہرہ ہو تو سرپرست کی تحریری اجازت چاہیے۔ اس کے بغیر اسکول کی ویڈیو بغیر چہروں کے بنتی ہے۔", "کوئی مشہور گانا، لوگو یا کارٹون کردار جو آپ کا نہ ہو استعمال نہیں کرتے۔", "ویڈیو کے الفاظ عربی میں ہوتے ہیں۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔ ہم ویوز یا فروخت کا وعدہ نہیں کرتے۔"],
      sample: "دو نمونے، کوئی بھی چلائیں", made: "یہ نمونے ہم نے بنائے، کسی گاہک کا کام نہیں۔ دکانیں اور قیمتیں فرضی ہیں، اور الفاظ عربی میں ہیں۔", pick: "نمونہ", films: { shop: "گھریلو خوشبوؤں کا اسٹور", estate: "پراپرٹی کا دفتر" }, about: { shop: "24 سیکنڈ: گاہک خوشبو کیسے چنے، ٹوکری میں ڈالے اور آرڈر مکمل کرے۔ سب ڈرائنگ ہے۔", estate: "24 سیکنڈ: ایک محلے سے دوسرے تک چلتا نقشہ، پھر دیکھنے کی بکنگ۔ سب ڈرائنگ ہے۔" }, video: "ویڈیو", credit: "موسیقی، مختصر کی گئی،", ad: "پروڈکٹ کی تصاویر سے مختصر اشتہار چاہیے؟ 13 سے 15 سیکنڈ، قیمت", photos: "یہ ویڈیو آپ کے لیے بنائی گئی ڈرائنگ ہے، تصاویر کے بغیر۔ اپنی تصاویر ویڈیو میں چاہییں؟ اپنی تصاویر سے بنی ویڈیو منگوائیں، اسی قیمت پر" },
  }) as FlatPageWords & { sample: string; made: string; pick: string; films: Record<Film, string>; about: Record<Film, string>; video: string; credit: string; ad: string; photos: string };
  const [at, setAt] = useState<Film>("shop"), rows = useServiceRows(), ad = flatById("VIDEO_AD_ONE");
  const { film, music } = FILMS[at];
  return (
    <FlatPage of="MOTION_VIDEO" words={t} picture={{ src: "/store/samples/motion/shop.webp", width: 540, height: 960 }} peek={PEEK} others={ad && SAMPLE_PATHS.AI_ADS ? <Link href={SAMPLE_PATHS.AI_ADS} data-cta="short-ad">{t.ad} {storeMoney(totalNow(ad, rows), language)}</Link> : undefined} aside={<Link href="/services/made-for-you" data-cta="from-photos">{t.photos}</Link>}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-ad-done fl-film" data-sample="motion" data-film={at}>
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{IDS.map(id => <button key={id} type="button" aria-pressed={id === at} onClick={() => setAt(id)}>{t.films[id]}</button>)}</div>
        <video key={at} controls playsInline preload="none" poster={`${film}.webp`} src={`${film}.mp4`} width={540} height={960} aria-label={`${t.video}: ${t.films[at]}`} />
        <p data-example="">{t.about[at]}</p>
        <p className="fl-ad-credit" data-credit="">{t.credit} <bdi dir="ltr">"{music}", 0xabad1dea (Melissa Elliott), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, <a href="https://github.com/0xabad1dea/glorytales" target="_blank" rel="noopener noreferrer">github.com/0xabad1dea/glorytales</a></bdi></p>
      </div>
    </FlatPage>
  );
}
