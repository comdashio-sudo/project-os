import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import type { TrpcContext } from "./_core/context";
import { suggestedOptions } from "../shared/investOptions";
import { sampleInvestInput } from "../shared/investFeasibility";
import { useInvestAccessProvider } from "./investSimulatorService";
import { investAccessProvider } from "./productAccessProviders";
import { appRouter } from "./routers";

// D126-INVEST through the real router (the CI job that runs the database tests runs this one too). DASHIO Invest stores nothing, so no rows are written;
// the point is the router's gates with the store layer taken out (server/investTrial.database.test.ts runs them with it): signed-in only, the sample computes, the customer's own inputs stay locked,
// export refused without a verified payment, impossible values refused. Synthetic figures only.
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const signedIn = appRouter.createCaller({ user: { id: 990_126, openId: "inv-1", name: "inv-1", email: "inv-1@invest.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const anonymous = appRouter.createCaller({ user: null } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const own = { ...sampleInvestInput(), landPrice: 18_000_000 };

// the closed default: the router registers the store layer at start-up, so it is taken out here and put back after
beforeAll(() => useInvestAccessProvider(null));
afterAll(() => useInvestAccessProvider(investAccessProvider));

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("DASHIO Invest simulator through the router (D126-INVEST)", () => {
  it("POSITIVE: a signed-in visitor computes the illustrative sample", async () => {
    const answer = await signedIn.investSimulator.simulate({ data: sampleInvestInput() });
    expect(answer.kind).toBe("sample");
  });

  it("NEGATIVE: with no store layer, the customer's own inputs return no figures and export is refused", whileOwnFileClosed("INVEST", async () => {
    expect(await signedIn.investSimulator.simulate({ data: own })).toEqual({ kind: "locked", access: { state: "not_connected", endsAt: null } });
    expect(await code(signedIn.investSimulator.export({ data: own }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
  }));

  it("NEGATIVE: impossible values and anonymous callers are refused", whileOwnFileClosed("INVEST", async () => {
    expect(await code(signedIn.investSimulator.simulate({ data: { ...own, sellableArea: 20_000 } }))).toBe("PROJECT_OS_INVEST_INPUT_INVALID");
    expect(await code(anonymous.investSimulator.simulate({ data: sampleInvestInput() }))).not.toBe("no error");
    expect(await code(anonymous.investSimulator.export({ data: own }))).not.toBe("no error");
  }));

  it("options: the untouched sample compares for anyone signed in; a changed figure stays locked with no store layer; a fourth option and anonymous callers are refused", whileOwnFileClosed("INVEST", async () => {
    const free = await signedIn.investSimulator.compare({ data: sampleInvestInput(), options: [{ name: "A", changes: {} }] });
    expect(free.kind).toBe("sample");
    expect(await signedIn.investSimulator.compare({ data: sampleInvestInput(), options: [{ name: "B", changes: { landPrice: 18_000_000 } }] })).toEqual({ kind: "locked", access: { state: "not_connected", endsAt: null } });
    // the page opens on the sample with its three ready-made options filled in: comparing those is free too, and one figure changed in them is not
    const readyMade = suggestedOptions(sampleInvestInput()).map((option, index) => ({ ...option, name: ["كما أدخلته", "أرض أرخص 15%", "بيع 40% على الخارطة"][index] }));
    expect((await signedIn.investSimulator.compare({ data: sampleInvestInput(), options: readyMade })).kind).toBe("sample");
    expect(await signedIn.investSimulator.compare({ data: sampleInvestInput(), options: [readyMade[0], readyMade[1], { ...readyMade[2], changes: { offPlanPercent: 45 } }] })).toEqual({ kind: "locked", access: { state: "not_connected", endsAt: null } });
    expect(await code(signedIn.investSimulator.compare({ data: sampleInvestInput(), options: [1, 2, 3, 4].map(i => ({ name: String(i), changes: {} })) }))).not.toBe("no error");
    expect(await code(anonymous.investSimulator.compare({ data: sampleInvestInput(), options: [{ name: "A", changes: {} }] }))).not.toBe("no error");
  }));
  it("reading a study: a signed-in visitor gets the figures proposed from a CSV, nothing is computed or stored; an unknown file and anonymous callers are refused", whileOwnFileClosed("INVEST", async () => {
    const csv = Buffer.from("Item,Value\nLand area (sq m),\"10,000\"\nLand price,\"22,000,000\"\nBank debt share,50%\n").toString("base64");
    const out = await signedIn.investSimulator.extract({ fileName: "study.csv", fileBase64: csv });
    expect(Object.fromEntries(out.proposals.map(p => [p.field, p.value]))).toEqual({ landArea: 10_000, landPrice: 22_000_000, debtPercent: 50 });
    expect(await code(signedIn.investSimulator.extract({ fileName: "study.docx", fileBase64: csv }))).toBe("PROJECT_OS_INVEST_FILE_UNSUPPORTED");
    expect(await code(anonymous.investSimulator.extract({ fileName: "study.csv", fileBase64: csv }))).not.toBe("no error");
  }));
});
