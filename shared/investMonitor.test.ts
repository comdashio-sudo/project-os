import { describe, expect, it } from "vitest";
import { buildCashflow, defaultCashflowOptions } from "./investCashflow";
import { sampleInvestInput, simulateInvestment } from "./investFeasibility";
import { monitorStudy, plannedActuals, revisedInput, validateActuals, type Actuals } from "./investMonitor";

// DASHIO Invest, step 7: following a study with what has actually happened. Hand-checked cases on the illustrative sample (synthetic figures):
// sellable 15,300 m² at 5,200 SAR, built 18,000 m² at 2,100 SAR, soft costs 12%, 30 months.
const plan = sampleInvestInput();
const cash = defaultCashflowOptions();
const facts = (over: Partial<Actuals> = {}): Actuals => ({ ...plannedActuals(plan), ...over });

describe("following a study under way (Invest analyst, step 7)", () => {
  it("with nothing new, the study reads exactly as planned: no change, no driver, no warning", () => {
    const m = monitorStudy(plan, cash, facts());
    expect(m.revised).toEqual(plan);
    expect(m.change).toEqual({ netProfit: 0, equityNpv: 0, equityIrrPoints: 0, peakEquity: 0 });
    expect(m.drivers).toEqual([]);
    expect(m.warnings).toEqual([]);
  });

  it("hand case A: half the area sold 10% under the plan; the rest assumed at plan, so the average is 4,940 and profit falls by exactly 15,300 × 260", () => {
    const sold = plan.sellableArea / 2; // 7,650 m²
    const m = monitorStudy(plan, cash, facts({ asOfMonth: 8, soldArea: sold, soldValue: sold * 4_680 }));
    expect(m.revised.salePricePerM2).toBe(4_940); // (7,650 × 4,680 + 7,650 × 5,200) ÷ 15,300
    expect(Math.round(m.change.netProfit)).toBe(-3_978_000); // revenue only: financing in the study does not depend on revenue
    expect(m.sales).toEqual({ soldShare: 0.5, achievedPricePerM2: 4_680, plannedPricePerM2: 5_200 });
    expect(m.drivers.map(d => d.driver)).toEqual(["price"]);
    expect(m.warnings).toContainEqual({ code: "priceBelowPlan", achieved: 4_680, planned: 5_200 });
  });

  it("hand case B: construction now 2,310 (+10%) costs 18,000 × 210 = 3,780,000 plus 12% soft costs 453,600, plus the extra financing", () => {
    const m = monitorStudy(plan, cash, facts({ constructionCostPerM2Now: 2_310 }));
    const before = simulateInvestment(plan).base, after = simulateInvestment(m.revised).base;
    const financing = (after.interest - before.interest) + (after.fees - before.fees);
    expect(financing).toBeGreaterThan(0);
    expect(Math.round(m.change.netProfit + financing)).toBe(-4_233_600);
    expect(m.warnings).toContainEqual({ code: "costAbovePlan", now: 2_310, planned: 2_100 });
  });

  it("everything sold at the planned price changes nothing, whatever the month", () => {
    const m = monitorStudy(plan, cash, facts({ asOfMonth: 20, soldArea: plan.sellableArea, soldValue: plan.sellableArea * plan.salePricePerM2 }));
    expect(m.change.netProfit).toBe(0);
    expect(m.warnings).toEqual([]);
  });

  it("a six-month delay lengthens the period, lowers the owners' value, is named as the driver and warned", () => {
    const m = monitorStudy(plan, cash, facts({ delayMonths: 6 }));
    expect(m.revised.durationMonths).toBe(36);
    expect(m.change.equityNpv).toBeLessThan(0);
    expect(m.drivers[0].driver).toBe("delay");
    expect(m.warnings).toContainEqual({ code: "delay", months: 6 });
  });

  it("the drivers are sorted by how much profit each moved alone; spending is compared with the plan to that month", () => {
    const sold = 3_000;
    const m = monitorStudy(plan, cash, facts({ asOfMonth: 0, soldArea: sold, soldValue: sold * 5_000, constructionCostPerM2Now: 2_400, delayMonths: 3, spentToDate: 30_000_000 }));
    const swings = m.drivers.map(d => Math.abs(d.netProfit));
    expect([...swings].sort((a, b) => b - a)).toEqual(swings);
    const planned = buildCashflow(plan, cash).months.filter(x => x.month === 0).reduce((s, x) => s + x.land + x.construction + x.soft, 0);
    expect(m.spend).toEqual({ plannedToDate: planned, actualToDate: 30_000_000 });
    expect(planned).toBeGreaterThanOrEqual(22_000_000); // the land is paid in month 0
    expect(m.warnings).toContainEqual({ code: "spendAhead", actual: 30_000_000, planned });
  });

  it("edge: a fall deep enough changes the reading, and the warning says from what to what", () => {
    const m = monitorStudy(plan, cash, facts({ soldArea: plan.sellableArea, soldValue: plan.sellableArea * 4_000 }));
    expect(m.now.netProfit).toBeLessThan(0);
    expect(m.now.verdict.verdict).toBe("no");
    expect(m.warnings[0]).toEqual({ code: "verdictWorse", from: m.plan.verdict.verdict, to: "no" });
  });

  it("refuses facts that cannot be true of this study, each beside its field", () => {
    const codes = (over: Partial<Actuals>) => validateActuals(plan, facts(over)).map(e => `${e.field}:${e.code}`);
    expect(codes({ soldArea: 20_000, soldValue: 1 })).toEqual(["soldArea:SOLD_MORE_THAN_SELLABLE"]);
    expect(codes({ soldValue: 1_000_000 })).toEqual(["soldValue:VALUE_WITHOUT_AREA"]);
    expect(codes({ soldArea: 100 })).toEqual(["soldValue:AREA_WITHOUT_VALUE"]);
    expect(codes({ asOfMonth: 31 })).toEqual(["asOfMonth:AFTER_COMPLETION"]);
    expect(codes({ asOfMonth: 31, delayMonths: 1 })).toEqual([]);
    expect(codes({ asOfMonth: 2.5, delayMonths: -1, constructionCostPerM2Now: 0, spentToDate: Number.NaN })).toEqual(["delayMonths:OUT_OF_RANGE", "asOfMonth:OUT_OF_RANGE", "spentToDate:NOT_A_NUMBER", "constructionCostPerM2Now:OUT_OF_RANGE"]);
    expect(() => monitorStudy(plan, cash, facts({ soldArea: 100 }))).toThrow("PROJECT_OS_INVEST_ACTUALS_INVALID");
    expect(revisedInput(plan, facts({ delayMonths: 2 })).durationMonths).toBe(32);
  });
});
