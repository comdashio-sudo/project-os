import { describe, expect, it } from "vitest";
import { decideMoyasarWebhook, moyasarFormSettings, moyasarStoreConfig, storeBaseUrl } from "./storeMoyasar";
import { PAY_PAGE_CONTENT_SECURITY_POLICY, CONTENT_SECURITY_POLICY, isPayPagePath } from "./_core/securityHeaders";

const SECRET = "s".repeat(32);
const TEST_ENV = { MOYASAR_TEST_PUBLISHABLE_KEY: "pk_test_abc123", MOYASAR_WEBHOOK_SECRET: SECRET } as NodeJS.ProcessEnv;
const LIVE_ENV = { VERCEL_ENV: "production", NODE_ENV: "production", MOYASAR_LIVE_ENABLED: "1", MOYASAR_LIVE_PUBLISHABLE_KEY: "pk_live_xyz789", MOYASAR_WEBHOOK_SECRET: SECRET } as NodeJS.ProcessEnv;
const INTENT = "0b7a3c58-2f2e-4c55-9d7b-3c8f6b2a1e01";
const event = (over: Record<string, unknown> = {}, data: Record<string, unknown> = {}) => ({ id: "evt_1", type: "payment_paid", secret_token: SECRET, live: false,
  data: { id: "pay_0123456789", status: "paid", amount: 11385, currency: "SAR", metadata: { platform: "dashio", intent_id: INTENT }, ...data }, ...over });

describe("Moyasar on the DASHIO store: which keys count where (owner's P0 order 2026-12-22, «المسار المجاني»)", () => {
  it("takes TEST keys off production only, LIVE keys in production only with MOYASAR_LIVE_ENABLED=1, and nothing without a long webhook secret", () => {
    expect(moyasarStoreConfig(TEST_ENV)).toEqual({ publishableKey: "pk_test_abc123", webhookSecret: SECRET, live: false });
    expect(moyasarStoreConfig({ ...TEST_ENV, MOYASAR_TEST_PUBLISHABLE_KEY: "pk_live_abc" })).toBeNull();
    expect(moyasarStoreConfig({ ...TEST_ENV, MOYASAR_WEBHOOK_SECRET: "short" })).toBeNull();
    expect(moyasarStoreConfig({ ...TEST_ENV, VERCEL_ENV: "production" })).toBeNull();
    expect(moyasarStoreConfig(LIVE_ENV)).toEqual({ publishableKey: "pk_live_xyz789", webhookSecret: SECRET, live: true });
    expect(moyasarStoreConfig({ ...LIVE_ENV, MOYASAR_LIVE_ENABLED: undefined })).toBeNull();
    expect(moyasarStoreConfig({ ...LIVE_ENV, MOYASAR_LIVE_PUBLISHABLE_KEY: "pk_test_abc" })).toBeNull();
  });
});

