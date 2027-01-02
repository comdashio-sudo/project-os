// Coordinator's order 2026-12-23, on the owner's «ابدأ بما تراه مناسب»: every product page and the store's first page carry a short form, so a visitor who
// wants a product leaves a name and a mobile number instead of a TikTok message that nobody can read. The lead goes at once by e-mail to the owner's own
// inbox (OWNER_EMAIL), through the store's existing sender (SMTP, server/_core/auth/mailer.ts): no paid service and no new table. A database copy of each lead
// needs a production migration, which waits for the owner's word; until then a failed send is said to the visitor, who still has the TikTok button.
// Abuse: a hidden field that a person never fills (a bot that fills it gets a calm "received" and nothing is sent), and two in-memory limits per instance.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { getDb, rowsAffected } from "./_core/database";
import { logError, logWarn } from "./_core/logger";
import { mailerFromEnv } from "./emailNotifications";
import { newLeadRef, sendLeadConfirmation, replyAddress } from "./leadConfirmation";
import { latinDigits } from "../shared/latinDigits";
import { FREE_SAMPLE, freeSampleOpen, isFreeSample } from "../shared/freeSample";
import { STORE_ITEMS } from "../shared/storeCatalog";
import { LAUNCH_OPEN, totalNow, type LaunchRow } from "../shared/launchOffers";
import { quickOrder } from "../shared/quickOrder";
import { aiServiceById, flatById, serviceById, speedDays, speedHalalas, underCheck, flatDays, workingDays, type ServiceSpeed } from "../shared/storeServices";
import { orderedTogether, sumNow } from "../shared/staffTeam";
import { agentSampleById, AGENT_SAMPLE_FIRST, AGENT_SAMPLES_OPEN } from "../shared/agentSample";
import { APP_NAMES, appsOf, PICTURE_APPS, type PictureApp } from "../shared/publishApps";
import { PLAN_ON, planDaily, planHalalas, planOf, planOffer, planOrders, planSingles, planWords, type PostsPlan } from "../shared/postsPlan";
import { validPostCode } from "../shared/postCode";

export const STORE_LEAD_GENERAL = "STORE";

export const storeLeadInput = z.object({
  name: z.string().trim().min(2).max(80),
  // the store's general request leaves a number; an order for a done-for-you service leaves an e-mail address, where we answer and where the files come from, and a
  // number only if the buyer wants to. One of the two must be there (submitStoreLead).
  phone: z.union([z.literal(""), z.string().trim().min(8).max(24)]).optional().default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).optional().default(""),
  product: z.string().regex(/^[A-Z0-9_-]{2,40}$/),
  message: z.string().trim().max(3500).optional().default(""), // a job advert pasted with a CV order (2026-12-30); the forms ask for 500 elsewhere
  also: z.array(z.string().regex(/^[A-Z0-9_-]{2,40}$/)).max(4).optional().default([]), // other services at one price ordered with it (the team of three, shared/staffTeam.ts)
  plan: z.object({ tiktok: z.enum(PLAN_ON).optional(), instagram: z.enum(PLAN_ON).optional() }).strict().optional(), // the posts calculator (shared/postsPlan.ts): the numbers only, its price is worked out here
  app: z.enum(PICTURE_APPS).optional(), // مغناطيس: the one app a package is ordered for (the calculator says it in `plan`)
  speed: z.enum(["normal", "urgent"]).optional(), // a done-for-you service's speed; its price is worked out here, never taken from the page
  language: z.enum(["ar", "en", "ur"]).default("ar"),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_-]*$/).optional(),
  referrer: z.string().trim().max(80).optional().default(""), // who sent him: a subscriber who brings another gets two more weeks once the new one has paid
  website: z.string().max(200).optional().default(""), // the hidden field
}).strict();
export type StoreLeadInput = z.input<typeof storeLeadInput>;

