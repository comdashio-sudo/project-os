// The automatic answer to one private message (owner's order 2026-12-28: customers write to us on Instagram too, and he does not sit on messages).
// One message in, one answer out, and nothing is remembered: the words of shared/salesAssistant.ts find what the message could mean, and the answer shows the nearest
// services with the store's own price and page. It never decides for the customer (a word list alone went wrong in 17 of 54 fresh messages, release test 2026-12-27),
// says it is automatic in every message, gives no account number, no discount and no date of its own, and takes no order: the order is the form on the service's page.
import { ASSISTANT_ANSWERS } from "./assistantAnswers";
import { latinDigits } from "./latinDigits";
import { ASSISTANT_PATH, FIRST, INSTEAD, NEEDS, sameTarget, understand, type AnswerId, type Target } from "./salesAssistant";
import { salesLine, type SalesLine } from "./salesCatalog";
import { SITE_ORIGIN } from "./storeSeo";

export type ChatLanguage = "ar" | "en" | "ur";
export type PriceRows = Parameters<typeof salesLine>[2];
/** `person`: the message needs one of us, so the owner's mail says so. `about`: the services shown, for the follow-up board. */
export type MessageReply = { text: string; language: ChatLanguage; person: boolean; about: string[] };

/** Instagram takes a text of 1,000 bytes at most; an Arabic letter is two. */
export const MESSAGE_BYTES = 1000;
export const bytesOf = (text: string) => new TextEncoder().encode(text).length;

/** What opens every automatic message. The receiver also knows our own automatic messages by it, and a message of ours without it was written by a person. */
export const CHAT_LABEL: Readonly<Record<ChatLanguage, string>> = { ar: "مساعد داشيو الآلي:", en: "DASHIO automatic assistant:", ur: "داشیو کا خودکار معاون:" };
export const isAutomatic = (text: string) => Object.values(CHAT_LABEL).some(label => text.startsWith(label));

const WORDS = {
  ar: {
    near: "الأقرب لما كتبته:", else: "إن لم يكن هذا ما تريد، فاكتب طلبك هنا ونرد عليك خلال يوم عمل واحد:", scope: "ما يشمله السعر ونموذج الطلب في صفحة الخدمة.",
    lost: "لم أفهم طلبك من رسالتك. اختر أو اكتبه هنا، ونرد عليك خلال يوم عمل واحد:", person: "هذا يحتاج رداً منا نحن. اترك بريدك واكتب التفاصيل هنا، ونرد عليك خلال يوم عمل واحد:", media: "أقرأ النص فقط، ولا أفتح الصور أو الصوت. اكتب ما تحتاجه هنا، أو في هذه الصفحة:",
    show: "تجد كل خدمة وسعرها ونموذجها هنا:", from: "من", total: (amount: string) => `${amount} ريال شامل الضريبة`, quote: "بعرض سعر مكتوب", soon: "لم نفتح بيعها بعد", checking: "في الفحص الأخير، نكتب لك السعر والموعد", tryIt: "أداة تجربتها مجانية اليوم", example: "أداة تعمل على مثال جاهز فقط", sale: "أداة تعمل بها بنفسك", company: "منصة لإدارة مشاريع شركتك", choose: "اختر منها ما يناسبك",
  },
  en: {
    near: "The nearest to what you wrote:", else: "If this is not it, write your request here and we answer within one business day:", scope: "What the price covers and the order form are on the service's page.",
    lost: "I could not tell what you need from your message. Choose or write it here, and we answer within one business day:", person: "This needs one of us. Leave your e-mail and the details here, and we answer within one business day:", media: "I read text only and cannot open pictures or sound. Write what you need here, or on this page:",
    show: "Every service with its price and sample:", from: "from", total: (amount: string) => `${amount} SAR with VAT`, quote: "on a written quote", soon: "not open for sale yet", checking: "in its final check, we write you the price and date", tryIt: "a tool, free to try today", example: "a tool on a ready example only", sale: "a tool you use yourself", company: "A platform to run your company's projects", choose: "choose what fits",
  },
  ur: {
    near: "آپ کی بات کے قریب ترین:", else: "اگر یہ نہیں چاہیے تو اپنی درخواست یہاں لکھیں، ہم ایک کاروباری دن میں جواب دیتے ہیں:", scope: "قیمت میں کیا شامل ہے اور آرڈر فارم، دونوں سروس کے صفحے پر ہیں۔",
    lost: "آپ کے پیغام سے سمجھ نہیں آیا کہ کیا چاہیے۔ یہاں چنیں یا لکھیں، ہم ایک کاروباری دن میں جواب دیتے ہیں:", person: "اس کا جواب ہم خود دیں گے۔ اپنی ای میل اور تفصیل یہاں لکھیں، ہم ایک کاروباری دن میں جواب دیتے ہیں:", media: "میں صرف تحریر پڑھتا ہوں، تصویر یا آواز نہیں کھولتا۔ جو چاہیے یہاں لکھیں، یا اس صفحے پر:",
    show: "ہر سروس، قیمت اور نمونہ یہاں ہے:", from: "سے شروع:", total: (amount: string) => `${amount} ریال ٹیکس سمیت`, quote: "قیمت لکھ کر دیتے ہیں", soon: "فروخت ابھی نہیں کھلی", checking: "آخری جانچ میں ہے، قیمت اور تاریخ لکھ کر دیں گے", tryIt: "ٹول، آج مفت آزمائیں", example: "ٹول، صرف تیار مثال پر", sale: "ٹول جو آپ خود استعمال کرتے ہیں", company: "آپ کی کمپنی کے منصوبوں کا پلیٹ فارم", choose: "جو مناسب ہو چنیں",
  },
} as const;

