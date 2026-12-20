import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { PRODUCTS, type CatalogProductCode } from "../shared/productCatalog";

// GPT-D95 / GPT-D97 (owner's order 2026-12-19): the customer journey for each standalone product, end to end through the router, as the restricted
// application role (so RLS runs). A company starts on the product's standalone plan (the plan /products preselects), is a trial on that product alone,
// opens that product's features and is refused the other two by the server; a MOCK payment activates it, still on that product alone; a MOCK
// cancellation closes it, and then its own product is refused too. Synthetic data only; MOCK is the test-only provider (server/domain/paymentProvider.ts).
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const SLUG = (code: CatalogProductCode) => `pj-${code.toLowerCase()}`;
const OPEN_ID = (code: CatalogProductCode) => `pj-admin-${code.toLowerCase()}`;
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@journey.example.test`, loginMethod: "email", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } as never, req: { protocol: "https", headers: {} } as never, res: {} as never } as never);

let connection: fixtureDb.Connection;
const userIds: Partial<Record<CatalogProductCode, number>> = {};

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug IN (?, ?, ?)", PRODUCTS.map(product => SLUG(product.code)));
  for (const { id } of companies) {
    await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM payment_records WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM portfolios WHERE tenantId = ?", [id]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    await connection.query("DELETE FROM roles WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM memberships WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM tenant_entitlements WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM tenant_licenses WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM subscriptions WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM self_service_signup_attempts WHERE userId IN (SELECT id FROM users WHERE openId LIKE 'pj-admin-%')");
  await connection.query("DELETE FROM users WHERE openId LIKE 'pj-admin-%'");
}

/** One read or write per product that the server guards with that product's entitlement. */
const probes: Record<CatalogProductCode, (caller: ReturnType<typeof callerFor>, tenantId: string, tag: string) => Promise<unknown>> = {
  PROJECT: (caller, tenantId) => caller.projects.list({ tenantId }),
  PMO: (caller, tenantId, tag) => caller.pmo.createPortfolio({ tenantId, code: `PJ-${tag}`, name: `Journey portfolio ${tag}` }),
  EXECUTIVE: (caller, tenantId) => caller.strategy.assumptions({ tenantId }),
};
const others = (code: CatalogProductCode) => PRODUCTS.map(product => product.code).filter(other => other !== code);

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("standalone product journey", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    for (const product of PRODUCTS) {
      const openId = OPEN_ID(product.code);
      await connection.query("INSERT INTO users (openId, name, email, role, loginMethod) VALUES (?, ?, ?, 'admin', 'email')", [openId, openId, `${openId}@journey.example.test`]);
      const [rows] = await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = ?", [openId]);
      userIds[product.code] = rows[0].id;
    }
  }, 120_000);
  afterAll(async () => { await clear(); await connection.end(); });

  for (const product of PRODUCTS) {
    it(`${product.code}: chosen on the catalogue, trial, activation, cancellation — always ${product.code} alone`, async () => {
      const caller = callerFor(userIds[product.code]!, OPEN_ID(product.code));
      // 1. the plan the catalogue preselects is offered on the sign-up form
      const plans = await caller.selfService.plans();
      expect(plans.map(plan => plan.code)).toContain(product.standalonePlan);
      // 2. sign-up on that plan: a trial company
      const created = await caller.selfService.signup({ legalName: `Journey ${product.code} Company`, slug: SLUG(product.code), planCode: product.standalonePlan, seats: 2 });
      expect(created.status).toBe("trialing");
      const tenantId = created.tenantId;
      // 3. the licence opens this product alone
      const summary = await caller.accessSummary.mine({ tenantId });
      expect(summary.products).toEqual([product.code]);
      const navigation = await caller.navigation.get({ tenantId });
      // every link belongs to this product, except the shared levels entry, which opens each product's own level (server/domain/navigation.ts canEnterLevels)
      expect(navigation.filter(item => item.id !== "levels").every(item => item.product === product.code)).toBe(true);
      expect(navigation.length).toBeGreaterThan(0);
      // 4. its own feature works; the other products are refused by the server, not hidden
      await expect(probes[product.code](caller, tenantId, "trial")).resolves.toBeDefined();
      for (const other of others(product.code)) await expect(probes[other](caller, tenantId, "trial-other")).rejects.toThrow("PROJECT_OS_PRODUCT_NOT_ENTITLED");
      // 5. MOCK payment: the licence becomes active, still on this product alone
      const pay = await caller.billing.createPayment({ tenantId, subscriptionId: created.subscriptionId, provider: "mock", operation: "create", amount: 1 });
      expect(pay.status).toBe("confirmed");
      expect((await caller.licensing.tenantLicense({ tenantId })).license).toMatchObject({ planCode: product.standalonePlan, status: "active" });
      expect((await caller.accessSummary.mine({ tenantId })).products).toEqual([product.code]);
      await expect(probes[product.code](caller, tenantId, "paid")).resolves.toBeDefined();
      for (const other of others(product.code)) await expect(probes[other](caller, tenantId, "paid-other")).rejects.toThrow("PROJECT_OS_PRODUCT_NOT_ENTITLED");
      // 6. MOCK cancellation: the licence closes and its own product is refused too
      await caller.billing.createPayment({ tenantId, subscriptionId: created.subscriptionId, provider: "mock", operation: "cancel", amount: 0 });
      expect((await caller.licensing.tenantLicense({ tenantId })).license).toMatchObject({ status: "cancelled" });
      await expect(probes[product.code](caller, tenantId, "cancelled")).rejects.toThrow("PROJECT_OS_PRODUCT_NOT_ENTITLED");
    }, 120_000);
  }
});
