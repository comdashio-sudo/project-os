import { buildCashflow, dealVerdict, validateCashflowOptions, type CashflowOptions, type DealVerdict } from "./investCashflow";
import { safetyMargins, simulateInvestment, validateInvestInput, type InvestInput } from "./investFeasibility";

// DASHIO Invest, step 7 of the feasibility analyst: following a study once the project is under way. The buyer enters what has actually happened
// (the month reached, what was spent, what was sold and at what value, the revised construction cost, the expected delay) and sees the study re-read on
// those facts beside the plan: profit, the owners' IRR and NPV, the reading, what moved it most, and plain warnings. No market data and no guess:
// the remaining area is assumed sold at the planned price, and every assumption is said on screen. Pure functions, shared by the server and the page.

export type Actuals = {
  asOfMonth: number; // the last month completed, counted from the land purchase (month 0)
  spentToDate: number | null; // SAR paid on land, construction and soft costs so far (not interest); null = not entered
  soldArea: number; // m² under signed sale contracts
  soldValue: number; // SAR, the value of those contracts
  constructionCostPerM2Now: number; // SAR per built m², today's estimate to completion basis
  delayMonths: number; // extra months now expected on the development period
};
export type ActualsField = keyof Actuals;
export type ActualsError = { field: ActualsField; code: "NOT_A_NUMBER" | "OUT_OF_RANGE" | "SOLD_MORE_THAN_SELLABLE" | "VALUE_WITHOUT_AREA" | "AREA_WITHOUT_VALUE" | "AFTER_COMPLETION" };

export const ACTUALS_ERROR_TEXT: Record<"ar" | "en", Record<ActualsError["code"], string>> = {
  ar: { NOT_A_NUMBER: "أدخل رقماً.", OUT_OF_RANGE: "القيمة خارج الحدود المعقولة.", SOLD_MORE_THAN_SELLABLE: "المساحة المباعة أكبر من المساحة القابلة للبيع في الدراسة.", VALUE_WITHOUT_AREA: "أدخل المساحة المباعة لهذه القيمة.", AREA_WITHOUT_VALUE: "أدخل قيمة عقود هذه المساحة.", AFTER_COMPLETION: "الشهر بعد نهاية مدة التطوير مع التأخير." },
  en: { NOT_A_NUMBER: "Enter a number.", OUT_OF_RANGE: "The value is outside a sensible range.", SOLD_MORE_THAN_SELLABLE: "The sold area is larger than the study's sellable area.", VALUE_WITHOUT_AREA: "Enter the sold area for this value.", AREA_WITHOUT_VALUE: "Enter the contract value of this area.", AFTER_COMPLETION: "The month is after the end of the period with the delay." },
};

const MAX_DELAY = 60;
/** A gap below this share is noise, not a warning (2% on price, 2% on cost, 10% on spending against the plan). */
export const PRICE_GAP = 0.02;
export const COST_GAP = 0.02;
export const SPEND_GAP = 0.1;

