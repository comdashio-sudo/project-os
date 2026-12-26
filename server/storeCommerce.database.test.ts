import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import type { Mailer, OutgoingMail } from "./_core/auth/mailer";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { sendStoreCampaign, testCheckout } from "./storeCommerce";
import { isTestDatabaseUrl } from "./testing/testDatabase";
// every tool counts as open here; the closed-tool gate has its own test (server/storeSaleGate.database.test.ts)
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: () => true, saleOpen: () => true }));

// D126-STORE (owner, 2026-12-21: «تعديل الاسعار ب اعتباري صاحب المتجر», «او عمل عروض», «وبعدد اشخاص محددين», invitations to past buyers): prices, offers and
// campaigns through the real router on a real database, under the application's restricted role. Synthetic people (*.example.test), made-up phone numbers,
// the test's own price rows (T…), and a fake mailer that keeps the messages in memory: nothing is sent anywhere.
// The store's log is append-only by design (a trigger), so the administrator this test creates, and the log rows that name it, stay in the throw-away test database.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("store prices, offers and campaigns", () => {
  const stamp = randomUUID().slice(0, 8);
  const tag = stamp.replace(/[^0-9a-f]/g, "").toUpperCase();
  const names = ["admin", "buyer", "rival", "plain"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `store-${name}-${stamp}`, name, email: `store-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const adminView = async () => { const view = await caller("admin").storeCommerce.adminOverview(); if (!view.allowed) throw new Error("the admin was refused"); return view; };
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const clock = { now: Date.UTC(2026, 11, 22, 9, 0, 0) };
  const realNow = Date.now;
  const SKU = `T${tag}`, SVC = `S${tag}`;
  const iso = (ms: number) => new Date(ms).toISOString();
  const offerIds: string[] = [];

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `store-${name}-${stamp}`, name, email: `store-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `store-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES
      (${SKU}, 'أداة اختبار', 'Test tool', 'month', 10000, ARRAY['INVEST']::text[], 9000), (${SVC}, 'خدمة اختبار', 'Test service', 'service', 50000, ARRAY[]::text[], 9001)`);
    const digits = String(parseInt(tag.slice(0, 6), 16) % 1_000_000).padStart(6, "0");
    await caller("buyer").productTrials.registerIdentity({ phone: `0551${digits}` });
    await caller("rival").productTrials.registerIdentity({ phone: `0552${digits}` });
    for (const item of await caller("admin").productTrials.pendingIdentities()) await caller("admin").productTrials.reviewIdentity({ identityId: item.identityId, approve: true });
    Date.now = () => clock.now;
  });
  afterAll(async () => {
    Date.now = realNow;
    const db = await getDb(); if (!db) return;
    const people = sql.join(Object.values(ids).map(id => sql`${id}`), sql`, `);
    await db.execute(sql`DELETE FROM store_campaign_recipients WHERE user_id IN (${people})`);
    await db.execute(sql`DELETE FROM store_campaigns WHERE actor_user_id IN (${people})`);
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${people})`);
    await db.execute(sql`DELETE FROM store_offer_redemptions WHERE user_id IN (${people})`);
    for (const id of offerIds) await db.execute(sql`DELETE FROM store_offers WHERE id = ${id}`);
    await db.execute(sql`DELETE FROM store_prices WHERE sku IN (${SKU}, ${SVC})`);
    await db.execute(sql`DELETE FROM store_marketing_consents WHERE user_id IN (${people})`);
    const identities = await db.execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${people})`);
    await db.execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${people})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await db.execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
    await db.delete(users).where(like(users.email, `store-%-${stamp}@example.test`)).catch(() => undefined); // the administrator stays: the log names it
    for (const name of ["buyer", "rival", "plain"] as const) await db.execute(sql`DELETE FROM users WHERE id = ${ids[name]}`).catch(() => undefined);
  });

  const offer = (over: Partial<Parameters<ReturnType<typeof caller>["storeCommerce"]["createOffer"]>[0]> = {}) => ({
    titleAr: "عرض الإطلاق", titleEn: "Launch offer", kind: "percent" as const, value: 20, skus: [SKU], startsAt: iso(clock.now - 60_000), endsAt: iso(clock.now + 86_400_000),
    code: null, maxPeople: null, showSeatsLeft: true, active: true, ...over });

  it("nothing unproven is sold: the 169 bundle (it holds Autopilot) is off the storefront and refused at quote, and the 99 offer names Zero Data Entry alone", async () => {
    const front = (await caller("plain").storeCommerce.storefront()).items;
    expect(front.find(i => i.sku === "DASHIO_THREE")).toBeUndefined();
    expect(front.some(i => i.tools.includes("AUTOPILOT"))).toBe(false); // Autopilot is a preview: no price row names it to the buyer
    const docs = front.find(i => i.sku === "DOCS_EMPLOYEE")!;
    expect(docs.name).toEqual({ ar: "موظف المستندات (Zero Data Entry)", en: "The documents employee (Zero Data Entry)" });
    expect(docs.tools).toEqual(["ZERO_DATA_ENTRY"]);
    expect(await code(caller("buyer").storeCommerce.quote({ sku: "DASHIO_THREE" }))).toBe("PROJECT_OS_STORE_PRICE_NOT_FOUND");
    expect((await adminView()).prices.find(p => p.sku === "DASHIO_THREE")?.amountHalalas).toBe(16900); // hidden, not deleted: the owner still sees the row
  });

  it("only the platform administrator reads the admin view or changes a price or an offer, and every change is logged with before and after", async () => {
    expect(await caller("buyer").storeCommerce.adminOverview()).toEqual({ allowed: false }); // the screen shows «owner only»; nothing of the store is read
    expect(await code(caller("buyer").storeCommerce.setPrice({ sku: SKU, amountHalalas: 1 }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await code(caller("buyer").storeCommerce.createOffer(offer()))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    const view = await adminView();
    expect(view.prices.find(p => p.sku === "DOCS_EMPLOYEE")?.amountHalalas).toBe(9900); // the launch price the owner approved, 99 SAR before VAT
    expect(view.prices.find(p => p.sku === "DASHIO_THREE")?.amountHalalas).toBe(16900);
    await caller("admin").storeCommerce.setPrice({ sku: SKU, amountHalalas: 12000 });
    const after = await adminView();
    expect(after.log.find(l => l.entity === "price" && l.entityId === SKU)).toMatchObject({ action: "update", before: { amountHalalas: 10000 }, after: { amountHalalas: 12000 }, actor: "admin" });
    const db = await getDb();
    expect(await code(db!.execute(sql`DELETE FROM store_admin_log WHERE entity_id = ${SKU}`))).toMatch(/PROJECT_OS_STORE_LOG_APPEND_ONLY|Failed query/);
    await caller("admin").storeCommerce.setPrice({ sku: SKU, amountHalalas: 10000 });
  });

  it("refuses a price or an offer that is not valid", async () => {
    expect(await code(caller("admin").storeCommerce.setPrice({ sku: SKU, amountHalalas: 0 }))).not.toBe("no error");
    expect(await code(caller("admin").storeCommerce.setPrice({ sku: SKU, amountHalalas: -5 }))).not.toBe("no error");
    expect(await code(caller("admin").storeCommerce.createOffer(offer({ value: 150 })))).toBe("PROJECT_OS_OFFER_VALUE_INVALID");
    expect(await code(caller("admin").storeCommerce.createOffer(offer({ endsAt: iso(clock.now - 120_000) })))).toBe("PROJECT_OS_OFFER_DATES_INVALID");
    expect(await code(caller("admin").storeCommerce.createOffer(offer({ skus: ["NO_SUCH_ITEM"] })))).toBe("PROJECT_OS_OFFER_ITEM_UNKNOWN");
    expect(await code(caller("admin").storeCommerce.createOffer(offer({ code: "a b" })))).toBe("PROJECT_OS_OFFER_CODE_INVALID");
    const { id } = await caller("admin").storeCommerce.createOffer(offer({ code: `vip-${tag.slice(0, 4).toLowerCase()}`, active: false }));
    offerIds.push(id);
    expect(await code(caller("admin").storeCommerce.createOffer(offer({ code: `VIP-${tag.slice(0, 4)}` })))).toBe("PROJECT_OS_OFFER_CODE_TAKEN"); // codes are one case
  });

  it("shows an open offer only between its two moments, with the original price, the VAT and the seats left; a coded offer is never shown", async () => {
    const { id } = await caller("admin").storeCommerce.createOffer(offer({ value: 25, maxPeople: 5, startsAt: iso(clock.now + 3_600_000), endsAt: iso(clock.now + 7_200_000) }));
    offerIds.push(id);
    const item = async () => (await caller("plain").storeCommerce.storefront()).items.find(i => i.sku === SKU)!;
    expect((await item()).offer).toBeNull(); // not started
    clock.now += 3_600_000;
    expect(await item()).toMatchObject({ amountHalalas: 10000, vatHalalas: 1500, offer: { id, netHalalas: 7500, netVatHalalas: 1125, seatsLeft: 5 } });
    clock.now += 3_600_000;
    expect((await item()).offer).toBeNull(); // ended
    await caller("admin").storeCommerce.updateOffer({ id, ...offer({ value: 25, maxPeople: 5, active: false }) });
  });

  it("charges the price the server computes, keeps it on the purchase after a price change, and a code opens only its own offer", async () => {
    const before = await caller("buyer").storeCommerce.quote({ sku: SKU });
    expect(before).toMatchObject({ listHalalas: 10000, discountHalalas: 0, netHalalas: 10000, vatHalalas: 1500, totalHalalas: 11500, offer: null });
    const coded = await caller("buyer").storeCommerce.quote({ sku: SKU, code: `vip-${tag.slice(0, 4)}` });
    expect(coded.offer).toBeNull(); // that coded offer is switched off
    const { id } = await caller("admin").storeCommerce.createOffer(offer({ kind: "fixed", value: 3000, code: `GOLD-${tag.slice(0, 4)}` }));
    offerIds.push(id);
    expect((await caller("buyer").storeCommerce.quote({ sku: SKU })).offer).toBeNull(); // no code, no offer
    const charged = await caller("buyer").storeCommerce.testCheckout({ sku: SKU, code: `gold-${tag.slice(0, 4)}`, consent: true });
    expect(charged.charged).toMatchObject({ netHalalas: 7000, vatHalalas: 1050, totalHalalas: 8050, offer: { id } });
    await caller("admin").storeCommerce.setPrice({ sku: SKU, amountHalalas: 20000 });
    const db = await getDb();
    const [row] = (await db!.execute(sql`SELECT amount_halalas, vat_halalas, offer_id FROM product_tool_purchases WHERE provider_ref = ${charged.purchaseRef}`) as unknown as { rows: { amount_halalas: number; vat_halalas: number; offer_id: string }[] }).rows;
    expect(row).toEqual({ amount_halalas: 7000, vat_halalas: 1050, offer_id: id }); // the sale keeps what it was charged
    expect((await caller("buyer").productTrials.access({ product: "INVEST" })).state).toBe("paid");
    expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: SKU, code: `GOLD-${tag.slice(0, 4)}`, consent: false }))).toBe("no error"); // same person again: full price, not the offer
    expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: SVC, consent: false }))).toBe("PROJECT_OS_STORE_NOT_SELF_SERVE");
    expect(await code(testCheckout(ids.buyer, { sku: SKU, consent: false }, { NODE_ENV: "production" } as NodeJS.ProcessEnv))).toBe("PROJECT_OS_TEST_PAYMENT_DISABLED");
    await caller("admin").storeCommerce.setPrice({ sku: SKU, amountHalalas: 10000 });
  });

  it("gives the last seat of a capped offer to exactly one of two people who check out at the same moment", async () => {
    const { id } = await caller("admin").storeCommerce.createOffer(offer({ value: 50, maxPeople: 1, code: `ONE-${tag.slice(0, 4)}` }));
    offerIds.push(id);
    const results = await Promise.all((["buyer", "rival"] as const).map(name => code(caller(name).storeCommerce.testCheckout({ sku: SKU, code: `ONE-${tag.slice(0, 4)}`, consent: false }))));
    expect(results.filter(r => r === "no error")).toHaveLength(1);
    expect(results.filter(r => r === "PROJECT_OS_OFFER_FULL" || r === "PROJECT_OS_OFFER_ALREADY_USED")).toHaveLength(1);
    const view = await adminView();
    expect(view.offers.find(o => o.id === id)).toMatchObject({ used: 1, seatsLeft: 0, live: false });
  });

  it("reaches only buyers who opted in, never about what they own, and one click stops it", async () => {
    const sent: OutgoingMail[] = [];
    const mailer: Mailer = { send: async mail => { sent.push(mail); } };
    const input = { audienceTools: ["INVEST" as const], promoteSkus: [SKU, "DOCS_EMPLOYEE"], offerId: null, subjectAr: "جديد", subjectEn: "New", bodyAr: "منتجات أخرى", bodyEn: "Other products" };
    expect(await code(caller("buyer").storeCommerce.previewCampaign(input))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await code(caller("buyer").storeCommerce.sendCampaign(input))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    // with no sender configured the button refuses in words, and nothing is logged as sent
    if (process.env.EMAIL_NOTIFICATIONS_ENABLED !== "true") expect(await code(caller("admin").storeCommerce.sendCampaign(input))).toBe("PROJECT_OS_MAIL_NOT_CONFIGURED");
    const preview = await caller("admin").storeCommerce.previewCampaign(input);
    expect(preview.recipients).toBeGreaterThanOrEqual(1);
    const result = await sendStoreCampaign(ids.admin, input, mailer, "https://dashio.example.test");
    const mine = sent.filter(mail => mail.to === `store-buyer-${stamp}@example.test`);
    expect(mine).toHaveLength(1); // the buyer opted in at checkout; the rival did not
    expect(sent.some(mail => mail.to === `store-rival-${stamp}@example.test`)).toBe(false);
    expect(mine[0].text).toContain("The documents employee");
    expect(mine[0].text).not.toContain("Test tool"); // already owned
    const token = /unsubscribe\/([0-9a-f]{64})/.exec(mine[0].text)?.[1];
    expect(token).toBeTruthy();
    expect(result.sent).toBe(sent.length);
    await caller("plain").storeCommerce.unsubscribe({ token: token! });
    expect((await caller("buyer").storeCommerce.myConsent()).optIn).toBe(false);
    // the buyer can also switch it back on and off from their own account, and the last choice is what counts
    await caller("rival").storeCommerce.setConsent({ optIn: true });
    expect((await caller("rival").storeCommerce.myConsent()).optIn).toBe(true);
    await caller("rival").storeCommerce.setConsent({ optIn: false });
    expect((await caller("rival").storeCommerce.myConsent()).optIn).toBe(false);
    const again: OutgoingMail[] = [];
    await code(sendStoreCampaign(ids.admin, input, { send: async mail => { again.push(mail); } }, "https://dashio.example.test"));
    expect(again.some(mail => mail.to === `store-buyer-${stamp}@example.test`)).toBe(false);
  });
});
