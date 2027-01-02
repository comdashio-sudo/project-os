// Owner's order 2026-12-26 («DASHIO AI Sales Agent», point 2): whoever sends a store request and leaves an e-mail gets an immediate automatic answer: the
// request's number, the service with its approved price and days, and what happens next. It is a confirmation of their own request, never an offer.
//
// The address is typed by a visitor, so the mail could be aimed at a stranger. That is why it holds OUR words only: no name, no phone, no message and no link the
// visitor typed (nothing for a spammer to carry), it says how to ignore it, and three limits hold: two a day to one address, three an hour from one source and
// twenty-five a day in all, because one order can take three mails (the owner's, this one, the buyer's reply) and the mail plan's hundred a day, received ones
// included, also carries the sign-in codes. The limits are in memory, per running server: they slow abuse down and do not end it, and a shared count would need a new table.
import { agentSampleById } from "../shared/agentSample";
import { planHalalas, planOf, planWords, type PostsPlan } from "../shared/postsPlan";
import { randomInt } from "node:crypto";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { logError, logWarn } from "./_core/logger";
import type { Mailer, OutgoingMail } from "./_core/auth/mailer";
import { UNDER_CHECK_BUYER_MAIL } from "../shared/assistantSwitch";
import { FREE_SAMPLE, isFreeSample } from "../shared/freeSample";
import { QUICK_WORDS, quickOrder } from "../shared/quickOrder";
import { STORE_ITEMS } from "../shared/storeCatalog";
import { SITE_ORIGIN } from "../shared/storeSeo";
import { oneLaunchEach, totalNow, type LaunchRow } from "../shared/launchOffers";
import { orderedTogether, sumNow } from "../shared/staffTeam";
import { aiServiceById, flatBefore, flatById, serviceById, speedDays, speedHalalas, underCheck, flatDays, workingDays, type ServiceSpeed } from "../shared/storeServices";