export function validateActuals(plan: InvestInput, a: Actuals): ActualsError[] {
  const errors: ActualsError[] = [];
  const finite = (field: ActualsField, value: number | null) => { if (value !== null && !Number.isFinite(value)) { errors.push({ field, code: "NOT_A_NUMBER" }); return false; } return true; };
  if (finite("delayMonths", a.delayMonths) && (!Number.isInteger(a.delayMonths) || a.delayMonths < 0 || a.delayMonths > MAX_DELAY)) errors.push({ field: "delayMonths", code: "OUT_OF_RANGE" });
  if (finite("asOfMonth", a.asOfMonth)) {
    if (!Number.isInteger(a.asOfMonth) || a.asOfMonth < 0) errors.push({ field: "asOfMonth", code: "OUT_OF_RANGE" });
    else if (Number.isInteger(a.delayMonths) && a.asOfMonth > plan.durationMonths + Math.max(0, a.delayMonths)) errors.push({ field: "asOfMonth", code: "AFTER_COMPLETION" });
  }
  if (finite("spentToDate", a.spentToDate) && a.spentToDate !== null && (a.spentToDate < 0 || a.spentToDate > 1e11)) errors.push({ field: "spentToDate", code: "OUT_OF_RANGE" });
  if (finite("soldArea", a.soldArea)) {
    if (a.soldArea < 0) errors.push({ field: "soldArea", code: "OUT_OF_RANGE" });
    else if (a.soldArea > plan.sellableArea) errors.push({ field: "soldArea", code: "SOLD_MORE_THAN_SELLABLE" });
  }
  if (finite("soldValue", a.soldValue)) {
    if (a.soldValue < 0 || a.soldValue > 1e11) errors.push({ field: "soldValue", code: "OUT_OF_RANGE" });
    else if (a.soldValue > 0 && !(a.soldArea > 0)) errors.push({ field: "soldValue", code: "VALUE_WITHOUT_AREA" });
    else if (a.soldArea > 0 && !(a.soldValue > 0)) errors.push({ field: "soldValue", code: "AREA_WITHOUT_VALUE" });
  }
  if (finite("constructionCostPerM2Now", a.constructionCostPerM2Now) && (a.constructionCostPerM2Now <= 0 || a.constructionCostPerM2Now > 100_000)) errors.push({ field: "constructionCostPerM2Now", code: "OUT_OF_RANGE" });
  return errors;
}

