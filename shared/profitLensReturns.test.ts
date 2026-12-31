// Profit Lens: a seller registered for VAT gets the VAT inside the loss on a return back, like the VAT inside every other cost (31 Dec 2026: the page left it in).
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
const ctx: Record<string, unknown> = {}; ctx.window = ctx; for (const f of ["engine.js", "lens.js"]) runInNewContext(readFileSync("client/public/tools/profit-lens/" + f, "utf8"), ctx, { filename: f });
const P = ctx.ProfitLens as { profitAt: (i: object, price: number) => number };
const I = { price: 115, product: 0, ship: 0, pack: 0, comm: 0, pay: 0, payFixed: 0, ads: 0, ret: 10, retLoss: 23, orders: 10, target: 20, preset: null, custom: true };
describe("the loss on a return", () => {
  it("registered: 90 of the 100 before VAT, less a tenth of 20", () => { expect(P.profitAt({ ...I, reg: true }, 115)).toBeCloseTo(88, 9); });
  it("not registered: all of the 23 stays a cost", () => { expect(P.profitAt({ ...I, reg: false }, 115)).toBeCloseTo(115 * 0.9 - 2.3, 9); });
});
