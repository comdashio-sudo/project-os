// DASHIO Invest, step 1 of the feasibility analyst (owner, 2026-12-21: "closing the loop from start to the last possible end").
//
// The monthly cash flow behind a residential development, and the measures a bank or an investor reads from it: unlevered and equity IRR, NPV at the
// buyer's discount rate, payback month, peak equity and peak debt. Pure and shared: no I/O, no clock, no randomness.
//
// The month grid runs 0 … T (T = durationMonths). Month 0 is the land purchase; month T is completion, when what is left of the sales is collected.
//   land               the whole land price at month 0
//   soft costs         evenly over months 0 … T−1
//   construction       over months P … T−1 (P = preConstructionMonths: design and permits), on a bell curve (sin weights): slow, peak, slow
//   collections        offPlanPercent of revenue evenly over months salesStartMonth … T−1 (off-plan instalments), the rest at month T
//   debt               finances debtPercent of each cost when it is spent; the arrangement fee (fee % × the debt drawn over the project) is paid by
//                      the equity at month 0; interest accrues monthly at rate/12 on the balance and is added to it (capitalised); every collection
//                      repays debt first, and what remains of the debt is repaid at month T
//   equity             pays the rest of each cost and the fee, and receives the collections once the debt is gone
// So the unlevered flows add up to the operating profit (R − D) and the equity flows to the net profit with the exact interest, which the tests check.
// The summary model in investFeasibility.ts approximates interest instead (half the construction debt for the whole period); the two are shown apart.
//
// No probability is computed: scenarios stay the buyer's own assumptions.
import type { InvestInput } from "./investFeasibility";

export type CashflowOptions = {
  preConstructionMonths: number; // design and permits before construction starts
  offPlanPercent: number; // share of revenue collected before completion (off-plan sales)
  salesStartMonth: number; // first month off-plan instalments come in
  discountRatePercent: number; // the buyer's required return per year, for NPV
};

export type CashflowOptionField = keyof CashflowOptions;
export type CashflowErrorCode = "NOT_A_NUMBER" | "OUT_OF_RANGE" | "AFTER_COMPLETION";
export type CashflowError = { field: CashflowOptionField; code: CashflowErrorCode };

export const CASHFLOW_BOUNDS: Record<CashflowOptionField, readonly [number, number]> = {
  preConstructionMonths: [0, 120],
  offPlanPercent: [0, 100],
  salesStartMonth: [0, 240],
  discountRatePercent: [0, 50],
};

export function defaultCashflowOptions(): CashflowOptions {
  return { preConstructionMonths: 4, offPlanPercent: 0, salesStartMonth: 6, discountRatePercent: 10 };
}

/** Every reason these options cannot be used with this duration. An empty list means they can. */
export function validateCashflowOptions(options: CashflowOptions, durationMonths: number): CashflowError[] {
  const errors: CashflowError[] = [];
  for (const field of Object.keys(CASHFLOW_BOUNDS) as CashflowOptionField[]) {
    const value = options[field];
    const [min, max] = CASHFLOW_BOUNDS[field];
    if (typeof value !== "number" || !Number.isFinite(value)) errors.push({ field, code: "NOT_A_NUMBER" });
    else if (value < min || value > max || ((field === "preConstructionMonths" || field === "salesStartMonth") && !Number.isInteger(value))) errors.push({ field, code: "OUT_OF_RANGE" });
  }
  const months = Math.round(durationMonths);
  if (!errors.some(e => e.field === "preConstructionMonths") && options.preConstructionMonths >= months) errors.push({ field: "preConstructionMonths", code: "AFTER_COMPLETION" });
  if (!errors.some(e => e.field === "salesStartMonth") && options.offPlanPercent > 0 && options.salesStartMonth >= months) errors.push({ field: "salesStartMonth", code: "AFTER_COMPLETION" });
  return errors;
}

export type CashflowMonth = {
  month: number;
  land: number; construction: number; soft: number; // costs, positive numbers
  collections: number;
  debtDrawn: number; interest: number; debtRepaid: number; debtBalance: number; // balance at the end of the month
  fee: number;
  unlevered: number; // collections − costs
  equity: number; // what the owners put in (negative) or take out (positive) this month
  cumulativeEquity: number;
};

