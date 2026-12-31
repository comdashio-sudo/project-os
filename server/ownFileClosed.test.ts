import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { OWN_FILE_CLOSED, ownFileOpen, saleOpen } from "../shared/storeCatalog";
import { heldTrial } from "../shared/storeHeldTrial";
import { sampleInvestInput } from "../shared/investFeasibility";

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool in OWN_FILE_CLOSED reads no buyer's own file or figures on the server either, so the closed page cannot
// be gone around. The refusal comes before anything is read or any trial is started (the middleware runs first, with no database).
const caller = appRouter.createCaller({ user: { id: 1, openId: "own-file-closed", name: "t", email: "t@example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const file = { fileName: "report.docx", fileBase64: Buffer.from("PK not a real file").toString("base64") };
const closedError = { message: "PROJECT_OS_OWN_FILE_CLOSED" };

describe("a tool closed to the buyer's own data refuses it on the server", () => {
  it("the setting holds the tools the quality gate lists; Profit Lens and the collections agent passed it and are open but not sold", () => {
    expect(ownFileOpen("PROFIT_LENS")).toBe(true);
    expect(saleOpen("PROFIT_LENS")).toBe(false);
    for (const id of ["ZERO_DATA_ENTRY", "QUOTE_BUILDER", "REPORT_FACTORY", "CASHFLOW_SIMULATOR", "INVEST"]) expect(OWN_FILE_CLOSED).toContain(id);
    // Shop Stock v5.2 passed the owner's 50 hidden files with no wrong figure (2026-12-27e): open to the buyer's file, not sold
    expect(OWN_FILE_CLOSED).not.toContain("SHOP_STOCK"); expect(ownFileOpen("SHOP_STOCK")).toBe(true); expect(saleOpen("SHOP_STOCK")).toBe(false);
    // Menu Profit's dish part passed 83 of 83 menus (2026-12-24f): open to typed figures, not sold (coordinator, 2026-12-25)
    expect(ownFileOpen("MENU_PROFIT")).toBe(true); expect(saleOpen("MENU_PROFIT")).toBe(false);
    // Smart Compare closed again (coordinator, 2026-12-31): a common quote with VAT on its total was read 13% too cheap in silence; the ready example stays, not sold
    expect(OWN_FILE_CLOSED).toContain("SMART_COMPARE"); expect(ownFileOpen("SMART_COMPARE")).toBe(false); expect(saleOpen("SMART_COMPARE")).toBe(false);
    // Instant Dashboard 7.8 passed 278 files with no wrong total: open to the visitor's own file, not sold (coordinator, 2026-12-25)
    expect(ownFileOpen("INSTANT_DASHBOARD")).toBe(true); expect(saleOpen("INSTANT_DASHBOARD")).toBe(false);
    // the collections agent opened on 2026-12-25, after its new reader passed the hidden files; it is tried for a week and not sold yet
    expect(ownFileOpen("COLLECTIONS")).toBe(true); expect(heldTrial("COLLECTIONS")).toBe(true); expect(saleOpen("COLLECTIONS")).toBe(false);
  });
  it("NEGATIVE: the store owner is refused as well when his code cannot be looked up (no database here): the tool stays closed, never open by accident", async () => {
    const owner = appRouter.createCaller({ user: { id: 1, openId: "own-file-closed", name: "t", email: "t@example.test", loginMethod: "test", role: "admin", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
    await expect(owner.zeroDataEntry.preview(file)).rejects.toMatchObject(closedError);
  });
  it("NEGATIVE: Zero Data Entry and Autopilot refuse a file, before reading it", async () => {
    await expect(caller.zeroDataEntry.preview(file)).rejects.toMatchObject(closedError);
    await expect(caller.zeroDataEntry.export(file)).rejects.toMatchObject(closedError);
    await expect(caller.autopilot.preview({ fileName: "a.docx", fileBase64: file.fileBase64 })).rejects.toMatchObject(closedError);
  });
  it("NEGATIVE: Dashio Invest refuses the buyer's own figures and every reading of a study; only its labelled sample passes the gate", async () => {
    const own = { ...sampleInvestInput(), landPrice: 1234567 } as never;
    await expect(caller.investSimulator.simulate({ data: own })).rejects.toMatchObject(closedError);
    await expect(caller.investSimulator.extract(file)).rejects.toMatchObject(closedError);
    // the sample goes on to the simulator (whatever it answers there, it is not the closed refusal)
    await caller.investSimulator.simulate({ data: sampleInvestInput() }).then(() => undefined, (error: { message?: string }) => expect(error.message).not.toBe("PROJECT_OS_OWN_FILE_CLOSED"));
  });
  // the database tests of these tools (zeroDataEntry, investSimulator, investStudies, investTrial, investWeeklySummary, productAccessProviders, collectionsStore,
  // collectionsAgent) walk the full path with the tool opened in their own setup only; this is the one place that holds every gated procedure to the real catalogue
  it("NEGATIVE: every procedure the router gates for a closed tool refuses with the real catalogue, before its input is even read", async () => {
    const routers = readFileSync(join(__dirname, "routers.ts"), "utf8");
    const gated: Array<[string, string, string]> = [];
    let group = "";
    for (const line of routers.split("\n")) {
      const opened = line.match(/^  ([a-zA-Z]+): router\(/);
      if (opened) group = opened[1];
      const gate = line.match(/^    ([a-zA-Z]+): ownFile\("([A-Z_]+)"/);
      if (gate) gated.push([group, gate[1], gate[2]]);
    }
    expect(gated.length).toBe(14);
    const open = gated.filter(([, , tool]) => ownFileOpen(tool)); // held by the same gate, and let through while the catalogue says so
    expect(open.map(([group, name]) => `${group}.${name}`).sort()).toEqual(["collections.export", "collections.preview", "collections.start", "zeroDataEntry.xmlMonth"]);
    for (const [group, name] of gated.filter(([, , tool]) => !ownFileOpen(tool))) {
      const procedure = (caller as unknown as Record<string, Record<string, (input: unknown) => Promise<unknown>>>)[group][name];
      await expect(procedure({}), `${group}.${name}`).rejects.toMatchObject(closedError);
    }
  });
  it("saved work stays readable while a tool is closed: an Invest study can still be listed, opened and deleted, and each tool still says where its trial stands", () => {
    const routers = readFileSync(join(__dirname, "routers.ts"), "utf8");
    for (const name of ["listStudies", "getStudy", "deleteStudy", "access"]) expect(routers).toMatch(new RegExp(`^    ${name}: protectedProcedure`, "m"));
  });
});
