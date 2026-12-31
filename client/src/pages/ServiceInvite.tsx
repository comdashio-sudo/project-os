import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// A video invitation and its picture for one occasion (coordinator, 2026-12-31, after the owner liked the graduation sample). Every name, date and place in the samples is made up.
// A sample stands here only once quality has passed it. A video loads only when it is played. The music is under CC BY 4.0, which asks for its credit line beside it.
const FROM = "/store/samples/invite";
const SAMPLES = { wedding: { music: "The Sky Clears" }, graduation: { music: "Cat's-Eye Waltz" } } as const;
type Sample = keyof typeof SAMPLES;
const IDS = Object.keys(SAMPLES) as Sample[];
const PEEK = [{ src: `${FROM}/wedding-door.webp`, width: 540, height: 960, film: true }, { src: `${FROM}/graduation-card.webp`, width: 720, height: 1280 }];
type Words = FlatPageWords & { sample: string; made: string; pick: string; samples: Record<Sample, string>; about: Record<Sample, string>; video: string; card: string; open: string; credit: string };

export default function ServiceInvite() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "دعوة زواج أو تخرّج، فيديو بأسمائكم", name: "فيديو من 15 إلى 18 ثانية، وصورة مطابقة له", lead: "باب يُفتح، ثم بطاقة تظهر عليها الأسماء والتاريخ والمكان، بصوت عربي أو بموسيقى وحدها. ترسل لنا التفاصيل في رسالة واحدة، وتستلم فيديو وصورة ترسلهما لضيوفك في واتساب. للزواج والتخرّج وكل مناسبة عائلية.", see: "شاهد النموذجين", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الأسماء والتاريخ والمكان في نموذجي هذه الصفحة مختلقة.",
      honest: ["نرسل لك نص الدعوة مكتوباً قبل أن نصنعها: الأسماء والتواريخ تؤكدها كتابةً، ونكتبها كما أكدتها.", "نضيف التاريخ الهجري بتقويم أم القرى، وتؤكده أنت.", "لا نحتاج أسماء ضيوفك ولا أرقامهم. ترسل الدعوة لهم بنفسك.", "لا يشمل السعر رابط تأكيد حضور ولا رمز دخول.", "الصوت مولّد بالذكاء الاصطناعي، وكذلك صورة الخلفية: ليست قاعتك، ولا نضع فيها وجه شخص حقيقي.", "لا نكتب آية إلا من نص كامل ترسله، وتؤكده قبل التسليم.", "الدعوة بالعربية. والموسيقى مرخّصة، ونرسل لك اسم صاحبها مع التسليم.", "إن كان موعدك قريباً فاكتبه في الطلب، ونقول لك هل نلحق قبل أن تدفع."],
      sample: "دعوتان كاملتان، شغّل أيهما شئت", made: "نموذجان من صنعنا، وليسا شغل عملاء. الأسماء والتواريخ والأماكن مختلقة.", pick: "النموذج", samples: { wedding: "زواج", graduation: "تخرّج" }, about: { wedding: "18 ثانية: باب أخضر يُفتح على ممر بالفوانيس والورد، ثم البطاقة، وصوت امرأة يقرأ الدعوة.", graduation: "17 ثانية: باب كحلي يُفتح على قاعة وبالونات، ثم البطاقة، وصوت رجل يقرأ الدعوة." }, video: "فيديو", card: "الصورة المطابقة، بالحجم الكامل", open: "تُفتح في صفحة جديدة", credit: "الموسيقى مقصوصة من" },
    en: { title: "A wedding or graduation invitation, as a video with your names", name: "A video of 15 to 18 seconds, and a matching picture", lead: "A door opens, then a card where the names, date and place appear, with an Arabic voice or music alone. You send the details in one message, and receive a video and a picture to send your guests on WhatsApp. For weddings, graduations and any family occasion.", see: "Watch the samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The names, date and place in this page's samples are made up.",
      honest: ["We send you the invitation's text before we make it: you confirm the names and dates in writing, and we write them as you confirmed.", "We add the Hijri date by the Umm al-Qura calendar, and you confirm it.", "We do not need your guests' names or numbers. You send them the invitation yourself.", "The price holds no attendance link and no entry code.", "The voice is AI-generated, and so is the background picture: it is not your venue, and we put no real person's face in it.", "We write a verse only from a full text you send, and you confirm it before delivery.", "The invitation is in Arabic. The music is licensed, and we send you its author's name with the delivery.", "If your date is close, write it in the order, and we tell you whether we can make it before you pay."],
      sample: "Two complete invitations: play either one", made: "Our own samples, not customers' work. The names, dates and places are made up, and the invitations are in Arabic.", pick: "The sample", samples: { wedding: "Wedding", graduation: "Graduation" }, about: { wedding: "18 seconds: a green door opens onto a walk of lanterns and flowers, then the card, and a woman's voice reads the invitation.", graduation: "17 seconds: a navy door opens onto a hall with balloons, then the card, and a man's voice reads the invitation." }, video: "Video", card: "The matching picture, full size", open: "opens in a new page", credit: "Music, shortened, from" },
    ur: { title: "شادی یا گریجویشن کی دعوت، آپ کے ناموں والی ویڈیو", name: "15 سے 18 سیکنڈ کی ویڈیو، اور اس سے ملتی تصویر", lead: "دروازہ کھلتا ہے، پھر کارڈ پر نام، تاریخ اور جگہ ظاہر ہوتے ہیں، عربی آواز یا صرف موسیقی کے ساتھ۔ آپ ایک پیغام میں تفصیلات بھیجتے ہیں، اور ویڈیو اور تصویر پاتے ہیں جو آپ مہمانوں کو WhatsApp میں بھیجتے ہیں۔ شادی، گریجویشن اور ہر خاندانی تقریب کے لیے۔", see: "نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے نمونوں کے نام، تاریخ اور جگہ فرضی ہیں۔",
      honest: ["بنانے سے پہلے ہم دعوت کا متن لکھ کر بھیجتے ہیں: نام اور تاریخیں آپ تحریری طور پر تصدیق کرتے ہیں، اور ہم ویسے ہی لکھتے ہیں۔", "ہجری تاریخ ہم ام القریٰ کیلنڈر سے لگاتے ہیں، اور آپ اس کی تصدیق کرتے ہیں۔", "ہمیں مہمانوں کے نام یا نمبر نہیں چاہئیں۔ دعوت آپ خود بھیجتے ہیں۔", "قیمت میں حاضری کی تصدیق کا لنک یا داخلے کا کوڈ شامل نہیں۔", "آواز AI سے بنی ہے، اور پس منظر کی تصویر بھی: یہ آپ کا ہال نہیں، اور ہم اس میں کسی حقیقی شخص کا چہرہ نہیں لگاتے۔", "آیت ہم صرف آپ کے بھیجے پورے متن سے لکھتے ہیں، اور آپ حوالگی سے پہلے اس کی تصدیق کرتے ہیں۔", "دعوت عربی میں ہوتی ہے۔ موسیقی لائسنس یافتہ ہے، اور اس کے خالق کا نام ہم حوالگی کے ساتھ بھیجتے ہیں۔", "تاریخ قریب ہو تو آرڈر میں لکھیں، ہم ادائیگی سے پہلے بتاتے ہیں کہ ممکن ہے یا نہیں۔"],
      sample: "دو مکمل دعوتیں، کوئی بھی چلائیں", made: "یہ نمونے ہم نے بنائے، کسی گاہک کا کام نہیں۔ نام، تاریخیں اور جگہیں فرضی ہیں، اور دعوتیں عربی میں ہیں۔", pick: "نمونہ", samples: { wedding: "شادی", graduation: "گریجویشن" }, about: { wedding: "18 سیکنڈ: سبز دروازہ فانوسوں اور پھولوں کی راہ پر کھلتا ہے، پھر کارڈ، اور ایک خاتون کی آواز دعوت پڑھتی ہے۔", graduation: "17 سیکنڈ: نیلا دروازہ غباروں والے ہال پر کھلتا ہے، پھر کارڈ، اور ایک مرد کی آواز دعوت پڑھتی ہے۔" }, video: "ویڈیو", card: "ملتی تصویر، پورے سائز میں", open: "نئے صفحے میں کھلتا ہے", credit: "موسیقی، مختصر کی گئی،" },
  }) as Words;
  const [at, setAt] = useState<Sample>("wedding");
  return (
    <FlatPage of="INVITATIONS" words={t} picture={{ src: `${FROM}/wedding-card.webp`, width: 720, height: 1280 }} peek={PEEK}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-ad-done fl-film" data-sample="invitation" data-film={at}>
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{IDS.map(id => <button key={id} type="button" aria-pressed={id === at} onClick={() => setAt(id)}>{t.samples[id]}</button>)}</div>
        <video key={at} controls playsInline preload="none" poster={`${FROM}/${at}-door.webp`} src={`${FROM}/${at}.mp4`} width={540} height={960} aria-label={`${t.video}: ${t.samples[at]}`} />
        <p data-example="">{t.about[at]}</p>
        <p className="sl-h2-line"><a href={`${FROM}/${at}-card.webp`} target="_blank" rel="noopener" data-cta="invitation-card">{t.card}</a> ({t.open})</p>
        <p className="fl-ad-credit" data-credit="">{t.credit} <bdi dir="ltr">"{SAMPLES[at].music}", 0xabad1dea (Melissa Elliott), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, <a href="https://github.com/0xabad1dea/glorytales" target="_blank" rel="noopener noreferrer">github.com/0xabad1dea/glorytales</a></bdi></p>
      </div>
    </FlatPage>
  );
}
