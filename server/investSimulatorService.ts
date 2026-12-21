// D126-INVEST (owner's order 2026-12-21): DASHIO Invest on the server — the feasibility engine (shared/investFeasibility.ts) behind two procedures.
//
//   - simulate: the customer's inputs in, the trial's preview out. The figures are computed here, on the server; the screen only draws them.
//   - export:   the same results as a file. Refused unless the server has verified a payment for this product.
//
// The trial and the payment are NOT decided here. They belong to the shared store layer (order D126-STORE, the store agent): one trial per person per product,
// 30 continuous minutes by server time from the first successful result on the customer's own inputs, results previewed only inside the product, export,
// download, share and raw API closed until a server-verified payment, access ended on the server with no automatic charge. This file reaches that layer
// through InvestAccess only. Until the store layer is connected the default access is CLOSED: simulate answers «trial not connected» for the customer's
// own inputs and export is always refused. The illustrative sample computes for anyone signed in and never starts a trial.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { isSampleInvestInput, simulateInvestment, validateInvestInput, type InvestInput, type InvestResult } from "../shared/investFeasibility";

export const INVEST_PRODUCT = "DASHIO_INVEST" as const;

const finite = z.number().finite();
export const investInputSchema = z.object({
  landArea: finite, builtArea: finite, sellableArea: finite, salePricePerM2: finite, constructionCostPerM2: finite, softCostPercent: finite,
  landPrice: finite, durationMonths: finite, debtPercent: finite, annualRatePercent: finite, financingFeePercent: finite, targetMarginPercent: finite,
  stress: z.object({ priceDropPercent: finite, costRisePercent: finite, delayMonths: finite }).strict(),
}).strict();

export type AccessState = { state: "trial" | "paid" | "ended" | "not_connected"; endsAt: string | null };

/** The store layer's side of the contract (D126-STORE). Both calls are server-side and keyed on the signed-in person, never on what the browser says. */
export type InvestAccess = {
  /** A successful result on the customer's own inputs. The first call starts the 30-minute server clock; later calls return the same window. */
  markResult(ctx: { userId: number; product: typeof INVEST_PRODUCT }): Promise<AccessState>;
  /** A server-verified payment for this product. */
  canExport(ctx: { userId: number; product: typeof INVEST_PRODUCT }): Promise<boolean>;
};

/** Closed until the store layer is wired in: no trial clock to start, no payment to verify. */
export const closedInvestAccess: InvestAccess = {
  markResult: async () => ({ state: "not_connected", endsAt: null }),
  canExport: async () => false,
};

let access: InvestAccess = closedInvestAccess;
/** The store layer registers itself here (and tests swap in their own). */
export const setInvestAccess = (next: InvestAccess) => { access = next; };

function computeOrRefuse(input: InvestInput): InvestResult {
  const errors = validateInvestInput(input);
  if (errors.length) throw new TRPCError({ code: "BAD_REQUEST", message: "INVEST_INPUT_INVALID", cause: { errors } });
  return simulateInvestment(input);
}

/** What the screen receives: the figures it draws and nothing more (no series, no workbook). */
export function previewOf(result: InvestResult) {
  const pick = (s: InvestResult["base"]) => ({
    revenue: s.revenue, developmentCost: s.developmentCost, landPrice: s.landPrice, constructionCost: s.constructionCost, softCost: s.softCost,
    operatingProfit: s.operatingProfit, financingCost: s.financingCost, netProfit: s.netProfit, netMarginOnRevenue: s.netMarginOnRevenue,
    netMarginOnCost: s.netMarginOnCost, returnOnEquity: s.returnOnEquity, equity: s.equity, debt: s.debt, salePricePerM2: s.salePricePerM2,
    constructionCostPerM2: s.constructionCostPerM2, durationMonths: s.durationMonths, breakEvenSalePricePerM2: s.breakEvenSalePricePerM2,
    breakEvenConstructionCostPerM2: s.breakEvenConstructionCostPerM2, maxLandPriceForTarget: s.maxLandPriceForTarget, maxLandPricePerM2ForTarget: s.maxLandPricePerM2ForTarget,
  });
  return { base: pick(result.base), stress: pick(result.stress), change: result.change, sensitivity: result.sensitivity, stressMakesLoss: result.stressMakesLoss };
}

export type SimulateAnswer =
  | { kind: "sample"; preview: ReturnType<typeof previewOf> }
  | { kind: "result"; access: AccessState; preview: ReturnType<typeof previewOf> }
  | { kind: "locked"; access: AccessState };

export async function simulateForUser(input: { userId: number; data: InvestInput }): Promise<SimulateAnswer> {
  const result = computeOrRefuse(input.data);
  if (isSampleInvestInput(input.data)) return { kind: "sample", preview: previewOf(result) };
  const state = await access.markResult({ userId: input.userId, product: INVEST_PRODUCT });
  if (state.state === "trial" || state.state === "paid") return { kind: "result", access: state, preview: previewOf(result) };
  return { kind: "locked", access: state }; // ended, or the trial layer is not connected: no figures leave the server
}

export async function exportForUser(input: { userId: number; data: InvestInput }) {
  if (!(await access.canExport({ userId: input.userId, product: INVEST_PRODUCT }))) throw new TRPCError({ code: "FORBIDDEN", message: "INVEST_EXPORT_LOCKED" });
  const result = computeOrRefuse(input.data);
  const rows: [string, number | null, number | null][] = [
    ["revenue", result.base.revenue, result.stress.revenue],
    ["developmentCost", result.base.developmentCost, result.stress.developmentCost],
    ["operatingProfit", result.base.operatingProfit, result.stress.operatingProfit],
    ["financingCost", result.base.financingCost, result.stress.financingCost],
    ["netProfit", result.base.netProfit, result.stress.netProfit],
    ["netMarginOnRevenue", result.base.netMarginOnRevenue, result.stress.netMarginOnRevenue],
    ["breakEvenSalePricePerM2", result.base.breakEvenSalePricePerM2, result.stress.breakEvenSalePricePerM2],
    ["breakEvenConstructionCostPerM2", result.base.breakEvenConstructionCostPerM2, result.stress.breakEvenConstructionCostPerM2],
    ["maxLandPriceForTarget", result.base.maxLandPriceForTarget, result.stress.maxLandPriceForTarget],
  ];
  const csv = ["figure,base,stress", ...rows.map(([k, a, b]) => `${k},${a ?? ""},${b ?? ""}`)].join("\n");
  return { fileName: "dashio-invest.csv", mimeType: "text/csv", base64: Buffer.from(csv, "utf8").toString("base64") };
}