export type CashflowResult = {
  months: CashflowMonth[];
  totals: { revenue: number; developmentCost: number; interest: number; fees: number; operatingProfit: number; netProfit: number };
  unleveredIrrPercent: number | null; // a year; null when the flows never change sign
  equityIrrPercent: number | null;
  unleveredNpv: number; // at the discount rate, to month 0
  equityNpv: number;
  paybackMonth: number | null; // first month the owners have their money back; null if never
  peakEquity: number; // the most the owners have in at once (positive)
  peakDebt: number;
  equityMultiple: number | null; // money out ÷ money in; null when nothing is put in
};

/** Bell-shaped weights over n months that add up to 1. */
function bell(n: number): number[] {
  const raw = Array.from({ length: n }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / n));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map(w => w / sum);
}

export function npv(flows: number[], annualRatePercent: number): number {
  const monthly = Math.pow(1 + annualRatePercent / 100, 1 / 12) - 1;
  return flows.reduce((sum, flow, month) => sum + flow / Math.pow(1 + monthly, month), 0);
}

/** Annual IRR in % of monthly flows, by bisection on the monthly rate. Null when there is no sign change or no root in −99% … +1000% a year. */
export function irr(flows: number[]): number | null {
  if (!flows.some(f => f < 0) || !flows.some(f => f > 0)) return null;
  const at = (monthly: number) => flows.reduce((sum, flow, month) => sum + flow / Math.pow(1 + monthly, month), 0);
  let lo = Math.pow(0.01, 1 / 12) - 1; // −99% a year
  let hi = Math.pow(11, 1 / 12) - 1; // +1000% a year
  let fLo = at(lo), fHi = at(hi);
  if (Math.sign(fLo) === Math.sign(fHi)) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, fMid = at(mid);
    if (Math.abs(fMid) < 1e-7 || hi - lo < 1e-13) { lo = hi = mid; break; }
    if (Math.sign(fMid) === Math.sign(fLo)) { lo = mid; fLo = fMid; } else { hi = mid; fHi = fMid; }
  }
  return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100;
}

export function buildCashflow(input: InvestInput, options: CashflowOptions): CashflowResult {
  const T = Math.max(1, Math.round(input.durationMonths));
  const P = Math.min(Math.max(0, Math.round(options.preConstructionMonths)), T - 1);
  const d = input.debtPercent / 100;
  const r = input.annualRatePercent / 100 / 12;
  const revenue = input.sellableArea * input.salePricePerM2, construction = input.builtArea * input.constructionCostPerM2;
  const soft = (construction * input.softCostPercent) / 100, land = input.landPrice;
  const offPlan = (revenue * options.offPlanPercent) / 100;
  const start = Math.min(Math.max(0, Math.round(options.salesStartMonth)), T - 1);
  const offPlanMonths = T - start;
  const curve = bell(T - P);
  const fee = (input.financingFeePercent / 100) * d * (land + construction + soft);

  const months: CashflowMonth[] = [];
  let balance = 0, cumulative = 0, interestTotal = 0;
  for (let m = 0; m <= T; m++) {
    const landNow = m === 0 ? land : 0;
    const constructionNow = m >= P && m < T ? construction * curve[m - P] : 0;
    const softNow = m < T ? soft / T : 0;
    const collections = (m >= start && m < T && offPlan > 0 ? offPlan / offPlanMonths : 0) + (m === T ? revenue - offPlan : 0);
    const costs = landNow + constructionNow + softNow;
    const interest = balance * r; // on last month's closing balance
    const debtDrawn = d * costs;
    balance += interest + debtDrawn;
    const debtRepaid = m === T ? balance : Math.min(balance, collections);
    balance -= debtRepaid;
    if (balance < 1e-6) balance = 0;
    const feeNow = m === 0 ? fee : 0;
    const equity = collections - debtRepaid - (costs - debtDrawn) - feeNow;
    cumulative += equity;
    interestTotal += interest;
    months.push({ month: m, land: landNow, construction: constructionNow, soft: softNow, collections, debtDrawn, interest, debtRepaid, debtBalance: balance, fee: feeNow, unlevered: collections - costs, equity, cumulativeEquity: cumulative });
  }
  const unleveredFlows = months.map(x => x.unlevered);
  const equityFlows = months.map(x => x.equity);
  const putIn = -equityFlows.filter(f => f < 0).reduce((a, b) => a + b, 0);
  const takenOut = equityFlows.filter(f => f > 0).reduce((a, b) => a + b, 0);
  let minCumulative = 0, paybackMonth: number | null = null, peakDebt = 0, wentNegative = false;
  for (const x of months) {
    minCumulative = Math.min(minCumulative, x.cumulativeEquity);
    peakDebt = Math.max(peakDebt, x.debtBalance + x.debtRepaid); // the balance before that month's repayment
    if (x.cumulativeEquity < -1e-6) wentNegative = true;
    else if (wentNegative && paybackMonth === null && x.cumulativeEquity >= -1e-6) paybackMonth = x.month;
  }
  return {
    months,
    totals: { revenue, developmentCost: land + construction + soft, interest: interestTotal, fees: fee, operatingProfit: revenue - (land + construction + soft), netProfit: revenue - (land + construction + soft) - interestTotal - fee },
    unleveredIrrPercent: irr(unleveredFlows),
    equityIrrPercent: irr(equityFlows),
    unleveredNpv: npv(unleveredFlows, options.discountRatePercent),
    equityNpv: npv(equityFlows, options.discountRatePercent),
    paybackMonth,
    peakEquity: Math.max(0, -minCumulative), // never a "−0" on screen
    peakDebt,
    equityMultiple: putIn > 0 ? takenOut / putIn : null,
  };
}