/** The facts as the plan expected them at month 0: nothing sold, the planned cost, no delay. A new follow-up opens on these. */
export function plannedActuals(plan: InvestInput): Actuals {
  return { asOfMonth: 0, spentToDate: null, soldArea: 0, soldValue: 0, constructionCostPerM2Now: plan.constructionCostPerM2, delayMonths: 0 };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** The study re-read on the facts: sold area at its contract value, the rest at the planned price; today's construction cost; the longer period. */
export function revisedInput(plan: InvestInput, a: Actuals): InvestInput {
  const remaining = plan.sellableArea - a.soldArea;
  const price = a.soldArea > 0 ? (a.soldValue + remaining * plan.salePricePerM2) / plan.sellableArea : plan.salePricePerM2;
  return { ...plan, salePricePerM2: round2(price), constructionCostPerM2: a.constructionCostPerM2Now, durationMonths: plan.durationMonths + a.delayMonths };
}

export type Reading = { netProfit: number; equityIrrPercent: number | null; equityNpv: number; peakEquity: number; verdict: DealVerdict };

function readStudy(input: InvestInput, cash: CashflowOptions): Reading {
  const result = simulateInvestment(input);
  const flow = buildCashflow(input, cash);
  const verdict = dealVerdict({ netProfit: result.base.netProfit, stressMakesLoss: result.stressMakesLoss, equityIrrPercent: flow.equityIrrPercent, requiredReturnPercent: cash.discountRatePercent, priceRoom: safetyMargins(result.base).price });
  return { netProfit: result.base.netProfit, equityIrrPercent: flow.equityIrrPercent, equityNpv: flow.equityNpv, peakEquity: flow.peakEquity, verdict };
}

export type MonitorDriver = "price" | "cost" | "delay";
export type MonitorWarning =
  | { code: "verdictWorse"; from: DealVerdict["verdict"]; to: DealVerdict["verdict"] }
  | { code: "verdictBetter"; from: DealVerdict["verdict"]; to: DealVerdict["verdict"] }
  | { code: "priceBelowPlan"; achieved: number; planned: number }
  | { code: "costAbovePlan"; now: number; planned: number }
  | { code: "delay"; months: number }
  | { code: "spendAhead" | "spendBehind"; actual: number; planned: number };

export type Monitor = {
  plan: Reading;
  now: Reading;
  revised: InvestInput;
  change: { netProfit: number; equityNpv: number; equityIrrPoints: number | null; peakEquity: number };
  /** each fact applied alone to the plan, sorted by how much profit it moved, the largest first */
  drivers: { driver: MonitorDriver; netProfit: number; equityNpv: number }[];
  sales: { soldShare: number; achievedPricePerM2: number | null; plannedPricePerM2: number };
  spend: { plannedToDate: number; actualToDate: number | null };
  warnings: MonitorWarning[];
};

const RANK: Record<DealVerdict["verdict"], number> = { go: 0, review: 1, no: 2 };

export function monitorStudy(plan: InvestInput, cash: CashflowOptions, a: Actuals): Monitor {
  const planErrors = [...validateInvestInput(plan), ...validateCashflowOptions(cash, plan.durationMonths)];
  if (planErrors.length) throw new Error("PROJECT_OS_INVEST_INPUT_INVALID");
  if (validateActuals(plan, a).length) throw new Error("PROJECT_OS_INVEST_ACTUALS_INVALID");
  const revised = revisedInput(plan, a);
  if (validateInvestInput(revised).length) throw new Error("PROJECT_OS_INVEST_ACTUALS_INVALID"); // e.g. a contract value so low the average price leaves the study's range
  const base = readStudy(plan, cash);
  const now = readStudy(revised, cash);
  const alone = (driver: MonitorDriver) => {
    const one = driver === "price" ? { ...plan, salePricePerM2: revised.salePricePerM2 } : driver === "cost" ? { ...plan, constructionCostPerM2: revised.constructionCostPerM2 } : { ...plan, durationMonths: revised.durationMonths };
    const r = readStudy(one, cash);
    return { driver, netProfit: r.netProfit - base.netProfit, equityNpv: r.equityNpv - base.equityNpv };
  };
  const drivers = (["price", "cost", "delay"] as MonitorDriver[]).map(alone).filter(d => Math.abs(d.netProfit) >= 1 || Math.abs(d.equityNpv) >= 1).sort((x, y) => Math.abs(y.netProfit) - Math.abs(x.netProfit) || Math.abs(y.equityNpv) - Math.abs(x.equityNpv));
  const months = buildCashflow(plan, cash).months;
  const plannedToDate = months.filter(m => m.month <= a.asOfMonth).reduce((sum, m) => sum + m.land + m.construction + m.soft, 0);
  const achieved = a.soldArea > 0 ? a.soldValue / a.soldArea : null;
  const warnings: MonitorWarning[] = [];
  if (RANK[now.verdict.verdict] > RANK[base.verdict.verdict]) warnings.push({ code: "verdictWorse", from: base.verdict.verdict, to: now.verdict.verdict });
  if (RANK[now.verdict.verdict] < RANK[base.verdict.verdict]) warnings.push({ code: "verdictBetter", from: base.verdict.verdict, to: now.verdict.verdict });
  if (achieved !== null && achieved < plan.salePricePerM2 * (1 - PRICE_GAP)) warnings.push({ code: "priceBelowPlan", achieved, planned: plan.salePricePerM2 });
  if (a.constructionCostPerM2Now > plan.constructionCostPerM2 * (1 + COST_GAP)) warnings.push({ code: "costAbovePlan", now: a.constructionCostPerM2Now, planned: plan.constructionCostPerM2 });
  if (a.delayMonths > 0) warnings.push({ code: "delay", months: a.delayMonths });
  if (a.spentToDate !== null && plannedToDate > 0) {
    if (a.spentToDate > plannedToDate * (1 + SPEND_GAP)) warnings.push({ code: "spendAhead", actual: a.spentToDate, planned: plannedToDate });
    else if (a.spentToDate < plannedToDate * (1 - SPEND_GAP)) warnings.push({ code: "spendBehind", actual: a.spentToDate, planned: plannedToDate });
  }
  return {
    plan: base, now, revised,
    change: {
      netProfit: now.netProfit - base.netProfit, equityNpv: now.equityNpv - base.equityNpv, peakEquity: now.peakEquity - base.peakEquity,
      equityIrrPoints: now.equityIrrPercent !== null && base.equityIrrPercent !== null ? now.equityIrrPercent - base.equityIrrPercent : null,
    },
    drivers,
    sales: { soldShare: a.soldArea / plan.sellableArea, achievedPricePerM2: achieved, plannedPricePerM2: plan.salePricePerM2 },
    spend: { plannedToDate, actualToDate: a.spentToDate },
    warnings,
  };
}
