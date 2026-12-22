// GPT-D122-INVEST / D126-INVEST (owner's order 2026-12-21): DASHIO Invest — a residential development feasibility study turned into results a buyer can move.
//
// Pure and shared: no I/O, no clock, no randomness. The server computes the trial's results with it (server/investSimulatorService.ts) and the preview page
// draws them. Everything is in Saudi riyals, square metres and months.
//
// The model, kept deliberately simple so every figure can be traced and inverted:
//   revenue            R = sellable area × sale price per m²
//   construction       C = built area × construction cost per m²
//   soft costs         S = C × soft-cost %
//   development cost   D = L (land) + C + S
//   debt               the debt share d of every cost, as it is spent: the land at month 0, construction and soft costs evenly over the duration T
//   interest           r × T/12 × (d·L + ½·d·(C+S))   — land debt is drawn for the whole period, construction debt on average for half of it
//   fees               fee % × d × D
//   operating profit   R − D                       (before financing)
//   financing cost     F = interest + fees
//   net profit         R − D − F                   (before zakat and tax, which this model does not compute)
// Because F is linear in L and in C, and does not depend on the sale price, the break-even sale price, the break-even construction cost and the
// maximum land price for a target margin are solved exactly, not searched. shared/investFeasibility.test.ts plugs each one back in.
//
// Scenarios are assumptions, not forecasts: the stress scenario applies the buyer's own shocks (a lower price, a higher cost, a delay). No probability is
// shown because none is calibrated.

export type InvestInput = {
  landArea: number; // m², the plot
  builtArea: number; // m², gross built-up area (the construction cost basis)
  sellableArea: number; // m², net sellable area (the revenue basis); cannot exceed the built area
  salePricePerM2: number; // SAR per sellable m²
  constructionCostPerM2: number; // SAR per built m²
  softCostPercent: number; // design, permits, supervision, marketing, as % of construction
  landPrice: number; // SAR, total
  durationMonths: number; // development period, from land purchase to the last sale collected
  debtPercent: number; // share of every cost financed by debt
  annualRatePercent: number; // financing rate per year
  financingFeePercent: number; // one-off arrangement fees, % of the debt
  targetMarginPercent: number; // net profit wanted, as % of revenue (for the maximum land price)
  stress: { priceDropPercent: number; costRisePercent: number; delayMonths: number };
};

export type InvestField = Exclude<keyof InvestInput, "stress"> | "stress.priceDropPercent" | "stress.costRisePercent" | "stress.delayMonths";
export type InvestErrorCode = "NOT_A_NUMBER" | "MUST_BE_POSITIVE" | "MUST_NOT_BE_NEGATIVE" | "OUT_OF_RANGE" | "SELLABLE_EXCEEDS_BUILT" | "TARGET_MARGIN_TOO_HIGH";
export type InvestError = { field: InvestField; code: InvestErrorCode };

/** Bounds of each field: [min, max, minIsExclusive]. A value outside is impossible for a residential development, not merely unusual. */
export const BOUNDS: Record<InvestField, readonly [number, number, boolean]> = {
  landArea: [0, 10_000_000, true],
  builtArea: [0, 50_000_000, true],
  sellableArea: [0, 50_000_000, true],
  salePricePerM2: [0, 1_000_000, true],
  constructionCostPerM2: [0, 1_000_000, true],
  softCostPercent: [0, 100, false],
  landPrice: [0, 100_000_000_000, false],
  durationMonths: [1, 240, false],
  debtPercent: [0, 100, false],
  annualRatePercent: [0, 50, false],
  financingFeePercent: [0, 10, false],
  targetMarginPercent: [0, 100, false],
  "stress.priceDropPercent": [0, 90, false],
  "stress.costRisePercent": [0, 200, false],
  "stress.delayMonths": [0, 120, false],
};

const readField = (input: InvestInput, field: InvestField): unknown => {
  if (field.startsWith("stress.")) return (input.stress as Record<string, unknown> | undefined)?.[field.slice("stress.".length)];
  return (input as unknown as Record<string, unknown>)[field];
};