/** The number as digits only, with Saudi local numbers (05xxxxxxxx) written as 9665xxxxxxxx; null when it is not a phone number. */
export function normalizeLeadPhone(raw: string): string | null {
  const plus = raw.trim().startsWith("+");
  let digits = latinDigits(raw).replace(/[\s()-]/g, "").replace(/^\+/, "");
  if (!/^\d+$/.test(digits)) return null;
  if (!plus && digits.startsWith("00")) digits = digits.slice(2);
  else if (!plus && /^05\d{8}$/.test(digits)) digits = `966${digits.slice(1)}`;
  else if (!plus && /^5\d{8}$/.test(digits)) digits = `966${digits}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);
// a line break or a control character in a subject is never passed on
const oneLine = (text: string) => text.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();

const limits = () => ({ perAddress: createRateLimiter({ windowMs: 10 * 60_000, max: 5 }), overall: createRateLimiter({ windowMs: 60 * 60_000, max: 120 }) });
let limiter = limits();
export function resetStoreLeadLimitsForTests() { limiter = limits(); intentLimiter = intentLimits(); ratingLimiter = ratingLimits(); cvLimiter = cvLimits(); }

/** Which of our posts the request came from (shared/postCode.ts), the same words in every request so the daily count can find them. */
const postLine = (post: unknown) => `رمز المنشور: ${validPostCode(post) ?? "غير معروف"}`;

type PriceRows = Parameters<typeof speedHalalas>[2];
const riyals = (halalas: number) => `${halalas % 100 ? (halalas / 100).toFixed(2) : halalas / 100} ريال`;
const SPEED_LABEL: Record<ServiceSpeed, string> = { normal: "عادي", urgent: "مستعجل" };

export function buildLeadEmail(lead: { name: string; phone?: string | null; email?: string; product: string; message: string; language: string; page?: string; speed?: ServiceSpeed; post?: unknown; ref?: string; also?: readonly string[]; plan?: PostsPlan; app?: PictureApp; referrer?: string }, to: string, at: Date, rows: PriceRows = []) {
  const plan = planOf(lead.product, lead.plan), agent = agentSampleById(lead.product); // one sample of an agent before the payment: no price, no order
  // the product's own Arabic name and its code (coordinator's buyer check 2026-12-23: a request from a try-out page arrived as «المتجر عموماً»)
  // a done-for-you service (owner, 2026-12-24, /services) by its Arabic name, the chosen speed first; the price and days of that speed follow, so the answer
  // can be written from the mail. An AI service on quote has no price to state, and one in development only wants to be told when it opens.
  // a service at one price that holds the VAT (FLAT_SERVICES) has one speed: the mail states the same total as its page and its form, and nothing is added to it
  const flat = flatById(lead.product), free = isFreeSample(lead.product);
  const service = serviceById(lead.product), ai = service || flat ? null : aiServiceById(lead.product), speed = lead.speed ?? "normal";
  const done = service ?? flat ?? ai, named = free ? FREE_SAMPLE.name.ar : agent ? agent.name.ar : done ? `خدمة: ${done.name.ar}` : STORE_ITEMS.find(item => item.id === lead.product)?.name.ar;
  const product = lead.product === STORE_LEAD_GENERAL ? "المتجر عموماً" : named ? `${named} (${lead.product})` : lead.product;
  const first = free ? "عينة مجانية — " : service ? `${SPEED_LABEL[speed]} — ` : ai?.state === "soon" ? "تنبيه عند الفتح — " : ai ? `عرض سعر، ${SPEED_LABEL[speed]} — ` : "";
  const together = orderedTogether(lead.product, lead.also); // the team of three in one request
  const subject = agent ? oneLine(`${agent.subject} — ${lead.name}`).slice(0, 180) : oneLine(`مهتم جديد في متجر داشيو: ${first}${product}${together.length > 1 ? ` + ${together.length - 1}` : ""} — ${lead.name}`).slice(0, 180);
  const price = service ? speedHalalas(service, speed, rows) : 0;
  const lines = [
    lead.ref ? `رقم الطلب: ${lead.ref}` : "",
    `الاسم: ${lead.name}`,
    lead.email ? `البريد: ${lead.email}` : "",
    lead.phone ? `الجوال${lead.email ? "" : " أو واتساب"}: +${lead.phone}` : "",
    `المنتج: ${product}`,
    free ? `عينة مجانية: بلا سعر ولا التزام، حتى ${FREE_SAMPLE.invoices} فواتير بشكل واحد ونص مطبوع، والنتيجة خلال يومي عمل من وصولها. عينة واحدة لكل منشأة: تأكد أنه لم يأخذها قبل ذلك.` : "",
    agent ? `عينة قبل الدفع: ${agent.todo} لأول ${AGENT_SAMPLE_FIRST} شخصاً، مرة لكل واحد: تأكد أنه لم يأخذها قبل ذلك. بريده لهذا الطلب فقط.` : "",
    service ? `السرعة: ${SPEED_LABEL[speed]}` : "",
    service ? `السعر المعتمد: ${riyals(price)} قبل الضريبة، و${riyals(price + Math.round((price * 15) / 100))} شامل الضريبة، والمدة ${workingDays(speedDays(service, speed), "ar")} من الدفع واكتمال الملفات` : "",
    service && underCheck(service.id) ? "الخدمة في الفحص الأخير: اكتب له هل نبدأ ومتى قبل أي اتفاق، ولا تطلب دفعاً قبل حكم الجودة." : "",
    plan ? `اختار في الحاسبة: ${planWords(plan).ar}. هذا العدد بدل 12 منشوراً في الباقة الأساسية.${planOffer(plan) ? ` عرض التطبيقين معاً: ${riyals(planHalalas(plan))} بدل ${riyals(planSingles(plan))}، ولكل تطبيق منشوراته الخاصة.` : ""}${planDaily(plan) ? " قبل الدفع: اطلب منه 10 صور على الأقل لكل منصة فيها منشور كل يوم." : ""}` : "",
    plan ? `لتثبيته في الإدارة: ${planOrders(plan).map(order => `${order.sku} (${order.apps.map(app => APP_NAMES[app].ar).join("، ")})`).join("، ثم ")}.` : "",
    !plan && flat && appsOf(flat.id)?.min === 1 ? `التطبيق: ${lead.app ? APP_NAMES[lead.app].ar : "لم يختر. اسأله عنه قبل تثبيت الطلب"}. لا يُفتح له غيره.` : "",
    lead.referrer ? `دلّه علينا: ${oneLine(lead.referrer)}. إن كان مشتركاً عندنا فله أسبوعان إضافيان بعد أن يدفع هذا المشترك.` : "",
    flat ? `السعر المعتمد: ${riyals(plan ? planHalalas(plan) : totalNow(flat, rows as readonly LaunchRow[]))} شامل الضريبة، ${flat.batches || flat.hours ? "و" : "والمدة "}${flatDays(flat, "ar")} من وصول الدفع وإجاباته كاملة${flat.hours ? "، في أي يوم من الأسبوع" : ""}. لا يوجد خيار مستعجل.` : "",
    flat && together.length === 1 && quickOrder(flat.id) ? "نطاق ثابت: وافق على النطاق والسعر حين أرسل الطلب، ووصله التأكيد إن ترك بريداً. الخطوة التالية: أرسل له بيانات التحويل خلال يوم عمل واحد، واكتب «وصل» حين يصل المبلغ. والباقي علينا: أسئلته والمسودة والتعديل والتسليم." : "",
    ...together.slice(1).map(item => `ومعها: ${item.name.ar} (${item.id})، ${riyals(totalNow(item, rows as readonly LaunchRow[]))} شامل الضريبة، ${flatDays(item, "ar")}`),
    together.length > 1 ? `المجموع: ${riyals(sumNow(together, rows as readonly LaunchRow[]))} شامل الضريبة، بلا خصم` : "",
    ai?.state === "soon" ? "الخدمة قيد التطوير: يريد أن نخبره حين تُفتح، ولم يطلب عملاً." : ai ? `السرعة: ${SPEED_LABEL[speed]}. السعر بعرض مكتوب بعد فهم النطاق، ولا سعر معتمد لها.` : "",
    `لغة الصفحة: ${lead.language}`,
    lead.page ? `الصفحة: ${lead.page}` : "",
    postLine(lead.post),
    `الوقت: ${at.toISOString()}`,
    lead.message ? `رسالته: ${lead.message}` : "رسالته: (لم يكتب رسالة)",
  ].filter(Boolean);
  // where to answer: the address when there is one (an order for a done-for-you service is answered by e-mail), else the chat with the number
  const answer = lead.email ? { href: `mailto:${lead.email}`, label: "رد بالبريد" } : { href: `https://wa.me/${lead.phone}`, label: "افتح المحادثة في واتساب" };
  const text = `${lines.join("\n")}\n\n${lead.email ? `الرد: ${lead.email}` : `واتساب: ${answer.href}`}`;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">${lines.map(line => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}<p style="margin:12px 0 0"><a href="${escapeHtml(answer.href)}">${answer.label}</a></p></div>`;
  return { to, subject, text, html };
}

