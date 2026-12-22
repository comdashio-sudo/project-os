// DASHIO Invest, step 3 of the feasibility analyst: up to three options side by side (other land, other financing, off-plan sales, another price),
// each run through the same summary model and monthly cash flow, and the best one named with the reason. Pure and shared: no I/O, no clock.
//
// An option is the project the buyer entered with a few figures changed. The best option is the one with the highest equity NPV at the buyer's
// required return, because NPV counts the size of the gain and its timing together; when the highest equity IRR points elsewhere the comparison
// says so, since a bank or an investor may weigh the rate over the amount. A losing or invalid option is never named best.
import { isSampleInvestInput, safetyMargins, simulateInvestment, validateInvestInput, type InvestError, type InvestInput } from "./investFeasibility";
import { buildCashflow, dealVerdict, stressedInput, validateCashflowOptions, type CashflowError, type CashflowOptions, type DealVerdict } from "./investCashflow";

export const OPTION_FIELDS = ["landPrice", "landArea", "salePricePerM2", "constructionCostPerM2", "durationMonths", "debtPercent", "annualRatePercent", "offPlanPercent"] as const;
export type OptionField = (typeof OPTION_FIELDS)[number];
export type InvestOption = { name: string; changes: Partial<Record<OptionField, number>> };
export const MAX_OPTIONS = 3;

export function applyOption(input: InvestInput, cash: CashflowOptions, option: InvestOption): { input: InvestInput; cash: CashflowOptions } {
  const next = { ...input, stress: { ...input.stress } };
  const nextCash = { ...cash };
  for (const field of OPTION_FIELDS) {
    const value = option.changes[field];
    if (value === undefined) continue;
    if (field === "offPlanPercent") nextCash.offPlanPercent = value;
    else next[field] = value;
  }
  return { input: next, cash: nextCash };
}

export type OptionResult =
  | { name: string; ok: false; errors: (InvestError | CashflowError)[] }
  | {
      name: string; ok: true; sample: boolean;
      netProfit: number; netMargin: number; financingCost: number; breakEvenPrice: number;
      equityIrrPercent: number | null; equityNpv: number; paybackMonth: number | null; peakEquity: number; peakDebt: number;
      stressNetProfit: number; priceRoom: number | null; verdict: DealVerdict["verdict"];
    };

export type Comparison = {
  options: OptionResult[];
  best: number | null; // index into options; null when no option is valid and profitable
  bestByIrr: number | null;
  irrDisagrees: boolean; // the highest IRR belongs to another option than the highest NPV
};

export function compareOptions(input: InvestInput, cash: CashflowOptions, options: InvestOption[]): Comparison {
  const results: OptionResult[] = options.slice(0, MAX_OPTIONS).map(option => {
    const applied = applyOption(input, cash, option);
    const inputErrors = validateInvestInput(applied.input);
    const errors = [...inputErrors, ...(inputErrors.some(e => e.field === "durationMonths") ? [] : validateCashflowOptions(applied.cash, applied.input.durationMonths))];
    if (errors.length) return { name: option.name, ok: false, errors };
    const sim = simulateInvestment(applied.input);
    const cf = buildCashflow(applied.input, applied.cash);
    const room = safetyMargins(sim.base).price;
    return {
      name: option.name, ok: true, sample: isSampleInvestInput(applied.input),
      netProfit: sim.base.netProfit, netMargin: sim.base.netMarginOnRevenue, financingCost: sim.base.financingCost, breakEvenPrice: sim.base.breakEvenSalePricePerM2,
      equityIrrPercent: cf.equityIrrPercent, equityNpv: cf.equityNpv, paybackMonth: cf.paybackMonth, peakEquity: cf.peakEquity, peakDebt: cf.peakDebt,
      stressNetProfit: buildCashflow(stressedInput(applied.input), applied.cash).totals.netProfit, priceRoom: room,
      verdict: dealVerdict({ netProfit: sim.base.netProfit, stressMakesLoss: sim.stressMakesLoss, equityIrrPercent: cf.equityIrrPercent, requiredReturnPercent: applied.cash.discountRatePercent, priceRoom: room }).verdict,
    };
  });
  const pickMax = (score: (r: Extract<OptionResult, { ok: true }>) => number | null) => {
    let at: number | null = null, top = -Infinity;
    results.forEach((r, i) => {
      if (!r.ok || r.netProfit <= 0) return;
      const s = score(r);
      if (s !== null && s > top) { top = s; at = i; }
    });
    return at;
  };
  const best = pickMax(r => r.equityNpv);
  const bestByIrr = pickMax(r => r.equityIrrPercent);
  return { options: results, best, bestByIrr, irrDisagrees: best !== null && bestByIrr !== null && best !== bestByIrr };
}

/** Three ready-made options a buyer usually weighs, around their own project: as entered, a cheaper plot, and selling 40% off-plan. */
export function suggestedOptions(input: InvestInput): InvestOption[] {
  return [
    { name: "A", changes: {} },
    { name: "B", changes: { landPrice: Math.round(input.landPrice * 0.85) } },
    { name: "C", changes: { offPlanPercent: 40 } },
  ];
}

const sortedChanges = (changes: InvestOption["changes"]) => JSON.stringify(Object.keys(changes).sort().map(key => [key, changes[key as OptionField]]));
/** True when these are exactly the ready-made options the page offers (suggestedOptions) around this project, whatever their names. */
export function areSuggestedOptions(input: InvestInput, options: readonly InvestOption[]): boolean {
  const suggested = suggestedOptions(input);
  return options.length === suggested.length && options.every((option, index) => sortedChanges(option.changes) === sortedChanges(suggested[index].changes));
}
