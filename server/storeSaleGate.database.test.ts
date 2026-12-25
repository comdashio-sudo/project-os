import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { OWN_FILE_CLOSED } from "@shared/storeCatalog";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { TOOL_CODES, getToolAccess, previewThroughTrial } from "./productTrials";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";
// the store's own list (shared/storeCatalog.ts) unless a test opens one tool for a moment, to show that an open tool still sells
// (`opened`), or holds one from sale while it is open to try (`held`, as SALE_HELD does: coordinator, 2026-12-25)
const gate = vi.hoisted(() => ({ opened: [] as string[], held: [] as string[] }));
vi.mock("@shared/storeCatalog", async importOriginal => {
  const real = await importOriginal<typeof import("@shared/storeCatalog")>();
  const ownFileOpen = (id: string) => gate.opened.includes(id) || real.ownFileOpen(id);
  return { ...real, ownFileOpen, saleOpen: (id: string) => ownFileOpen(id) && !gate.held.includes(id) && (gate.opened.includes(id) || real.saleOpen(id)) };
});

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool closed to buyers' own files (OWN_FILE_CLOSED) is not sold or delivered by any route, with one exception for
// the payment test on the staging copy. Through the real router on a real database under the app's role; synthetic people (*.example.test), the test's own price rows.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the DASHIO store's closed-tool gate", () => {
  const stamp = randomUUID().slice(0, 8);
  const tag = stamp.replace(/[^0-9a-f]/g, "").toUpperCase();
  const closed = TOOL_CODES.filter(tool => OWN_FILE_CLOSED.includes(tool));
  const skuOf = (tool: string) => `G${tag}${TOOL_CODES.indexOf(tool as never)}`;
  const names = ["buyer", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const email = (name: Name) => `gate-${name}-${stamp}@example.test`;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `gate-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const saved: Record<string, string | undefined> = {};
  const purchases = async () => {
    const db = await getDb();
    return ((await db!.execute(sql`SELECT product_code FROM product_tool_purchases WHERE user_id = ${ids.buyer}`)) as unknown as { rows: unknown[] }).rows;
  };
  const staging = () => { process.env.VERCEL_ENV = "preview"; process.env.VERCEL_GIT_COMMIT_REF = "staging"; process.env.STORE_TEST_SELL_CLOSED_TOOLS = "1"; };
  const restore = () => { for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } };

  beforeAll(async () => {
    for (const key of ["VERCEL_ENV", "VERCEL_GIT_COMMIT_REF", "STORE_TEST_SELL_CLOSED_TOOLS"]) saved[key] = process.env[key];
    restore(); delete process.env.VERCEL_ENV; delete process.env.VERCEL_GIT_COMMIT_REF; delete process.env.STORE_TEST_SELL_CLOSED_TOOLS;
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `gate-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `gate-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    for (const tool of TOOL_CODES)
      await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES (${skuOf(tool)}, 'أداة اختبار', 'Test tool', 'month', 9900, ARRAY[${tool}]::text[], 9300)`);
  });

  afterAll(async () => {
    restore();
    const db = await getDb();
    if (!db) return;
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${ids.buyer}, ${ids.admin})`);
    await db.execute(sql`DELETE FROM product_trials WHERE started_by_user_id IN (${ids.buyer}, ${ids.admin})`);
    const identities = await db.execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${ids.buyer}, ${ids.admin})`);
    await db.execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${ids.buyer}, ${ids.admin})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await db.execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
    await db.execute(sql`DELETE FROM store_prices WHERE sku LIKE ${`G${tag}%`}`);
  });

  it("the store's list closes tools tonight, so the gate has something to refuse", () => {
    expect(closed.length).toBeGreaterThan(0);
  });

  it("refuses a test purchase and the owner's transfer record for every closed tool, with the tool page's own line, and opens nothing", async () => {
    for (const [index, tool] of closed.entries()) {
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(tool), consent: false })), tool).toBe("PROJECT_OS_OWN_FILE_CLOSED");
      expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: email("buyer"), sku: skuOf(tool), transferRef: `TG-${tag}-${index}` })), tool).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    }
    expect(await purchases()).toHaveLength(0);
  });

  it("an open tool still sells, and only that tool opens", async () => {
    gate.opened = [closed[0]];
    try {
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[0]), consent: false }))).toBe("no error");
      expect(await purchases()).toEqual([{ product_code: closed[0] }]);
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[1]), consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    } finally { gate.opened = []; }
  });

  it("a tool open to try on the buyer's own figures but held from sale is refused by checkout and by the owner's transfer record, with its own line, and opens nothing", async () => {
    gate.opened = [closed[4]]; gate.held = [closed[4]];
    try {
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[4]), consent: false }))).toBe("PROJECT_OS_SALE_HELD");
      expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: email("buyer"), sku: skuOf(closed[4]), transferRef: `TS-${tag}` }))).toBe("PROJECT_OS_SALE_HELD");
      expect(await purchases()).toEqual([{ product_code: closed[0] }]);
      gate.held = [];
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[4]), consent: false }))).toBe("no error");
    } finally { gate.opened = []; gate.held = []; }
  });

  it("Collections opens its trial week while its sale is held: the trial starts on a first result, and checkout and the transfer record are still refused", async () => {
    gate.opened = ["COLLECTIONS"]; gate.held = ["COLLECTIONS"];
    try {
      await caller("buyer").productTrials.registerIdentity({ phone: `05${String(Date.now()).slice(-8)}` });
      expect((await getToolAccess(ids.buyer, "COLLECTIONS")).state).toBe("trial_available");
      await previewThroughTrial(ids.buyer, "COLLECTIONS", async () => ({ success: true, preview: "synthetic" }));
      expect((await getToolAccess(ids.buyer, "COLLECTIONS")).state).toBe("trial_active");
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf("COLLECTIONS"), consent: false }))).toBe("PROJECT_OS_SALE_HELD");
      expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: email("buyer"), sku: skuOf("COLLECTIONS"), transferRef: `TC-${tag}` }))).toBe("PROJECT_OS_SALE_HELD");
    } finally { gate.opened = []; gate.held = []; }
  });

  it("on the test copy alone (a staging Preview with its switch on) the payment test may buy a closed tool; the owner's record never takes the exception", async () => {
    staging();
    try {
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[2]), consent: false }))).toBe("no error");
      expect(await code(caller("admin").storeCommerce.recordBankTransfer({ email: email("buyer"), sku: skuOf(closed[3]), transferRef: `TH-${tag}` }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
      process.env.VERCEL_GIT_COMMIT_REF = "main";
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[3]), consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
      process.env.VERCEL_GIT_COMMIT_REF = "staging"; delete process.env.STORE_TEST_SELL_CLOSED_TOOLS;
      expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: skuOf(closed[3]), consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    } finally { delete process.env.VERCEL_ENV; delete process.env.VERCEL_GIT_COMMIT_REF; delete process.env.STORE_TEST_SELL_CLOSED_TOOLS; }
  });
});
