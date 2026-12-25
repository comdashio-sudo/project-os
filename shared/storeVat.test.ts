import { describe, expect, it } from "vitest";
import { discountOf, vatOf } from "./storeVat";

// Exact decimal answer, in integers only: round(h × p / 100), half up.
const exact = (halalas: number, percent: number) => Number((BigInt(halalas) * BigInt(percent) * 2n + 100n) / 200n);

describe("store VAT and discounts", () => {
  it("matches exact decimal arithmetic for every subtotal from 0.01 to 2,000.00 SAR", () => {
    let wrong = 0;
    for (let halalas = 1; halalas <= 200_000; halalas++) {
      if (vatOf(halalas) !== exact(halalas, 15)) wrong++;
      for (const percent of [5, 10, 15, 20, 25, 30, 50]) if (discountOf("percent", percent, halalas) !== Math.min(halalas, exact(halalas, percent))) wrong++;
    }
    expect(wrong).toBe(0);
  });

  it("rounds a half halala up", () => {
    expect(vatOf(3330)).toBe(500);
    expect(vatOf(10)).toBe(2);
  });

  it("gives the VAT of the store's real prices", () => {
    expect([39, 45, 49, 59, 69, 79, 99, 199, 419, 2779].map(riyals => vatOf(riyals * 100))).toEqual([585, 675, 735, 885, 1035, 1185, 1485, 2985, 6285, 41685]);
  });

  it("never discounts below zero", () => {
    expect(discountOf("fixed", 5_000, 3_900)).toBe(3_900);
    expect(discountOf("percent", 100, 3_900)).toBe(3_900);
  });
});
