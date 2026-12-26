import type { Language } from "@/lib/language";
import { pickLanguage } from "@/lib/language";

/** What differs, from the order to the delivery, in a service sold at one price with one speed (FLAT_SERVICES in shared/storeServices.ts): when its days start, what
 *  its order form asks, and what happens after the order. The same words stand on its page, in the form and after sending. */
type FlatWords = { clock: string; formLine: string; need: string; needHint: string; note: string; steps: readonly [string, string, string]; bring: string };
export const flatWords = (of: string, language: Language): FlatWords => {
  const all = pickLanguage(language, {
    ar: {
      CV_WRITING: { clock: "المدة من وصول دفعك وإجاباتك كاملة، لا من لحظة الطلب.", formLine: "اسمك ورقمك، وهل تريدها بلغة أو لغتين. لا ترفع ملفاً ولا تدفع شيئاً الآن.", need: "الوظيفة التي تريدها، أو رابط إعلانها", needHint: "إن كان معك إعلان طويل، أرسله على واتساب مع سيرتك.", note: "سيرتك الحالية نطلبها منك على واتساب حين نرد عليك. لا ترسل رقم الهوية أو الإقامة أو الجواز، فلا نحتاجه.",
        steps: ["نرد عليك على واتساب، وترسل سيرتك الحالية وإعلان الوظيفة إن كان معك، ونكتب لك ما ستستلمه والسعر.", "بعد الاتفاق المكتوب تدفع بتحويل بنكي. لا تحوّل شيئاً قبله.", "نسألك حتى 10 أسئلة عن عملك، وتستلم سيرتك خلال يومي عمل من وصول إجاباتك، ولك جولتا تعديل."], bring: "وترسل سيرتك الحالية على واتساب بعد ردنا." },
    },
    en: {
      CV_WRITING: { clock: "The days count from when your payment and all your answers have arrived, not from the order.", formLine: "Your name, your number, and whether you want one language or two. No file to upload and nothing to pay now.", need: "The job you want, or a link to its advert", needHint: "If the advert is long, send it on WhatsApp with your CV.", note: "We ask for your current CV on WhatsApp when we answer you. Do not send an ID, residency or passport number: we do not need it.",
        steps: ["We answer on WhatsApp, you send your current CV and the job advert if you have it, and we write you what you will receive and the price.", "After the written agreement you pay by bank transfer. Transfer nothing before it.", "We ask you up to 10 questions about your work, and you receive your CV within 2 working days of your answers, with two revision rounds."], bring: "You send your current CV on WhatsApp after we answer." },
    },
    ur: {
      CV_WRITING: { clock: "مدت آپ کی ادائیگی اور تمام جوابات پہنچنے سے شروع ہوتی ہے، آرڈر کے وقت سے نہیں۔", formLine: "آپ کا نام، نمبر، اور ایک زبان یا دو۔ ابھی نہ فائل اپ لوڈ کریں نہ کچھ ادا کریں۔", need: "مطلوبہ ملازمت، یا اس کے اشتہار کا لنک", needHint: "اشتہار لمبا ہو تو اپنی سی وی کے ساتھ واٹس ایپ پر بھیجیں۔", note: "آپ کی موجودہ سی وی ہم جواب دیتے وقت واٹس ایپ پر مانگتے ہیں۔ شناختی کارڈ، اقامہ یا پاسپورٹ نمبر نہ بھیجیں، ہمیں اس کی ضرورت نہیں۔",
        steps: ["ہم واٹس ایپ پر جواب دیتے ہیں، آپ اپنی موجودہ سی وی اور اشتہار (اگر ہو) بھیجتے ہیں، اور ہم لکھ کر دیتے ہیں کہ کیا ملے گا اور کس قیمت پر۔", "تحریری اتفاق کے بعد آپ بینک ٹرانسفر سے ادائیگی کرتے ہیں۔ اس سے پہلے کچھ منتقل نہ کریں۔", "ہم آپ کے کام کے بارے میں 10 تک سوالات پوچھتے ہیں، اور جوابات ملنے کے 2 کاروباری دنوں میں سی وی آپ کو ملتی ہے، دو بار ترمیم کے ساتھ۔"], bring: "ہمارے جواب کے بعد آپ اپنی موجودہ سی وی واٹس ایپ پر بھیجتے ہیں۔" },
    },
  }) as Record<string, FlatWords>;
  return all[of];
};
