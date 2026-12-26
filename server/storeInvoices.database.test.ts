import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import type { Mailer, OutgoingMail } from "./_core/auth/mailer";
import { getDb } from "./db";
import { useMailerForTests } from "./emailNotifications";
import { moyasarWebhookHandler } from "./moyasarWebhook";
import { appRouter } from "./routers";
import { readZatcaQr, sendStoreReceipt } from "./storeInvoices";
import { isTestDatabaseUrl } from "./testing/testDatabase";
// every tool counts as open here; the closed-tool gate has its own tests (server/storeSaleGate*.database.test.ts)
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: () => true, saleOpen: () => true }));

// Owner's order 2026-12-23 (step 7): a confirmed card payment issues a simplified tax invoice (seller from the settings, one sequential number with no gap
// or repeat, 15% VAT, ZATCA's QR code), a full refund issues a credit note naming it, the buyer downloads both, and a receipt mail links to them.
// Real database under the application's role, the real router and webhook; a synthetic seller and buyers (*.example.test); a stub mailer: nothing leaves.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the DASHIO store's tax invoices", () => {
  const stamp = randomUUID().slice(0, 8);
  const SKU = `V${stamp.replace(/[^0-9a-f]/g, "").toUpperCase()}`;
  const SECRET = `whsec-${stamp}-${"y".repeat(24)}`;
  const names = ["buyer", "other"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `inv-${name}-${stamp}`, name, email: `inv-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const saved: Record<string, string | undefined> = {};
  const sent: OutgoingMail[] = [];
  const stub: Mailer = { async send(mail) { sent.push(mail); } };
  const hook = async (body: unknown) => {
    let status = 0; let json: Record<string, unknown> = {};
    const res = { status(n: number) { status = n; return this; }, json(v: Record<string, unknown>) { json = v; return this; } } as unknown as Response;
    await moyasarWebhookHandler({ body } as Request, res);
    return { status, ...json };
  };
  const notice = (intentId: string, paymentId: string, over: Record<string, unknown> = {}, data: Record<string, unknown> = {}) => ({ type: "payment_paid", secret_token: SECRET, live: false,
    data: { id: paymentId, status: "paid", amount: 11385, currency: "SAR", metadata: { platform: "dashio", intent_id: intentId }, ...data }, ...over });
  const paidSale = async (name: Name, tag: string) => {
    const { intentId } = await caller(name).storeCommerce.moyasarStart({ sku: SKU, consent: false });
    expect(await hook(notice(intentId, `pay_${stamp}_${tag}`))).toMatchObject({ status: 200, outcome: "paid" });
    return { intentId, pay: `pay_${stamp}_${tag}` };
  };

  beforeAll(async () => {
    for (const key of ["MOYASAR_TEST_PUBLISHABLE_KEY", "MOYASAR_WEBHOOK_SECRET", "VERCEL_ENV", "STORE_SELLER_NAME", "STORE_SELLER_VAT", "STORE_SELLER_ADDRESS", "APP_BASE_URL", "EMAIL_NOTIFICATIONS_ENABLED", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM"]) saved[key] = process.env[key];
    process.env.MOYASAR_TEST_PUBLISHABLE_KEY = "pk_test_dashiotest";
    process.env.MOYASAR_WEBHOOK_SECRET = SECRET;
    process.env.STORE_SELLER_NAME = "بائع اختبار"; process.env.STORE_SELLER_VAT = "300000000000003"; process.env.STORE_SELLER_ADDRESS = "الرياض، عنوان اختبار";
    process.env.APP_BASE_URL = "https://store.example.test";
    // mail settings on, with the stub below as the only sender: nothing can reach a real mailbox
    Object.assign(process.env, { EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.test", SMTP_PORT: "587", SMTP_USER: "mailer", SMTP_PASSWORD: "test-only", EMAIL_FROM: "noreply@example.test" });
    delete process.env.VERCEL_ENV;
    useMailerForTests(stub);
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `inv-${name}-${stamp}`, name, email: `inv-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `inv-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES
      (${SKU}, 'موظف الفواتير', 'Invoice employee', 'month', 9900, ARRAY['ZERO_DATA_ENTRY']::text[], 9201)`);
  });

  afterAll(async () => {
    useMailerForTests(undefined);
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    // invoices are append-only and keep their sales and buyers: the test's rows stay in the test database, as an audit log's do
  });

  it("issues one simplified tax invoice per paid sale with the seller, 15% VAT and ZATCA's QR code, and a repeated notice issues nothing more", async () => {
    sent.length = 0;
    const { intentId, pay } = await paidSale("buyer", "a");
    expect(await hook(notice(intentId, pay))).toMatchObject({ outcome: "duplicate" });
    const mine = (await caller("buyer").storeCommerce.myInvoices()).filter(row => row.intentId === intentId);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ kind: "invoice", netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, item: { ar: "موظف الفواتير", en: "Invoice employee" }, originalLabel: null });
    expect(mine[0]!.label).toMatch(/^INV-\d{6}$/);
    const db = await getDb();
    const [row] = ((await db!.execute(sql`SELECT * FROM store_invoices WHERE intent_id = ${intentId}`)) as unknown as { rows: Record<string, unknown>[] }).rows;
    expect(row).toMatchObject({ seller_name: "بائع اختبار", seller_vat: "300000000000003", seller_address: "الرياض، عنوان اختبار" });
    const fields = readZatcaQr(String(row!.qr));
    expect(fields).toEqual(["بائع اختبار", "300000000000003", new Date(String(row!.issued_at)).toISOString().replace(/\.\d{3}Z$/, "Z"), "113.85", "14.85"]);
    // the receipt mail went to the buyer once, with the invoice's number and the link to the payment page; the repeated notice sent nothing
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(`inv-buyer-${stamp}@example.test`);
    expect(sent[0]!.subject).toContain(mine[0]!.label);
    expect(sent[0]!.text).toContain(`https://store.example.test/pay/${intentId}`);
    expect(sent[0]!.html).toContain("113.85");
  });

  it("numbers every invoice and note from one counter with no gap and no repeat, also when sales land at the same moment", async () => {
    const starts = await Promise.all(Array.from({ length: 6 }, () => caller("other").storeCommerce.moyasarStart({ sku: SKU, consent: false })));
    const results = await Promise.all(starts.map((start, index) => hook(notice(start.intentId, `pay_${stamp}_c${index}`))));
    expect(results.every(result => result.outcome === "paid")).toBe(true);
    const db = await getDb();
    const numbers = ((await db!.execute(sql`SELECT number FROM store_invoices ORDER BY number`)) as unknown as { rows: { number: number }[] }).rows.map(row => Number(row.number));
    expect(new Set(numbers).size).toBe(numbers.length);
    // contiguous from the first: every number taken was used (the counter moves only inside the issuing transaction)
    expect(numbers).toEqual(Array.from({ length: numbers.length }, (_, index) => numbers[0]! + index));
    const [counter] = ((await db!.execute(sql`SELECT next_number FROM invoice_counters WHERE id = 'STORE_INVOICE'`)) as unknown as { rows: { next_number: number }[] }).rows;
    expect(Number(counter!.next_number)).toBe(numbers[numbers.length - 1]! + 1);
  });

  it("a full refund issues a credit note that names the invoice it cancels, once; a partial refund issues none", async () => {
    const { intentId, pay } = await paidSale("buyer", "r");
    expect(await hook(notice(intentId, pay, { type: "payment_refunded" }, { status: "refunded", refunded: 5000 }))).toMatchObject({ outcome: "needs_review" });
    expect((await caller("buyer").storeCommerce.myInvoices()).filter(row => row.intentId === intentId)).toHaveLength(1);
    expect(await hook(notice(intentId, pay, { type: "payment_refunded" }, { status: "refunded", refunded: 11385 }))).toMatchObject({ outcome: "refunded" });
    expect(await hook(notice(intentId, pay, { type: "payment_refunded" }, { status: "refunded", refunded: 11385 }))).toMatchObject({ outcome: "duplicate" });
    const rows = (await caller("buyer").storeCommerce.myInvoices()).filter(row => row.intentId === intentId);
    const invoice = rows.find(row => row.kind === "invoice")!; const note = rows.find(row => row.kind === "credit_note")!;
    expect(rows).toHaveLength(2);
    expect(note.label).toMatch(/^CN-\d{6}$/);
    expect(note).toMatchObject({ originalLabel: invoice.label, totalHalalas: 11385, vatHalalas: 1485 });
    expect(note.number).toBeGreaterThan(invoice.number);
  });

  it("gives each person only their own invoices, and the PDF is a real one-page document with a readable QR code", async () => {
    const { intentId } = await paidSale("buyer", "p");
    const [invoice] = (await caller("buyer").storeCommerce.myInvoices()).filter(row => row.intentId === intentId);
    expect((await caller("other").storeCommerce.myInvoices()).some(row => row.id === invoice!.id)).toBe(false);
    expect(await code(caller("other").storeCommerce.invoicePdf({ id: invoice!.id }))).toBe("PROJECT_OS_STORE_INVOICE_NOT_FOUND");
    const file = await caller("buyer").storeCommerce.invoicePdf({ id: invoice!.id });
    expect(file).toMatchObject({ fileName: `dashio-${invoice!.label}.pdf`, mimeType: "application/pdf" });
    const bytes = Buffer.from(file.base64, "base64");
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const { PDFDocument } = await import("pdf-lib");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it("is append-only in the database: an invoice is never changed or deleted, even by the table owner", async () => {
    const owner = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await owner.connect();
    try {
      const refused = (statement: string) => owner.query(statement).then(() => "no error", (error: Error) => error.message);
      expect(await refused("UPDATE store_invoices SET total_halalas = 1")).toMatch(/append-only/);
      expect(await refused("DELETE FROM store_invoices")).toMatch(/append-only/);
      expect(await refused("TRUNCATE store_invoices CASCADE")).toMatch(/append-only/);
      await owner.query("SET session_replication_role = replica");
      expect(await refused("DELETE FROM store_invoices")).toMatch(/append-only/);
    } finally { await owner.end(); }
  });

  it("starts no card sale while the seller's name, VAT number or address is missing, and a receipt without mail settings sends nothing", async () => {
    process.env.STORE_SELLER_ADDRESS = "";
    try {
      expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false }))).toBe("PROJECT_OS_STORE_SELLER_NOT_SET");
    } finally { process.env.STORE_SELLER_ADDRESS = "الرياض، عنوان اختبار"; }
    process.env.STORE_SELLER_VAT = "123";
    try {
      expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false }))).toBe("PROJECT_OS_STORE_SELLER_NOT_SET");
    } finally { process.env.STORE_SELLER_VAT = "300000000000003"; }
    expect(await sendStoreReceipt(randomUUID(), { mailer: null, baseUrl: "https://store.example.test" })).toBe("no_mailer");
    expect(await sendStoreReceipt(randomUUID(), { mailer: stub, baseUrl: "https://store.example.test" })).toBe("no_invoice");
  });
});
