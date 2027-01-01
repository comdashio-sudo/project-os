// Owner, 2026-12-26 (agreed to the coordinator's limited offer «أول 5 فواتير مجاناً»): a shop sees its own five invoices in Excel before it pays for the rest of the
// month at the service's normal price. One place holds the offer's code, its limits, its end and its words: the documents page, the order form, both mails
// (server/storeLeads.ts, leadConfirmation.ts) and the store's assistant read it from here.
// It was to end after January 4, 2027 (Riyadh). The owner ended it on January 2 («لا نقدم اي شي مجاني بدون اشتراك»): `ends` is the first moment of that day. A shop that asked
// before it is honoured. It also closes by FREE_SAMPLE_TAKEN here, or without a new build by
// STORE_FREE_SAMPLE=off on the server, which the store's price query carries to the page. No counter is shown: we state the limit, never how many are left.
import { serviceById, type ServiceWords } from "./storeServices";

export const FREE_SAMPLE_TAKEN = false;
export const FREE_SAMPLE = {
  id: "DOCS_FREE_SAMPLE", service: "DOCS_TO_EXCEL_100", invoices: 5, shops: 10, days: 2,
  /** the first moment it is over: January 2, 2027, midnight in Riyadh */
  ends: Date.parse("2027-01-01T21:00:00Z"),
  name: { ar: "عينة مجانية: أول 5 فواتير إلى Excel", en: "Free sample: your first 5 invoices in Excel", ur: "مفت نمونہ: آپ کی پہلی 5 انوائسز Excel میں" } satisfies ServiceWords,
} as const;

/** Whether it is offered now. `env`: on the server only. */
export const freeSampleOpen = (at: Date | number, env: { STORE_FREE_SAMPLE?: string } = {}) => !FREE_SAMPLE_TAKEN && (env.STORE_FREE_SAMPLE ?? "").trim().toLowerCase() !== "off" && Number(at) < FREE_SAMPLE.ends;
export const isFreeSample = (id: string | null | undefined) => id === FREE_SAMPLE.id;

/** The conditions, each a line of its own, in the order a shop asks about them. */
export const FREE_SAMPLE_TERMS: Readonly<Record<"ar" | "en" | "ur", readonly string[]>> = {
  ar: ["عينة واحدة لكل منشأة، حتى 5 فواتير.", "الفواتير بشكل واحد ونصها مطبوع، لا بخط اليد.", "تستلم الملف خلال يومي عمل من وصول فواتيرك.", "لا تدفع شيئاً، ولست ملزماً بشيء بعدها.", "العرض حتى 4 يناير 2027، أو حتى تأخذه 10 منشآت."],
  en: ["One sample for each business, up to 5 invoices.", "Invoices of one layout, printed and not handwritten.", "You receive the file within two business days of your invoices arriving.", "Nothing to pay, and no obligation afterwards.", "Until January 4, 2027, or until 10 businesses have taken it."],
  ur: ["ہر کاروبار کے لیے ایک نمونہ، 5 انوائسز تک۔", "انوائسز ایک ہی شکل کی اور چھپی ہوئی ہوں، ہاتھ سے لکھی نہیں۔", "انوائسز پہنچنے کے بعد دو کاروباری دنوں میں فائل ملتی ہے۔", "کچھ ادا نہیں کرنا، اور بعد میں کوئی پابندی نہیں۔", "4 جنوری 2027 تک، یا 10 کاروباروں کے لینے تک۔"],
};
export const freeSampleService = () => serviceById(FREE_SAMPLE.service)!;