export type StoreLeadResult = { received: true };
/** `ref`: the request's number, on the screen and in both mails; `mailed`: a confirmation went to the e-mail they left. */
export type LeadAnswer = StoreLeadResult & { ref: string; mailed: boolean };

/** The store's live price of a service that has a price row, so the mail states what the page showed; if it cannot be read, the approved price stands and the
 *  request still goes out. */
async function priceRowsFor(...products: string[]): Promise<PriceRows> {
  // a service at a launch price (shared/launchOffers.ts) reads it too: the mail says the launch total while its places last, the same as the page
  if (!products.some(product => serviceById(product)?.priced || LAUNCH_OPEN.includes(product))) return [];
  try { return (await (await import("./storeCommerce")).storefront()).items as PriceRows; } catch (error) { logWarn("store lead: live price not read, the approved price is used", { product: products[0], reason: error instanceof Error ? error.message.slice(0, 120) : "unknown" }); return []; }
}

export async function submitStoreLead(raw: StoreLeadInput, address: string, env: NodeJS.ProcessEnv = process.env, now = new Date(), post?: unknown): Promise<LeadAnswer> {
  const input = storeLeadInput.parse(raw), ref = newLeadRef(now), email = input.email.toLowerCase();
  // the hidden field: a person never sees it, so whatever fills it is not a person. It is told "received" so it has nothing to learn from.
  if (input.website) return { received: true, ref, mailed: Boolean(email) };
  const key = address || "unknown";
  if (!limiter.perAddress.hit(key) || !limiter.overall.hit("all")) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });
  const phone = input.phone ? normalizeLeadPhone(input.phone) : null;
  // a number that is not one is refused, and so is a request that leaves neither a number nor an address
  if (input.phone ? !phone : !input.email) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
  // a page left open past the offer's end, or after it was closed: said plainly, and nothing is promised by mail
  if (isFreeSample(input.product) && !freeSampleOpen(now, env as { STORE_FREE_SAMPLE?: string })) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_STORE_SAMPLE_CLOSED" });
  const agent = agentSampleById(input.product);
  if (agent && (!AGENT_SAMPLES_OPEN.includes(agent.of) || !email)) throw new TRPCError({ code: "BAD_REQUEST", message: agent && !email ? "PROJECT_OS_STORE_LEAD_BAD_PHONE" : "PROJECT_OS_STORE_SAMPLE_CLOSED" });
  const together = orderedTogether(input.product, input.also), also = together.slice(1).map(item => item.id), rows = await priceRowsFor(input.product, ...also);
  await sendToOwner(to => buildLeadEmail({ name: input.name, phone, email, product: input.product, message: input.message, language: input.language, page: input.page, speed: input.speed, post, ref, also, plan: input.plan, app: input.app, referrer: input.referrer }, to, now, rows), env, "lead", false, agent ? [replyAddress(env) ?? ""] : []); // a sample also reaches the store's own mailbox, where its photo will come
  // only after the request has reached the store: the visitor is never told «we received it» for one that did not arrive
  const mailed = await sendLeadConfirmation({ ref, product: input.product, also, plan: input.plan, speed: input.speed, language: input.language, email }, key, mailerFromEnv(), rows, env);
  return { received: true, ref, mailed };
}

