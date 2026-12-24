import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// The store's own copy of Profit Lens (client/public/tools/profit-lens/engine.js) rounds money to the halala, half up.
// Math.round(x * 100) / 100 turned 4.995 (stored as 4.99499…) into 4.99, so VAT on 33.30 showed 4.99.
function engine(): { r2: (x: number) => number } {
  const context: { module: { exports: unknown } } = { module: { exports: {} } };
  runInNewContext(readFileSync("client/public/tools/profit-lens/engine.js", "utf8"), context);
  return context.module.exports as { r2: (x: number) => number };
}

function kit(): { r2: (x: number) => number } {
  const context: { module: { exports: unknown } } = { module: { exports: {} } };
  runInNewContext(readFileSync("client/public/tools/kit/kit.js", "utf8"), context);
  return context.module.exports as { r2: (x: number) => number };
}

describe("the store's shared tool kit (Shop Stock, Instant Dashboard, Cashflow Simulator) rounds the same way", () => {
  const { r2 } = kit();
  it("VAT on 33.30 is 5.00, not 4.99", () => {
    expect(r2(33.3 * 0.15)).toBe(5);
    expect(r2(1.005)).toBe(1.01);
    expect(r2(-4.995)).toBe(-5);
    expect(r2(12.344)).toBe(12.34);
    expect(r2(Number.NaN)).toBe(0); // as before: an empty or wrong entry counts as 0
  });
});

describe("Profit Lens in the store rounds money half up to the halala", () => {
  const { r2 } = engine();
  it("VAT on 33.30 is 5.00, not 4.99", () => {
    expect(r2(33.3 * 0.15)).toBe(5);
  });
  it("keeps ordinary values and signs", () => {
    expect(r2(1.005)).toBe(1.01);
    expect(r2(2.675)).toBe(2.68);
    expect(r2(-4.995)).toBe(-5);
    expect(r2(12.344)).toBe(12.34);
    expect(r2(0)).toBe(0);
    expect(r2(1200)).toBe(1200);
  });
});
