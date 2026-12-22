import { describe, expect, it } from "vitest";
import { analyse, GRID_COST, GRID_PRICE, moveDriver, npvLimits, priceCostGrid, tornado } from "./investSensitivity";
import { buildCashflow, defaultCashflowOptions } from "./investCashflow";
import { sampleInvestInput } from "./investFeasibility";

// DASHIO Invest, step 4: what moves the return. Synthetic figures only.
const input = sampleInvestInput();
const cash = defaultCashflowOptions();
const base = buildCashflow(input, cash);

describe("sensitivity of the return (Invest analyst, step 4)", () => {
  it("each tornado row moves one driver and the directions are the ones a developer expects", () => {
    const rows = Object.fromEntries(tornado(input, cash).map(r => [r.driver, r]));
    expect(rows.salePrice.high.npv).toBeGreaterThan(base.equityNpv);
    expect(rows.salePrice.low.npv).toBeLessThan(base.equityNpv);
    expect(rows.constructionCost.high.npv).toBeLessThan(base.equityNpv);
    expect(rows.landPrice.high.npv).toBeLessThan(base.equityNpv);
    expect(rows.duration.high.npv).toBeLessThan(base.equityNpv); // six months later costs interest and discounting
    expect(rows.rate.high.npv).toBeLessThan(base.equityNpv);
    expect(rows.offPlan.high.npv).toBeGreaterThan(base.equityNpv); // selling earlier helps
    expect(rows.offPlan.low.npv).toBeCloseTo(base.equityNpv, 6); // already 0% off-plan: nothing lower
  });

  it("drivers are ordered by how far they swing NPV, and the sale price leads for this sample", () => {
    const rows = tornado(input, cash);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].swing).toBeGreaterThanOrEqual(rows[i].swing);
    expect(rows[0].driver).toBe("salePrice");
  });

  it("each limit is the move at which equity NPV is zero, checked by putting it back", () => {
    const limits = npvLimits(input, cash);
    const back = (driver: Parameters<typeof moveDriver>[2], amount: number) => { const m = moveDriver(input, cash, driver, amount); return buildCashflow(m.input, m.cash).equityNpv; };
    expect(Math.abs(back("salePrice", -limits.priceDropPercent!))).toBeLessThan(1);
    expect(Math.abs(back("constructionCost", limits.costRisePercent!))).toBeLessThan(1);
    expect(Math.abs(back("rate", limits.rateRisePoints!))).toBeLessThan(1);
    // the delay is whole months: NPV is still positive one month before it and not after it
    expect(back("duration", limits.delayMonths! - 1)).toBeGreaterThan(0);
    expect(back("duration", limits.delayMonths!)).toBeLessThanOrEqual(0);
  });

  it("a project already under water has no headroom, and a driver that cannot kill the NPV in range says so", () => {
    const losing = npvLimits({ ...input, salePricePerM2: 3_000 }, cash);
    expect(losing).toEqual({ priceDropPercent: null, costRisePercent: null, delayMonths: null, rateRisePoints: null });
    const debtFree = npvLimits({ ...input, debtPercent: 0 }, { ...cash, discountRatePercent: 0 });
    expect(debtFree.rateRisePoints).toBeNull(); // no debt: the rate cannot hurt
  });

  it("the price × cost grid has the base case at its centre and falls as price drops or cost rises", () => {
    const grid = priceCostGrid(input, cash);
    expect(grid).toHaveLength(GRID_COST.length);
    expect(grid[0]).toHaveLength(GRID_PRICE.length);
    const centre = grid[GRID_COST.indexOf(0)][GRID_PRICE.indexOf(0)];
    expect(centre.npv).toBeCloseTo(base.equityNpv, 6);
    expect(centre.irr!).toBeCloseTo(base.equityIrrPercent!, 6);
    for (const row of grid) for (let j = 1; j < row.length; j++) expect(row[j].npv).toBeGreaterThan(row[j - 1].npv);
    for (let i = 1; i < grid.length; i++) expect(grid[i][2].npv).toBeLessThan(grid[i - 1][2].npv);
  });

  it("moving the period shorter keeps the construction months inside it, and the whole analysis runs on the sample", () => {
    const short = moveDriver({ ...input, durationMonths: 6 }, { ...cash, preConstructionMonths: 4 }, "duration", -6);
    expect(short.input.durationMonths).toBe(1);
    expect(short.cash.preConstructionMonths).toBe(0);
    const all = analyse(input, cash);
    expect(all.tornado).toHaveLength(6);
    expect(all.limits.priceDropPercent!).toBeGreaterThan(0);
  });
});
