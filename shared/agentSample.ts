// One sample before the payment (owner, 2027-01-02, 02:53 Riyadh, «موافق» to: the first 20 people only, once for each): he sees the result on his own work, then pays. مغناطيس makes one post
// from his product's photo with our mark on it. No card and no subscription, and the address is used for this request alone. The button goes when twenty have asked: take the service out of
// AGENT_SAMPLES_OPEN by hand. صنّارة's sample (a count of requests) went on 2027-01-02, with its source (flatOpen.ts FLAT_WAITING).
import type { ServiceWords } from "./storeServices";

export const AGENT_SAMPLES_OPEN: readonly string[] = ["MARKETING_STAFF"];
export const AGENT_SAMPLE_FIRST = 20;
type AgentSample = { id: string; of: string; /** The subject the store's mailbox sorts by. */ subject: string; name: ServiceWords; what: ServiceWords; /** What happens after the request, in the page's answer and in his mail. */ steps: Readonly<Record<keyof ServiceWords, readonly string[]>>; /** For us, in the store's mail. */ todo: string };
export const AGENT_SAMPLES: readonly AgentSample[] = [
  { id: "MAGNET_SAMPLE", of: "MARKETING_STAFF", subject: "عينة مغناطيس",
    name: { ar: "عينة مغناطيس: منشور واحد من صورة منتجك", en: "Magnet sample: one post from your product's photo", ur: "مقناطیس کا نمونہ: آپ کی پروڈکٹ کی تصویر سے ایک پوسٹ" },
    what: { ar: "منشور واحد من صورة منتجك، وعليه شعار داشيو.", en: "One post from your product's photo, with the DASHIO logo on it.", ur: "آپ کی پروڈکٹ کی تصویر سے ایک پوسٹ، اس پر DASHIO کا لوگو۔" },
    steps: {
      ar: ["رد على رسالتنا في بريدك وأرفق صورة واحدة لمنتجك، مع اسمه وسعره.", "نصمم لك منشوراً واحداً وعليه شعارنا، ونرسله على بريدك.", "إن أعجبك تطلب الباقة التي تريدها. وإن لم يعجبك فلا شيء عليك."],
      en: ["Reply to our message in your inbox and attach one photo of your product, with its name and price.", "We design one post with our logo on it and send it to your e-mail.", "If you like it, you order the package you want. If not, you owe nothing."],
      ur: ["اپنے ان باکس میں ہمارے پیغام کا جواب دیں اور پروڈکٹ کی ایک تصویر، نام اور قیمت کے ساتھ منسلک کریں۔", "ہم اپنے لوگو کے ساتھ ایک پوسٹ بنا کر آپ کی ای میل پر بھیجتے ہیں۔", "پسند آئے تو پیکج منگوائیں۔ نہ آئے تو آپ پر کچھ واجب نہیں۔"],
    },
    todo: "اصنع منشوراً واحداً من صورته وعليه شعار داشيو، وأرسله على بريده. الصورة تصل رداً على رسالتنا." },
];
export const agentSampleById = (id: string | null | undefined) => AGENT_SAMPLES.find(sample => sample.id === id) ?? null;
/** The sample a service offers today. */
export const agentSampleOf = (of: string) => (AGENT_SAMPLES_OPEN.includes(of) ? AGENT_SAMPLES.find(sample => sample.of === of) ?? null : null);
