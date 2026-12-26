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
import { analyse } from "../shared/investSensitivity";
import { buildInvestReportModel, type ReportLanguage } from "./investReport";
import { renderInvestReportPdf } from "./reportExport/investReportPdf";
import { applyOption, areSuggestedOptions, compareOptions, MAX_OPTIONS, OPTION_FIELDS, type Comparison, type InvestOption } from "../shared/investOptions";
import { buildCashflow, cashflowByYear, defaultCashflowOptions, stressedInput, validateCashflowOptions, type CashflowOptions, type CashflowResult } from "../shared/investCashflow";

export const INVEST_PRODUCT = "INVEST"; // the store layer's tool code (server/productTrials.ts TOOL_CODES)

const finite = z.number().finite();
export const investInputSchema = z.object({
  landArea: finite, builtArea: finite, sellableArea: finite, salePricePerM2: finite, constructionCostPerM2: finite, softCostPercent: finite,
  landPrice: finite, durationMonths: finite, debtPercent: finite, annualRatePercent: finite, financingFeePercent: finite, targetMarginPercent: finite,
  stress: z.object({ priceDropPercent: finite, costRisePercent: finite, delayMonths: finite }).strict(),
}).strict();
/** Step 1 of the feasibility analyst: how the months run (shared/investCashflow.ts). Optional; the defaults apply when it is left out. */
export const cashflowOptionsSchema = z.object({ preConstructionMonths: finite, offPlanPercent: finite, salesStartMonth: finite, discountRatePercent: finite }).strict();

/** Step 3: up to three options, each the buyer's project with a few figures changed (shared/investOptions.ts). */
export const investOptionsSchema = z.array(z.object({
  name: z.string().trim().min(1).max(40),
  changes: z.object(Object.fromEntries(OPTION_FIELDS.map(field => [field, finite.optional()])) as Record<(typeof OPTION_FIELDS)[number], z.ZodOptional<typeof finite>>).strict(),
}).strict()).min(1).max(MAX_OPTIONS);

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

type Computed = { result: InvestResult; cashflow: { base: CashflowResult; stress: CashflowResult }; analysis: ReturnType<typeof analyse> };
export function computeOrRefuse(input: InvestInput, options: CashflowOptions = defaultCashflowOptions()): Computed {
  const inputErrors = validateInvestInput(input);
  // the months only make sense against a valid period
  const errors = [...inputErrors, ...(inputErrors.some(e => e.field === "durationMonths") ? [] : validateCashflowOptions(options, input.durationMonths))];
  if (errors.length) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_INVEST_INPUT_INVALID", cause: { errors } });
  return { result: simulateInvestment(input), cashflow: { base: buildCashflow(input, options), stress: buildCashflow(stressedInput(input), options) }, analysis: analyse(input, options) };
}

/** The bank's reading of a monthly cash flow, without the months themselves (the year table carries them). */
const cashflowSummary = (c: CashflowResult) => ({
  unleveredIrrPercent: c.unleveredIrrPercent, equityIrrPercent: c.equityIrrPercent, unleveredNpv: c.unleveredNpv, equityNpv: c.equityNpv,
  paybackMonth: c.paybackMonth, peakEquity: c.peakEquity, peakDebt: c.peakDebt, equityMultiple: c.equityMultiple, interest: c.totals.interest, netProfit: c.totals.netProfit,
});

/** What the screen receives: the figures it draws and nothing more (no series, no workbook). */
export function previewOf(result: InvestResult, cashflow?: Computed["cashflow"], analysis?: Computed["analysis"]) {
  const pick = (s: InvestResult["base"]) => ({
    revenue: s.revenue, developmentCost: s.developmentCost, landPrice: s.landPrice, constructionCost: s.constructionCost, softCost: s.softCost,
    operatingProfit: s.operatingProfit, financingCost: s.financingCost, netProfit: s.netProfit, netMarginOnRevenue: s.netMarginOnRevenue,
    netMarginOnCost: s.netMarginOnCost, returnOnEquity: s.returnOnEquity, equity: s.equity, debt: s.debt, salePricePerM2: s.salePricePerM2,
    constructionCostPerM2: s.constructionCostPerM2, durationMonths: s.durationMonths, breakEvenSalePricePerM2: s.breakEvenSalePricePerM2,
    breakEvenConstructionCostPerM2: s.breakEvenConstructionCostPerM2, maxLandPriceForTarget: s.maxLandPriceForTarget, maxLandPricePerM2ForTarget: s.maxLandPricePerM2ForTarget,
  });
  return {
    base: pick(result.base), stress: pick(result.stress), change: result.change, sensitivity: result.sensitivity, stressMakesLoss: result.stressMakesLoss,
    cashflow: cashflow ? { base: cashflowSummary(cashflow.base), stress: cashflowSummary(cashflow.stress), years: cashflowByYear(cashflow.base) } : null,
    analysis: analysis ?? null, // step 4: what moves the return (tornado, NPV limits, price × cost grid)
  };
}

