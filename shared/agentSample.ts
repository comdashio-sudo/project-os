// One sample before the payment, for each of the two agents (owner, 2027-01-02, 02:53 Riyadh, «موافق» to: the first 20 people only, once for each): he sees the result on his own work, then
// pays. مغناطيس makes one post from his product's photo with our mark on it; صنّارة sends how many requests fit him today and the title of one, with no link. No card and no subscription,
// and the address is used for this request alone. The button goes when twenty have asked: take the service out of AGENT_SAMPLES_OPEN by hand.
import type { ServiceWords } from "./storeServices";

export const AGENT_SAMPLES_OPEN: readonly string[] = ["MARKETING_STAFF", "SINNARA"];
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
  { id: "SINNARA_SAMPLE", of: "SINNARA", subject: "عينة صنّارة",
    name: { ar: "عينة صنّارة: كم طلباً يناسبك اليوم", en: "Sinnara sample: how many requests fit you today", ur: "صنّارہ کا نمونہ: آج کتنے کام آپ کے مناسب ہیں" },
    what: { ar: "عدد الطلبات المناسبة لك في مستقل اليوم، وعنوان واحد منها بلا رابط.", en: "How many requests on Mostaql fit you that day, and the title of one of them, without its link.", ur: "اس دن Mostaql پر آپ کے مناسب کاموں کی تعداد، اور ان میں سے ایک کا عنوان، لنک کے بغیر۔" },
    steps: {
      ar: ["نعدّ الطلبات المناسبة لتخصصك في مستقل.", "نرسل لك على بريدك عددها وعنوان واحد منها، بلا رابط.", "إن ناسبك العدد تطلب صنّارة. وإن لم يناسبك فلا شيء عليك."],
      en: ["We count the requests on Mostaql that fit your speciality.", "We send their number and the title of one of them to your e-mail, without its link.", "If the number suits you, you order Sinnara. If not, you owe nothing."],
      ur: ["ہم Mostaql پر آپ کے شعبے کے مناسب کام گنتے ہیں۔", "تعداد اور ایک کام کا عنوان، لنک کے بغیر، آپ کی ای میل پر بھیجتے ہیں۔", "تعداد مناسب لگے تو صنّارہ منگوائیں۔ ورنہ آپ پر کچھ واجب نہیں۔"],
    },
    todo: "عدّ طلبات تخصصه اليوم، وأرسل له العدد وعنواناً واحداً بلا رابط." },
];
export const agentSampleById = (id: string | null | undefined) => AGENT_SAMPLES.find(sample => sample.id === id) ?? null;
/** The sample a service offers today. */
export const agentSampleOf = (of: string) => (AGENT_SAMPLES_OPEN.includes(of) ? AGENT_SAMPLES.find(sample => sample.of === of) ?? null : null);