/** The owner's inbox (OWNER_EMAIL) and, for what must never be missed, every address in STORE_ALERT_EMAILS (comma-separated, optional): each gets its own
 *  e-mail, so a full or filtered mailbox does not hide the other. Throws PROJECT_OS_STORE_LEAD_NOT_SENT when none could be sent. */
export async function sendToOwner(build: (to: string) => { to: string; subject: string; text: string; html: string }, env: NodeJS.ProcessEnv, what: string, alsoAlerts = false, also: readonly string[] = []) {
  const owner = (env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const extra = alsoAlerts ? (env.STORE_ALERT_EMAILS ?? "").split(",").map(address => address.trim().toLowerCase()).filter(address => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) : [];
  const recipients = Array.from(new Set([owner, ...extra, ...also].filter(Boolean)));
  const mailer = mailerFromEnv();
  if (!recipients.length || !mailer) {
    logWarn(`store ${what} not sent: no owner address or no sender configured`, { hasOwner: Boolean(owner), hasMailer: Boolean(mailer) });
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
  }
  let sent = 0;
  for (const to of recipients) {
    try { await mailer.send(build(to)); sent += 1; } catch (error) { logError(`store ${what} e-mail failed`, error); }
  }
  if (!sent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
  return sent;
}

const mail = (to: string, subject: string, lines: string[], link?: { href: string; label: string }) => ({
  to,
  subject: oneLine(subject).slice(0, 180),
  text: `${lines.join("\n")}${link ? `\n\n${link.label}: ${link.href}` : ""}`,
  html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">${lines.map(line => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}${link ? `<p style="margin:12px 0 0"><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>` : ""}</div>`,
});

// ── Companies: a quote or demo request for the full DASHIO or TASLEEM platform (owner, 2026-12-23: «لا أضيع صفقة كبيرة») ──────────────────────────────
export const COMPANY_PLATFORMS = ["DASHIO", "TASLEEM", "BOTH"] as const;
export const TEAM_SIZES = ["1-10", "11-50", "51-200", "200+"] as const;
export const companyQuoteInput = z.object({
  platform: z.enum(COMPANY_PLATFORMS),
  intent: z.enum(["quote", "demo"]).default("quote"),
  company: z.string().trim().min(2).max(120),
  name: z.string().trim().min(2).max(80),
  role: z.string().trim().max(80).optional().default(""),
  // one of the two must be there (submitCompanyQuote): the form asks for the e-mail address, where we answer, and the number only if they want to
  phone: z.union([z.literal(""), z.string().trim().min(8).max(24)]).optional().default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).optional().default(""),
  teamSize: z.enum(TEAM_SIZES).optional(),
  projects: z.number().int().min(0).max(10_000).optional(),
  need: z.string().trim().max(1000).optional().default(""),
  language: z.enum(["ar", "en", "ur"]).default("ar"),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_-]*$/).optional(),
  website: z.string().max(200).optional().default(""),
}).strict();
export type CompanyQuoteInput = z.input<typeof companyQuoteInput>;

