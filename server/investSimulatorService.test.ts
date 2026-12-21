import { afterEach, describe, expect, it } from "vitest";
import { sampleInvestInput, type InvestInput } from "../shared/investFeasibility";
import { closedInvestAccess, exportForUser, setInvestAccess, simulateForUser, type AccessState, type InvestAccess } from "./investSimulatorService";

// D126-INVEST: the server side of DASHIO Invest. The trial clock and the payment belong to the store layer (D126-STORE); here a fake layer stands in for it
// so the gates of this product are checked: the sample never starts a trial, the customer's own inputs do, an ended or unconnected trial sends no figures,
// and export opens only on a server-verified payment. Synthetic figures only.

const own: InvestInput = { ...sampleInvestInput(), landPrice: 18_000_000, salePricePerM2: 5_000 };

function fakeAccess(state: AccessState["state"], paid = false) {
  const calls: number[] = [];
  const layer: InvestAccess = {
    markResult: async ({ userId }) => { calls.push(userId); return { state, endsAt: state === "trial" ? "2026-12-22T14:30:00.000Z" : null }; },
    canExport: async () => paid,
  };
  return { layer, calls };
}

const code = async (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");

afterEach(() => setInvestAccess(closedInvestAccess));

describe("DASHIO Invest on the server", () => {
  it("the illustrative sample computes without starting a trial", async () => {
    const { layer, calls } = fakeAccess("trial");
    setInvestAccess(layer);
    const answer = await simulateForUser({ userId: 7, data: sampleInvestInput() });
    expect(answer.kind).toBe("sample");
    expect(calls).toEqual([]);
  });

  it("the customer's own inputs start (or continue) the trial and return the preview", async () => {
    const { layer, calls } = fakeAccess("trial");
    setInvestAccess(layer);
    const answer = await simulateForUser({ userId: 7, data: own });
    expect(answer.kind).toBe("result");
    expect(calls).toEqual([7]);
    if (answer.kind !== "result") throw new Error("expected a result");
    expect(answer.access.endsAt).toBe("2026-12-22T14:30:00.000Z");
    expect(answer.preview.base.netProfit).toBeGreaterThan(0);
    // operating profit, financing and net profit stay apart
    expect(answer.preview.base.operatingProfit - answer.preview.base.financingCost).toBeCloseTo(answer.preview.base.netProfit, 6);
  });

  it("an ended trial sends no figures", async () => {
    setInvestAccess(fakeAccess("ended").layer);
    const answer = await simulateForUser({ userId: 7, data: own });
    expect(answer.kind).toBe("locked");
    expect("preview" in answer).toBe(false);
  });

  it("with no store layer connected the customer's own inputs stay locked", async () => {
    const answer = await simulateForUser({ userId: 7, data: own });
    expect(answer).toEqual({ kind: "locked", access: { state: "not_connected", endsAt: null } });
  });

  it("an impossible input is refused before any trial is touched", async () => {
    const { layer, calls } = fakeAccess("trial");
    setInvestAccess(layer);
    expect(await code(simulateForUser({ userId: 7, data: { ...own, sellableArea: 0 } }))).toBe("INVEST_INPUT_INVALID");
    expect(calls).toEqual([]);
  });

  it("export is refused during the trial and opens only on a verified payment", async () => {
    setInvestAccess(fakeAccess("trial", false).layer);
    expect(await code(exportForUser({ userId: 7, data: own }))).toBe("INVEST_EXPORT_LOCKED");
    setInvestAccess(closedInvestAccess);
    expect(await code(exportForUser({ userId: 7, data: own }))).toBe("INVEST_EXPORT_LOCKED");
    setInvestAccess(fakeAccess("paid", true).layer);
    const file = await exportForUser({ userId: 7, data: own });
    const csv = Buffer.from(file.base64, "base64").toString("utf8");
    expect(csv.split("\n")[0]).toBe("figure,base,stress");
    expect(csv.includes("netProfit,")).toBe(true);
  });
});
