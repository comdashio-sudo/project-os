// Private messages on the store's own Instagram account (owner's order 2026-12-28: «انت تكون متابع للعملاء وترد عليهم»). Meta posts each message here; the answer is the
// store's own automatic assistant (shared/messageReply.ts): approved services and prices only, labelled automatic, no account number, no language model, no cost.
// OFF until the owner says so: INSTAGRAM_REPLIES must be exactly "on", and without the app secret and the verify token the address does not exist at all (404).
//
//  · Every call must carry Meta's signature of its exact bytes (X-Hub-Signature-256, HMAC-SHA256 with the app secret); anything else is refused before it is read.
//  · A message is answered once. Meta sends a notice again when it is not sure it arrived, and a serverless instance forgets, so the conversation itself is asked: when
//    we have already written after this message, nothing is sent. No table and no migration. What is left open: two copies handled in the same second by two instances.
//  · When one of us has written in the conversation in the last day, the assistant stays quiet: a person is talking.
//  · When the conversation cannot be read, nothing is sent to the customer and the owner gets a mail, so a customer is neither answered twice nor lost.
//  · We keep nothing. The store's mail carries their words, short and without long numbers; the log holds outcomes only. The follow-up board is filled from that mail.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { forOurMail, isAutomatic, replyToMessage, type MessageReply, type PriceRows } from "../shared/messageReply";
import { salesLine } from "../shared/salesCatalog";
import { SITE_ORIGIN } from "../shared/storeSeo";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { logError, logInfo, logWarn } from "./_core/logger";
import { sendToOwner } from "./storeLeads";

const GRAPH = "https://graph.instagram.com/v27.0";
const HOUR = 3_600_000, DAY = 24 * HOUR;

export type InstagramConfig = { secret: string; verifyToken: string; token: string; on: boolean };
/** Null while the app secret or the verify token is missing: then there is no such address. */
export function instagramConfig(env: NodeJS.ProcessEnv = process.env): InstagramConfig | null {
  const secret = env.INSTAGRAM_APP_SECRET?.trim() ?? "", verifyToken = env.INSTAGRAM_VERIFY_TOKEN?.trim() ?? "", token = env.INSTAGRAM_ACCESS_TOKEN?.trim() ?? "";
  return secret && verifyToken ? { secret, verifyToken, token, on: env.INSTAGRAM_REPLIES?.trim() === "on" && token !== "" } : null;
}

