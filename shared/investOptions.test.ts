import { describe, expect, it } from "vitest";
import { applyOption, areSuggestedOptions, compareOptions, MAX_OPTIONS, suggestedOptions } from "./investOptions";
import { buildCashflow, defaultCashflowOptions } from "./investCashflow";
import { sampleInvestInput, simulateInvestment } from "./investFeasibility";

// DASHIO Invest, step 3: options side by side. Synthetic figures only.
const cash = defaultCashflowOptions();

describe("comparing options (Invest analyst, step 3)", () => {
  it("an option with no change is the project itself, figure for figure", () => {
    const [a] = compareOptions(sampleInvestInput(), cash, [{ name: "A", changes: {} }]).options;
    if (!a.ok) throw new Error("expected a result");
    expect(a.netProfit).toBeCloseTo(simulateInvestment(sampleInvestInput()).base.netProfit, 6);
    expect(a.equityNpv).toBeCloseTo(buildCashflow(sampleInvestInput(), cash).equityNpv, 6);
    expect(a.sample).toBe(true);
  });

  it("a cheaper plot raises the profit by the saving less nothing else, and wins on NPV", () => {
    const input = sampleInvestInput();
    const cmp = compareOptions(input, cash, [{ name: "A", changes: {} }, { name: "B", changes: { landPrice: 18_000_000 } }]);
    const [a, b] = cmp.options;
    if (!a.ok || !b.ok) throw new Error("expected results");
    expect(b.netProfit).toBeGreaterThan(a.netProfit + 4_000_000 * 0.99); // the 4m saving plus a little less financing
    expect(cmp.best).toBe(1);
    expect(b.sample).toBe(false); // a changed figure is no longer the sample
  });

  it("selling off-plan lowers interest and peak debt; when NPV and IRR disagree the comparison says so", () => {
    const input = sampleInvestInput();
    const cmp = compareOptions(input, cash, [{ name: "A", changes: {} }, { name: "C", changes: { offPlanPercent: 40 } }]);
    const [a, c] = cmp.options;
    if (!a.ok || !c.ok) throw new Error("expected results");
    expect(c.peakDebt).toBeLessThan(a.peakDebt);
    expect(c.equityIrrPercent!).toBeGreaterThan(a.equityIrrPercent!);
    expect(cmp.best).toBe(1);
    expect(cmp.irrDisagrees).toBe(false);
    // a faster, thinner deal: the higher rate (20.6% against 19.2%) but the smaller gain in today's money (1.78m against 4.35m)
    const split = compareOptions(input, cash, [{ name: "big", changes: {} }, { name: "fast", changes: { durationMonths: 12, landPrice: 21_000_000, salePricePerM2: 4_500 } }]);
    expect(split.best).toBe(0);
    expect(split.bestByIrr).toBe(1);
    expect(split.irrDisagrees).toBe(true);
  });

  it("an impossible option is reported with its reasons and never named best; a losing option is never best", () => {
    const cmp = compareOptions(sampleInvestInput(), cash, [{ name: "bad", changes: { debtPercent: 140 } }, { name: "losing", changes: { salePricePerM2: 2_000 } }]);
    expect(cmp.options[0]).toEqual({ name: "bad", ok: false, errors: [{ field: "debtPercent", code: "OUT_OF_RANGE" }] });
    expect(cmp.best).toBeNull();
    expect(cmp.bestByIrr).toBeNull();
  });

  it("an option that moves the period checks the cash-flow months against it", () => {
    const cmp = compareOptions(sampleInvestInput(), { ...cash, preConstructionMonths: 10 }, [{ name: "short", changes: { durationMonths: 8 } }]);
    expect(cmp.options[0]).toEqual({ name: "short", ok: false, errors: [{ field: "preConstructionMonths", code: "AFTER_COMPLETION" }] });
  });

  it("keeps at most three options, and applying one leaves the original untouched", () => {
    const input = sampleInvestInput();
    const many = Array.from({ length: 5 }, (_, i) => ({ name: String(i), changes: {} }));
    expect(compareOptions(input, cash, many).options).toHaveLength(MAX_OPTIONS);
    const applied = applyOption(input, cash, { name: "x", changes: { landPrice: 1, offPlanPercent: 50 } });
    expect(input.landPrice).toBe(22_000_000);
    expect(cash.offPlanPercent).toBe(0);
    expect(applied.input.landPrice).toBe(1);
    expect(applied.cash.offPlanPercent).toBe(50);
    expect(suggestedOptions(input).map(o => o.name)).toEqual(["A", "B", "C"]);
  });

  it("knows the page's ready-made options whatever they are called, and nothing else", () => {
    const base = sampleInvestInput();
    const named = suggestedOptions(base).map((option, index) => ({ ...option, name: `option ${index}` }));
    expect(areSuggestedOptions(base, named)).toBe(true);
    expect(areSuggestedOptions(base, named.slice(0, 2))).toBe(false);
    expect(areSuggestedOptions(base, [named[0], named[1], { ...named[2], changes: { offPlanPercent: 41 } }])).toBe(false);
    expect(areSuggestedOptions(base, [named[0], named[1], { ...named[2], changes: { offPlanPercent: 40, debtPercent: 60 } }])).toBe(false);
    expect(areSuggestedOptions({ ...base, landPrice: base.landPrice + 1 }, named)).toBe(false);
  });
});
