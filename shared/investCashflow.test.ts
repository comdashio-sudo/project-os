import { describe, expect, it } from "vitest";
import { buildCashflow, cashflowByYear, dealVerdict, defaultCashflowOptions, irr, npv, stressedInput, validateCashflowOptions } from "./investCashflow";
import { safetyMargins, sampleInvestInput, simulateInvestment, type InvestInput } from "./investFeasibility";

// DASHIO Invest, step 1 of the feasibility analyst: the monthly cash flow and what a bank reads from it. Synthetic figures only.
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const opts = (over: Partial<ReturnType<typeof defaultCashflowOptions>> = {}) => ({ ...defaultCashflowOptions(), ...over });

describe("monthly cash flow (Invest analyst, step 1)", () => {
  it("the unlevered flows add up to the operating profit and the equity flows to the net profit with the exact interest", () => {
    const input = sampleInvestInput();
    const cf = buildCashflow(input, opts({ offPlanPercent: 40 }));
    const base = simulateInvestment(input).base;
    expect(sum(cf.months.map(m => m.unlevered))).toBeCloseTo(base.operatingProfit, 2);
    expect(cf.totals.operatingProfit).toBeCloseTo(base.operatingProfit, 2);
    expect(sum(cf.months.map(m => m.equity))).toBeCloseTo(cf.totals.netProfit, 2);
    expect(cf.totals.fees).toBeCloseTo(base.fees, 2); // same fee rule as the summary
    expect(sum(cf.months.map(m => m.land + m.construction + m.soft))).toBeCloseTo(base.developmentCost, 2);
    expect(sum(cf.months.map(m => m.collections))).toBeCloseTo(base.revenue, 2);
    expect(cf.months.at(-1)!.debtBalance).toBe(0); // the debt is gone at completion
    expect(cf.months).toHaveLength(input.durationMonths + 1);
  });

  it("a hand-worked two-month project with no debt", () => {
    const input: InvestInput = { ...sampleInvestInput(), landArea: 100, builtArea: 100, sellableArea: 100, salePricePerM2: 3, constructionCostPerM2: 1, softCostPercent: 10, landPrice: 100, durationMonths: 2, debtPercent: 0, financingFeePercent: 0 };
    const cf = buildCashflow(input, opts({ preConstructionMonths: 0, offPlanPercent: 0 }));
    // land 100 at month 0; construction 100 on a bell over months 0–1 (sin weights equal: 50/50); soft 10 evenly: 5/5; revenue 300 at month 2
    expect(cf.months.map(m => Math.round(m.unlevered * 1e6) / 1e6)).toEqual([-155, -55, 300]);
    expect(cf.months.map(m => m.equity)).toEqual(cf.months.map(m => m.unlevered));
    expect(cf.totals.interest).toBe(0);
    expect(cf.paybackMonth).toBe(2);
    expect(cf.peakEquity).toBeCloseTo(210, 6);
    expect(cf.equityMultiple).toBeCloseTo(300 / 210, 9);
  });

  it("IRR is the rate at which NPV is zero, and a known case gives 10% a year", () => {
    const flows = [-100, ...Array(11).fill(0), 110];
    expect(irr(flows)!).toBeCloseTo(10, 6);
    expect(npv(flows, 10)).toBeCloseTo(0, 6);
    const cf = buildCashflow(sampleInvestInput(), opts());
    expect(npv(cf.months.map(m => m.equity), cf.equityIrrPercent!)).toBeCloseTo(0, 0);
    expect(npv(cf.months.map(m => m.unlevered), cf.unleveredIrrPercent!)).toBeCloseTo(0, 0);
    expect(irr([100, 50])).toBeNull(); // never negative: no rate
    expect(irr([-100, -50])).toBeNull();
  });

  it("with no debt the equity is the unlevered project", () => {
    const input = { ...sampleInvestInput(), debtPercent: 0 };
    const cf = buildCashflow(input, opts());
    expect(cf.totals.interest).toBe(0);
    expect(cf.totals.fees).toBe(0);
    expect(cf.equityIrrPercent!).toBeCloseTo(cf.unleveredIrrPercent!, 6);
    expect(cf.peakDebt).toBe(0);
  });

  it("the exact interest stays close to the summary's approximation when nothing is sold before completion", () => {
    const input = sampleInvestInput();
    const cf = buildCashflow(input, opts({ preConstructionMonths: 0, offPlanPercent: 0 }));
    const approx = simulateInvestment(input).base.interest;
    expect(Math.abs(cf.totals.interest - approx) / approx).toBeLessThan(0.1);
  });

  it("selling off-plan lowers the peak debt, the interest and the money the owners must find", () => {
    const input = sampleInvestInput();
    const none = buildCashflow(input, opts({ offPlanPercent: 0 }));
    const some = buildCashflow(input, opts({ offPlanPercent: 50 }));
    expect(some.peakDebt).toBeLessThan(none.peakDebt);
    expect(some.totals.interest).toBeLessThan(none.totals.interest);
    expect(some.peakEquity).toBeLessThanOrEqual(none.peakEquity);
    expect(some.equityIrrPercent!).toBeGreaterThan(none.equityIrrPercent!);
    expect(some.totals.netProfit).toBeGreaterThan(none.totals.netProfit);
  });

  it("with nothing sold before completion the owners get their money back at completion; a losing project never pays back", () => {
    const input = sampleInvestInput();
    expect(buildCashflow(input, opts({ offPlanPercent: 0 })).paybackMonth).toBe(input.durationMonths);
    const losing = buildCashflow({ ...input, salePricePerM2: 2000 }, opts());
    expect(losing.paybackMonth).toBeNull();
    expect(losing.totals.netProfit).toBeLessThan(0);
    expect(losing.equityNpv).toBeLessThan(0);
  });

  it("a higher discount rate lowers NPV; NPV at the project's own IRR is zero", () => {
    const input = sampleInvestInput();
    const low = buildCashflow(input, opts({ discountRatePercent: 5 }));
    const high = buildCashflow(input, opts({ discountRatePercent: 20 }));
    expect(high.equityNpv).toBeLessThan(low.equityNpv);
    const atIrr = buildCashflow(input, opts({ discountRatePercent: low.unleveredIrrPercent! }));
    expect(Math.abs(atIrr.unleveredNpv)).toBeLessThan(1);
  });

  it("the stress scenario uses the same shocks as the summary model, and the delay costs interest", () => {
    const input = sampleInvestInput();
    const summary = simulateInvestment(input).stress;
    const base = buildCashflow(input, opts());
    const stress = buildCashflow(stressedInput(input), opts());
    expect(stress.totals.revenue).toBeCloseTo(summary.revenue, 2);
    expect(stress.totals.developmentCost).toBeCloseTo(summary.developmentCost, 2);
    expect(stress.months).toHaveLength(input.durationMonths + input.stress.delayMonths + 1);
    expect(stress.totals.interest).toBeGreaterThan(base.totals.interest);
    expect(stress.equityIrrPercent ?? -Infinity).toBeLessThan(base.equityIrrPercent!);
  });

  it("year totals add up to the monthly ones", () => {
    const cf = buildCashflow(sampleInvestInput(), opts({ offPlanPercent: 30 }));
    const years = cashflowByYear(cf);
    expect(years).toHaveLength(3); // months 0–30
    expect(sum(years.map(y => y.equity))).toBeCloseTo(cf.totals.netProfit, 2);
    expect(sum(years.map(y => y.collections))).toBeCloseTo(cf.totals.revenue, 2);
    expect(years.at(-1)!.debtBalance).toBe(0);
  });

  it("refuses options that cannot happen", () => {
    expect(validateCashflowOptions(defaultCashflowOptions(), 30)).toEqual([]);
    expect(validateCashflowOptions(opts({ preConstructionMonths: 30 }), 30)).toEqual([{ field: "preConstructionMonths", code: "AFTER_COMPLETION" }]);
    expect(validateCashflowOptions(opts({ offPlanPercent: 20, salesStartMonth: 30 }), 30)).toEqual([{ field: "salesStartMonth", code: "AFTER_COMPLETION" }]);
    expect(validateCashflowOptions(opts({ offPlanPercent: 0, salesStartMonth: 30 }), 30)).toEqual([]); // no off-plan sales: the start month does not matter
    expect(validateCashflowOptions(opts({ preConstructionMonths: 2.5 }), 30)).toEqual([{ field: "preConstructionMonths", code: "OUT_OF_RANGE" }]);
    expect(validateCashflowOptions(opts({ offPlanPercent: 101 }), 30)).toEqual([{ field: "offPlanPercent", code: "OUT_OF_RANGE" }]);
    expect(validateCashflowOptions(opts({ discountRatePercent: Number.NaN }), 30)).toEqual([{ field: "discountRatePercent", code: "NOT_A_NUMBER" }]);
  });

  it("hand-checked case C, a one-month edge case: half debt at 1% a month, worked on paper", () => {
    const input: InvestInput = { ...sampleInvestInput(), landArea: 100, builtArea: 100, sellableArea: 100, salePricePerM2: 2.2, constructionCostPerM2: 1, softCostPercent: 0, landPrice: 100, durationMonths: 1, debtPercent: 50, annualRatePercent: 12, financingFeePercent: 0 };
    const cf = buildCashflow(input, opts({ preConstructionMonths: 0, offPlanPercent: 0 }));
    // month 0: land 100 + construction 100, half from debt → equity −100, debt 100; month 1: interest 1, collect 220, repay 101 → equity +119
    expect(cf.months.map(m => Math.round(m.equity * 1e6) / 1e6)).toEqual([-100, 119]);
    expect(cf.months.map(m => Math.round(m.unlevered * 1e6) / 1e6)).toEqual([-200, 220]);
    expect(cf.totals.interest).toBeCloseTo(1, 9);
    expect(cf.peakDebt).toBeCloseTo(101, 9);
    expect(cf.unleveredIrrPercent!).toBeCloseTo((Math.pow(1.1, 12) - 1) * 100, 4); // 10% a month
    expect(cf.equityIrrPercent!).toBeCloseTo((Math.pow(1.19, 12) - 1) * 100, 4); // 19% a month
    expect(cf.paybackMonth).toBe(1);
  });

  it("edge case D: fully debt-financed with no fee — the owners put nothing in, so there is no equity IRR or multiple", () => {
    const input: InvestInput = { ...sampleInvestInput(), landArea: 100, builtArea: 100, sellableArea: 100, salePricePerM2: 2.2, constructionCostPerM2: 1, softCostPercent: 0, landPrice: 100, durationMonths: 1, debtPercent: 100, annualRatePercent: 12, financingFeePercent: 0 };
    const cf = buildCashflow(input, opts({ preConstructionMonths: 0, offPlanPercent: 0 }));
    expect(cf.months.map(m => Math.round(m.equity * 1e6) / 1e6)).toEqual([0, 18]); // 220 − (200 + 2 interest)
    expect(cf.equityIrrPercent).toBeNull();
    expect(cf.equityMultiple).toBeNull();
    expect(cf.peakEquity).toBe(0);
    expect(cf.paybackMonth).toBeNull(); // nothing to pay back
    expect(simulateInvestment(input).base.returnOnEquity).toBeNull();
  });

  it("the first reading follows its stated rule: no on a loss or a return below the requirement, review on a stress loss or thin price room, go otherwise", () => {
    const sample = simulateInvestment(sampleInvestInput());
    const cf = buildCashflow(sampleInvestInput(), opts());
    const read = (over: Partial<Parameters<typeof dealVerdict>[0]> = {}) => dealVerdict({ netProfit: sample.base.netProfit, stressMakesLoss: sample.stressMakesLoss, equityIrrPercent: cf.equityIrrPercent, requiredReturnPercent: 10, priceRoom: safetyMargins(sample.base).price, ...over });
    expect(read()).toEqual({ verdict: "review", reasons: ["stressLoss"] }); // the sample loses under its own stress case
    expect(read({ stressMakesLoss: false })).toEqual({ verdict: "go", reasons: [] });
    expect(read({ stressMakesLoss: false, priceRoom: 0.05 })).toEqual({ verdict: "review", reasons: ["thinPriceRoom"] });
    expect(read({ requiredReturnPercent: 25 })).toEqual({ verdict: "no", reasons: ["belowHurdle"] });
    expect(read({ netProfit: -1, equityIrrPercent: null })).toEqual({ verdict: "no", reasons: ["loss"] });
  });
});