const PLATFORM_LABEL: Record<(typeof COMPANY_PLATFORMS)[number], string> = { DASHIO: "داشيو", TASLEEM: "تسليم", BOTH: "داشيو وتسليم" };

export function buildCompanyQuoteEmail(input: z.output<typeof companyQuoteInput>, phone: string | null, to: string, at: Date, post?: unknown) {
  const kind = input.intent === "demo" ? "طلب عرض توضيحي" : "طلب عرض سعر";
  return mail(to, `عاجل: ${kind} من شركة — ${input.company} (${PLATFORM_LABEL[input.platform]})`, [
    `${kind} لمنصة ${PLATFORM_LABEL[input.platform]}`,
    `الشركة: ${input.company}`,
    `الاسم: ${input.name}${input.role ? ` — ${input.role}` : ""}`,
    input.email ? `البريد: ${input.email}` : "",
    phone ? `الجوال${input.email ? "" : " أو واتساب"}: +${phone}` : "",
    `حجم الفريق: ${input.teamSize ?? "(لم يحدده)"}`,
    `عدد المشاريع: ${input.projects ?? "(لم يحدده)"}`,
    input.need ? `ما يحتاجه: ${input.need}` : "ما يحتاجه: (لم يكتب)",
    input.page ? `الصفحة: ${input.page}` : "",
    postLine(post),
    `الوقت: ${at.toISOString()}`,
  ].filter(Boolean), input.email ? { href: `mailto:${input.email}`, label: "رد بالبريد" } : { href: `https://wa.me/${phone}`, label: "افتح المحادثة في واتساب" });
}

