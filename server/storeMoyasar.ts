// Owner's P0 order 2026-12-22: the DASHIO store takes an instant card payment through Moyasar instead of a bank transfer, on «المسار المجاني» (his choice the
// same day): Moyasar's own form in the buyer's browser with the PUBLISHABLE key, no secret key on this server and no fixed outbound IP. What makes it safe:
//   · the amount comes from the server's quote, frozen on a store_payment_intents row before the form opens (server/storeCommerce.ts startMoyasarCheckout);
//   · the tools open only from Moyasar's webhook, which proves itself with the shared secret_token set in Moyasar's dashboard (MOYASAR_WEBHOOK_SECRET), and
//     only when the payment's amount, currency, live flag and intent match (server/storeCommerce.ts recordMoyasarEvent). The browser's return is never trusted.
// TEST keys (pk_test_) only off production; LIVE keys (pk_live_) only in production and only with MOYASAR_LIVE_ENABLED=1, which the owner sets himself.
// References: docs.moyasar.com/guides/card-payments/basic-integration (Moyasar.js), docs.moyasar.com/guides/dashboard/webhooks (secret_token, payment_paid).
import { timingSafeEqual } from "node:crypto";
import { testPaymentAllowed } from "./productTrials";

export type MoyasarStoreConfig = { publishableKey: string; webhookSecret: string; live: boolean };

export function moyasarStoreConfig(env: NodeJS.ProcessEnv = process.env): MoyasarStoreConfig | null {
  const webhookSecret = (env.MOYASAR_WEBHOOK_SECRET ?? "").trim();
  if (webhookSecret.length < 24) return null;
  if (testPaymentAllowed(env)) {
    const key = (env.MOYASAR_TEST_PUBLISHABLE_KEY ?? "").trim();
    return /^pk_test_[A-Za-z0-9]+$/.test(key) ? { publishableKey: key, webhookSecret, live: false } : null;
  }
  if (env.MOYASAR_LIVE_ENABLED !== "1") return null;
  const key = (env.MOYASAR_LIVE_PUBLISHABLE_KEY ?? "").trim();
  return /^pk_live_[A-Za-z0-9]+$/.test(key) ? { publishableKey: key, webhookSecret, live: true } : null;
}

/**
 * The ONE switch for the services' bank transfer (owner, 2026-12-25: «نعم، للخدمات فقط»، then «وعند تفعيل ميسر الغيه من كل مكان»): while card payment
 * through Moyasar is not live here, a service may be paid by transfer; once it is live, the transfer is gone from everywhere: the policies line, the order
 * page, the owner's admin, and the server refuses to show, save or record it. Tools are never paid by transfer.
 */
export const servicesByTransfer = (env: NodeJS.ProcessEnv = process.env) => moyasarStoreConfig(env)?.live !== true;

export const MOYASAR_PLATFORM = "dashio";
export const MOYASAR_SCRIPT = "https://cdn.moyasar.com/mpf/1.15.0/moyasar.js";
export const MOYASAR_STYLE = "https://cdn.moyasar.com/mpf/1.15.0/moyasar.css";

type Payment = { id?: unknown; status?: unknown; amount?: unknown; currency?: unknown; refunded?: unknown; live?: unknown; metadata?: unknown; source?: unknown; created_at?: unknown };
export type MoyasarWebhookPayload = { id?: unknown; type?: unknown; secret_token?: unknown; live?: unknown; data?: Payment };

export type MoyasarDecision =
  | { kind: "reject"; reason: "bad_signature" | "mode_mismatch" }
  | { kind: "ignore"; reason: string }
  | { kind: "paid"; intentId: string; paymentId: string; amount: number; currency: string }
  | { kind: "refunded"; intentId: string; paymentId: string; refunded: number; amount: number }
  | { kind: "failed"; intentId: string; paymentId: string };

const sameSecret = (given: string, want: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** What one webhook delivery means for this store. Pure: no database, no network. */
export function decideMoyasarWebhook(payload: MoyasarWebhookPayload, cfg: MoyasarStoreConfig): MoyasarDecision {
  if (!sameSecret(String(payload?.secret_token ?? ""), cfg.webhookSecret)) return { kind: "reject", reason: "bad_signature" };
  const p = payload.data ?? {};
  const live = payload.live ?? p.live;
  if (Boolean(live) !== cfg.live) return { kind: "reject", reason: "mode_mismatch" };
  const meta = (p.metadata ?? {}) as Record<string, unknown>;
  if (meta.platform !== MOYASAR_PLATFORM) return { kind: "ignore", reason: "other_platform" };
  const intentId = String(meta.intent_id ?? "");
  const paymentId = String(p.id ?? "");
  if (!UUID.test(intentId) || !/^[A-Za-z0-9_-]{8,64}$/.test(paymentId)) return { kind: "ignore", reason: "bad_reference" };
  const amount = Number(p.amount);
  const type = String(payload.type ?? "");
  if (type === "payment_paid" && p.status === "paid") return { kind: "paid", intentId, paymentId, amount, currency: String(p.currency ?? "") };
  if (type === "payment_refunded" || type === "payment_voided") return { kind: "refunded", intentId, paymentId, amount, refunded: type === "payment_voided" ? amount : Number(p.refunded ?? 0) };
  if (type === "payment_failed") return { kind: "failed", intentId, paymentId };
  return { kind: "ignore", reason: `type_${type.slice(0, 30) || "none"}` };
}

/** The settings Moyasar.js is started with on the pay page. Everything here is public by design (the publishable key included). */
export function moyasarFormSettings(cfg: MoyasarStoreConfig, input: { intentId: string; totalHalalas: number; description: string; callbackUrl: string }) {
  return {
    publishable_api_key: cfg.publishableKey,
    amount: input.totalHalalas,
    currency: "SAR",
    description: input.description.slice(0, 120),
    callback_url: input.callbackUrl,
    methods: ["creditcard", "stcpay"],
    supported_networks: ["mada", "visa", "mastercard"],
    metadata: { platform: MOYASAR_PLATFORM, intent_id: input.intentId },
  };
}

/** The absolute address Moyasar sends the buyer back to: this deploy's own (the branch address on a preview), never one taken from the request. */
export function storeBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const host = (testPaymentAllowed(env) ? env.VERCEL_BRANCH_URL || env.VERCEL_URL : "") ?? "";
  if (/^[a-z0-9.-]+$/.test(host)) return `https://${host}`;
  return (env.APP_BASE_URL ?? "").replace(/\/+$/, "");
}
