import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// The short video ad on a page of its own (owner, 2026-12-26: 99 for one and 249 for three, with the VAT in them), closed until shared/flatOpen.ts opens it. Three
// samples for made-up sellers (services-ai/ad-service/small-seller), each beside the photo and the message it was made from. A video loads only when it is played.
// The music is under CC BY 4.0, which asks for its credit line beside it.
const ADS = { maamoul: { width: 512, height: 640, music: "Cat's-Eye Waltz" }, cafe: { width: 427, height: 640, music: "Cat's-Eye Waltz" }, course: { width: 640, height: 427, music: "Tutorial" } } as const;
type Ad = keyof typeof ADS;
const IDS: readonly Ad[] = ["maamoul", "cafe", "course"];

export default function ServiceVideoAd() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "صور منتجك بجوالك تصير فيديو إعلانياً جاهزاً للنشر", name: "فيديو إعلاني من 13 إلى 15 ثانية، بثلاث نسخ", lead: "ترسل صور منتجك وسعره وطريقة طلبه، وتستلم الفيديو بمقاسات TikTok وInstagram وواتساب، ومعه نص المنشور جاهزاً للنسخ.", see: "شاهد العينات", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. المتاجر والأسعار والعروض في عينات هذه الصفحة مختلقة.",
      honestTitle: "ما نلتزم به، وما لا نعد به", honest: ["كل سعر وتاريخ ومعلومة في الفيديو من رسالتك. وإن تعارض رقمان نسألك قبل أن نبدأ.", "المنتج في الفيديو من صورك أنت، لا من صور منتج غيره.", "لا نكتب «الأفضل» أو «مضمون»، ولا ادعاءً صحياً، ولا سعراً قديماً لم تبع به.", "إن ظهر في صورك وجه شخص أو شعار علامة معروفة، نسألك قبل أن نستعمله.", "الموسيقى مرخّصة بشرط ذكر صاحبها، فنضع سطرها في نص المنشور، أو صغيراً في آخر لقطة إن أردت.", "لا نعد بمشاهدات ولا بمبيعات.", "نستخدم أدوات ذكاء اصطناعي في العمل. والعينات هنا لبائعين مختلقين، ولم ننفذ بعد طلباً لمشترٍ حقيقي."],
      sample: "ما أرسله البائع، وما استلمه", made: "ثلاث عينات لبائعين مختلقين. الصور من Pexels برخصتها المجانية. اضغط التشغيل لترى الفيديو كاملاً.", ads: { maamoul: "معمول بيتي", cafe: "عرض مقهى", course: "دورة قدرات" }, pick: "اختر العينة", sent: "ما أرسله البائع", done: "الفيديو الذي استلمه", photo: "صورة أرسلها البائع", video: "فيديو إعلاني", credit: "الموسيقى:", cut: "مختصرة",
      message: { maamoul: "اسمنا زلفون. معمول بيتي بالتمر أسويه في مطبخي. العلبة 24 حبة بـ65 ريال، والتوصيل داخل الرياض 20 ريال. الطلب قبل بيوم على الخاص. أبغى فيديو أنشره.", cafe: "مقهى بُن وثلث. كابتشينو مع قطعة تشيز كيك بـ29 ريال بدل 38، كل يوم من 4 إلى 8 مساءً. العرض لين الخميس 14 يناير. في المقهى أو استلام من السيارة، حي الياسمين، الرياض. أبغى فيديو أنشره.", course: "اسمنا زايد واحد. دورة قدرات كمي لطلاب الثانوي: 8 حصص مباشرة عن بعد، كل أحد وثلاثاء 8 مساءً، تبدأ الأحد 10 يناير. 290 ريال للدورة كاملة، و20 مقعد. التسجيل على الخاص." },
      size: "هذه نسخة TikTok وReels وShorts، مصغّرة لهذه الصفحة. النسخة التي تستلمها بمقاس 1080×1920." },
    en: { title: "Your phone photos become a video ad, ready to post", name: "Video ad of 13 to 15 seconds, in three versions", lead: "Send your product's photos, its price and how to order. You receive the video sized for TikTok, Instagram and WhatsApp, with a caption ready to copy.", see: "See the samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The stores, prices and offers in this page's samples are made up.",
      honestTitle: "What we hold to, and what we do not promise", honest: ["Every price, date and detail in the video comes from your message. If two figures disagree, we ask you before we start.", "The product in the video comes from your own photos, not from photos of someone else's product.", "We do not write \"the best\" or \"guaranteed\", a health claim, or an old price you never sold at.", "If your photos show a person's face or a known brand's logo, we ask you before we use it.", "The music is licensed on condition that its author is named, so its line goes in the caption, or small in the last shot if you prefer.", "The words in the video and the caption are in Arabic. An English video is not open to order yet.", "We promise no views and no sales.", "We use AI tools in the work. The samples here are for made-up sellers, and we have not yet made one for a real buyer."],
      sample: "What the seller sent, and what they received", made: "Three samples for made-up sellers. The photos are from Pexels, under its free licence. The words in the videos are in Arabic. Press play to see the whole video.", ads: { maamoul: "Homemade cookies", cafe: "A café offer", course: "A maths course" }, pick: "Choose the sample", sent: "What the seller sent", done: "The video they received", photo: "The photo the seller sent", video: "The video ad", credit: "Music:", cut: "shortened",
      message: { maamoul: "We are Zalfoun. Homemade date cookies from my kitchen. A box of 24 for 65 riyals, delivery inside Riyadh 20 riyals. Order a day ahead by direct message. I want a video to post.", cafe: "Bun w Thulth café. A cappuccino with a slice of cheesecake for 29 riyals instead of 38, every day from 4 to 8 pm. The offer runs until Thursday 14 January. In the café or picked up by car, Al Yasmin, Riyadh. I want a video to post.", course: "We are Zayed Wahid. A quantitative aptitude course for secondary students: 8 live online lessons, every Sunday and Tuesday at 8 pm, starting Sunday 10 January. 290 riyals for the whole course, 20 seats. Sign up by direct message." },
      size: "This is the TikTok, Reels and Shorts version, made smaller for this page. The one you receive is 1080×1920." },
    ur: { title: "موبائل کی تصاویر سے پوسٹ کے لیے تیار ویڈیو اشتہار", name: "13 سے 15 سیکنڈ کا ویڈیو اشتہار، تین نسخوں میں", lead: "پروڈکٹ کی تصاویر، قیمت اور آرڈر کا طریقہ بھیجیں۔ آپ کو TikTok، Instagram اور واٹس ایپ کے سائز میں ویڈیو ملتی ہے، ساتھ کاپی کے لیے تیار متن۔", see: "نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے نمونوں کے اسٹور، قیمتیں اور آفرز فرضی ہیں۔",
      honestTitle: "ہم کس بات کے پابند ہیں، اور کس کا وعدہ نہیں", honest: ["ویڈیو کی ہر قیمت، تاریخ اور معلومات آپ کے پیغام سے ہے۔ دو اعداد نہ ملیں تو شروع کرنے سے پہلے پوچھتے ہیں۔", "ویڈیو میں پروڈکٹ آپ کی اپنی تصاویر سے ہے، کسی اور کی پروڈکٹ کی تصویر سے نہیں۔", "ہم «بہترین» یا «ضمانت شدہ» نہیں لکھتے، نہ صحت کا دعویٰ، نہ وہ پرانی قیمت جس پر آپ نے کبھی نہیں بیچا۔", "تصاویر میں کسی کا چہرہ یا مشہور برانڈ کا لوگو ہو تو استعمال سے پہلے پوچھتے ہیں۔", "موسیقی کا لائسنس بنانے والے کا نام لکھنے کی شرط پر ہے، اس لیے اس کی سطر پوسٹ کے متن میں آتی ہے، یا آپ چاہیں تو آخری منظر میں چھوٹی سی۔", "ویڈیو اور پوسٹ کے الفاظ عربی میں ہوتے ہیں۔ دوسری زبان میں ابھی آرڈر نہیں کھلا۔", "ہم ویوز یا فروخت کا وعدہ نہیں کرتے۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔ یہ نمونے فرضی بیچنے والوں کے ہیں، اصل خریدار کا آرڈر ابھی نہیں کیا۔"],
      sample: "بیچنے والے نے کیا بھیجا، اور کیا پایا", made: "فرضی بیچنے والوں کے تین نمونے۔ تصاویر Pexels سے ہیں، اس کے مفت لائسنس پر۔ ویڈیو کے الفاظ عربی میں ہیں۔ پوری ویڈیو دیکھنے کے لیے چلائیں۔", ads: { maamoul: "گھر کا معمول", cafe: "کیفے کی آفر", course: "ریاضی کا کورس" }, pick: "نمونہ چنیں", sent: "بیچنے والے نے کیا بھیجا", done: "جو ویڈیو انہیں ملی", photo: "بیچنے والے کی بھیجی ہوئی تصویر", video: "ویڈیو اشتہار", credit: "موسیقی:", cut: "مختصر",
      message: { maamoul: "ہمارا نام زلفون ہے۔ کھجور والا معمول ہم اپنے کچن میں بناتے ہیں۔ 24 کا ڈبہ 65 ریال میں، ریاض کے اندر ترسیل 20 ریال۔ آرڈر ایک دن پہلے، ذاتی پیغام پر۔ پوسٹ کے لیے ویڈیو چاہیے۔", cafe: "کیفے بُن وثلث۔ کیپوچینو اور چیز کیک کا ٹکڑا 38 کی جگہ 29 ریال میں، ہر روز شام 4 سے 8 بجے۔ آفر جمعرات 14 جنوری تک۔ کیفے میں یا گاڑی سے وصولی، حی الیاسمین، ریاض۔ پوسٹ کے لیے ویڈیو چاہیے۔", course: "ہمارا نام زاید واحد ہے۔ ثانوی طلبہ کے لیے مقداری قابلیت کا کورس: 8 براہِ راست آن لائن کلاسیں، ہر اتوار اور منگل رات 8 بجے، اتوار 10 جنوری سے۔ پورا کورس 290 ریال، 20 نشستیں۔ اندراج ذاتی پیغام پر۔" },
      size: "یہ TikTok، Reels اور Shorts کا نسخہ ہے، اس صفحے کے لیے چھوٹا کیا ہوا۔ آپ کو 1080×1920 سائز ملتا ہے۔" },
  }) as FlatPageWords & { sample: string; made: string; ads: Record<Ad, string>; pick: string; sent: string; done: string; photo: string; video: string; credit: string; cut: string; message: Record<Ad, string>; size: string };
  const [ad, setAd] = useState<Ad>("maamoul");
  const from = "/store/samples/ads", { width, height, music } = ADS[ad];
  return (
    <FlatPage of="AI_ADS" words={t} picture={{ src: `${from}/maamoul.webp`, width: 540, height: 960 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-ad" data-sample="ads" data-ad={ad}>
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{IDS.map(id => <button key={id} type="button" aria-pressed={id === ad} onClick={() => setAd(id)}>{t.ads[id]}</button>)}</div>
        <div className="fl-ad-pair">
          <div><h3>{t.sent}</h3><div className="fl-ad-sent"><img src={`${from}/${ad}-before.webp`} alt={t.photo} width={width} height={height} loading="lazy" decoding="async" /><blockquote>{t.message[ad]}</blockquote></div></div>
          <div className="fl-ad-done"><h3>{t.done}</h3>
            <video key={ad} controls playsInline preload="none" poster={`${from}/${ad}.webp`} src={`${from}/${ad}.mp4`} width={540} height={960} aria-label={`${t.video}: ${t.ads[ad]}`} />
            <p>{t.size}</p>
            <p className="fl-ad-credit">{t.credit} <bdi dir="ltr">"{music}", 0xabad1dea (Melissa Elliott), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, <a href="https://github.com/0xabad1dea/glorytales" target="_blank" rel="noopener noreferrer">github.com/0xabad1dea/glorytales</a></bdi> ({t.cut})</p>
          </div>
        </div>
      </div>
    </FlatPage>
  );
}
