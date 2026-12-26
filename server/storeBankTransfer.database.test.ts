import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { storePaymentMode } from "./storeCommerce";
import { isTestDatabaseUrl } from "./testing/testDatabase";
// every tool counts as open here; the closed-tool gate has its own test (server/storeSaleGate.database.test.ts)
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: () => true, saleOpen: () => true }));

// D126 journey (2026-12-22): the steps between a visitor's trial and the first collected sale, through the real router on a real database under the
// application's restricted role — the owner sees who asks for a trial and approves it, sees who tried, and after a bank transfer he has seen arrive (D-37)
// activates the item. Synthetic people (*.example.test), made-up phone numbers, the test's own price rows (T…/S…). Nothing is charged or sent anywhere.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("trial requests and activation after a bank transfer", () => {
  const stamp = randomUUID().slice(0, 8);
  const tag = stamp.replace(/[^0-9a-f]/g, "").toUpperCase();
  const names = ["admin", "buyer", "other", "twin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const email = (name: Name) => `bank-${name}-${stamp}@example.test`;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `bank-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const DOCS = `T${tag}`, SVC = `S${tag}`, INV = `I${tag}`;
  const digits = String(parseInt(tag.slice(0, 6), 16) % 1_000_000).padStart(6, "0");

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `bank-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `bank-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    // a «documents employee» like the real DOCS_EMPLOYEE (two tools, 99 SAR) and a service that opens no tool
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES
      (${DOCS}, 'موظف اختبار', 'Test employee', 'month', 9900, ARRAY['ZERO_DATA_ENTRY','AUTOPILOT']::text[], 9100), (${SVC}, 'خدمة اختبار', 'Test service', 'service', 50000, ARRAY[]::text[], 9101),
      (${INV}, 'محلل اختبار', 'Test analyst', 'month', 9900, ARRAY['INVEST']::text[], 9102)`);
  });

  afterAll(async () => {
    const db = await getDb();
    if (!db) return;
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${ids.buyer}, ${ids.other}, ${ids.twin})`);
    await db.execute(sql`DELETE FROM store_prices WHERE sku IN (${DOCS}, ${SVC}, ${INV})`);
  });

  it("lists a visitor's trial request with their e-mail (never the number) to the owner only, and the owner's approval opens the trial", async () => {
    await caller("buyer").productTrials.registerIdentity({ phone: `0553${digits}` });
    // the same person from a second e-mail joins the SAME identity: one request, two accounts
    await caller("twin").productTrials.registerIdentity({ phone: `+966 55 3${digits.slice(0, 3)} ${digits.slice(3)}` });
    expect(await code(caller("buyer").productTrials.pendingIdentities())).toBe("PROJECT_OS_LICENSING_ADMIN_REQUIRED");
    const pending = (await caller("admin").productTrials.pendingIdentities()).filter(item => item.emails.some(address => address.endsWith(`${stamp}@example.test`)));
    expect(pending).toHaveLength(1);
    expect(pending[0].emails).toEqual([email("buyer"), email("twin")]);
    expect(JSON.stringify(pending)).not.toContain(digits);
    // Zero Data Entry's and Dashio Invest's trials no longer wait for this review (owner's decisions 2026-12-22, OPEN_TRIAL_TOOLS); a reviewed tool (Autopilot) still does
    expect((await caller("buyer").productTrials.access({ product: "ZERO_DATA_ENTRY" })).state).toBe("trial_available");
    expect((await caller("buyer").productTrials.access({ product: "INVEST" })).state).toBe("trial_available");
    expect((await caller("buyer").productTrials.access({ product: "AUTOPILOT" })).state).toBe("identity_pending");
    await caller("admin").productTrials.reviewIdentity({ identityId: pending[0].identityId, approve: true });
    expect((await caller("buyer").productTrials.access({ product: "AUTOPILOT" })).state).toBe("trial_available");
  });

  it("in production, until card payment is live, the store says «contact us», never the test payment, and shows no bank account (owner's order V6)", async () => {
    expect(await caller("buyer").storeCommerce.paymentMode()).toEqual({ mode: "test" });
    expect(storePaymentMode({ VERCEL_ENV: "production", NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("contact");
    expect(storePaymentMode({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe("contact");
    expect(storePaymentMode({ NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBe("test");
  });

  it("only the owner records a transfer; the price is the store's, not the screen's; the item's tools open and no other", async () => {
    const before = await caller("buyer").productTrials.access({ product: "ZERO_DATA_ENTRY" });
    expect(before.allowed.export).toBe(false);
    expect(await code(caller("buyer").storeCommerce.recordBankTransfer({ email: email("buyer"), sku: DOCS, transferRef: `TR-${tag}` }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    // the input carries no amount at all: the router refuses one (strict input), and the server writes the store's 99.00 + 15% VAT
    await expect(caller("admin").storeCommerce.recordBankTransfer({ email: email("buyer"), sku: DOCS, transferRef: `TR-${tag}`, amountHalalas: 1 } as never)).rejects.toThrow();
    const done = await caller("admin").storeCommerce.recordBankTransfer({ email: email("buyer").toUpperCase(), sku: DOCS, transferRef: `tr-${tag}` });
    expect(done).toMatchObject({ purchaseRef: `BANK-TR-${tag}`, buyerUserId: ids.buyer, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"], netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385 });
    const zde = await caller("buyer").productTrials.access({ product: "ZERO_DATA_ENTRY" });
    expect(zde.state).toBe("paid");
    expect(zde.allowed.export && zde.allowed.download && zde.allowed.share).toBe(true);
    expect((await caller("buyer").productTrials.access({ product: "AUTOPILOT" })).state).toBe("paid");
    // the right product only: Invest was not bought, and the twin account (same person, other e-mail) bought nothing
    expect((await caller("buyer").productTrials.access({ product: "INVEST" })).allowed.export).toBe(false);
    expect((await caller("twin").productTrials.access({ product: "ZERO_DATA_ENTRY" })).allowed.export).toBe(false);
    // one sale, counted once: the amount sits on one row
    const db = await getDb();
    const result = await db!.execute(sql`SELECT count(*)::int AS n, sum(amount_halalas)::int AS net FROM product_tool_purchases WHERE user_id = ${ids.buyer} AND provider = 'manual'`);
    const [sum] = ((result as unknown as { rows?: unknown[] }).rows ?? (result as unknown as unknown[])) as { n: number; net: number }[];
    expect(sum).toMatchObject({ n: 2, net: 9900 });
  });

  it("refuses the same transfer twice, an unknown e-mail, a reference of the wrong shape and an item that opens no tool", async () => {
    expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: email("other"), sku: DOCS, transferRef: `TR-${tag}` }))).toBe("PROJECT_OS_STORE_TRANSFER_ALREADY_RECORDED");
    expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: `nobody-${stamp}@example.test`, sku: DOCS, transferRef: `TS-${tag}` }))).toBe("PROJECT_OS_STORE_BUYER_NOT_FOUND");
    expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: email("other"), sku: SVC, transferRef: `TU-${tag}` }))).toBe("PROJECT_OS_STORE_NOT_SELF_SERVE");
    await expect(caller("admin").storeCommerce.recordBankTransfer({ email: email("other"), sku: DOCS, transferRef: "x y" })).rejects.toThrow();
    expect((await caller("other").productTrials.access({ product: "ZERO_DATA_ENTRY" })).allowed.export).toBe(false);
  });

  it("the owner sees the recorded transfer and the last trials; nobody else does", async () => {
    const transfers = await caller("admin").storeCommerce.bankTransfers();
    expect(transfers.find(item => item.ref === `BANK-TR-${tag}`)).toMatchObject({ email: email("buyer"), sku: DOCS, netHalalas: 9900, vatHalalas: 1485 });
    expect(await code(caller("buyer").storeCommerce.bankTransfers())).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await code(caller("buyer").productTrials.recentTrials())).toBe("PROJECT_OS_LICENSING_ADMIN_REQUIRED");
    expect(Array.isArray(await caller("admin").productTrials.recentTrials())).toBe(true);
  });

  it("a transfer for a Dashio Invest item opens Invest's export and nothing else (quality gap 8, 2026-12-22)", async () => {
    expect((await caller("other").productTrials.access({ product: "INVEST" })).allowed.export).toBe(false);
    const done = await caller("admin").storeCommerce.recordBankTransfer({ email: email("other"), sku: INV, transferRef: `TI-${tag}` });
    expect(done).toMatchObject({ buyerUserId: ids.other, tools: ["INVEST"], netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385 });
    const invest = await caller("other").productTrials.access({ product: "INVEST" });
    expect(invest.state).toBe("paid");
    expect(invest.allowed.export && invest.allowed.download).toBe(true);
    // the other tools stay as they were
    expect((await caller("other").productTrials.access({ product: "ZERO_DATA_ENTRY" })).allowed.export).toBe(false);
    expect((await caller("other").productTrials.access({ product: "AUTOPILOT" })).allowed.export).toBe(false);
  });
});