/** Every reason the input cannot be computed. An empty list means it can. */
export function validateInvestInput(input: InvestInput): InvestError[] {
  const errors: InvestError[] = [];
  for (const field of Object.keys(BOUNDS) as InvestField[]) {
    const value = readField(input, field);
    const [min, max, exclusive] = BOUNDS[field];
    if (typeof value !== "number" || !Number.isFinite(value)) errors.push({ field, code: "NOT_A_NUMBER" });
    else if (exclusive && value <= min) errors.push({ field, code: "MUST_BE_POSITIVE" });
    else if (!exclusive && value < min) errors.push({ field, code: min === 0 ? "MUST_NOT_BE_NEGATIVE" : "OUT_OF_RANGE" });
    else if (value > max) errors.push({ field, code: field === "targetMarginPercent" ? "TARGET_MARGIN_TOO_HIGH" : "OUT_OF_RANGE" });
  }
  if (input.targetMarginPercent === 100) errors.push({ field: "targetMarginPercent", code: "TARGET_MARGIN_TOO_HIGH" });
  if (!errors.some(error => error.field === "sellableArea" || error.field === "builtArea") && input.sellableArea > input.builtArea) errors.push({ field: "sellableArea", code: "SELLABLE_EXCEEDS_BUILT" });
  return errors;
}

export class InvestInputError extends Error {
  readonly errors: InvestError[];
  constructor(errors: InvestError[]) {
    super(`INVEST_INPUT_INVALID: ${errors.map(error => `${error.field}:${error.code}`).join(", ")}`);
    this.errors = errors;
  }
}

export type ScenarioFigures = {
  salePricePerM2: number;
  constructionCostPerM2: number;
  durationMonths: number;
  revenue: number;
  landPrice: number;
  constructionCost: number;
  softCost: number;
  developmentCost: number;
  debt: number;
  equity: number;
  interest: number;
  fees: number;
  financingCost: number;
  operatingProfit: number;
  netProfit: number;
  /** net profit ÷ revenue */
  netMarginOnRevenue: number;
  /** net profit ÷ (development cost + financing cost) */
  netMarginOnCost: number;
  /** net profit ÷ equity; null when the equity is zero (fully debt-financed) */
  returnOnEquity: number | null;
  breakEvenSalePricePerM2: number;
  /** construction cost per m² at which the net profit is zero; null when no cost, even zero, breaks even (land and its financing alone exceed revenue) */
  breakEvenConstructionCostPerM2: number | null;
  /** land price at which the net margin equals the target; null when the target cannot be reached even with free land */
  maxLandPriceForTarget: number | null;
  maxLandPricePerM2ForTarget: number | null;
};

type Core = { landArea: number; sellable: number; built: number; price: number; cost: number; soft: number; land: number; months: number; d: number; r: number; fee: number; target: number };

/** kL, kC: the financing cost of one riyal of land and of one riyal of construction (or soft) cost. */
const financingFactors = (core: Core) => ({
  kL: core.d * (core.r * (core.months / 12) + core.fee),
  kC: core.d * (core.r * (core.months / 12) * 0.5 + core.fee),
});

