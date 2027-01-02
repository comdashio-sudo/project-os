import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { Check, Image as Photo } from "lucide-react";
import React from "react";

// «كيف تبدأ» right under the title of مغناطيس (صنّارة takes registrations only: flatOpen.ts FLAT_WAITING) (owner, 2027-01-02: «يجب على كل وكيل ان يكون واضح طريقة الاستخدام»): three steps, each with a small phone drawn here. It shows what happens today: messages
// and mails, with nothing to install. The figures in the phones are the page's own sample.
type Step = { do: string; also?: string };
const WORDS = {
  ar: { title: "كيف تبدأ", none: "لا تحميل ولا كلمة سر.",
    MARKETING_STAFF: [{ do: "أرسل صور منتجاتك وأسعارها من جوالك" }, { do: "شاهد منشورات أسبوعك ووافق أو اطلب تعديلاً" }, { do: "تصلك جاهزة للنشر مع اليوم والساعة" }] as Step[],
    priced: "لاتيه فستق، 21 ريالاً", ok: "موافق", days: ["الأحد 12:30", "الثلاثاء 3:00", "الخميس 8:30"] },
  en: { title: "How to start", none: "Nothing to install, and no password.",
    MARKETING_STAFF: [{ do: "Send your products' photos and prices from your phone" }, { do: "See your week's posts, and approve or ask for a change" }, { do: "Get them ready to post, with the day and hour" }] as Step[],
    priced: "Pistachio latte, 21 SAR", ok: "Approved", days: ["Sunday 12:30", "Tuesday 3:00", "Thursday 8:30"] },
  ur: { title: "کیسے شروع کریں", none: "نہ کچھ انسٹال کرنا، نہ پاس ورڈ۔",
    MARKETING_STAFF: [{ do: "موبائل سے پروڈکٹس کی تصاویر اور قیمتیں بھیجیں" }, { do: "ہفتے کی پوسٹس دیکھیں، منظوری دیں یا تبدیلی کہیں" }, { do: "دن اور وقت کے ساتھ پوسٹ کے لیے تیار ملتی ہیں" }] as Step[],
    priced: "پستہ لاتے، 21 ریال", ok: "منظور", days: ["اتوار 12:30", "منگل 3:00", "جمعرات 8:30"] },
};

export function HowToStart({ of, post }: { of: "MARKETING_STAFF"; /** A post of the sample week, in the second phone. */ post?: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WORDS);
  const phones = [
    <><span className="ph-mine"><i className="ph-photo"><Photo size={22} /></i>{t.priced}</span></>,
    <><span className="ph-theirs">{post ? <img src={post} alt="" width={540} height={675} loading="lazy" decoding="async" /> : null}</span><span className="ph-mine">{t.ok} <Check size={13} /></span></>,
    <>{t.days.map(day => <span key={day} className="ph-line"><Check size={13} />{day}</span>)}</>,
  ];
  return (
    <section id="start" className="sl-sec ph-sec" data-section="how-to-start"><div className="sl-wrap">
      <h2 className="sl-h2">{t.title}</h2>
      <ol className="ph-steps" data-way="">{t[of].map((step, at) => <li key={step.do}><span className="ph-phone" aria-hidden="true">{phones[at]}</span><p><b>{step.do}</b>{step.also ? <small>{step.also}</small> : null}</p></li>)}</ol>
      <p className="ph-none">{t.none}</p>
    </div></section>
  );
}