export async function submitCompanyQuote(raw: CompanyQuoteInput, address: string, env: NodeJS.ProcessEnv = process.env, now = new Date(), post?: unknown): Promise<StoreLeadResult> {
  const input = companyQuoteInput.parse(raw);
  if (input.website) return { received: true };
  if (!limiter.perAddress.hit(`quote:${address || "unknown"}`) || !limiter.overall.hit("all")) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });
  const phone = input.phone ? normalizeLeadPhone(input.phone) : null;
  if (input.phone ? !phone : !input.email) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
  await sendToOwner(to => buildCompanyQuoteEmail(input, phone, to, now, post), env, "company quote", true);
  return { received: true };
}

// ── A sign of serious interest with nothing personal in it: the companies' prices seen again, or the quote form started and left ─────────────────────
export const companyIntentInput = z.object({ signal: z.enum(["pricing_repeat", "form_abandoned"]), platform: z.enum(COMPANY_PLATFORMS).optional(), views: z.number().int().min(0).max(1000).optional(), language: z.enum(["ar", "en", "ur"]).default("ar") }).strict();
const intentLimits = () => ({ perAddress: createRateLimiter({ windowMs: 6 * 60 * 60_000, max: 2 }), overall: createRateLimiter({ windowMs: 24 * 60 * 60_000, max: 30 }) });
let intentLimiter = intentLimits();

export async function noteCompanyIntent(raw: z.input<typeof companyIntentInput>, address: string, env: NodeJS.ProcessEnv = process.env, now = new Date()): Promise<{ noted: boolean }> {
  const input = companyIntentInput.parse(raw);
  // quietly not sent past the limits: a visitor's browser is never told anything it could use
  if (!intentLimiter.perAddress.hit(address || "unknown") || !intentLimiter.overall.hit("all")) return { noted: false };
  const what = input.signal === "pricing_repeat" ? `زائر عاد إلى أسعار الشركات ${input.views ?? 2} مرات ولم يطلب عرضاً بعد` : "زائر بدأ نموذج طلب عرض السعر للشركات ثم تركه دون إرسال";
  try {
    await sendToOwner(to => mail(to, `اهتمام عالٍ في صفحة الشركات: ${input.signal === "pricing_repeat" ? "تكرار مشاهدة الأسعار" : "نموذج لم يُرسل"}`, [what, input.platform ? `المنصة: ${PLATFORM_LABEL[input.platform]}` : "", `لغة الصفحة: ${input.language}`, `الوقت: ${now.toISOString()}`, "لا نعرف من هو: لم يكتب بياناته، ولا نجمع عنه شيئاً."].filter(Boolean)), env, "company intent");
    return { noted: true };
  } catch { return { noted: false }; }
}

