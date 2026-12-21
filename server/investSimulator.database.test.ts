import { afterEach, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { sampleInvestInput } from "../shared/investFeasibility";
import { closedInvestAccess, setInvestAccess } from "./investSimulatorService";
import { appRouter } from "./routers";

// D126-INVEST through the real router (the CI job that runs the database tests runs this one too). DASHIO Invest stores nothing, so no rows are written;
// the point is the router's gates: signed-in only, the sample computes, the customer's own inputs stay locked while the store layer is not connected,
// export refused without a verified payment, impossible values refused. Synthetic figures only.
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const signedIn = appRouter.createCaller({ user: { id: 990_126, openId: "inv-1", name: "inv-1", email: "inv-1@invest.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const anonymous = appRouter.createCaller({ user: null } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const own = { ...sampleInvestInput(), landPrice: 18_000_000 };

afterEach(() => setInvestAccess(closedInvestAccess));

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("DASHIO Invest simulator through the router (D126-INVEST)", () => {
  it("POSITIVE: a signed-in visitor computes the illustrative sample", async () => {
    const answer = await signedIn.investSimulator.simulate({ data: sampleInvestInput() });
    expect(answer.kind).toBe("sample");
  });

  it("NEGATIVE: with the store layer not connected, the customer's own inputs return no figures and export is refused", async () => {
    expect(await signedIn.investSimulator.simulate({ data: own })).toEqual({ kind: "locked", access: { state: "not_connected", endsAt: null } });
    expect(await code(signedIn.investSimulator.export({ data: own }))).toBe("INVEST_EXPORT_LOCKED");
  });

  it("NEGATIVE: impossible values and anonymous callers are refused", async () => {
    expect(await code(signedIn.investSimulator.simulate({ data: { ...own, sellableArea: 20_000 } }))).toBe("INVEST_INPUT_INVALID");
    expect(await code(anonymous.investSimulator.simulate({ data: sampleInvestInput() }))).not.toBe("no error");
    expect(await code(anonymous.investSimulator.export({ data: own }))).not.toBe("no error");
  });
});
