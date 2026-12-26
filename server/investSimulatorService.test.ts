import { afterEach, describe, expect, it } from "vitest";
import { sampleInvestInput, type InvestInput } from "../shared/investFeasibility";
import { compareForUser, exportForUser, INVEST_PRODUCT, simulateForUser, useInvestAccessProvider, type ProductAccess, type ProductAccessProvider } from "./investSimulatorService";

// D126-INVEST: the server side of DASHIO Invest. The trial clock and the payment belong to the shared store layer (D126-STORE, the same provider shape
// as Zero Data Entry); here a fake layer that keeps one trial per person stands in for it, so the gates of this product are checked: the sample never
// starts a trial, the first result on the customer's own inputs does (once), the server's clock ends it whatever the layer says, a new request after
// the end gets no figures, and export opens only on a verified payment. Synthetic figures only.

const own: InvestInput = { ...sampleInvestInput(), landPrice: 18_000_000, salePricePerM2: 5_000 };
const T0 = new Date("2026-12-22T09:00:00.000Z");
const minutes = (n: number) => new Date(T0.getTime() + n * 60_000);

function fakeLayer(paidUsers: number[] = []) {
  const trials = new Map<number, Date>(); // userId -> trial end
  const calls: string[] = [];
  const read = (userId: number, now: Date): ProductAccess => {
    if (paidUsers.includes(userId)) return { state: "paid" };
    const end = trials.get(userId);
    if (!end) return { state: "none" };
    return end.getTime() > now.getTime() ? { state: "trial_running", trialEndsAt: end } : { state: "trial_ended", trialEndsAt: end };
  };
  const layer: ProductAccessProvider = {
    get: async ({ userId, product, now }) => { calls.push(`get:${product}`); return read(userId, now); },
    startTrial: async ({ userId, product, now }) => { calls.push(`start:${product}`); if (!trials.has(userId) && !paidUsers.includes(userId)) trials.set(userId, new Date(now.getTime() + 30 * 60_000)); return read(userId, now); },
    recordUse: async ({ userId, product }) => { calls.push(`use:${product}:${userId}`); },
  };
  return { layer, calls, trials };
}

