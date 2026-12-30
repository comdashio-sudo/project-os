import { storeMoney } from "@/components/store/money";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { flatsOf } from "@shared/storeServices";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// «محتوى شهر كامل لمحلك»: videos and still designs for one shop, a month at a time (owner, 2026-12-30 14:18 UTC: 319, 799 and 1,179; the middle one leads). The samples
// are for three made-up shops (services-ai/ad-service/month-package), passed by quality that day. A video loads only when it is played; the music is under CC BY 4.0,
// which asks for its credit line.
const FROM = "/store/samples/month";
const FILMS = ["cafe-latte", "cafe-which", "perfume", "abaya"] as const, STILLS = ["cafe-offer", "cafe-menu", "perfume-post", "abaya-post"] as const;
const PEEK = [{ src: `${FROM}/perfume.webp`, width: 540, height: 960, film: true }, { src: `${FROM}/cafe-offer.webp`, width: 540, height: 675 }, { src: `${FROM}/abaya-post.webp`, width: 540, height: 675 }] as const;
type Words = FlatPageWords & { others: readonly [string, string]; goesTitle: string; goes: readonly (readonly [string, string])[]; sample: string; made: string; pick: string; films: readonly string[]; video: string; stillsTitle: string; stills: readonly string[]; credit: string };