function figures(core: Core): ScenarioFigures {
  const revenue = core.sellable * core.price;
  const constructionCost = core.built * core.cost;
  const softCost = constructionCost * core.soft;
  const developmentCost = core.land + constructionCost + softCost;
  const debt = core.d * developmentCost;
  const interest = core.r * (core.months / 12) * (core.d * core.land + 0.5 * core.d * (constructionCost + softCost));
  const fees = core.fee * debt;
  const financingCost = interest + fees;
  const operatingProfit = revenue - developmentCost;
  const netProfit = operatingProfit - financingCost;
  const equity = developmentCost - debt;
  const { kL, kC } = financingFactors(core);

  const landCarry = core.land * (1 + kL);
  const perCostRiyal = core.built * (1 + core.soft) * (1 + kC);
  const breakEvenCost = (revenue - landCarry) / perCostRiyal;
  const maxLand = (revenue * (1 - core.target) - (constructionCost + softCost) * (1 + kC)) / (1 + kL);

  return {
    salePricePerM2: core.price,
    constructionCostPerM2: core.cost,
    durationMonths: core.months,
    revenue,
    landPrice: core.land,
    constructionCost,
    softCost,
    developmentCost,
    debt,
    equity,
    interest,
    fees,
    financingCost,
    operatingProfit,
    netProfit,
    netMarginOnRevenue: netProfit / revenue,
    netMarginOnCost: netProfit / (developmentCost + financingCost),
    returnOnEquity: equity > 0 ? netProfit / equity : null,
    breakEvenSalePricePerM2: (developmentCost + financingCost) / core.sellable,
    breakEvenConstructionCostPerM2: breakEvenCost >= 0 ? breakEvenCost : null,
    maxLandPriceForTarget: maxLand >= 0 ? maxLand : null,
    maxLandPricePerM2ForTarget: maxLand >= 0 ? maxLand / core.landArea : null,
  };
}

const toCore = (input: InvestInput, overrides: Partial<Pick<Core, "price" | "cost" | "months">> = {}): Core => ({
    landArea: input.landArea,
    sellable: input.sellableArea,
    built: input.builtArea,
    price: overrides.price ?? input.salePricePerM2,
    cost: overrides.cost ?? input.constructionCostPerM2,
    soft: input.softCostPercent / 100,
    land: input.landPrice,
    months: overrides.months ?? input.durationMonths,
    d: input.debtPercent / 100,
    r: input.annualRatePercent / 100,
    fee: input.financingFeePercent / 100,
    target: input.targetMarginPercent / 100,
});

export type SensitivityRow = { driver: "salePrice" | "constructionCost" | "duration" | "landPrice"; change: string; netProfit: number; delta: number };

export type InvestResult = {
  base: ScenarioFigures;
  stress: ScenarioFigures;
  /** stress − base, for the figures a buyer compares */
  change: { revenue: number; developmentCost: number; financingCost: number; operatingProfit: number; netProfit: number; netMarginOnRevenue: number };
  /** one driver moved at a time from the base; deterministic, not a probability */
  sensitivity: SensitivityRow[];
  /** the stress scenario's net profit is negative */
  stressMakesLoss: boolean;
};

/** Runs the base and the stress scenario. Throws InvestInputError when the input is impossible (validateInvestInput lists why). */
export function simulateInvestment(input: InvestInput): InvestResult {
  const errors = validateInvestInput(input);
  if (errors.length) throw new InvestInputError(errors);
  const base = figures(toCore(input));
  const stress = figures(toCore(input, {
    price: input.salePricePerM2 * (1 - input.stress.priceDropPercent / 100),
    cost: input.constructionCostPerM2 * (1 + input.stress.costRisePercent / 100),
    months: input.durationMonths + input.stress.delayMonths,
  }));
  const move = (driver: SensitivityRow["driver"], change: string, next: InvestInput): SensitivityRow => {
    const netProfit = figures(toCore(next)).netProfit;
    return { driver, change, netProfit, delta: netProfit - base.netProfit };
  };
  const sensitivity: SensitivityRow[] = [
    move("salePrice", "-10%", { ...input, salePricePerM2: input.salePricePerM2 * 0.9 }),
    move("constructionCost", "+10%", { ...input, constructionCostPerM2: input.constructionCostPerM2 * 1.1 }),
    move("duration", "+6", { ...input, durationMonths: input.durationMonths + 6 }),
    move("landPrice", "+10%", { ...input, landPrice: input.landPrice * 1.1 }),
  ];
  return {
    base,
    stress,
    change: {
      revenue: stress.revenue - base.revenue,
      developmentCost: stress.developmentCost - base.developmentCost,
      financingCost: stress.financingCost - base.financingCost,
      operatingProfit: stress.operatingProfit - base.operatingProfit,
      netProfit: stress.netProfit - base.netProfit,
      netMarginOnRevenue: stress.netMarginOnRevenue - base.netMarginOnRevenue,
    },
    sensitivity,
    stressMakesLoss: stress.netProfit < 0,
  };
}

