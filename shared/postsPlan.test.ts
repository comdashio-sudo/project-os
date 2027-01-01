import { describe, expect, it } from "vitest";
import { levelsNow, perPost, planHalalas, planOf, planPosts, planWords, PLAN_LEVELS, PLAN_ON, PLAN_SKU } from "./postsPlan";
import { flatById } from "./storeServices";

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

  it("each platform has its own price, and the month is their sum", () => {
    expect(planHalalas({ tiktok: "D1", instagram: "W3" })).toBe(89800); expect(planPosts({ tiktok: "D1", instagram: "W3" })).toBe(42);
    expect(planHalalas({ tiktok: "D1", instagram: "D1" })).toBe(119800);
    for (const level of PLAN_LEVELS) expect(planHalalas({ instagram: level.id })).toBe(planHalalas({ tiktok: level.id }));
    expect(planWords({ tiktok: "D1", instagram: "W3" }).ar).toBe("تيك توك: منشور واحد كل يوم، وإنستغرام: 3 منشورات في الأسبوع");
  });

  it("only for the package it starts from, and with one platform at least", () => {
    expect(planOf(PLAN_SKU, { instagram: "D1" })).toEqual({ instagram: "D1" });
    for (const plan of [{}, { tiktok: "D3" as const }, null, undefined]) expect(planOf(PLAN_SKU, plan)).toBeNull();
    expect(planOf("MARKETING_FULL", { tiktok: "D1" })).toBeNull();
  });
});
