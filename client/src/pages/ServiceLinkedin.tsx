import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// A LinkedIn profile written from the buyer's own experience, which they paste themselves (coordinator, 2026-12-30; closed until shared/flatOpen.ts opens it). The sample
// is made for an invented person. The page and its form never ask for a password.
const FROM = "/store/samples/linkedin";
type Words = FlatPageWords & { sample: string; made: string; banner: string; page: string; pdf: string };

export default function ServiceLinkedin() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "حسابك على LinkedIn، مكتوب من خبرتك وجاهز للصق", name: "عنوان ونبذة وخبرات ومهارات، وخلفية باسم مجالك", lead: "نكتب النصوص بالعربية والإنجليزية من إجاباتك، ونعطيك دليلاً بالخطوات. أنت تلصق، والحساب يبقى بيدك.", see: "شاهد العينة", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الشخص في هذه الصفحة وبياناته مختلقة. LinkedIn علامة لصاحبها، ولا صلة لنا بها.",
      honestTitle: "ما نلتزم به، وما لا نعد به", honest: ["لا نطلب كلمة مرور حسابك، ولا ندخله أبداً.", "كل رقم من إجاباتك أو سيرتك. وما لا تعرفه نكتبه بلا رقم، ونقول لك ذلك.", "لا نضيف خبرة أو شهادة لم تذكرها.", "نستخدم أدوات ذكاء اصطناعي في الصياغة، ونراجع كل سطر على إجاباتك.", "لا نعد بوظيفة ولا بمشاهدات لحسابك.", "العينة من صنعنا، ولم ننفذ بعد طلباً لمشترٍ حقيقي."],
      sample: "عينة لشخص مختلق", made: "مشرف مبيعات في الرياض، كُتب حسابه بالإنجليزية من إجاباته.", banner: "صورة الخلفية، ومكان صورته الشخصية فارغ", page: "الصفحة الأولى من دليل اللصق", pdf: "افتح العينة كاملة (PDF)" },
    en: { title: "Your LinkedIn profile, written from your experience and ready to paste", name: "Headline, summary, experience and skills, and a background in your field's name", lead: "We write the texts in Arabic and English from your answers and give you a step-by-step guide. You paste, and the account stays in your hands.", see: "See the sample", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The person on this page and their details are invented. LinkedIn is its owner's trademark; we have no connection with it.",
      honestTitle: "What we hold to, and what we do not promise", honest: ["We never ask for your password and never enter your account.", "Every figure comes from your answers or your CV. What you do not know we write without a figure, and tell you so.", "We add no experience or certificate you did not mention.", "We use AI tools while drafting, and check every line against your answers.", "We promise no job and no views of your profile.", "The sample is our own; we have not yet done an order for a real buyer."],
      sample: "A sample for an invented person", made: "A sales supervisor in Riyadh, whose profile was written in English from their answers.", banner: "The background picture, with the place of the person's photo left empty", page: "The first page of the pasting guide", pdf: "Open the whole sample (PDF)" },
    ur: { title: "آپ کا LinkedIn پروفائل، آپ کے تجربے سے لکھا ہوا اور پیسٹ کے لیے تیار", name: "عنوان، تعارف، تجربہ اور مہارتیں، اور آپ کے شعبے کے نام کا پس منظر", lead: "ہم آپ کے جوابات سے عربی اور انگریزی میں متن لکھتے ہیں اور قدم بہ قدم رہنمائی دیتے ہیں۔ پیسٹ آپ کرتے ہیں، اور اکاؤنٹ آپ کے ہاتھ میں رہتا ہے۔", see: "نمونہ دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کا شخص اور اس کی معلومات فرضی ہیں۔ LinkedIn اپنے مالک کا نشان ہے، ہمارا اس سے کوئی تعلق نہیں۔",
      honestTitle: "ہم کس بات کے پابند ہیں، اور کس کا وعدہ نہیں", honest: ["ہم کبھی پاس ورڈ نہیں مانگتے اور آپ کے اکاؤنٹ میں نہیں جاتے۔", "ہر عدد آپ کے جوابات یا سی وی سے ہے۔ جو معلوم نہ ہو وہ بغیر عدد کے لکھتے ہیں، اور آپ کو بتاتے ہیں۔", "جو تجربہ یا سند آپ نے نہیں بتائی وہ ہم نہیں لکھتے۔", "لکھنے میں ہم AI ٹولز استعمال کرتے ہیں، اور ہر سطر آپ کے جوابات سے ملاتے ہیں۔", "ہم ملازمت یا پروفائل کے ویوز کا وعدہ نہیں کرتے۔", "نمونہ ہمارا اپنا ہے، ابھی کسی حقیقی خریدار کا آرڈر نہیں کیا۔"],
      sample: "ایک فرضی شخص کا نمونہ", made: "ریاض کا سیلز سپروائزر، جس کا پروفائل جوابات سے انگریزی میں لکھا گیا۔", banner: "پس منظر تصویر، جس میں ذاتی تصویر کی جگہ خالی ہے", page: "پیسٹ کی رہنمائی کا پہلا صفحہ", pdf: "پورا نمونہ کھولیں (PDF)" },
  }) as Words;
  return (
    <FlatPage of="LINKEDIN_PACK" words={t} picture={{ src: `${FROM}/banner.webp`, width: 1584, height: 396 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-pictures" data-sample="linkedin">
        <figure data-wide=""><img src={`${FROM}/banner.webp`} alt={t.banner} width={1584} height={396} loading="lazy" decoding="async" /><figcaption>{t.banner}</figcaption></figure>
        <figure><img src={`${FROM}/page.webp`} alt={t.page} width={935} height={1210} loading="lazy" decoding="async" /><figcaption>{t.page}</figcaption></figure>
      </div>
      <div className="sl-ctas"><a href={`${FROM}/profile-sample.pdf`} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.pdf}</a></div>
    </FlatPage>
  );
}