export default function ServiceMonth() {
  const { language } = useLanguage();
  const [at, setAt] = useState(0);
  const t = pickLanguage(language, {
    ar: { title: "محتوى شهر كامل لمحلك", name: "ترسل صورك وأسعارك، ونصمم لك، وتنشر من حسابك", lead: "ترسل صور منتجاتك من جوالك وأسعارها، ونصممها بشكل واحد لمحلك. تنشرها أنت من حسابك.", see: "شاهد العينات", price: "الباقات الثلاث وأسعارها", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. المحلات والأسماء والأسعار في عينات هذه الصفحة مختلقة.",
      others: ["وباقتان: 4 فيديوهات بسعر", "و12 فيديو و12 تصميماً بسعر"],
      honestTitle: "ما نلتزم به، وما لا نعد به", honest: ["تدفع مرة لكل شهر، ولا تجديد تلقائي.", "المنتج من صورك أنت، والأسعار والتواريخ كما ترسلها. وإن تعارض رقمان نسألك.", "جولة تعديل واحدة لكل دفعة، خلال يوم عمل.", "إن تأخرت صور دفعة، تأخر تسليمها بقدرها.", "لا نغيّر وجه شخص حقيقي، ولا نستعمل موسيقى أو شعاراً ليس لك، ولا نكتب رأي عميل مختلقاً.", "الكلام في الفيديو والتصاميم بالعربية، والفيديو بلا تعليق صوتي.", "نستخدم أدوات ذكاء اصطناعي في العمل.", "لا نعد بمشاهدات ولا مبيعات. ولم ننفذ بعد طلباً لمشترٍ حقيقي."],
      goesTitle: "كيف يمشي الشهر", goes: [["مرة واحدة", "ترسل اسم المحل وشعاره وطريقة الطلب"], ["كل دفعة", "ترسل صورها وأسعارها قبل موعدها بـ3 أيام عمل"], ["أول دفعة", "خلال 3 أيام عمل من وصول الدفع والصور"], ["التعديل", "جولة لكل دفعة، خلال يوم عمل"]],
      sample: "عينات الفيديو", made: "صنعناها لثلاثة محلات مختلقة: مقهى وعطور وعبايات. الأسعار فيها ليست حقيقية، والصور من موقع Pexels المجاني.", pick: "اختر الفيديو", films: ["مقهى: لاتيه", "مقهى: قهوتك", "عطور", "عبايات"], video: "عينة", stillsTitle: "عينات التصاميم الثابتة", stills: ["مقهى: عرض الأحد", "مقهى: منيو الصبح", "عطور: منتج واحد", "عبايات: منتج واحد"], credit: "الموسيقى، مقصوصة:" },
    en: { title: "A month of content for your shop", name: "You send photos and prices, we design, and you post", lead: "Send phone photos of your products and their prices. We design them in one look for your shop, and you post them from your account.", see: "See the samples", price: "The three packages and their prices", back: "AI services", foot: "DASHIO. The shops, names and prices in this page's samples are made up.",
      others: ["Two more: 4 videos for", "or 12 videos and 12 designs for"],
      honestTitle: "What we hold to, and what we do not promise", honest: ["You pay once for each month, with no automatic renewal.", "The product comes from your own photos, and prices and dates are as you send them. Where two figures disagree we ask you.", "One revision round for each batch, within a working day.", "If a batch's photos are late, it is delivered late by as much.", "We do not change a real person's face, use music or a logo that is not yours, or write an invented customer opinion.", "The words in the videos and designs are in Arabic, and the videos have no voice-over.", "We use AI tools in the work.", "We promise no views and no sales. We have not yet done an order for a real buyer."],
      goesTitle: "How the month goes", goes: [["Once", "You send the shop's name, logo and how to order"], ["Each batch", "You send its photos and prices 3 working days before"], ["First batch", "Within 3 working days of your payment and photos"], ["Changes", "One round for each batch, within a working day"]],
      sample: "Video samples", made: "We made them for three made-up shops: a café, perfumes and abayas. Their prices are not real, and the photos are from the free site Pexels. The words are in Arabic.", pick: "Choose the video", films: ["Café: latte", "Café: your cup", "Perfume", "Abayas"], video: "Sample", stillsTitle: "Samples of the still designs", stills: ["Café: a Sunday offer", "Café: the morning menu", "Perfume: one product", "Abayas: one product"], credit: "Music, shortened:" },
    ur: { title: "آپ کی دکان کے لیے پورے مہینے کا مواد", name: "آپ تصاویر اور قیمتیں بھیجیں، ہم ڈیزائن کریں، آپ پوسٹ کریں", lead: "پروڈکٹس کی موبائل سے تصاویر اور قیمتیں بھیجیں۔ ہم آپ کی دکان کے ایک ہی انداز میں ڈیزائن کرتے ہیں، اور آپ اپنے اکاؤنٹ سے پوسٹ کرتے ہیں۔", see: "نمونے دیکھیں", price: "تینوں پیکج اور قیمتیں", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے نمونوں کی دکانیں، نام اور قیمتیں فرضی ہیں۔",
      others: ["دو اور پیکج: 4 ویڈیوز", "اور 12 ویڈیوز اور 12 ڈیزائن"],
      honestTitle: "ہم کس بات کے پابند ہیں، اور کس کا وعدہ نہیں", honest: ["ہر مہینے کی ایک بار ادائیگی، خودکار تجدید نہیں۔", "پروڈکٹ آپ کی اپنی تصاویر سے، قیمتیں اور تاریخیں جیسی آپ بھیجیں۔ دو اعداد نہ ملیں تو ہم پوچھتے ہیں۔", "ہر قسط کے لیے ایک بار ترمیم، ایک کاروباری دن میں۔", "کسی قسط کی تصاویر دیر سے آئیں تو وہ بھی اتنی ہی دیر سے ملے گی۔", "ہم کسی حقیقی شخص کا چہرہ نہیں بدلتے، وہ موسیقی یا لوگو نہیں لیتے جو آپ کا نہ ہو، اور گاہک کی فرضی رائے نہیں لکھتے۔", "ویڈیوز اور ڈیزائن کے الفاظ عربی میں ہیں، اور ویڈیو میں آواز میں تبصرہ نہیں۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔", "ہم ویوز یا فروخت کا وعدہ نہیں کرتے۔ ابھی کسی حقیقی خریدار کا آرڈر نہیں کیا۔"],
      goesTitle: "مہینہ کیسے چلتا ہے", goes: [["ایک بار", "دکان کا نام، لوگو اور آرڈر کا طریقہ بھیجیں"], ["ہر قسط", "اس کی تصاویر اور قیمتیں 3 کاروباری دن پہلے بھیجیں"], ["پہلی قسط", "ادائیگی اور تصاویر پہنچنے کے 3 کاروباری دن میں"], ["ترمیم", "ہر قسط کے لیے ایک بار، ایک کاروباری دن میں"]],
      sample: "ویڈیو کے نمونے", made: "ہم نے تین فرضی دکانوں کے لیے بنائے: کیفے، عطر اور عبایا۔ قیمتیں حقیقی نہیں، اور تصاویر مفت سائٹ Pexels سے ہیں۔ الفاظ عربی میں ہیں۔", pick: "ویڈیو چنیں", films: ["کیفے: لاتے", "کیفے: آپ کا کپ", "عطر", "عبایا"], video: "نمونہ", stillsTitle: "ساکن ڈیزائن کے نمونے", stills: ["کیفے: اتوار کی آفر", "کیفے: صبح کا مینو", "عطر: ایک پروڈکٹ", "عبایا: ایک پروڈکٹ"], credit: "موسیقی، مختصر کی گئی:" },
  }) as Words;
  const total = (id: string) => storeMoney(flatsOf("MONTHLY_CONTENT").find(flat => flat.id === id)?.totalHalalas ?? 0, language);
  const film = FILMS[at];
  return (
    <FlatPage of="MONTHLY_CONTENT" first words={t} others={`${t.others[0]} ${total("MONTHLY_VIDEOS_START")}${language === "en" ? ", " : "، "}${t.others[1]} ${total("MONTHLY_VIDEOS_PRO")}.`} picture={{ src: `${FROM}/cafe-offer.webp`, width: 540, height: 675 }} peek={PEEK}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-ad-done fl-film" data-sample="month">
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{FILMS.map((id, index) => <button key={id} type="button" aria-pressed={index === at} onClick={() => setAt(index)}>{t.films[index]}</button>)}</div>
        <video key={film} controls playsInline preload="none" poster={`${FROM}/${film}.webp`} src={`${FROM}/${film}.mp4`} width={540} height={960} aria-label={`${t.video}: ${t.films[at]}`} />
        <p className="fl-ad-credit" data-credit="">{t.credit} <bdi dir="ltr">"The Sky Clears", "Cat's-Eye Waltz", "Moody And Sad", "Magical Forest", 0xabad1dea (Melissa Elliott), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, <a href="https://github.com/0xabad1dea/glorytales" target="_blank" rel="noopener noreferrer">github.com/0xabad1dea/glorytales</a></bdi></p>
      </div>
      <h2 className="sl-h2">{t.stillsTitle}</h2>
      <div className="fl-pictures fl-stills">{STILLS.map((id, index) => <figure key={id}><img src={`${FROM}/${id}.webp`} alt={t.stills[index]} width={540} height={675} loading="lazy" decoding="async" /><figcaption>{t.stills[index]}</figcaption></figure>)}</div>
      <h2 className="sl-h2 fl-honest-title">{t.goesTitle}</h2>
      <dl className="fl-uses" data-goes="">{t.goes.map(([when, what]) => <div key={when}><dt>{when}</dt><dd>{what}</dd></div>)}</dl>
    </FlatPage>
  );
}