export type SimulateAnswer =
  | { kind: "sample"; preview: ReturnType<typeof previewOf> }
  | { kind: "result"; access: AccessState; preview: ReturnType<typeof previewOf> }
  | { kind: "locked"; access: AccessState };

/** The trial gate shared by every procedure that returns figures on the customer's own inputs. Returns the access when figures may leave. */
/** Step 7: what the person may do with saved studies. Reading the state never starts a trial. */
export async function investAccess(userId: number, now: Date): Promise<AccessState> {
  if (!provider) return { state: "not_connected", endsAt: null };
  return stateOut(normalise(await provider.get({ userId, product: INVEST_PRODUCT, now }), now));
}

/** Own work goes through the trial: the first result starts it, a running trial or a payment opens it. */
export async function gate(userId: number, now: Date): Promise<{ open: true; access: AccessState } | { open: false; access: AccessState }> {
  if (!provider) return { open: false, access: { state: "not_connected", endsAt: null } };
  const ask = { userId, product: INVEST_PRODUCT, now };
  let access = normalise(await provider.get(ask), now);
  if (access.state === "none") access = normalise(await provider.startTrial(ask), now);
  // the gate is asked only for the buyer's own figures: a paid answer is a use of what they bought (drizzle/0089)
  else if (access.state === "paid") await provider.recordUse?.(ask);
  return { open: access.state === "trial_running" || access.state === "paid", access: stateOut(access) };
}

export type CompareAnswer =
  | { kind: "sample"; comparison: Comparison }
  | { kind: "result"; access: AccessState; comparison: Comparison }
  | { kind: "locked"; access: AccessState };

/** Step 3: the options side by side. The illustrative sample is free only while every option leaves it unchanged; any changed figure is the customer's own work and goes through the trial. */
export async function compareForUser(input: { userId: number; data: InvestInput; cashflow?: CashflowOptions; options: InvestOption[]; now?: Date }): Promise<CompareAnswer> {
  const cash = input.cashflow ?? defaultCashflowOptions();
  computeOrRefuse(input.data, cash); // the project itself must be possible before any option is read
  const comparison = compareOptions(input.data, cash, input.options);
  // Free: options that leave the sample unchanged, or the sample with the page's own ready-made options (as entered, a plot 15% cheaper, 40% off-plan),
  // because the page opens with those filled in on the sample, and a visitor pressing «compare» there has entered nothing of their own (shots of 2026-12-22).
  const sampleCash = JSON.stringify(cash) === JSON.stringify(defaultCashflowOptions());
  const allSample = isSampleInvestInput(input.data) && (input.options.every(option => { const a = applyOption(input.data, cash, option); return isSampleInvestInput(a.input) && JSON.stringify(a.cash) === JSON.stringify(cash); }) || (sampleCash && areSuggestedOptions(input.data, input.options)));
  if (allSample) return { kind: "sample", comparison };
  const opened = await gate(input.userId, input.now ?? new Date(Date.now()));
  return opened.open ? { kind: "result", access: opened.access, comparison } : { kind: "locked", access: opened.access };
}

export async function simulateForUser(input: { userId: number; data: InvestInput; cashflow?: CashflowOptions; now?: Date }): Promise<SimulateAnswer> {
  const { result, cashflow, analysis } = computeOrRefuse(input.data, input.cashflow); // an impossible input is refused before any trial is touched
  if (isSampleInvestInput(input.data)) return { kind: "sample", preview: previewOf(result, cashflow, analysis) };
  // the first successful result on the person's own figures starts their one trial; an ended or paid one comes back unchanged
  const opened = await gate(input.userId, input.now ?? new Date(Date.now()));
  return opened.open ? { kind: "result", access: opened.access, preview: previewOf(result, cashflow, analysis) } : { kind: "locked", access: opened.access }; // ended, or no trial could start: no figures leave the server
}

