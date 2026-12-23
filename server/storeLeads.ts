// Coordinator's order 2026-12-23, on the owner's «ابدأ بما تراه مناسب»: every product page and the store's first page carry a short form, so a visitor who
// wants a product leaves a name and a mobile number instead of a TikTok message that nobody can read. The lead goes at once by e-mail to the owner's own
// inbox (OWNER_EMAIL), through the store's existing sender (SMTP, server/_core/auth/mailer.ts): no paid service and no new table. A database copy of each lead
// needs a production migration, which waits for the owner's word; until then a failed send is said to the visitor, who still has the TikTok button.
// Abuse: a hidden field that a person never fills (a bot that fills it gets a calm "received" and nothing is sent), and two in-memory limits per instance.
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { logError, logWarn } from "./_core/logger";
import { mailerFromEnv } from "./emailNotifications";

export const STORE_LEAD_GENERAL = "STORE";

export const storeLeadInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(8).max(24),
  product: z.string().regex(/^[A-Z0-9_-]{2,40}$/),
  message: z.string().trim().max(500).optional().default(""),
  language: z.enum(["ar", "en", "ur"]).default("ar"),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_-]*$/).optional(),
  website: z.string().max(200).optional().default(""), // the hidden field
}).strict();
export type StoreLeadInput = z.input<typeof storeLeadInput>;

/** The number as digits only, with Saudi local numbers (05xxxxxxxx) written as 9665xxxxxxxx; null when it is not a phone number. */
export function normalizeLeadPhone(raw: string): string | null {
  const plus = raw.trim().startsWith("+");
  let digits = raw.replace(/[\s()-]/g, "").replace(/^\+/, "");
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
export function resetStoreLeadLimitsForTests() { limiter = limits(); }

export function buildLeadEmail(lead: { name: string; phone: string; product: string; message: string; language: string; page?: string }, to: string, at: Date) {
  const product = lead.product === STORE_LEAD_GENERAL ? "المتجر عموماً" : lead.product;
  const subject = oneLine(`مهتم جديد في متجر داشيو: ${product} — ${lead.name}`).slice(0, 180);
  const lines = [
    `الاسم: ${lead.name}`,
    `الجوال أو واتساب: +${lead.phone}`,
    `المنتج: ${product}`,
    `لغة الصفحة: ${lead.language}`,
    lead.page ? `الصفحة: ${lead.page}` : "",
    `الوقت: ${at.toISOString()}`,
    lead.message ? `رسالته: ${lead.message}` : "رسالته: (لم يكتب رسالة)",
  ].filter(Boolean);
  const text = `${lines.join("\n")}\n\nواتساب: https://wa.me/${lead.phone}`;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">${lines.map(line => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}<p style="margin:12px 0 0"><a href="https://wa.me/${lead.phone}">افتح المحادثة في واتساب</a></p></div>`;
  return { to, subject, text, html };
}

export type StoreLeadResult = { received: true };

export async function submitStoreLead(raw: StoreLeadInput, address: string, env: NodeJS.ProcessEnv = process.env, now = new Date()): Promise<StoreLeadResult> {
  const input = storeLeadInput.parse(raw);
  // the hidden field: a person never sees it, so whatever fills it is not a person. It is told "received" so it has nothing to learn from.
  if (input.website) return { received: true };
  const key = address || "unknown";
  if (!limiter.perAddress.hit(key) || !limiter.overall.hit("all")) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });
  const phone = normalizeLeadPhone(input.phone);
  if (!phone) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
  const to = (env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const mailer = mailerFromEnv();
  if (!to || !mailer) {
    logWarn("store lead not sent: no owner address or no sender configured", { hasOwner: Boolean(to), hasMailer: Boolean(mailer) });
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
  }
  try {
    await mailer.send(buildLeadEmail({ name: input.name, phone, product: input.product, message: input.message, language: input.language, page: input.page }, to, now));
  } catch (error) {
    logError("store lead e-mail failed", error);
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
  }
  return { received: true };
}
