import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { OWN_FILE_CLOSED } from "../shared/storeCatalog";
import { sampleInvestInput } from "../shared/investFeasibility";

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool in OWN_FILE_CLOSED reads no buyer's own file or figures on the server either, so the closed page cannot
// be gone around. The refusal comes before anything is read or any trial is started (the middleware runs first, with no database).
const caller = appRouter.createCaller({ user: { id: 1, openId: "own-file-closed", name: "t", email: "t@example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const file = { fileName: "report.docx", fileBase64: Buffer.from("PK not a real file").toString("base64") };
const closedError = { message: "PROJECT_OS_OWN_FILE_CLOSED" };

describe("a tool closed to the buyer's own data refuses it on the server", () => {
  it("the setting holds the eleven tools the quality gate lists", () => {
    for (const id of ["ZERO_DATA_ENTRY", "PROFIT_LENS", "QUOTE_BUILDER", "INSTANT_DASHBOARD", "MENU_PROFIT", "SHOP_STOCK", "REPORT_FACTORY", "SMART_COMPARE", "CASHFLOW_SIMULATOR", "INVEST", "COLLECTIONS"]) expect(OWN_FILE_CLOSED).toContain(id);
  });
  it("NEGATIVE: Zero Data Entry, Collections and Autopilot refuse a file, before reading it", async () => {
    await expect(caller.zeroDataEntry.preview(file)).rejects.toMatchObject(closedError);
    await expect(caller.zeroDataEntry.export(file)).rejects.toMatchObject(closedError);
    await expect(caller.collections.preview({ fileName: "invoices.xlsx", fileBase64: file.fileBase64 } as never)).rejects.toMatchObject(closedError);
    await expect(caller.autopilot.preview({ fileName: "a.docx", fileBase64: file.fileBase64 })).rejects.toMatchObject(closedError);
  });
  it("NEGATIVE: Dashio Invest refuses the buyer's own figures and every reading of a study; only its labelled sample passes the gate", async () => {
    const own = { ...sampleInvestInput(), landPrice: 1234567 } as never;
    await expect(caller.investSimulator.simulate({ data: own })).rejects.toMatchObject(closedError);
    await expect(caller.investSimulator.extract(file)).rejects.toMatchObject(closedError);
    // the sample goes on to the simulator (whatever it answers there, it is not the closed refusal)
    await caller.investSimulator.simulate({ data: sampleInvestInput() }).then(() => undefined, (error: { message?: string }) => expect(error.message).not.toBe("PROJECT_OS_OWN_FILE_CLOSED"));
  });
});