/**
 * How far the market can move against the plan before the net profit is gone: the sale price can fall by `price` and the construction cost can rise
 * by `cost` (each alone, as fractions). Null when there is no headroom to speak of: already a loss, or no construction cost breaks even.
 */
export function safetyMargins(figures: Pick<ScenarioFigures, "salePricePerM2" | "breakEvenSalePricePerM2" | "constructionCostPerM2" | "breakEvenConstructionCostPerM2">) {
  const price = figures.salePricePerM2 > 0 ? 1 - figures.breakEvenSalePricePerM2 / figures.salePricePerM2 : null;
  const cost = figures.breakEvenConstructionCostPerM2 === null || figures.constructionCostPerM2 <= 0 ? null : figures.breakEvenConstructionCostPerM2 / figures.constructionCostPerM2 - 1;
  return { price, cost };
}

/**
 * The made-up sample a visitor sees before entering their own figures. It is ILLUSTRATIVE and labelled so wherever it is shown; a result computed on it
 * never starts a trial (server/investSimulatorService.ts compares the input to it).
 */
export function sampleInvestInput(): InvestInput {
  return {
    landArea: 10_000,
    builtArea: 18_000,
    sellableArea: 15_300,
    salePricePerM2: 5_200,
    constructionCostPerM2: 2_100,
    softCostPercent: 12,
    landPrice: 22_000_000,
    durationMonths: 30,
    debtPercent: 50,
    annualRatePercent: 7,
    financingFeePercent: 1,
    targetMarginPercent: 15,
    stress: { priceDropPercent: 10, costRisePercent: 10, delayMonths: 6 },
  };
}

/** Field by field, so the order of the keys (a parsed request, a form) cannot make the sample look like the customer's own figures, or the reverse. */
export function isSampleInvestInput(input: InvestInput): boolean {
  const sample = sampleInvestInput();
  return (Object.keys(BOUNDS) as InvestField[]).every(field => readField(input, field) === readField(sample, field));
}

/** A typed figure as a number: Arabic-Indic and Persian digits become 0-9, grouping commas and spaces go, the Arabic decimal mark becomes a dot. Empty is NaN. */
export function parseTypedNumber(text: string): number {
  const western = text.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0));
  const clean = western.replace(/[\s,\u066C]/g, "").replace(/\u066B/g, ".");
  return clean === "" ? Number.NaN : Number(clean);
}

export const INVEST_ERROR_TEXT: Record<"ar" | "en", Record<InvestErrorCode, string>> = {
  ar: {
    NOT_A_NUMBER: "أدخل رقماً.",
    MUST_BE_POSITIVE: "يجب أن تكون القيمة أكبر من صفر.",
    MUST_NOT_BE_NEGATIVE: "لا تقبل قيمة سالبة.",
    OUT_OF_RANGE: "القيمة خارج المدى الممكن لمشروع سكني.",
    SELLABLE_EXCEEDS_BUILT: "المساحة القابلة للبيع لا تتجاوز مسطح البناء.",
    TARGET_MARGIN_TOO_HIGH: "الهامش المستهدف أقل من 100% من الإيراد.",
  },
  en: {
    NOT_A_NUMBER: "Enter a number.",
    MUST_BE_POSITIVE: "The value must be greater than zero.",
    MUST_NOT_BE_NEGATIVE: "A negative value is not accepted.",
    OUT_OF_RANGE: "The value is outside what a residential development can have.",
    SELLABLE_EXCEEDS_BUILT: "The sellable area cannot exceed the built area.",
    TARGET_MARGIN_TOO_HIGH: "The target margin must be below 100% of revenue.",
  },
};