export async function exportForUser(input: { userId: number; data: InvestInput; cashflow?: CashflowOptions; format?: "csv" | "pdf"; language?: ReportLanguage; now?: Date }) {
  const now = input.now ?? new Date(Date.now());
  const access = provider ? normalise(await provider.get({ userId: input.userId, product: INVEST_PRODUCT, now }), now) : null;
  if (access?.state !== "paid") throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_INVEST_EXPORT_LOCKED" }); // only a payment the server verified opens export
  const { result, cashflow } = computeOrRefuse(input.data, input.cashflow);
  await provider?.recordUse?.({ userId: input.userId, product: INVEST_PRODUCT, now });
  if (input.format === "pdf") {
    // step 5: the study for a bank or an investor, in the language asked for (Arabic by default)
    const language = input.language ?? "ar";
    const bytes = await renderInvestReportPdf(buildInvestReportModel(input.data, input.cashflow ?? defaultCashflowOptions(), language, now));
    return { fileName: language === "en" ? "dashio-invest-feasibility-study.pdf" : "dashio-invest-dirasat-jadwa.pdf", mimeType: "application/pdf", base64: bytes.toString("base64") };
  }
  // Arabic labels first, the English beside them, figures in riyals rounded to the riyal (margins in %); a byte-order mark so Excel reads the Arabic.
  const sar = (v: number | null) => (v === null ? "" : String(Math.round(v)));
  const pct = (v: number | null) => (v === null ? "" : (Math.round(v * 10_000) / 100).toString());
  const pct1 = (v: number | null) => (v === null ? "" : (Math.round(v * 100) / 100).toString()); // already in %
  const rows: [string, string, string][] = [
    ["الإيراد / Revenue (SAR)", sar(result.base.revenue), sar(result.stress.revenue)],
    ["ثمن الأرض / Land (SAR)", sar(result.base.landPrice), sar(result.stress.landPrice)],
    ["تكلفة البناء / Construction (SAR)", sar(result.base.constructionCost), sar(result.stress.constructionCost)],
    ["التكاليف غير المباشرة / Soft costs (SAR)", sar(result.base.softCost), sar(result.stress.softCost)],
    ["تكلفة التطوير / Development cost (SAR)", sar(result.base.developmentCost), sar(result.stress.developmentCost)],
    ["الربح التشغيلي / Operating profit (SAR)", sar(result.base.operatingProfit), sar(result.stress.operatingProfit)],
    ["تكلفة التمويل / Financing cost (SAR)", sar(result.base.financingCost), sar(result.stress.financingCost)],
    ["الربح الصافي قبل الزكاة والضريبة / Net profit before zakat and tax (SAR)", sar(result.base.netProfit), sar(result.stress.netProfit)],
    ["الهامش الصافي من الإيراد / Net margin on revenue (%)", pct(result.base.netMarginOnRevenue), pct(result.stress.netMarginOnRevenue)],
    ["العائد على رأس المال لكامل المدة / Return on equity, whole period (%)", pct(result.base.returnOnEquity), pct(result.stress.returnOnEquity)],
    ["سعر التعادل / Break-even sale price (SAR/m²)", sar(result.base.breakEvenSalePricePerM2), sar(result.stress.breakEvenSalePricePerM2)],
    ["تكلفة البناء عند التعادل / Break-even construction cost (SAR/m²)", sar(result.base.breakEvenConstructionCostPerM2), sar(result.stress.breakEvenConstructionCostPerM2)],
    ["أقصى ثمن للأرض للهامش المستهدف / Max land price for the target margin (SAR)", sar(result.base.maxLandPriceForTarget), sar(result.stress.maxLandPriceForTarget)],
    ["معدل العائد الداخلي للمشروع / Project IRR, unlevered (% a year)", pct1(cashflow.base.unleveredIrrPercent), pct1(cashflow.stress.unleveredIrrPercent)],
    ["معدل العائد الداخلي لرأس المال / Equity IRR (% a year)", pct1(cashflow.base.equityIrrPercent), pct1(cashflow.stress.equityIrrPercent)],
    ["صافي القيمة الحالية للمشروع / Project NPV (SAR)", sar(cashflow.base.unleveredNpv), sar(cashflow.stress.unleveredNpv)],
    ["صافي القيمة الحالية لرأس المال / Equity NPV (SAR)", sar(cashflow.base.equityNpv), sar(cashflow.stress.equityNpv)],
    ["شهر استرداد رأس المال / Payback month", cashflow.base.paybackMonth === null ? "" : String(cashflow.base.paybackMonth), cashflow.stress.paybackMonth === null ? "" : String(cashflow.stress.paybackMonth)],
    ["أعلى رأس مال مطلوب / Peak equity (SAR)", sar(cashflow.base.peakEquity), sar(cashflow.stress.peakEquity)],
    ["أعلى رصيد دين / Peak debt (SAR)", sar(cashflow.base.peakDebt), sar(cashflow.stress.peakDebt)],
    ["الفائدة الفعلية من التدفق الشهري / Interest from the monthly cash flow (SAR)", sar(cashflow.base.totals.interest), sar(cashflow.stress.totals.interest)],
  ];
  const years = cashflowByYear(cashflow.base).map(y => [`السنة ${y.year} / Year ${y.year}`, sar(y.costs), sar(y.collections), sar(y.interest), sar(y.equity), sar(y.debtBalance)]);
  const cell = (text: string) => (/[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
  const csv = "\uFEFF" + [
    "البند / Figure,الأساسي / Base,الضغط / Stress", ...rows.map(row => row.map(cell).join(",")),
    "", "التدفق النقدي السنوي للسيناريو الأساسي / Base case cash flow by year (SAR)",
    "السنة / Year,التكاليف / Costs,التحصيل / Collections,الفائدة / Interest,صافي رأس المال / Equity flow,رصيد الدين آخر السنة / Debt at year end",
    ...years.map(row => row.map(cell).join(",")),
  ].join("\r\n");
  return { fileName: "dashio-invest.csv", mimeType: "text/csv", base64: Buffer.from(csv, "utf8").toString("base64") };
}