const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O, 1/I/L: a number read out on the phone is written right
/** The request's number, the same in the owner's mail, on the screen and in the visitor's mail: D-261226-K7QX (Riyadh's date, then four letters by chance). */
export function newLeadRef(at: Date): string {
  const day = new Date(at.getTime() + 3 * 3_600_000).toISOString().slice(2, 10).replace(/-/g, "");
  return `D-${day}-${Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;
}

type Language = "ar" | "en" | "ur";
type Rows = Parameters<typeof speedHalalas>[2];
const amount = (halalas: number) => (halalas % 100 ? (halalas / 100).toFixed(2) : String(halalas / 100));
const WORDS = {
  ar: {
    subject: (ref: string) => `وصلنا طلبك ${ref} | متجر داشيو`, arrived: "وصلنا طلبك. هذه رسالة آلية من متجر داشيو.", ref: "رقم الطلب", item: "طلبك", general: "طلب خاص نقرؤه ونرد عليه", speed: "السرعة", speeds: { normal: "عادي", urgent: "مستعجل" },
    posts: "المنشورات", price: "السعر", money: (total: string, net: string) => `${total} ريال شامل الضريبة (${net} ريال قبلها)`, one: (total: string) => `${total} ريال شامل الضريبة`, sum: "المجموع", days: "المدة", from: "من وصول الدفع وملفاتك كاملة", quote: "نكتب لك السعر قبل أن تلتزم بشيء",
    next: "ماذا يحدث الآن", steps: ["نرد عليك خلال يوم عمل واحد (الأحد إلى الخميس) على هذا البريد.", "نكتب لك النطاق والسعر والموعد، وتوافق عليها أو تعتذر.", "بعد الاتفاق المكتوب تدفع، وترسل ملفاتك رداً على رسالتنا (حتى 15 ميجابايت في كل رسالة)، فنبدأ."],
    free: "مجاناً، بلا التزام", fromFiles: "من وصول فواتيرك", sample: ["رد على هذه الرسالة وأرفق حتى 5 فواتير، صوراً أو PDF، بشكل واحد ونص مطبوع (حتى 15 ميجابايت في كل رسالة).", "تستلم ملف Excel خلال يومي عمل من وصولها.", "تقرر بعدها: إن أردت باقي الشهر نكتب لك النطاق والسعر، وإن لم ترد فلا شيء عليك."], sampleWait: "نرد عليك خلال يوم عمل واحد (الأحد إلى الخميس) على هذا البريد، وترسل فواتيرك الخمس رداً على رسالتنا.",
    state: "الحالة", checkState: "في الفحص الأخير", check: ["نرد عليك خلال يوم عمل واحد (الأحد إلى الخميس) على هذا البريد.", "نكتب لك هل نبدأ، ومتى، وبأي سعر. ثم توافق أو تعتذر."], check0: "هذه الخدمة في فحصها الأخير. لا تدفع شيئاً ولا ترسل ملفات قبل أن نكتب لك.",
    soon: ["هذه الخدمة لم نفتح بيعها بعد. نكتب لك على هذا البريد حين تُفتح.", "لم تطلب عملاً، وليس عليك شيء."], money0: "لا تدفع شيئاً قبل أن يصلك الاتفاق مكتوباً. ويعود المبلغ كاملاً قبل بدء التنفيذ.",
    reply: "لديك سؤال أو تغيير؟ رد على هذه الرسالة وأبقِ رقم الطلب في عنوانها.",
    change: "لتغيير طلبك أرسل طلباً جديداً من المتجر واكتب فيه رقم هذا الطلب", unread: "لا نقرأ الردود على هذا البريد.", ignore: "إن لم تطلب شيئاً منا فتجاهل هذه الرسالة: كتب أحد بريدك في نموذج المتجر، ولم نضف بريدك إلى أي قائمة.",
  },
  en: {
    subject: (ref: string) => `We received your request ${ref} | DASHIO store`, arrived: "We received your request. This is an automatic message from the DASHIO store.", ref: "Request number", item: "Your request", general: "A request of your own, which we read and answer", speed: "Speed", speeds: { normal: "Standard", urgent: "Urgent" },
    posts: "Posts", price: "Price", money: (total: string, net: string) => `SAR ${total} with VAT (SAR ${net} before it)`, one: (total: string) => `SAR ${total} with VAT`, sum: "Total", days: "Time", from: "from when your payment and all your files have arrived", quote: "We write you the price before you commit to anything",
    next: "What happens now", steps: ["We answer within one business day (Sunday to Thursday), at this e-mail address.", "We write you the scope, the price and the date, and you agree or decline.", "After the written agreement you pay, send your files as a reply to our e-mail (up to 15 MB in each message), and we start."],
    free: "Free, with no obligation", fromFiles: "from when your invoices arrive", sample: ["Reply to this message and attach up to 5 invoices, as pictures or PDF, of one layout and printed (up to 15 MB in each message).", "You receive the Excel file within two business days of their arrival.", "Then you decide: for the rest of the month we write you the scope and the price, and if you do not want it you owe nothing."], sampleWait: "We answer within one business day (Sunday to Thursday), at this e-mail address, and you send your five invoices as a reply.",
    state: "State", checkState: "Under final checks", check: ["We answer within one business day (Sunday to Thursday), at this e-mail address.", "We write you whether we can start, when and at what price. Then you agree or decline."], check0: "This service is under its final checks. Pay nothing and send no files before we write to you.",
    soon: ["This service is not open for sale yet. We write to this address when it opens.", "You have ordered no work and you owe nothing."], money0: "Pay nothing before the agreement reaches you in writing. The full amount comes back before the work starts.",
    reply: "A question or a change? Reply to this message and keep the request number in its subject.",
    change: "To change your request, send a new one from the store and write this number in it", unread: "We do not read replies to this address.", ignore: "If you asked us for nothing, ignore this message: someone wrote your address in the store's form, and we have added you to no list.",
  },
  ur: {
    subject: (ref: string) => `آپ کی درخواست ${ref} مل گئی | DASHIO اسٹور`, arrived: "آپ کی درخواست مل گئی۔ یہ DASHIO اسٹور کا خودکار پیغام ہے۔", ref: "درخواست نمبر", item: "آپ کی درخواست", general: "آپ کی خاص درخواست، جسے ہم پڑھ کر جواب دیتے ہیں", speed: "رفتار", speeds: { normal: "عام", urgent: "فوری" },
    posts: "پوسٹس", price: "قیمت", money: (total: string, net: string) => `${total} ریال ٹیکس سمیت (${net} ریال اس سے پہلے)`, one: (total: string) => `${total} ریال ٹیکس سمیت`, sum: "کل", days: "مدت", from: "ادائیگی اور تمام فائلیں پہنچنے سے", quote: "کسی پابندی سے پہلے ہم قیمت لکھ کر دیتے ہیں",
    next: "اب کیا ہوگا", steps: ["ہم ایک کاروباری دن (اتوار تا جمعرات) میں اسی ای میل پر جواب دیتے ہیں۔", "ہم دائرہ، قیمت اور تاریخ لکھ کر دیتے ہیں، آپ منظور کریں یا معذرت کریں۔", "تحریری اتفاق کے بعد آپ ادائیگی کرتے اور ہماری ای میل کے جواب میں فائلیں بھیجتے ہیں (ہر پیغام میں 15 MB تک)، پھر ہم کام شروع کرتے ہیں۔"],
    free: "مفت، بغیر کسی پابندی کے", fromFiles: "انوائسز پہنچنے سے", sample: ["اس پیغام کا جواب دیں اور 5 تک انوائسز منسلک کریں، تصاویر یا PDF، ایک ہی شکل کی اور چھپی ہوئی (ہر پیغام میں 15 MB تک)۔", "ان کے پہنچنے کے بعد دو کاروباری دنوں میں Excel فائل ملتی ہے۔", "پھر آپ فیصلہ کرتے ہیں: باقی مہینے کے لیے ہم دائرہ اور قیمت لکھ کر دیتے ہیں، اور نہ چاہیں تو آپ پر کچھ واجب نہیں۔"], sampleWait: "ہم ایک کاروباری دن (اتوار تا جمعرات) میں اسی ای میل پر جواب دیتے ہیں، اور آپ جواب میں پانچ انوائسز بھیجتے ہیں۔",
    state: "حالت", checkState: "آخری جانچ میں", check: ["ہم ایک کاروباری دن (اتوار تا جمعرات) میں اسی ای میل پر جواب دیتے ہیں۔", "ہم لکھ کر بتاتے ہیں کہ شروع کر سکتے ہیں یا نہیں، کب اور کس قیمت پر۔ پھر آپ منظور کریں یا معذرت کریں۔"], check0: "یہ سروس اپنی آخری جانچ میں ہے۔ ہمارے لکھنے سے پہلے نہ کچھ ادا کریں نہ فائلیں بھیجیں۔",
    soon: ["اس سروس کی فروخت ابھی نہیں کھلی۔ کھلنے پر ہم اسی پتے پر لکھیں گے۔", "آپ نے کوئی کام نہیں منگوایا اور آپ پر کچھ واجب نہیں۔"], money0: "تحریری اتفاق ملنے سے پہلے کچھ ادا نہ کریں۔ کام شروع ہونے سے پہلے پوری رقم واپس ہوتی ہے۔",
    reply: "کوئی سوال یا تبدیلی؟ اسی پیغام کا جواب دیں اور درخواست نمبر عنوان میں رہنے دیں۔",
    change: "درخواست بدلنے کے لیے اسٹور سے نئی درخواست بھیجیں اور اس میں یہ نمبر لکھیں", unread: "ہم اس پتے پر جوابات نہیں پڑھتے۔", ignore: "اگر آپ نے ہم سے کچھ نہیں مانگا تو اسے نظر انداز کریں: کسی نے اسٹور کے فارم میں آپ کا پتہ لکھا، اور ہم نے آپ کو کسی فہرست میں شامل نہیں کیا۔",
  },
} as const;

/** صنّارة: the requests in the buyer's speciality are counted first, and the way to pay comes only if the number suits them. */
const COUNT_FIRST: Record<Language, readonly string[]> = {
  ar: ["نعدّ طلبات تخصصك في مستقل، ونرسل لك العدد مع 10 أسئلة قصيرة على هذا البريد خلال يوم عمل واحد (الأحد إلى الخميس).", "إن ناسبك العدد نكتب لك الاتفاق وطريقة الدفع. وإن لم نجد طلبات فلا نأخذ منك اشتراكاً.", "بعد وصول الدفع وإجاباتك تصلك أول رسالة في اليوم التالي في ساعتك."],
  en: ["We count the requests for your speciality on Mostaql, and send you the number with 10 short questions at this e-mail address within one business day (Sunday to Thursday).", "If the number suits you, we write you the agreement and how to pay. If we find no requests, we take no subscription from you.", "Once your payment and answers have arrived, the first mail comes the next day at your hour."],
  ur: ["ہم Mostaql پر آپ کے شعبے کے کام گن کر تعداد اور 10 مختصر سوال ایک کاروباری دن (اتوار تا جمعرات) میں اسی ای میل پر بھیجتے ہیں۔", "تعداد مناسب لگے تو ہم اتفاق اور ادائیگی کا طریقہ لکھ دیتے ہیں۔ کام نہ ملیں تو ہم آپ سے سبسکرپشن نہیں لیتے۔", "ادائیگی اور آپ کے جوابات پہنچنے کے اگلے دن آپ کے وقت پر پہلی ای میل آتی ہے۔"],
};

/** Where a customer's reply goes: the store's own receiving address, on the sending domain. The customer watch reads it every two hours in the day (marked test mails arrived
 *  there on 2026-12-26, one with a 15 MB file). Setting STORE_REPLY_TO to another address changes it, and to «off» says that replies are not read. */
export function replyAddress(env: NodeJS.ProcessEnv): string | null {
  const set = (env.STORE_REPLY_TO ?? "").trim().toLowerCase();
  return set === "off" ? null : /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/.test(set) ? set : "orders@mail.tasleemsa.com";
}

/** `replyTo`: a reply reaches an inbox we read. The price is worked out here from the service and its speed, never taken from the page. */
export function buildLeadConfirmation(lead: { ref: string; product: string; /** Services at one price ordered with it (storeLeads.ts). */ also?: readonly string[]; /** The posts calculator (shared/postsPlan.ts). */ plan?: PostsPlan; speed?: ServiceSpeed; language: Language }, to: string, rows: Rows = [], replyTo: string | null = null): OutgoingMail {
  const t = WORDS[lead.language], language = lead.language, speed = lead.speed ?? "normal";
  const service = serviceById(lead.product), flat = flatById(lead.product), ai = service ? null : aiServiceById(lead.product), item = STORE_ITEMS.find(one => one.id === lead.product);
  const free = isFreeSample(lead.product); // the free sample: no price and no payment, and the invoices may come as a reply at once
  const agent = agentSampleById(lead.product); // one sample of an agent before the payment (shared/agentSample.ts)
  const name = free ? FREE_SAMPLE.name[language] : agent ? agent.name[language] : (service ?? flat ?? ai)?.name[language] ?? (item ? item.name[language] || item.name.en : t.general);
  const checking = underCheck(service?.id); // its quality verdict is not in: no price, no days and nothing about paying or files, as nothing is agreed or promised yet
  const net = service ? speedHalalas(service, speed, rows) : 0;
  const launchRows = rows as readonly LaunchRow[], together = orderedTogether(lead.product, lead.also), all = sumNow(together, launchRows);
  const plan = planOf(lead.product, lead.plan), flatTotal = plan ? planHalalas(plan) : flat ? totalNow(flat, launchRows) : 0;
  const quick = flat && together.length <= 1 ? quickOrder(flat.id) : null, q = QUICK_WORDS[language]; // a small service with a fixed scope: this mail is the written confirmation of it
  const facts: [string, string][] = together.length > 1 ? [
    [t.ref, lead.ref], ...together.map((one): [string, string] => [one.name[language], `${t.one(amount(totalNow(one, launchRows)))}${language === "en" ? ", " : "، "}${flatDays(one, language)}`]), [t.sum, t.money(amount(all), amount(flatBefore({ totalHalalas: all })))], [t.days, t.from],
  ] : [
    [t.ref, lead.ref], [t.item, plan ? aiServiceById(flat!.of)!.name[language] : name], ...(plan ? [[t.posts, planWords(plan)[language]]] as [string, string][] : []), ...(quick ? [[q.gets, quick.gets[language]]] as [string, string][] : []),
    ...(agent ? [[t.price, t.free]] as [string, string][] : free ? [[t.price, t.free], [t.days, `${workingDays(FREE_SAMPLE.days, language)} ${t.fromFiles}`]] as [string, string][] : checking ? [[t.speed, t.speeds[speed]], [t.state, t.checkState], [t.price, t.quote]] as [string, string][] : service ? [[t.speed, t.speeds[speed]], [t.price, t.money(amount(net + Math.round((net * 15) / 100)), amount(net))], [t.days, `${workingDays(speedDays(service, speed), language)} ${t.from}`]] as [string, string][] : flat ? [[t.price, t.money(amount(flatTotal), amount(flatBefore({ totalHalalas: flatTotal })))], [t.days, `${flatDays(flat, language)} ${quick ? q.from : t.from}${flat.hours ? q.anyDay : ""}`]] as [string, string][] : ai?.state === "soon" ? [] : [[t.price, t.quote]] as [string, string][]),
  ];
  const soon = ai?.state === "soon", steps: readonly string[] = agent ? agent.steps[language] : free ? (replyTo ? t.sample : [t.sampleWait, ...t.sample.slice(1)]) : soon ? t.soon : checking ? t.check : quick ? [...q.steps(quick.bring[language], null), quick.asks ? `${quick.asks[language]} ${q.begin}` : q.begin] : flat?.of === "SINNARA" ? COUNT_FIRST[language] : t.steps, link = `${SITE_ORIGIN}/services`;
  const change = replyTo ? t.reply : `${t.change}: ${link}`, money = soon || free || agent ? "" : checking ? t.check0 : quick ? `${q.written}${oneLaunchEach(flat!.id) && totalNow(flat!, rows as readonly LaunchRow[]) < flat!.totalHalalas ? ` ${q.firstOnly(amount(totalNow(flat!, rows as readonly LaunchRow[])), amount(flat!.totalHalalas))}` : ""}` : t.money0, tail = [...(money ? [money] : []), change, ...(replyTo ? [] : [t.unread]), t.ignore];
  const text = [t.arrived, "", ...facts.map(([label, value]) => `${label}: ${value}`), "", `${t.next}:`, ...steps.map((step, at) => `${at + 1}. ${step}`), "", ...tail].join("\n");
  const rtl = language !== "en", p = (inner: string, style = "margin:0 0 10px") => `<p style="${style}">${inner}</p>`;
  // every word in the HTML is ours (the texts above and the store's own names), so there is nothing of the visitor's to escape
  const html = `<div dir="${rtl ? "rtl" : "ltr"}" lang="${language}" style="font-family:Tahoma,Arial,sans-serif;font-size:16px;line-height:1.8;color:#102440;max-width:560px">${p(`<b>${t.arrived}</b>`)}<table role="presentation" style="border-collapse:collapse;margin:0 0 14px">${facts.map(([label, value]) => `<tr><td style="padding:4px 0;color:#5a6b80;vertical-align:top">${label}</td><td style="padding:4px 14px"><b><bdi>${value}</bdi></b></td></tr>`).join("")}</table>${p(`<b>${t.next}</b>`, "margin:0 0 4px")}<ol style="margin:0 0 14px;padding-inline-start:22px">${steps.map(step => `<li>${step}</li>`).join("")}</ol>${money ? p(`<b>${money}</b>`) : ""}${p(replyTo ? `<b>${t.reply}</b>` : `${t.change}: <a href="${link}">${link}</a>`)}${p([replyTo ? "" : t.unread, t.ignore].filter(Boolean).join(" "), "margin:14px 0 0;color:#5a6b80;font-size:13px")}</div>`;
  return { to, subject: t.subject(lead.ref), text, html, ...(replyTo ? { replyTo } : {}) };
}

const limits = () => ({ to: createRateLimiter({ windowMs: 24 * 60 * 60_000, max: 2 }), from: createRateLimiter({ windowMs: 60 * 60_000, max: 3 }), overall: createRateLimiter({ windowMs: 24 * 60 * 60_000, max: 25 }) });
let limiter = limits();
export function resetConfirmationLimitsForTests() { limiter = limits(); }

/** Sends it, or quietly does not (over a limit, no sender, a refused address). The request itself has already reached the store, so this never fails it; the answer
 *  only says whether the visitor may be told to look in their inbox. */
export async function sendLeadConfirmation(lead: Parameters<typeof buildLeadConfirmation>[0] & { email: string }, address: string, mailer: Mailer | null, rows: Rows, env: NodeJS.ProcessEnv): Promise<boolean> {
  const to = lead.email.trim().toLowerCase();
  if (!to || !mailer || (!UNDER_CHECK_BUYER_MAIL && underCheck(lead.product))) return false;
  if (!limiter.from.hit(address || "unknown") || !limiter.to.hit(to) || !limiter.overall.hit("all")) { logWarn("store confirmation not sent: over a limit", {}); return false; }
  try { await mailer.send(buildLeadConfirmation(lead, to, rows, replyAddress(env))); return true; } catch (error) { logError("store confirmation e-mail failed", error); return false; }
}