/** The language they wrote in; words with no letters of ours are answered in Arabic. */
export function languageOf(text: string): ChatLanguage {
  if (/[ٹڈڑںے]/.test(text)) return "ur";
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  return /[a-z]{2}/i.test(text) ? "en" : "ar";
}

// Someone who has paid, or complains, is never told «you pay nothing now» by a machine: one of us reads it.
const TROUBLE = /(^|[\s،.!؟?])(و?دفعت|و?حولت|و?حوّلت|سددت|شكوى|اشتكي|أشتكي|نصاب(ين)?|نصب|احتيال|بلاغ|محامي|ما\s?وصل(ني|تني)?|لم\s?(يصل|تصل)(ني)?|وين\s?(طلبي|فلوسي)|زعلان|سيئ[ةه]?|غلط\s?في\s?(الملف|الشغل))(?=$|[\s،.!؟?])|\b(i\s?(have\s)?(already\s)?(paid|transferred)|complain(t|ing)?|scam(med)?|fraud|lawyer|never (arrived|received)|not received|where is my (money|order|file))\b|(ادائیگی کر دی|شکایت|دھوکہ)/i;
/** Questions a machine cannot answer about one customer. */
const OURS: readonly AnswerId[] = ["human", "order"];

const amount = (halalas: number) => (halalas % 100 ? (halalas / 100).toFixed(2) : String(halalas / 100)).replace(/\B(?=(\d{3})+(?!\d))/, ",");
const priceOf = (line: SalesLine, language: ChatLanguage): string => {
  const t = WORDS[language];
  if (line.state === "quote") return t.quote;
  if (line.state === "soon") return t.soon;
  if (line.state === "try") return t.tryIt;
  if (line.state === "example") return t.example;
  if (line.state === "sale") return t.sale;
  if (line.checking) return t.checking;
  const totals = line.prices.map(price => price.total), least = Math.min(...totals);
  return totals.length ? `${totals.some(total => total !== least) ? `${t.from} ` : ""}${t.total(amount(least))}` : t.quote;
};
/** «How many pages?» comes before the service, so its price is read from the smallest package itself. */
const DOCS: Target = { kind: "service", id: "DOCS_TO_EXCEL_100" };
type Option = { id: string; name: string; note: string; path: string; priced: boolean };
function optionOf(target: Target, language: ChatLanguage, rows: PriceRows): Option | null {
  const t = WORDS[language];
  if (target.kind === "company") return { id: "COMPANY", name: t.company, note: t.quote, path: "/for-companies", priced: false };
  if (target.kind === "need") {
    const choice = [...FIRST.choices, ...Object.values(NEEDS).flatMap(need => need.choices)].find(one => one.to?.kind === "need" && one.to.id === target.id);
    // the lowest approved price among the services this need leads to, said as «from»
    const totals = [...NEEDS[target.id].choices, ...(target.id === "docs" ? [{ to: DOCS }] : [])].flatMap(({ to }) => { const line = to?.kind === "service" ? salesLine("service", to.id, rows, to.page) : null; return line?.state === "order" && !line.checking ? line.prices.map(price => price.total) : []; });
    return choice ? { id: target.id, name: choice.say[language], note: totals.length ? `${t.from} ${t.total(amount(Math.min(...totals)))}` : t.choose, path: `${ASSISTANT_PATH}?need=${target.id}`, priced: totals.length > 0 } : null;
  }
  const line = salesLine(target.kind, target.id, rows, target.kind === "service" ? target.page : undefined);
  return line && { id: line.id, name: line.name[language], note: priceOf(line, language), path: line.path, priced: line.state === "order" && !line.checking };
}