/** The buyer's stress scenario as an input: price less the drop, cost plus the rise, period plus the delay (the same shocks as investFeasibility). */
export function stressedInput(input: InvestInput): InvestInput {
  return {
    ...input,
    salePricePerM2: input.salePricePerM2 * (1 - input.stress.priceDropPercent / 100),
    constructionCostPerM2: input.constructionCostPerM2 * (1 + input.stress.costRisePercent / 100),
    durationMonths: input.durationMonths + input.stress.delayMonths,
  };
}

/** Year-by-year totals of the monthly flows (year 1 = months 0–11), for a table that fits a phone. */
export function cashflowByYear(result: CashflowResult) {
  const years: { year: number; costs: number; collections: number; interest: number; equity: number; debtBalance: number }[] = [];
  for (const x of result.months) {
    const y = Math.floor(x.month / 12);
    const row = (years[y] ??= { year: y + 1, costs: 0, collections: 0, interest: 0, equity: 0, debtBalance: 0 });
    row.costs += x.land + x.construction + x.soft;
    row.collections += x.collections;
    row.interest += x.interest;
    row.equity += x.equity;
    row.debtBalance = x.debtBalance;
  }
  return years;
}

/**
 * A first reading the way a credit analyst would put it, by a stated rule (no probability):
 *   "no"      the base case loses money, or the equity IRR is below the buyer's required return
 *   "review"  it clears both, but a stress case loses money or the sale price has less than 10% room before the profit is gone
 *   "go"      it clears both, survives the stress case, and has at least 10% room on price
 * The reasons say which parts of the rule decided it, so the screen can show them.
 */
export const PRICE_ROOM_FOR_GO = 0.1;
export type DealVerdict = { verdict: "go" | "review" | "no"; reasons: ("loss" | "belowHurdle" | "stressLoss" | "thinPriceRoom")[] };
export function dealVerdict(x: { netProfit: number; stressMakesLoss: boolean; equityIrrPercent: number | null; requiredReturnPercent: number; priceRoom: number | null }): DealVerdict {
  const reasons: DealVerdict["reasons"] = [];
  if (x.netProfit < 0) reasons.push("loss");
  if (x.equityIrrPercent !== null && x.equityIrrPercent < x.requiredReturnPercent) reasons.push("belowHurdle");
  if (reasons.length) return { verdict: "no", reasons };
  if (x.stressMakesLoss) reasons.push("stressLoss");
  if (x.priceRoom === null || x.priceRoom < PRICE_ROOM_FOR_GO) reasons.push("thinPriceRoom");
  return { verdict: reasons.length ? "review" : "go", reasons };
}

export const CASHFLOW_ERROR_TEXT: Record<"ar" | "en", Record<CashflowErrorCode, string>> = {
  ar: { NOT_A_NUMBER: "أدخل رقماً.", OUT_OF_RANGE: "القيمة خارج المدى الممكن.", AFTER_COMPLETION: "يجب أن يكون قبل نهاية مدة التطوير." },
  en: { NOT_A_NUMBER: "Enter a number.", OUT_OF_RANGE: "The value is outside the possible range.", AFTER_COMPLETION: "Must come before the end of the development period." },
};