describe("what a webhook means", () => {
  const cfg = moyasarStoreConfig(TEST_ENV)!;
  it("refuses a wrong or missing secret and a live notice on a test server (and the reverse)", () => {
    expect(decideMoyasarWebhook(event({ secret_token: "x".repeat(32) }), cfg)).toEqual({ kind: "reject", reason: "bad_signature" });
    expect(decideMoyasarWebhook(event({ secret_token: undefined }), cfg)).toEqual({ kind: "reject", reason: "bad_signature" });
    expect(decideMoyasarWebhook(event({ live: true }), cfg)).toEqual({ kind: "reject", reason: "mode_mismatch" });
    expect(decideMoyasarWebhook(event(), moyasarStoreConfig(LIVE_ENV)!)).toEqual({ kind: "reject", reason: "mode_mismatch" });
  });
  it("ignores another platform's payment and a malformed reference", () => {
    expect(decideMoyasarWebhook(event({}, { metadata: { platform: "amrasco", intent_id: INTENT } }), cfg)).toEqual({ kind: "ignore", reason: "other_platform" });
    expect(decideMoyasarWebhook(event({}, { metadata: { platform: "dashio", intent_id: "1; DROP" } }), cfg)).toEqual({ kind: "ignore", reason: "bad_reference" });
  });
  it("reads a payment, a refund, a void and a failure", () => {
    expect(decideMoyasarWebhook(event(), cfg)).toEqual({ kind: "paid", intentId: INTENT, paymentId: "pay_0123456789", amount: 11385, currency: "SAR" });
    expect(decideMoyasarWebhook(event({ type: "payment_refunded" }, { status: "refunded", refunded: 11385 }), cfg)).toEqual({ kind: "refunded", intentId: INTENT, paymentId: "pay_0123456789", amount: 11385, refunded: 11385 });
    expect(decideMoyasarWebhook(event({ type: "payment_voided" }, { status: "voided" }), cfg)).toMatchObject({ kind: "refunded", refunded: 11385 });
    expect(decideMoyasarWebhook(event({ type: "payment_failed" }, { status: "failed" }), cfg)).toEqual({ kind: "failed", intentId: INTENT, paymentId: "pay_0123456789" });
    expect(decideMoyasarWebhook(event({}, { status: "initiated" }), cfg)).toMatchObject({ kind: "ignore" });
  });
  it("starts Moyasar's form for the intent's total with the intent in the metadata, and sends the buyer back to this deploy's own address", () => {
    const form = moyasarFormSettings(cfg, { intentId: INTENT, totalHalalas: 11385, description: "DASHIO ZDE", callbackUrl: "https://x.example/pay/" + INTENT });
    expect(form).toMatchObject({ publishable_api_key: "pk_test_abc123", amount: 11385, currency: "SAR", metadata: { platform: "dashio", intent_id: INTENT } });
    expect(JSON.stringify(form)).not.toContain(SECRET);
    expect(storeBaseUrl({ VERCEL_BRANCH_URL: "dashio-git-x.vercel.app", APP_BASE_URL: "https://prod.example" } as NodeJS.ProcessEnv)).toBe("https://dashio-git-x.vercel.app");
    expect(storeBaseUrl({ VERCEL_ENV: "production", VERCEL_BRANCH_URL: "evil.example", APP_BASE_URL: "https://prod.example/" } as NodeJS.ProcessEnv)).toBe("https://prod.example");
  });
  it("lets Moyasar's form in on the pay page alone; every other page keeps the strict policy", () => {
    expect(isPayPagePath(`/pay/${INTENT}`)).toBe(true);
    expect(isPayPagePath("/products")).toBe(false);
    expect(isPayPagePath(`/pay/${INTENT}/x`)).toBe(false);
    expect(PAY_PAGE_CONTENT_SECURITY_POLICY).toContain("script-src 'self' 'wasm-unsafe-eval' 'inline-speculation-rules' https://cdn.moyasar.com");
    expect(PAY_PAGE_CONTENT_SECURITY_POLICY).toContain("connect-src 'self' https://*.supabase.co https://api.moyasar.com");
    expect(CONTENT_SECURITY_POLICY).not.toContain("moyasar");
  });
});

import { storeSellerDetails } from "./storeCommerce";
describe("the store's seller details for its policies page", () => {
  it("reads only well-formed values from the owner's settings and leaves the rest null", () => {
    expect(storeSellerDetails({ STORE_SELLER_NAME: "شركة مختلقة", STORE_SELLER_CR: "123", STORE_SELLER_VAT: "300000000000003", STORE_CONTACT_EMAIL: "x@example.test", STORE_CONTACT_PHONE: "+966 5" } as NodeJS.ProcessEnv))
      .toEqual({ name: "شركة مختلقة", cr: null, vat: "300000000000003", email: "x@example.test", phone: null, servicesByTransfer: true });
    expect(storeSellerDetails({} as NodeJS.ProcessEnv)).toEqual({ name: null, cr: null, vat: null, email: null, phone: null, servicesByTransfer: true });
  });
});
