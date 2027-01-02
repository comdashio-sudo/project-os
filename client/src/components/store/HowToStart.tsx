import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { Check, Copy, ExternalLink, Image as Photo, Mail } from "lucide-react";
import React from "react";

// «كيف تبدأ» right under the title of each agent (owner, 2027-01-02: «يجب على كل وكيل ان يكون واضح طريقة الاستخدام»): three steps, each with a small phone drawn here. It shows what happens today: messages
// and mails, with nothing to install. The figures in the phones are the page's own sample.
type Step = { do: string; also?: string };
const WORDS = {
  ar: { title: "كيف تبدأ", none: "لا تحميل ولا كلمة سر.",
    MARKETING_STAFF: [{ do: "أرسل صور منتجاتك وأسعارها من جوالك" }, { do: "شاهد منشورات أسبوعك ووافق أو اطلب تعديلاً" }, { do: "تصلك جاهزة للنشر مع اليوم والساعة" }] as Step[],
    SINNARA: [{ do: "اكتب تخصصك وأعمالك", also: "ونرسل لك عدد طلباته قبل أن تدفع." }, { do: "تصلك الطلبات المناسبة على بريدك كل يوم" }, { do: "افتح الرابط، انسخ العرض الجاهز، وقدّم" }] as Step[],
    priced: "لاتيه فستق، 21 ريالاً", ok: "موافق", days: ["الأحد 12:30", "الثلاثاء 3:00", "الخميس 8:30"], work: "تصميم جرافيك: شعارات وبنرات", counting: "نعدّ طلبات تخصصك", requests: ["شعار لشركة عقارية", "بنرات لمتجر", "صور منتجات"], copy: "انسخ العرض", open: "افتح الطلب" },
  en: { title: "How to start", none: "Nothing to install, and no password.",
    MARKETING_STAFF: [{ do: "Send your products' photos and prices from your phone" }, { do: "See your week's posts, and approve or ask for a change" }, { do: "Get them ready to post, with the day and hour" }] as Step[],
    SINNARA: [{ do: "Write your speciality and your past work", also: "We send you its number of requests before you pay." }, { do: "The requests that fit you come by e-mail every day" }, { do: "Open the link, copy the ready offer, and apply" }] as Step[],
    priced: "Pistachio latte, 21 SAR", ok: "Approved", days: ["Sunday 12:30", "Tuesday 3:00", "Thursday 8:30"], work: "Graphic design: logos, banners", counting: "Counting your requests", requests: ["Property firm's logo", "Shop banners", "Product pictures"], copy: "Copy the offer", open: "Open the request" },
  ur: { title: "کیسے شروع کریں", none: "نہ کچھ انسٹال کرنا، نہ پاس ورڈ۔",
    MARKETING_STAFF: [{ do: "موبائل سے پروڈکٹس کی تصاویر اور قیمتیں بھیجیں" }, { do: "ہفتے کی پوسٹس دیکھیں، منظوری دیں یا تبدیلی کہیں" }, { do: "دن اور وقت کے ساتھ پوسٹ کے لیے تیار ملتی ہیں" }] as Step[],
    SINNARA: [{ do: "اپنا شعبہ اور سابقہ کام لکھیں", also: "ادائیگی سے پہلے ہم کاموں کی تعداد بھیجتے ہیں۔" }, { do: "مناسب کام ہر روز آپ کی ای میل پر" }, { do: "لنک کھولیں، تیار پیشکش کاپی کریں، اور بھیجیں" }] as Step[],
    priced: "پستہ لاتے، 21 ریال", ok: "منظور", days: ["اتوار 12:30", "منگل 3:00", "جمعرات 8:30"], work: "گرافک ڈیزائن: لوگو اور بینر", counting: "آپ کے کام گن رہے ہیں", requests: ["کمپنی کا لوگو", "اسٹور کے بینر", "پروڈکٹ تصاویر"], copy: "پیشکش کاپی کریں", open: "کام کھولیں" },
};

export function HowToStart({ of, post }: { of: "MARKETING_STAFF" | "SINNARA"; /** A post of the sample week, in the second phone. */ post?: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WORDS), marks = ["8/10", "7/10", "6/10"];
  const phones = of === "MARKETING_STAFF" ? [
    <><span className="ph-mine"><i className="ph-photo"><Photo size={22} /></i>{t.priced}</span></>,
    <><span className="ph-theirs">{post ? <img src={post} alt="" width={540} height={675} loading="lazy" decoding="async" /> : null}</span><span className="ph-mine">{t.ok} <Check size={13} /></span></>,
    <>{t.days.map(day => <span key={day} className="ph-line"><Check size={13} />{day}</span>)}</>,
  ] : [
    <><span className="ph-mine">{t.work}</span><span className="ph-theirs">{t.counting}…</span></>,
    <><span className="ph-head"><Mail size={14} /></span>{t.requests.map((request, at) => <span key={request} className="ph-line"><b dir="ltr">{marks[at]}</b>{request}</span>)}</>,
    <><span className="ph-line"><ExternalLink size={13} />{t.open}</span><span className="ph-text"><i /><i /><i /><i /></span><span className="ph-mine"><Copy size={13} /> {t.copy}</span></>,
  ];
  return (
    <section id="start" className="sl-sec ph-sec" data-section="how-to-start"><div className="sl-wrap">
      <h2 className="sl-h2">{t.title}</h2>
      <ol className="ph-steps" data-way="">{t[of].map((step, at) => <li key={step.do}><span className="ph-phone" aria-hidden="true">{phones[at]}</span><p><b>{step.do}</b>{step.also ? <small>{step.also}</small> : null}</p></li>)}</ol>
      <p className="ph-none">{t.none}</p>
    </div></section>
  );
}
