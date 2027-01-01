import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { cvNowMailToBuyer, type CvNowSheet } from "./cvNow";
import { getDb } from "./db";
import { moyasarWebhookHandler } from "./moyasarWebhook";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";
// the sale is held until the owner's yes; here it counts as open, except where a test closes it
const gate = vi.hoisted(() => ({ open: true }));
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: () => gate.open, saleOpen: () => gate.open }));

// The instant designed CV (owner, 2026-12-31): the finished file opens only after a recorded payment, at once, again whenever the buyer comes back, and a payment that failed opens
// nothing. Through the real router and the real webhook handler under the application's restricted role, on the row of drizzle/0098. Made-up people (*.example.test), a made-up key and
// secret; no network, nothing charged.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the instant designed CV, paid and downloaded", () => {
  const stamp = randomUUID().slice(0, 8), SECRET = `whsec-${stamp}-${"x".repeat(24)}`, names = ["buyer", "other", "failed"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>, email = (name: Name) => `cvnow-${name}-${stamp}@example.test`;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `cvnow-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name)), code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const saved: Record<string, string | undefined> = {}, rows = async (query: ReturnType<typeof sql>) => ((await (await getDb())!.execute(query)) as unknown as { rows: Record<string, unknown>[] }).rows;
  const hook = async (body: unknown) => { let status = 0, json: Record<string, unknown> = {}; const res = { status(n: number) { status = n; return this; }, json(v: Record<string, unknown>) { json = v; return this; } } as unknown as Response; await moyasarWebhookHandler({ body } as Request, res); return { status, ...json }; };
  const notice = (intentId: string, paid = true) => ({ type: paid ? "payment_paid" : "payment_failed", secret_token: SECRET, live: false, data: { id: randomUUID(), status: paid ? "paid" : "failed", amount: 2900, currency: "SAR", metadata: { platform: "dashio", intent_id: intentId } } });
  const pair = (ar: string, en: string): [string, string] => [ar, en], head = pair("عنوان", "Heading");
  const sheet: CvNowSheet = { lang: "ar", design: "pillar", color: "navy", order: ["summary", "work", "study"], heads: { summary: head, work: head, study: head, courses: head, skills: head, tongues: head, contact: head, figs: head },
    cv: { name: pair("فهد ناصر التجريبي", "Fahad Nasser Altajribi"), role: pair("كاشير", "Cashier"), city: pair("الرياض", "Riyadh"), phone: "0500000002", mail: "fahad@example.com", link: "", summary: pair("نبذة قصيرة.", "A short summary."),
      jobs: [{ title: pair("كاشير", "Cashier"), at: pair("أسواق المثال", "Example Markets"), from: { m: 3, y: 2023 }, to: null, now: true, lines: [pair("خدمة نحو 120 زبوناً في اليوم.", "Serve about 120 customers a day.")] }], studies: [], courses: [], skills: [pair("الجرد", "Stock counts")], tongues: [], figs: [{ n: "120", t: pair("زبائن في اليوم", "customers a day") }] } };
  const env = { MOYASAR_TEST_PUBLISHABLE_KEY: "pk_test_dashiotest", MOYASAR_WEBHOOK_SECRET: SECRET, STORE_SELLER_NAME: "بائع اختبار", STORE_SELLER_VAT: "300000000000003", STORE_SELLER_ADDRESS: "الرياض، عنوان اختبار" };

  beforeAll(async () => {
    for (const key of [...Object.keys(env), "VERCEL_ENV"]) saved[key] = process.env[key];
    Object.assign(process.env, env); delete process.env.VERCEL_ENV;
    const db = (await getDb())!;
    for (const name of names) { await db.insert(users).values({ openId: `cvnow-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: "user" }); const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `cvnow-${name}-${stamp}`)); ids[name] = row!.id; }
  });
  afterAll(async () => {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    const db = await getDb(); if (!db) return; const all = sql`(${ids.buyer}, ${ids.other}, ${ids.failed})`;
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN ${all}`);
    await db.execute(sql`DELETE FROM store_payment_intents i WHERE user_id IN ${all} AND NOT EXISTS (SELECT 1 FROM store_invoices v WHERE v.intent_id = i.id)`);
  });

  it("costs 29 with the VAT, one payment, from its own row", async () => {
    const row = (await caller("buyer").storeCommerce.storefront()).items.find(item => item.sku === "CV_NOW")!;
    expect([row.amountHalalas, row.vatHalalas, row.unit, row.tools]).toEqual([2522, 378, "once", ["CV_NOW"]]);
  });

  it("makes no file before a payment, by any route, and takes no payment while the sale is held", async () => {
    for (const kind of ["pdf", "word"] as const) expect(await code(caller("buyer").storeCommerce.cvNowFile({ ...sheet, kind }))).toMatch(/^PROJECT_OS_(?!CV_)/);
    expect(await code(caller("buyer").storeCommerce.cvNowMail({ files: [sheet] }))).toMatch(/^PROJECT_OS_(?!CV_)/);
    expect(await code(appRouter.createCaller({ user: null } as unknown as TrpcContext).storeCommerce.cvNowFile({ ...sheet, kind: "pdf" }))).not.toBe("no error");
    gate.open = false; expect(await caller("buyer").storeCommerce.cvNowOpen()).toEqual({ open: false });
    for (const buy of ["moyasarStart", "testCheckout"] as const) expect(await code(caller("buyer").storeCommerce[buy]({ sku: "CV_NOW", consent: false })), buy).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    gate.open = true; expect(await caller("buyer").storeCommerce.cvNowOpen()).toEqual({ open: true });
  });

  it("a payment that failed opens nothing, and the next try can pay", async () => {
    const first = await caller("failed").storeCommerce.moyasarStart({ sku: "CV_NOW", consent: false }); expect(first.quote.totalHalalas).toBe(2900);
    expect((await hook(notice(first.intentId, false))).status).toBe(200); expect((await caller("failed").storeCommerce.moyasarIntent({ id: first.intentId })).status).not.toBe("paid");
    expect(await code(caller("failed").storeCommerce.cvNowFile({ ...sheet, kind: "pdf" }))).not.toBe("no error");
    const second = await caller("failed").storeCommerce.moyasarStart({ sku: "CV_NOW", consent: false }); expect((await hook(notice(second.intentId))).status).toBe(200);
    expect((await caller("failed").storeCommerce.cvNowFile({ ...sheet, kind: "pdf" })).mimeType).toBe("application/pdf");
  });

  it("opens the moment the payment is confirmed, for that buyer alone, changed and downloaded again as often as they like, and stamps the first use once", async () => {
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: "CV_NOW", consent: false }); expect((await hook({ ...notice(intentId), secret_token: "wrong" })).status).not.toBe(200);
    expect(await code(caller("buyer").storeCommerce.cvNowFile({ ...sheet, kind: "pdf" }))).not.toBe("no error");
    const paid = notice(intentId); await hook(paid); await hook(paid); // the same notice twice records one purchase
    expect(await rows(sql`SELECT product_code, first_used_at FROM product_tool_purchases WHERE user_id = ${ids.buyer}`)).toEqual([{ product_code: "CV_NOW", first_used_at: null }]);
    const pdf = await caller("buyer").storeCommerce.cvNowFile({ ...sheet, kind: "pdf" }), word = await caller("buyer").storeCommerce.cvNowFile({ ...sheet, kind: "word", lang: "en" });
    expect(Buffer.from(pdf.base64, "base64").subarray(0, 4).toString("latin1")).toBe("%PDF"); expect(pdf.fileName).toBe("سيرة-فهد-ناصر-التجريبي.pdf"); expect(Buffer.from(word.base64, "base64").subarray(0, 2).toString("latin1")).toBe("PK"); expect(word.fileName).toBe("CV-Fahad-Nasser-Altajribi-job-sites.docx");
    const [{ first_used_at: used }] = await rows(sql`SELECT first_used_at FROM product_tool_purchases WHERE user_id = ${ids.buyer}`); expect(used).toBeTruthy();
    const changed = await caller("buyer").storeCommerce.cvNowFile({ ...sheet, design: "calm", cv: { ...sheet.cv, city: pair("جدة", "Jeddah") }, kind: "pdf" }); expect(changed.base64).not.toBe(pdf.base64);
    expect((await rows(sql`SELECT first_used_at FROM product_tool_purchases WHERE user_id = ${ids.buyer}`))[0].first_used_at).toEqual(used);
    expect((await caller("buyer").storeCommerce.myInvoices()).length).toBe(1); expect(await code(caller("other").storeCommerce.cvNowFile({ ...sheet, kind: "pdf" }))).not.toBe("no error");
  });

  it("sends the files to the buyer's own address and nowhere else, and only after a payment", async () => {
    const out: { to: string; attachments?: { filename: string }[] }[] = [], mailer = { send: async (mail: { to: string; attachments?: { filename: string }[] }) => { out.push(mail); } };
    await expect(cvNowMailToBuyer({ id: ids.other, email: email("other") }, [sheet], mailer)).rejects.toThrow();
    expect(await cvNowMailToBuyer({ id: ids.buyer, email: email("buyer") }, [sheet, { ...sheet, lang: "en" }], mailer)).toEqual({ to: email("buyer") });
    expect(out).toHaveLength(1); expect(out[0].to).toBe(email("buyer")); expect(out[0].attachments!.map(file => file.filename.split(".").at(-1))).toEqual(["pdf", "docx", "pdf", "docx"]);
    await expect(cvNowMailToBuyer({ id: ids.buyer, email: email("buyer") }, [sheet], null)).rejects.toThrow("PROJECT_OS_CV_MAIL_OFF");
  });
});