/** The answer to one message. `readable` is false when it carries no text (a picture, a voice note, a sticker). */
export function replyToMessage(raw: string, readable = true, rows: PriceRows = []): MessageReply {
  const text = raw.trim(), language = languageOf(text), t = WORDS[language], say = ASSISTANT_ANSWERS[language], home = `${SITE_ORIGIN}${ASSISTANT_PATH}`;
  const compose = (...parts: string[]) => [CHAT_LABEL[language], ...parts.filter(Boolean)].join("\n");
  if (!readable || !text) return { text: compose(t.media, home), language, person: true, about: [] };
  const heard = understand(text);
  if (TROUBLE.test(text) || (heard.answer && OURS.includes(heard.answer))) return { text: compose(t.person, home), language, person: true, about: [] };
  // beside a service that is not open yet stands what does the same job today (the free CV beside the CV written for them)
  const near = heard.near.flatMap(target => { const other = target.kind === "ai" ? INSTEAD[target.id] : undefined; return other ? [target, other] : [target]; }).filter((one, at, list) => list.findIndex(two => sameTarget(one, two)) === at);
  const options = near.map(target => optionOf(target, language, rows)).filter((one): one is Option => one !== null).slice(0, 3);
  // an answer that only says «tell me what you need» adds nothing beside the services themselves
  const answer = heard.answer && !(options.length && ["hello", "price", "samples", "thanks"].includes(heard.answer)) ? say[heard.answer] : "";
  if (!options.length) {
    if (heard.answer) return { text: compose(answer, heard.answer === "thanks" ? "" : `${t.show}\n${home}`), language, person: false, about: [] };
    return { text: compose(t.lost, home), language, person: true, about: [] };
  }
  // the nearest first; what does not fit in one message is left out from the end, never cut in the middle
  for (let count = options.length; count > 0; count--) {
    const shown = options.slice(0, count), list = shown.map((one, index) => `${index + 1}. ${one.name}${language === "en" ? ", " : "، "}${one.note}\n${SITE_ORIGIN}${one.path}`).join("\n");
    for (const extra of shown.some(one => one.priced) ? [t.scope, ""] : [""]) {
      const whole = compose(answer, t.near, list, extra, `${t.else}\n${home}`);
      if (bytesOf(whole) <= MESSAGE_BYTES) return { text: whole, language, person: false, about: shown.map(one => one.id) };
    }
  }
  return { text: compose(answer, `${t.show}\n${home}`), language, person: false, about: [options[0].id] };
}

/** Their words as our mail carries them: short, on one line, with any long number (a card, an account, an identity) taken out. */
export const forOurMail = (text: string) => latinDigits(text).replace(/\bSA\d{2}[\s\d-]{12,}/gi, "[رقم حُذف]").replace(/\d(?:[\s-]?\d){12,}/g, "[رقم حُذف]").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 400);
