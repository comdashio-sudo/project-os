// DASHIO Invest, step 4 of the feasibility analyst: what moves the return. Pure and shared: no I/O, no clock.
//
//   tornado      each driver moved down and up by a stated step, alone, and the equity NPV and IRR that result; drivers ordered by how far they swing NPV
//   limits       how far each driver can move against the plan before the equity NPV at the required return reaches zero (solved by bisection)
//   grid         equity IRR for sale price × construction cost changes, the table a credit committee asks for
// Every figure is the same monthly cash flow (investCashflow.ts) on a changed input; nothing here is a probability.
import type { InvestInput } from "./investFeasibility";
import { validateInvestInput } from "./investFeasibility";
import { buildCashflow, type CashflowOptions } from "./investCashflow";

export type Driver = "salePrice" | "constructionCost" | "landPrice" | "duration" | "rate" | "offPlan";
export const DRIVER_STEPS: Record<Driver, { step: number; unit: "pct" | "months" | "points" }> = {
  salePrice: { step: 10, unit: "pct" }, constructionCost: { step: 10, unit: "pct" }, landPrice: { step: 10, unit: "pct" },
  duration: { step: 6, unit: "months" }, rate: { step: 2, unit: "points" }, offPlan: { step: 20, unit: "points" },
};

/** The input moved by `amount` of one driver (a % for prices and costs, months for the period, percentage points for the rate and off-plan share). */
export function moveDriver(input: InvestInput, cash: CashflowOptions, driver: Driver, amount: number): { input: InvestInput; cash: CashflowOptions } {
  const next = { ...input, stress: { ...input.stress } }, nextCash = { ...cash };
  if (driver === "salePrice") next.salePricePerM2 = input.salePricePerM2 * (1 + amount / 100);
  if (driver === "constructionCost") next.constructionCostPerM2 = input.constructionCostPerM2 * (1 + amount / 100);
  if (driver === "landPrice") next.landPrice = input.landPrice * (1 + amount / 100);
  if (driver === "duration") next.durationMonths = Math.max(1, Math.round(input.durationMonths + amount));
  if (driver === "rate") next.annualRatePercent = Math.max(0, input.annualRatePercent + amount);
  if (driver === "offPlan") nextCash.offPlanPercent = Math.min(100, Math.max(0, cash.offPlanPercent + amount));
  if (nextCash.preConstructionMonths >= next.durationMonths) nextCash.preConstructionMonths = next.durationMonths - 1; // a shorter period keeps construction inside it
  if (nextCash.salesStartMonth >= next.durationMonths) nextCash.salesStartMonth = next.durationMonths - 1;
  return { input: next, cash: nextCash };
}

const npvOf = (input: InvestInput, cash: CashflowOptions) => buildCashflow(input, cash).equityNpv;

export type TornadoRow = { driver: Driver; step: number; low: { npv: number; irr: number | null }; high: { npv: number; irr: number | null }; swing: number };

export function tornado(input: InvestInput, cash: CashflowOptions): TornadoRow[] {
  const rows = (Object.keys(DRIVER_STEPS) as Driver[]).map(driver => {
    const step = DRIVER_STEPS[driver].step;
    const at = (amount: number) => { const m = moveDriver(input, cash, driver, amount); const cf = buildCashflow(m.input, m.cash); return { npv: cf.equityNpv, irr: cf.equityIrrPercent }; };
    const low = at(-step), high = at(step);
    return { driver, step, low, high, swing: Math.abs(high.npv - low.npv) };
  });
  return rows.sort((a, b) => b.swing - a.swing);
}

/** The move against the plan at which equity NPV reaches zero, or null when it never does within the range (or is already below zero). */
export type Limits = { priceDropPercent: number | null; costRisePercent: number | null; delayMonths: number | null; rateRisePoints: number | null };

function solve(f: (x: number) => number, lo: number, hi: number, integer = false): number | null {
  const fLo = f(lo);
  if (fLo <= 0) return null; // already at or below zero: no headroom
  if (f(hi) > 0) return null; // never reaches zero in range
  let a = lo, b = hi;
  if (integer) { while (b - a > 1) { const mid = Math.floor((a + b) / 2); if (f(mid) > 0) a = mid; else b = mid; } return b; }
  for (let i = 0; i < 80; i++) { const mid = (a + b) / 2; if (f(mid) > 0) a = mid; else b = mid; }
  return (a + b) / 2;
}

export function npvLimits(input: InvestInput, cash: CashflowOptions): Limits {
  const at = (driver: Driver, amount: number) => { const m = moveDriver(input, cash, driver, amount); return npvOf(m.input, m.cash); };
  return {
    priceDropPercent: solve(x => at("salePrice", -x), 0, 99),
    costRisePercent: solve(x => at("constructionCost", x), 0, 500),
    delayMonths: solve(x => at("duration", x), 0, 240, true),
    rateRisePoints: solve(x => at("rate", x), 0, 100),
  };
}

export const GRID_PRICE = [-20, -10, 0, 10, 20] as const;
export const GRID_COST = [-10, 0, 10, 20] as const;
export type GridCell = { price: number; cost: number; irr: number | null; npv: number; valid: boolean };

export function priceCostGrid(input: InvestInput, cash: CashflowOptions): GridCell[][] {
  return GRID_COST.map(cost => GRID_PRICE.map(price => {
    const moved = moveDriver(moveDriver(input, cash, "salePrice", price).input, cash, "constructionCost", cost);
    const valid = validateInvestInput(moved.input).length === 0;
    const cf = buildCashflow(moved.input, moved.cash);
    return { price, cost, irr: cf.equityIrrPercent, npv: cf.equityNpv, valid };
  }));
}

export function analyse(input: InvestInput, cash: CashflowOptions) {
  return { tornado: tornado(input, cash), limits: npvLimits(input, cash), grid: priceCostGrid(input, cash) };
}