const same = (a: string, b: string) => { const one = createHash("sha256").update(a).digest(), two = createHash("sha256").update(b).digest(); return timingSafeEqual(one, two); };
export const signatureOf = (body: Buffer, secret: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
export const signedByMeta = (body: unknown, header: unknown, secret: string) => Buffer.isBuffer(body) && typeof header === "string" && same(header, signatureOf(body, secret));

/** One message from a customer. `at`: when it was written, in milliseconds. */
export type Incoming = { id: string; from: string; text: string; readable: boolean; at: number };
const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const idOf = (value: unknown) => (typeof value === "string" && /^[\w.:=+/-]{1,400}$/.test(value) ? value : "");

/** The customers' new messages in a notice. Our own messages (is_echo), deleted ones, reactions and read receipts are no question, so they are left out. */
export function incomingMessages(payload: unknown): Incoming[] {
  const body = record(payload);
  if (body.object !== "instagram") return [];
  return list(body.entry).flatMap(raw => {
    const entry = record(raw), own = String(entry.id ?? "");
    return list(entry.messaging).flatMap((one): Incoming[] => {
      const event = record(one), message = record(event.message), from = idOf(record(event.sender).id), id = idOf(message.mid);
      if (!id || !from || from === own || message.is_echo || message.is_deleted || message.is_self) return [];
      const text = typeof message.text === "string" ? message.text.slice(0, 2000) : "";
      return [{ id, from, text, readable: text.trim() !== "", at: Number(event.timestamp) || 0 }];
    });
  }).slice(0, 50);
}

/** What stands in the conversation: `ours` when it was written from the store's account. */
export type Said = { id: string; ours: boolean; text: string; at: number };
export type Instagram = {
  history: (customer: string) => Promise<Said[]>;
  send: (customer: string, text: string) => Promise<void>;
  username: (customer: string) => Promise<string>;
};

/** Meta's own calls. The token goes in the header, never in an address, so no log or error can carry it. */
export function instagramApi(token: string, call: typeof fetch = fetch): Instagram {
  const ask = async (path: string, init: RequestInit = {}) => {
    const answer = await call(`${GRAPH}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) }, signal: AbortSignal.timeout(5000) });
    if (!answer.ok) throw new Error(`instagram answered ${answer.status}`);
    return record(await answer.json());
  };
  return {
    async history(customer) {
      const found = record(list((await ask(`/me/conversations?platform=instagram&user_id=${encodeURIComponent(customer)}`)).data)[0]), id = idOf(found.id);
      if (!id) throw new Error("instagram conversation not found");
      const messages = record((await ask(`/${encodeURIComponent(id)}?fields=${encodeURIComponent("messages.limit(20){id,created_time,from,message}")}`)).messages);
      return list(messages.data).map(one => { const said = record(one); return { id: idOf(said.id), ours: String(record(said.from).id ?? "") !== customer, text: typeof said.message === "string" ? said.message : "", at: Date.parse(String(said.created_time ?? "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2")) || 0 }; });
    },
    async send(customer, text) { await ask("/me/messages", { method: "POST", body: JSON.stringify({ recipient: { id: customer }, message: { text } }) }); },
    async username(customer) { const name = (await ask(`/${encodeURIComponent(customer)}?fields=username`)).username; return typeof name === "string" && /^[\w.]{1,60}$/.test(name) ? name : ""; },
  };
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);
/** The store's mail about a message: what the follow-up board needs (channel, service, what happened, next step) and no more. */
export function buildMessageMail(about: { username: string; reply: MessageReply | null; text: string; at: Date }, to: string) {
  const { reply, username } = about, person = !reply || reply.person;
  const services = (reply?.about ?? []).map(id => { const line = salesLine("service", id) ?? salesLine("ai", id) ?? salesLine("tool", id); return line ? `${line.name.ar} (${id})` : id; });
  const what = !reply ? "لم يُرد عليها" : person ? "تحتاج رداً منا" : "رد عليها المساعد";
  const subject = `رسالة إنستغرام، ${what}${services.length ? `: ${services[0]}` : ""}`.slice(0, 180);
  const lines = [
    "القناة: إنستغرام، رسالة خاصة", username ? `الحساب: @${username}` : "الحساب: لم يصلنا اسمه، ابحث عن الرسالة بوقتها", services.length ? `الأقرب لطلبه: ${services.join("، ")}` : "الأقرب لطلبه: غير واضح",
    `رسالته: ${forOurMail(about.text) || "(بلا نص: صورة أو صوت أو ملصق)"}`, `الوقت: ${about.at.toISOString()}`,
    !reply ? "لم نستطع قراءة المحادثة أو الإرسال، فلم يصله رد. افتح إنستغرام ورد عليه." : person ? "وصله رد آلي يطلب منه أن يترك بريده في صفحة المساعد. افتح المحادثة إن لزم." : "وصله رد آلي بالخدمات الأقرب وأسعارها وروابطها. الخطوة التالية: طلب من النموذج.",
  ];
  return { to, subject, text: lines.join("\n"), html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">${lines.map(line => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}</div>` };
}

const limits = () => ({ customer: createRateLimiter({ windowMs: HOUR, max: 8 }), mails: createRateLimiter({ windowMs: DAY, max: 40 }), mailsOfOne: createRateLimiter({ windowMs: DAY, max: 3 }) });
let limiter = limits(), seen = new Set<string>();
export function resetInstagramForTests() { limiter = limits(); seen = new Set(); }

export type Outcome = "answered" | "already" | "person_talking" | "old" | "too_many" | "unread" | "not_sent";
type Deps = { api: Instagram; rows: () => Promise<PriceRows>; mail: (build: (to: string) => ReturnType<typeof buildMessageMail>) => Promise<unknown>; now?: () => number };

/** Answers one message, or says why it did not. It never throws. */
export async function answerMessage(message: Incoming, deps: Deps): Promise<Outcome> {
  const now = (deps.now ?? Date.now)();
  if (seen.has(message.id)) return "already";
  if (seen.size > 5000) seen = new Set();
  seen.add(message.id);
  // Meta takes an answer within 24 hours of the customer's message; a notice that comes later is not answered by a machine
  if (message.at && now - message.at > DAY - HOUR) return "old";
  if (!limiter.customer.hit(message.from)) return "too_many";
  const tell = async (reply: MessageReply | null) => {
    if (!limiter.mailsOfOne.hit(message.from) || !limiter.mails.hit("all")) { logWarn("instagram.mail_limit"); return; }
    const username = await deps.api.username(message.from).catch(() => "");
    try { await deps.mail(to => buildMessageMail({ username, reply, text: message.text, at: new Date(message.at || now) }, to)); } catch (error) { logError("instagram.mail_failed", error); }
  };
  let said: Said[];
  try { said = await deps.api.history(message.from); } catch (error) { logError("instagram.history_failed", error); await tell(null); return "unread"; }
  // the message's own place in the conversation is the surest; its time is the fallback (Instagram gives whole seconds, so the same second counts as before it)
  const at = said.find(one => one.id === message.id)?.at || Math.floor(message.at / 1000) * 1000, ours = said.filter(one => one.ours);
  if (ours.some(one => one.at > at)) return "already";
  if (ours.some(one => one.text && !isAutomatic(one.text) && now - one.at < DAY)) return "person_talking";
  const reply = replyToMessage(message.text, message.readable, await deps.rows().catch(() => []));
  try { await deps.api.send(message.from, reply.text); } catch (error) { logError("instagram.send_failed", error); await tell(null); return "not_sent"; }
  // one mail for an enquiry: a second message in the same talk, when services were already shown to them today, is no new enquiry
  const shown = ours.some(one => now - one.at < DAY && isAutomatic(one.text) && new RegExp(`${SITE_ORIGIN}/(services|products|for-companies|assistant\\?)`).test(one.text));
  if (reply.person || (reply.about.length && !shown)) await tell(reply);
  return "answered";
}

/** GET: Meta checks the address once, when it is typed into the app's page. It gets its challenge back only with our own token. */
export function instagramVerifyHandler(req: Request, res: Response) {
  const cfg = instagramConfig(), { "hub.mode": mode, "hub.verify_token": token, "hub.challenge": challenge } = req.query as Record<string, unknown>;
  if (!cfg) { res.status(404).json({ code: "PROJECT_OS_NOT_FOUND" }); return; }
  if (mode !== "subscribe" || typeof token !== "string" || !same(token, cfg.verifyToken) || typeof challenge !== "string" || !/^\w{1,200}$/.test(challenge)) { res.status(403).json({ code: "PROJECT_OS_FORBIDDEN" }); return; }
  res.status(200).type("text/plain").send(challenge);
}

const liveRows = async (): Promise<PriceRows> => (await (await import("./storeCommerce")).storefront()).items as PriceRows;

/** POST: a signed notice. The body arrives as its raw bytes (server/_core/app.ts), because the signature is of those bytes. */
export async function instagramWebhookHandler(req: Request, res: Response) {
  const cfg = instagramConfig();
  if (!cfg) { res.status(404).json({ code: "PROJECT_OS_NOT_FOUND" }); return; }
  if (!signedByMeta(req.body, req.headers["x-hub-signature-256"], cfg.secret)) { res.status(401).json({ code: "PROJECT_OS_BAD_SIGNATURE" }); return; }
  if (!cfg.on) { res.status(200).json({ ok: true }); return; }
  let payload: unknown;
  try { payload = JSON.parse((req.body as Buffer).toString("utf8")); } catch { res.status(400).json({ code: "PROJECT_OS_BAD_REQUEST" }); return; }
  // answered before the response: a serverless function may stop once it has answered. One after the other, so two messages of one customer keep their order.
  const deps: Deps = { api: instagramApi(cfg.token), rows: liveRows, mail: build => sendToOwner(build, process.env, "instagram message") };
  for (const message of incomingMessages(payload)) logInfo("instagram.message", { outcome: await answerMessage(message, deps) });
  res.status(200).json({ ok: true });
}
