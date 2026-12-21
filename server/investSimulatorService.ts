// D126-INVEST (owner's order 2026-12-21): DASHIO Invest on the server — the feasibility engine (shared/investFeasibility.ts) behind two procedures.
//
//   - simulate: the customer's inputs in, the trial's preview out. The figures are computed here, on the server; the screen only draws them.
//   - export:   the same results as a file. Refused unless the server has verified a payment for this product.
//
// The trial and the payment are NOT decided here. They belong to the shared store layer (order D126-STORE, the store agent): one trial per person per product,
// 30 continuous minutes by server time from the first successful result on the customer's own inputs, results previewed only inside the product, export,
// download, share and raw API closed until a server-verified payment, access ended on the server with no automatic charge. This file reaches that layer
// through the same ProductAccessProvider as Zero Data Entry. Until the store layer is connected the default access is CLOSED: simulate answers «trial not connected» for the customer's
// own inputs and export is always refused. The illustrative sample computes for anyone signed in and never starts a trial.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { isSampleInvestInput, simulateInvestment, validateInvestInput, type InvestInput, type InvestResult } from "../shared/investFeasibility";

export const INVEST_PRODUCT = "INVEST"; // the store layer's tool code (server/productTrials.ts TOOL_CODES)

const finite = z.number().finite();
export const investInputSchema = z.object({
  landArea: finite, builtArea: finite, sellableArea: finite, salePricePerM2: finite, constructionCostPerM2: finite, softCostPercent: finite,
  landPrice: finite, durationMonths: finite, debtPercent: finite, annualRatePercent: finite, financingFeePercent: finite, targetMarginPercent: finite,
  stress: z.object({ priceDropPercent: finite, costRisePercent: finite, delayMonths: finite }).strict(),
}).strict();

// The same provider shape as Zero Data Entry (server/zeroDataEntry.ts), so the store layer answers every product through one interface.
export type { ProductAccess, ProductAccessProvider } from "./zeroDataEntry";
import type { ProductAccess, ProductAccessProvider } from "./zeroDataEntry";

export type AccessState = { state: "trial" | "paid" | "ended" | "not_connected"; endsAt: string | null };

let provider: ProductAccessProvider | null = null;
/** Called once by the shared product layer at start-up (and by tests). Null takes it out again: every own-input result and every export is then refused. */
export function useInvestAccessProvider(next: ProductAccessProvider | null) { provider = next; }

/** The layer's answer, with the server's own clock as the judge: a running trial past its end is an ended one, whatever the layer said. */
function normalise(access: ProductAccess, now: Date): ProductAccess {
  if (access.state === "trial_running" && (!access.trialEndsAt || access.trialEndsAt.getTime() <= now.getTime())) return { state: "trial_ended", trialEndsAt: access.trialEndsAt ?? null };
  return access;
}
const stateOut = (access: ProductAccess): AccessState => ({
  state: access.state === "paid" ? "paid" : access.state === "trial_running" ? "trial" : access.state === "trial_ended" ? "ended" : "not_connected",
  endsAt: access.trialEndsAt ? access.trialEndsAt.toISOString() : null,
});

function computeOrRefuse(input: InvestInput): InvestResult {
  const errors = validateInvestInput(input);
  if (errors.length) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_INVEST_INPUT_INVALID", cause: { errors } });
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

export async function simulateForUser(input: { userId: number; data: InvestInput; now?: Date }): Promise<SimulateAnswer> {
  const result = computeOrRefuse(input.data); // an impossible input is refused before any trial is touched
  if (isSampleInvestInput(input.data)) return { kind: "sample", preview: previewOf(result) };
  if (!provider) return { kind: "locked", access: { state: "not_connected", endsAt: null } };
  const now = input.now ?? new Date(Date.now());
  const ask = { userId: input.userId, product: INVEST_PRODUCT, now };
  let access = normalise(await provider.get(ask), now);
  // the first successful result on the person's own figures starts their one trial; an ended or paid one comes back unchanged
  if (access.state === "none") access = normalise(await provider.startTrial(ask), now);
  if (access.state === "trial_running" || access.state === "paid") return { kind: "result", access: stateOut(access), preview: previewOf(result) };
  return { kind: "locked", access: stateOut(access) }; // ended, or no trial could start: no figures leave the server
}

export async function exportForUser(input: { userId: number; data: InvestInput; now?: Date }) {
  const now = input.now ?? new Date(Date.now());
  const access = provider ? normalise(await provider.get({ userId: input.userId, product: INVEST_PRODUCT, now }), now) : null;
  if (access?.state !== "paid") throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_INVEST_EXPORT_LOCKED" }); // only a payment the server verified opens export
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
