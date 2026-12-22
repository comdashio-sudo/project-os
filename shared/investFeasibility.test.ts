import { describe, expect, it } from "vitest";
import { BOUNDS, InvestInputError, isSampleInvestInput, parseTypedNumber, safetyMargins, sampleInvestInput, simulateInvestment, validateInvestInput, type InvestField, type InvestInput } from "./investFeasibility";

// D126-INVEST: the feasibility engine of DASHIO Invest. Synthetic figures only (sampleInvestInput and variations of it); no customer or employer data.
// The sample is worked by hand in the comments so a reader can check the engine without running it.

const sample = sampleInvestInput();
const withField = (input: InvestInput, field: InvestField, value: unknown): InvestInput => {
  if (field.startsWith("stress.")) return { ...input, stress: { ...input.stress, [field.slice(7)]: value } } as InvestInput;
  return { ...input, [field]: value } as InvestInput;
};

describe("DASHIO Invest feasibility engine", () => {
  it("computes the sample by hand: revenue, costs, financing, operating and net profit kept apart", () => {
    const { base } = simulateInvestment(sample);
    expect(base.revenue).toBe(79_560_000); // 15 300 m² × 5 200
    expect(base.constructionCost).toBe(37_800_000); // 18 000 m² × 2 100
    expect(base.softCost).toBeCloseTo(4_536_000, 6); // 12%
    expect(base.developmentCost).toBeCloseTo(64_336_000, 6); // + land 22 000 000
    expect(base.interest).toBeCloseTo(3_777_200, 4); // 7% × 2.5 y × (½·22M + ½·½·42.336M)
    expect(base.fees).toBeCloseTo(321_680, 4); // 1% × 32 168 000 debt
    expect(base.financingCost).toBeCloseTo(4_098_880, 4);
    expect(base.operatingProfit).toBeCloseTo(15_224_000, 4); // before financing
    expect(base.netProfit).toBeCloseTo(11_125_120, 4); // after financing
    expect(base.operatingProfit - base.financingCost).toBeCloseTo(base.netProfit, 6);
    expect(base.debt + base.equity).toBeCloseTo(base.developmentCost, 6);
    expect(base.breakEvenSalePricePerM2).toBeCloseTo(68_434_880 / 15_300, 6);
  });

  it("inverts the break-even sale price: at that price the net profit is zero", () => {
    const { base } = simulateInvestment(sample);
    const atBreakEven = simulateInvestment({ ...sample, salePricePerM2: base.breakEvenSalePricePerM2 }).base;
    expect(Math.abs(atBreakEven.netProfit)).toBeLessThan(1e-4);
    // a riyal above makes a profit, a riyal below a loss
    expect(simulateInvestment({ ...sample, salePricePerM2: base.breakEvenSalePricePerM2 + 1 }).base.netProfit).toBeGreaterThan(0);
    expect(simulateInvestment({ ...sample, salePricePerM2: base.breakEvenSalePricePerM2 - 1 }).base.netProfit).toBeLessThan(0);
  });

  it("inverts the break-even construction cost, financing included", () => {
    const { base } = simulateInvestment(sample);
    expect(base.breakEvenConstructionCostPerM2).not.toBeNull();
    const at = simulateInvestment({ ...sample, constructionCostPerM2: base.breakEvenConstructionCostPerM2! }).base;
    expect(Math.abs(at.netProfit)).toBeLessThan(1e-3);
  });

  it("inverts the maximum land price: at that price the net margin equals the target", () => {
    for (const targetMarginPercent of [0, 5, 10, 15, 20]) {
      const input = { ...sample, targetMarginPercent };
      const { base } = simulateInvestment(input);
      expect(base.maxLandPriceForTarget, `target ${targetMarginPercent}%`).not.toBeNull();
      const at = simulateInvestment({ ...input, landPrice: base.maxLandPriceForTarget! }).base;
      expect(at.netMarginOnRevenue).toBeCloseTo(targetMarginPercent / 100, 9);
      expect(base.maxLandPricePerM2ForTarget).toBeCloseTo(base.maxLandPriceForTarget! / sample.landArea, 6);
    }
    // the sample's land (22M) is above the price that gives 15%: its margin is below target
    const { base } = simulateInvestment(sample);
    expect(base.maxLandPriceForTarget!).toBeLessThan(sample.landPrice);
    expect(base.netMarginOnRevenue).toBeLessThan(0.15);
  });

  it("the maximum land price does not depend on the land price entered", () => {
    const a = simulateInvestment(sample).base.maxLandPriceForTarget!;
    const b = simulateInvestment({ ...sample, landPrice: 5_000_000 }).base.maxLandPriceForTarget!;
    expect(a).toBeCloseTo(b, 4);
  });

  it("says when no land price reaches the target, instead of a negative price", () => {
    const { base } = simulateInvestment({ ...sample, targetMarginPercent: 60 });
    expect(base.maxLandPriceForTarget).toBeNull();
    expect(base.maxLandPricePerM2ForTarget).toBeNull();
  });

  it("says when no construction cost breaks even, instead of a negative cost", () => {
    const { base } = simulateInvestment({ ...sample, landPrice: 90_000_000 });
    expect(base.breakEvenConstructionCostPerM2).toBeNull();
    expect(base.netProfit).toBeLessThan(0);
  });

  it("without debt there is no financing cost and net equals operating profit", () => {
    const { base } = simulateInvestment({ ...sample, debtPercent: 0 });
    expect(base.financingCost).toBe(0);
    expect(base.netProfit).toBe(base.operatingProfit);
    expect(base.returnOnEquity).toBeCloseTo(base.netProfit / base.developmentCost, 9);
  });

  it("fully debt-financed: no equity, so no return on equity is shown", () => {
    expect(simulateInvestment({ ...sample, debtPercent: 100 }).base.returnOnEquity).toBeNull();
  });

  it("the stress scenario applies the buyer's shocks and the sample turns to a loss", () => {
    const result = simulateInvestment(sample);
    expect(result.stress.salePricePerM2).toBeCloseTo(4_680, 6);
    expect(result.stress.constructionCostPerM2).toBeCloseTo(2_310, 6);
    expect(result.stress.durationMonths).toBe(36);
    expect(result.stress.revenue).toBeCloseTo(71_604_000, 4);
    expect(result.stress.interest).toBeCloseTo(4_754_904, 3);
    expect(result.stress.netProfit).toBeCloseTo(-2_063_352, 2);
    expect(result.stressMakesLoss).toBe(true);
    expect(result.change.netProfit).toBeCloseTo(result.stress.netProfit - result.base.netProfit, 6);
    // a delay costs financing only: the same price and cost, six more months
    const delayOnly = simulateInvestment({ ...sample, stress: { priceDropPercent: 0, costRisePercent: 0, delayMonths: 6 } });
    expect(delayOnly.change.revenue).toBe(0);
    expect(delayOnly.change.operatingProfit).toBeCloseTo(0, 6);
    expect(delayOnly.change.financingCost).toBeGreaterThan(0);
  });

  it("a zero stress reproduces the base", () => {
    const result = simulateInvestment({ ...sample, stress: { priceDropPercent: 0, costRisePercent: 0, delayMonths: 0 } });
    expect(result.stress.netProfit).toBeCloseTo(result.base.netProfit, 6);
    expect(result.stressMakesLoss).toBe(false);
  });

  it("moves one driver at a time for the sensitivity, in the direction expected", () => {
    const { sensitivity } = simulateInvestment(sample);
    const by = Object.fromEntries(sensitivity.map(row => [row.driver, row.delta]));
    expect(by.salePrice).toBeCloseTo(-7_956_000, 3); // 10% of revenue
    expect(by.constructionCost).toBeLessThan(0);
    expect(by.duration).toBeLessThan(0);
    expect(by.landPrice).toBeLessThan(0);
  });

  it("refuses impossible values, each with its field and reason", () => {
    expect(validateInvestInput(sample)).toEqual([]);
    const cases: [InvestField, unknown, string][] = [
      ["sellableArea", 0, "MUST_BE_POSITIVE"],
      ["builtArea", -5, "MUST_BE_POSITIVE"],
      ["landArea", 0, "MUST_BE_POSITIVE"],
      ["salePricePerM2", 0, "MUST_BE_POSITIVE"],
      ["constructionCostPerM2", Number.NaN, "NOT_A_NUMBER"],
      ["landPrice", -1, "MUST_NOT_BE_NEGATIVE"],
      ["durationMonths", 0, "OUT_OF_RANGE"],
      ["durationMonths", 241, "OUT_OF_RANGE"],
      ["debtPercent", 101, "OUT_OF_RANGE"],
      ["softCostPercent", -1, "MUST_NOT_BE_NEGATIVE"],
      ["annualRatePercent", Number.POSITIVE_INFINITY, "NOT_A_NUMBER"],
      ["targetMarginPercent", 100, "TARGET_MARGIN_TOO_HIGH"],
      ["targetMarginPercent", 150, "TARGET_MARGIN_TOO_HIGH"],
      ["stress.priceDropPercent", 95, "OUT_OF_RANGE"],
      ["stress.delayMonths", -1, "MUST_NOT_BE_NEGATIVE"],
      ["salePricePerM2", "5200", "NOT_A_NUMBER"],
    ];
    for (const [field, value, code] of cases) {
      const errors = validateInvestInput(withField(sample, field, value));
      expect(errors.some(error => error.field === field && error.code === code), `${field}=${String(value)}`).toBe(true);
      expect(() => simulateInvestment(withField(sample, field, value))).toThrow(InvestInputError);
    }
    expect(validateInvestInput({ ...sample, sellableArea: 18_001 })).toEqual([{ field: "sellableArea", code: "SELLABLE_EXCEEDS_BUILT" }]);
  });

  it("every bound is reachable: the smallest and largest allowed values compute", () => {
    for (const [field, [min, max, exclusive]] of Object.entries(BOUNDS) as [InvestField, readonly [number, number, boolean]][]) {
      if (field === "targetMarginPercent") continue; // 100% is refused on purpose
      const low = exclusive ? min + 1 : min;
      let input = withField(sample, field, low);
      if (field === "builtArea") input = { ...input, sellableArea: low };
      expect(validateInvestInput(input), `${field}=${low}`).toEqual([]);
      input = withField(sample, field, max);
      if (field === "sellableArea") input = { ...input, builtArea: max };
      expect(validateInvestInput(input), `${field}=${max}`).toEqual([]);
    }
  });

  it("recognises the illustrative sample, so it never counts as the customer's own input", () => {
    expect(isSampleInvestInput(sampleInvestInput())).toBe(true);
    expect(isSampleInvestInput({ ...sample, landPrice: sample.landPrice + 1 })).toBe(false);
    expect(isSampleInvestInput({ ...sample, stress: { ...sample.stress, delayMonths: 7 } })).toBe(false);
    // the same figures in another key order are still the sample
    const reordered = Object.fromEntries(Object.entries(sampleInvestInput()).reverse()) as InvestInput;
    expect(isSampleInvestInput(reordered)).toBe(true);
  });

  it("reads typed figures in Arabic-Indic digits, with grouping marks, and refuses text", () => {
    expect(parseTypedNumber("22,000,000")).toBe(22_000_000);
    expect(parseTypedNumber("\u0665\u0662\u0660\u0660")).toBe(5200);
    expect(parseTypedNumber("\u06F1\u06F2")).toBe(12);
    expect(parseTypedNumber("7\u066B5")).toBe(7.5);
    expect(parseTypedNumber(" 1 500 ")).toBe(1500);
    expect(Number.isNaN(parseTypedNumber(""))).toBe(true);
    expect(Number.isNaN(parseTypedNumber("abc"))).toBe(true);
  });

  it("hand-checked case B (round figures, worked on paper): every summary figure", () => {
    const input = { ...sampleInvestInput(), landArea: 1_000, builtArea: 1_000, sellableArea: 800, salePricePerM2: 5_000, constructionCostPerM2: 2_000, softCostPercent: 10, landPrice: 1_000_000, durationMonths: 24, debtPercent: 50, annualRatePercent: 6, financingFeePercent: 1, targetMarginPercent: 15 };
    const b = simulateInvestment(input).base;
    // R = 800 × 5000 = 4,000,000; C = 2,000,000; S = 200,000; D = 3,200,000
    expect(b.revenue).toBe(4_000_000);
    expect(b.developmentCost).toBe(3_200_000);
    // interest = 6% × 2 years × (½ × 1,000,000 + ½ × ½ × 2,200,000) = 0.12 × 1,050,000 = 126,000; fees = 1% × ½ × 3,200,000 = 16,000
    expect(b.interest).toBeCloseTo(126_000, 6);
    expect(b.fees).toBeCloseTo(16_000, 6);
    expect(b.operatingProfit).toBe(800_000);
    expect(b.netProfit).toBeCloseTo(658_000, 6);
    // break-even = (3,200,000 + 142,000) ÷ 800 = 4,177.5
    expect(b.breakEvenSalePricePerM2).toBeCloseTo(4_177.5, 6);
    // max land for 15%: kL = ½(0.12 + 0.01) = 0.065, kC = ½(0.06 + 0.01) = 0.035 → (3,400,000 − 2,200,000 × 1.035) ÷ 1.065 = 1,054,460.09
    expect(b.maxLandPriceForTarget!).toBeCloseTo(1_123_000 / 1.065, 4);
    // the price can fall 16.45% (1 − 4,177.5 ÷ 5,000) before the profit is gone
    expect(safetyMargins(b).price!).toBeCloseTo(0.1645, 6);
    expect(safetyMargins(b).cost!).toBeGreaterThan(0);
  });

  it("safety margins: none when already losing, and the cost headroom is the break-even cost over the cost", () => {
    const losing = simulateInvestment({ ...sampleInvestInput(), salePricePerM2: 2_000 }).base;
    expect(safetyMargins(losing).price!).toBeLessThan(0);
    const b = simulateInvestment(sampleInvestInput()).base;
    expect(safetyMargins(b).cost!).toBeCloseTo(b.breakEvenConstructionCostPerM2! / b.constructionCostPerM2 - 1, 12);
  });
});