// ── A rating after a use or a delivery: one tap for the stars, the reasons optional (owner, 2026-12-23) ─────────────────────────────────────────────
export const RATING_REASONS = ["slow", "inaccurate", "unclear", "price", "other"] as const;
export const ratingInput = z.object({
  product: z.string().regex(/^[A-Z0-9_-]{2,40}$/),
  stars: z.number().int().min(1).max(5),
  reasons: z.array(z.enum(RATING_REASONS)).max(RATING_REASONS.length).optional().default([]),
  note: z.string().trim().max(500).optional().default(""),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_-]*$/).optional(),
  language: z.enum(["ar", "en", "ur"]).default("ar"),
  website: z.string().max(200).optional().default(""),
}).strict();
const REASON_LABEL: Record<(typeof RATING_REASONS)[number], string> = { slow: "بطيء", inaccurate: "غير دقيق", unclear: "غير واضح", price: "السعر", other: "سبب آخر" };
const ratingLimits = () => createRateLimiter({ windowMs: 10 * 60_000, max: 10 });
let ratingLimiter = ratingLimits();

export function buildRatingEmail(input: z.output<typeof ratingInput>, to: string, at: Date) {
  // the subject is the same shape every time, so the daily improvement routine finds every rating by searching «تقييم داشيو»
  const low = input.stars <= 3;
  return mail(to, `${low ? "تنبيه: " : ""}تقييم داشيو ${input.stars}/5 — ${input.product}`, [
    `المنتج: ${input.product}`,
    `التقييم: ${input.stars} من 5`,
    input.reasons.length ? `ما لم يعجبه: ${input.reasons.map(reason => REASON_LABEL[reason]).join("، ")}` : "",
    input.note ? `ملاحظته: ${input.note}` : "",
    input.page ? `الصفحة: ${input.page}` : "",
    `لغة الصفحة: ${input.language}`,
    `الوقت: ${at.toISOString()}`,
  ].filter(Boolean));
}

export async function submitRating(raw: z.input<typeof ratingInput>, address: string, env: NodeJS.ProcessEnv = process.env, now = new Date()): Promise<StoreLeadResult> {
  const input = ratingInput.parse(raw);
  if (input.website) return { received: true };
  if (!ratingLimiter.hit(address || "unknown")) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });
  await sendToOwner(to => buildRatingEmail(input, to, now), env, "rating", input.stars <= 3);
  return { received: true };
}

// ── «عجبتك السيرة؟» on the free CV page (owner, 2026-12-27: «يعملوا تقيم ... اذا عجبتهم او لاء ... مع تعليق لو عندهم») ──────────────────────────────────
// The answer, a short comment and three words about the choice made on the page: nothing from the CV is accepted, and an unknown field is refused (.strict()).
// Every answer is a row in store_cv_ratings (0093). The mail account's daily allowance is shared with the orders' own mails, so only the comments and the day's first
// answer are e-mailed; where the table can't be reached an instance e-mails a few a day at most and answers the rest calmly without a mail.
export const CV_PROFESSIONS = ["sales", "teacher", "nurse", "accountant", "driver", "admin", "support", "food", "tech", "guard", "graduate", "other"] as const;
export const cvRatingInput = z.object({
  liked: z.boolean(),
  note: z.string().trim().max(300).optional().default(""),
  profession: z.enum(CV_PROFESSIONS),
  cvLanguage: z.enum(["ar", "en"]),
  design: z.enum(["band", "classic", "soft"]),
  language: z.enum(["ar", "en"]).default("ar"),
  website: z.string().max(200).optional().default(""),
}).strict();
const CV_LABEL: Record<string, string> = { sales: "بائع", teacher: "معلم", nurse: "ممرض", accountant: "محاسب", driver: "سائق", admin: "إداري أو استقبال", support: "خدمة عملاء", food: "مطاعم ومقاهٍ", tech: "فني صيانة", guard: "حارس أمن", graduate: "حديث تخرج", other: "مهنة أخرى", band: "فخم", classic: "كلاسيكي", soft: "هادئ", ar: "العربية", en: "الإنجليزية" };
const cvLimits = () => ({ perAddress: createRateLimiter({ windowMs: 60 * 60_000, max: 10 }), overall: createRateLimiter({ windowMs: 24 * 60 * 60_000, max: 20 }) });
let cvLimiter = cvLimits();

