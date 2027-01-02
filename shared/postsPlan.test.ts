import { describe, expect, it } from "vitest";
import { bothPlan, levelsNow, perPost, planHalalas, planOf, planOffer, planOrders, planPosts, planSingles, planWords, PLAN_LEVELS, PLAN_OFFERS, PLAN_ON, PLAN_SKU } from "./postsPlan";
import { appsFit } from "./publishApps";
import { FLAT_PRICES, flatById, flatsOf } from "./storeServices";

describe("the posts calculator of مغناطيس", () => {
  it("starts at the basic package, and the price rises with the posts a day", () => {
    expect(planHalalas({ tiktok: "W3" })).toBe(flatById(PLAN_SKU)!.totalHalalas);
    const all = levelsNow(["W3", "D1", "D2", "D3"]);
    expect(all.map(level => [level.posts, level.halalas / 100])).toEqual([[12, 299], [30, 599], [60, 1099], [90, 1499]]);
    // a post costs less each time he adds
    expect(all.map(level => Math.round(level.halalas / level.posts))).toEqual([2492, 1997, 1832, 1666]);
    expect(perPost({ tiktok: "D1" })).toBe(1997);
    // two and three a day are off until it is known that so many can be made well (2027-01-02)
    expect(PLAN_ON).toEqual(["W3", "D1"]); expect(PLAN_LEVELS.map(level => level.id)).toEqual(["W3", "D1"]);
  });

  it("Instagram and TikTok together at one number of posts have an offer: 499 for 598, 999 for 1,198 (owner, 2027-01-02)", () => {
    expect(PLAN_OFFERS.map(offer => [offer.level.id, offer.halalas, offer.singles])).toEqual([["W3", 49900, 59800], ["D1", 99900, 119800]]);
    for (const { level, halalas } of PLAN_OFFERS) { expect(planHalalas({ instagram: level.id, tiktok: level.id })).toBe(halalas); expect(planPosts(bothPlan(level.id))).toBe(level.posts * 2); expect(planOffer(bothPlan(level.id))).toBe(true); }
    for (const plan of [{ tiktok: "W3" }, { instagram: "D1" }, { tiktok: "D1", instagram: "W3" }] as const) { expect(planOffer(plan)).toBe(false); expect(planHalalas(plan)).toBe(planSingles(plan)); }
  });

  it("each platform has its own price, and different numbers on the two are their sum", () => {
    expect(planHalalas({ tiktok: "D1", instagram: "W3" })).toBe(89800); expect(planPosts({ tiktok: "D1", instagram: "W3" })).toBe(42);
    for (const level of PLAN_LEVELS) expect(planHalalas({ instagram: level.id })).toBe(planHalalas({ tiktok: level.id }));
    expect(planWords({ tiktok: "D1", instagram: "W3" }).ar).toBe("تيك توك: منشور واحد كل يوم، وإنستغرام: 3 منشورات في الأسبوع");
  });

  it("becomes orders the owner can fix: one for the offer, else one for each app, each naming its apps and adding up to the same total", () => {
    expect(planOrders({ tiktok: "W3", instagram: "W3" })).toEqual([{ sku: "MARKETING_BOTH_W3", apps: ["tiktok", "instagram"] }]);
    expect(planOrders({ tiktok: "D1", instagram: "W3" })).toEqual([{ sku: "MARKETING_ONE_D1", apps: ["tiktok"] }, { sku: "MARKETING_BASIC", apps: ["instagram"] }]);
    for (const tiktok of [undefined, ...PLAN_ON]) for (const instagram of [undefined, ...PLAN_ON]) {
      const plan = { ...(tiktok ? { tiktok } : {}), ...(instagram ? { instagram } : {}) }, orders = planOrders(plan);
      expect(orders.reduce((sum, { sku }) => sum + FLAT_PRICES.find(flat => flat.id === sku)!.totalHalalas, 0)).toBe(planHalalas(plan)); expect(orders.every(({ sku, apps }) => appsFit(sku, apps))).toBe(true);
    }
  });

  it("only for the package it starts from, and with one platform at least", () => {
    expect(planOf(PLAN_SKU, { instagram: "D1" })).toEqual({ instagram: "D1" });
    for (const plan of [{}, { tiktok: "D3" as const }, null, undefined]) expect(planOf(PLAN_SKU, plan)).toBeNull();
    expect(planOf("MARKETING_FULL", { tiktok: "D1" })).toBeNull();
  });
});

// the two-app offer's price is the same figure as its row (drizzle/0102), so the calculator, the order and the invoice say one total
describe("the two-app offer and its rows", () => {
  it("499 and 999 stand in the calculator and in the store's price list alike, and are no choice of their own on the page", () => {
    const rows = Object.fromEntries(FLAT_PRICES.filter(flat => flat.id.startsWith("MARKETING_BOTH_")).map(flat => [flat.id, flat.totalHalalas]));
    expect(rows).toEqual({ MARKETING_BOTH_W3: 49900, MARKETING_BOTH_D1: 99900 });
    expect(PLAN_OFFERS.map(offer => offer.halalas).sort()).toEqual([49900, 99900]);
    expect(flatsOf("MARKETING_STAFF").map(flat => flat.id)).not.toContain("MARKETING_BOTH_W3");
  });
});