const code = async (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");

afterEach(() => useInvestAccessProvider(null));

describe("DASHIO Invest on the server", () => {
  it("the illustrative sample computes without starting a trial", async () => {
    const { layer, calls } = fakeLayer();
    useInvestAccessProvider(layer);
    expect((await simulateForUser({ userId: 7, data: sampleInvestInput(), now: T0 })).kind).toBe("sample");
    expect(calls).toEqual([]);
  });

  it("the first result on the customer's own inputs starts one 30-minute trial; later results keep the same window", async () => {
    const { layer, calls } = fakeLayer();
    useInvestAccessProvider(layer);
    const first = await simulateForUser({ userId: 7, data: own, now: T0 });
    if (first.kind !== "result") throw new Error(`expected a result, got ${first.kind}`);
    expect(first.access).toEqual({ state: "trial", endsAt: minutes(30).toISOString() });
    expect(calls).toEqual([`get:${INVEST_PRODUCT}`, `start:${INVEST_PRODUCT}`]);
    const later = await simulateForUser({ userId: 7, data: { ...own, landPrice: 17_000_000 }, now: minutes(29) });
    expect(later.kind === "result" && later.access.endsAt).toBe(minutes(30).toISOString());
    expect(calls.filter(call => call.startsWith("start"))).toHaveLength(1); // no new start while one runs
    // operating profit, financing and net profit stay apart
    expect(first.preview.base.operatingProfit - first.preview.base.financingCost).toBeCloseTo(first.preview.base.netProfit, 6);
  });

  it("the analyst's monthly cash flow comes with the result: IRR, NPV and payback, base and stress; impossible months touch no trial", async () => {
    const { layer, calls } = fakeLayer();
    useInvestAccessProvider(layer);
    const sample = await simulateForUser({ userId: 7, data: sampleInvestInput(), cashflow: { preConstructionMonths: 4, offPlanPercent: 40, salesStartMonth: 6, discountRatePercent: 10 }, now: T0 });
    if (sample.kind !== "sample") throw new Error(`expected the sample, got ${sample.kind}`);
    const cf = sample.preview.cashflow!;
    expect(cf.base.equityIrrPercent!).toBeGreaterThan(cf.stress.equityIrrPercent ?? -Infinity);
    expect(cf.base.paybackMonth).toBe(30);
    expect(cf.years).toHaveLength(3);
    expect(Object.keys(cf.base)).not.toContain("months"); // the months stay on the server; the screen gets the year table
    expect(sample.preview.analysis!.tornado).toHaveLength(6); // step 4: what moves the return comes with it
    expect(sample.preview.analysis!.limits.priceDropPercent!).toBeGreaterThan(0);
    expect(await code(simulateForUser({ userId: 7, data: own, cashflow: { preConstructionMonths: 40, offPlanPercent: 0, salesStartMonth: 0, discountRatePercent: 10 }, now: T0 }))).toBe("PROJECT_OS_INVEST_INPUT_INVALID");
    expect(calls).toEqual([]); // refused before the trial layer is asked
  });

  it("comparing options: the untouched sample is free; any changed figure goes through the trial, which then ends on time", async () => {
    const { layer, calls } = fakeLayer();
    useInvestAccessProvider(layer);
    const free = await compareForUser({ userId: 7, data: sampleInvestInput(), options: [{ name: "A", changes: {} }], now: T0 });
    expect(free.kind).toBe("sample");
    expect(calls).toEqual([]);
    const own = await compareForUser({ userId: 7, data: sampleInvestInput(), options: [{ name: "A", changes: {} }, { name: "B", changes: { landPrice: 18_000_000 } }], now: T0 });
    if (own.kind !== "result") throw new Error(`expected a result, got ${own.kind}`);
    expect(own.comparison.best).toBe(1);
    expect(calls).toEqual([`get:${INVEST_PRODUCT}`, `start:${INVEST_PRODUCT}`]);
    const late = await compareForUser({ userId: 7, data: sampleInvestInput(), options: [{ name: "B", changes: { landPrice: 18_000_000 } }], now: minutes(31) });
    expect(late.kind).toBe("locked");
    expect("comparison" in late).toBe(false); // no figures after the end
    expect(await code(compareForUser({ userId: 8, data: { ...sampleInvestInput(), debtPercent: 150 }, options: [{ name: "A", changes: {} }], now: T0 }))).toBe("PROJECT_OS_INVEST_INPUT_INVALID");
    expect(calls.filter(call => call.startsWith("start"))).toHaveLength(1);
  });

  it("after 30 minutes of server time the customer's figures are locked, and asking again does not restart the trial", async () => {
    const { layer } = fakeLayer();
    useInvestAccessProvider(layer);
    await simulateForUser({ userId: 7, data: own, now: T0 });
    const after = await simulateForUser({ userId: 7, data: own, now: minutes(30) });
    expect(after).toEqual({ kind: "locked", access: { state: "ended", endsAt: minutes(30).toISOString() } });
    expect("preview" in after).toBe(false);
    expect((await simulateForUser({ userId: 7, data: { ...own, durationMonths: 24 }, now: minutes(90) })).kind).toBe("locked");
  });

  it("the server's clock wins over a layer that still says «running» past the end", async () => {
    const stuck: ProductAccessProvider = { get: async () => ({ state: "trial_running", trialEndsAt: T0 }), startTrial: async () => ({ state: "trial_running", trialEndsAt: T0 }) };
    useInvestAccessProvider(stuck);
    expect((await simulateForUser({ userId: 7, data: own, now: minutes(1) })).kind).toBe("locked");
  });

  it("each person has their own trial: another person on the same network starts theirs", async () => {
    const { layer } = fakeLayer();
    useInvestAccessProvider(layer);
    await simulateForUser({ userId: 7, data: own, now: T0 });
    expect((await simulateForUser({ userId: 7, data: own, now: minutes(31) })).kind).toBe("locked");
    expect((await simulateForUser({ userId: 8, data: own, now: minutes(31) })).kind).toBe("result");
  });

  it("with no store layer connected the customer's own inputs stay locked", async () => {
    expect(await simulateForUser({ userId: 7, data: own })).toEqual({ kind: "locked", access: { state: "not_connected", endsAt: null } });
  });

  it("an impossible input is refused before any trial is touched", async () => {
    const { layer, calls } = fakeLayer();
    useInvestAccessProvider(layer);
    expect(await code(simulateForUser({ userId: 7, data: { ...own, sellableArea: 0 }, now: T0 }))).toBe("PROJECT_OS_INVEST_INPUT_INVALID");
    expect(calls).toEqual([]);
  });

  it("export is refused during and after the trial, and with no layer; it opens only on a verified payment, with no charge made here", async () => {
    const { layer } = fakeLayer([9]);
    useInvestAccessProvider(layer);
    await simulateForUser({ userId: 7, data: own, now: T0 });
    expect(await code(exportForUser({ userId: 7, data: own, now: minutes(5) }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
    expect(await code(exportForUser({ userId: 7, data: own, now: minutes(40) }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
    useInvestAccessProvider(null);
    expect(await code(exportForUser({ userId: 9, data: own }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
    useInvestAccessProvider(layer);
    const file = await exportForUser({ userId: 9, data: own, now: T0 });
    const csv = Buffer.from(file.base64, "base64").toString("utf8");
    expect(csv.charCodeAt(0)).toBe(0xfeff); // Excel reads the Arabic
    expect(csv.slice(1).split("\r\n")[0]).toBe("البند / Figure,الأساسي / Base,الضغط / Stress");
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(28); // header + 21 figures, a blank line, the year table's title and header, and years 1–3 of the sample's 30 months
    expect(lines.find(line => line.startsWith("معدل العائد الداخلي لرأس المال"))).toMatch(/^[^,]+,\d+(\.\d+)?,/);
    expect(lines.at(-1)).toMatch(/^السنة 3 \/ Year 3,/);
    expect(csv.includes("الربح التشغيلي / Operating profit (SAR),")).toBe(true);
    // step 5: the bank report as PDF, in Arabic by default and in English on request; the same lock (the trial user above gets nothing)
    expect(await code(exportForUser({ userId: 7, data: own, format: "pdf", now: minutes(5) }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
    const ar = await exportForUser({ userId: 9, data: own, format: "pdf", now: T0 });
    expect(ar.mimeType).toBe("application/pdf");
    expect(Buffer.from(ar.base64, "base64").subarray(0, 5).toString()).toBe("%PDF-");
    const en = await exportForUser({ userId: 9, data: own, format: "pdf", language: "en", now: T0 });
    expect(en.fileName).toBe("dashio-invest-feasibility-study.pdf");
    // a paid person's results are not a trial
    const paid = await simulateForUser({ userId: 9, data: own, now: T0 });
    expect(paid.kind === "result" && paid.access.state).toBe("paid");
  });

  it("a paid buyer's own figures and export are a use of what they bought (the refund rule, drizzle/0089); the sample and a trial are not", async () => {
    const { layer, calls } = fakeLayer([9]);
    useInvestAccessProvider(layer);
    await simulateForUser({ userId: 9, data: sampleInvestInput(), now: T0 });
    await simulateForUser({ userId: 7, data: own, now: T0 });
    expect(calls.filter(call => call.startsWith("use:"))).toEqual([]);
    expect((await simulateForUser({ userId: 9, data: own, now: T0 })).kind).toBe("result");
    await exportForUser({ userId: 9, data: own, now: T0 });
    expect(calls.filter(call => call.startsWith("use:"))).toEqual([`use:${INVEST_PRODUCT}:9`, `use:${INVEST_PRODUCT}:9`]);
  });
});