// a visitor may write a number or an address all the same: it is taken out before anything is sent
const withoutContacts = (text: string) => latinDigits(oneLine(text)).replace(/[^\s@]+@[^\s@]+/g, "[بريد محذوف]").replace(/\+?\d[\d\s()-]{6,}\d/g, "[رقم محذوف]");

type CvTally = { liked: number; total: number; today: number };

export function buildCvRatingEmail(input: z.output<typeof cvRatingInput>, to: string, at: Date, tally?: CvTally) {
  return mail(to, `تقييم السيرة المجانية: ${input.liked ? "أعجبته" : "لم تعجبه"}`, [
    `الجواب: ${input.liked ? "نعم" : "لا"}`,
    input.note ? `التعليق: ${withoutContacts(input.note)}` : "",
    `المهنة: ${CV_LABEL[input.profession]}`,
    `لغة السيرة: ${CV_LABEL[input.cvLanguage]}`,
    `التصميم: ${CV_LABEL[input.design]}`,
    tally ? `المجموع: أعجبت ${tally.liked} من ${tally.total}، منها ${tally.today} في آخر 24 ساعة` : "",
    `الوقت: ${at.toISOString()}`,
  ].filter(Boolean));
}

// the answers of one day that the table keeps; past them somebody is filling it by machine
const CV_RATINGS_PER_DAY = 2000;

/** One row in store_cv_ratings (0093): "full" when the day's rows are there, null when the database or the table can't be reached. Never throws. */
async function keepCvRating(input: z.output<typeof cvRatingInput>): Promise<CvTally | "full" | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const written = await db.execute(sql`INSERT INTO store_cv_ratings (id, liked, note, profession, cv_language, design)
      SELECT ${randomUUID()}, ${input.liked}, ${withoutContacts(input.note).slice(0, 300)}, ${input.profession}, ${input.cvLanguage}, ${input.design}
       WHERE (SELECT count(*) FROM store_cv_ratings WHERE created_at > now() - interval '1 day') < ${CV_RATINGS_PER_DAY}`);
    if (rowsAffected(written) === 0) return "full";
    const counted = await db.execute(sql`SELECT count(*) FILTER (WHERE liked)::int AS liked, count(*)::int AS total,
      count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS today FROM store_cv_ratings`);
    return (counted as unknown as { rows: CvTally[] }).rows[0] ?? null;
  } catch (error) {
    logWarn("free CV rating not kept in the database", { error: error instanceof Error ? error.name : "unknown" });
    return null;
  }
}

export async function submitCvRating(raw: z.input<typeof cvRatingInput>, address: string, env: NodeJS.ProcessEnv = process.env, now = new Date()): Promise<StoreLeadResult> {
  const input = cvRatingInput.parse(raw);
  if (input.website) return { received: true };
  if (!cvLimiter.perAddress.hit(address || "unknown")) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });
  const kept = await keepCvRating(input);
  if (kept && kept !== "full") {
    // the row is the record. The owner's inbox gets the comments, and the first answer of a day, each with the count so far; a mail that fails loses nothing.
    if ((input.note || kept.today === 1) && cvLimiter.overall.hit("all")) await sendToOwner(to => buildCvRatingEmail(input, to, now, kept), env, "free CV rating").catch(() => undefined);
    return { received: true };
  }
  if (kept === "full" || !cvLimiter.overall.hit("all")) {
    // a comment that can't be kept is not thanked for: the page says it didn't get through. A bare yes or no leaves one line in the log.
    logWarn("free CV rating not kept: the day's few are in", { liked: input.liked, profession: input.profession, design: input.design });
    if (input.note) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });
    return { received: true };
  }
  await sendToOwner(to => buildCvRatingEmail(input, to, now), env, "free CV rating");
  return { received: true };
}
