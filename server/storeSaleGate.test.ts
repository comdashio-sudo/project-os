import { describe, expect, it } from "vitest";
import { OWN_FILE_CLOSED, ownFileOpen, SALE_HELD } from "@shared/storeCatalog";
import { closedTools, saleBlocked, saleRefusal, stagingSellsClosedTools } from "./storeSaleGate";

describe("the closed-tool gate", () => {
  const open = (id: string) => id !== "ZERO_DATA_ENTRY";
  const staging = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging", STORE_TEST_SELL_CLOSED_TOOLS: "1" } as NodeJS.ProcessEnv;
  it("names the closed tools of an item and blocks it, and lets an item of open tools through", () => {
    expect(closedTools(["ZERO_DATA_ENTRY", "AUTOPILOT"], open)).toEqual(["ZERO_DATA_ENTRY"]);
    expect(saleBlocked(["ZERO_DATA_ENTRY"], {} as NodeJS.ProcessEnv, { open })).toBe(true);
    expect(saleBlocked(["AUTOPILOT"], {} as NodeJS.ProcessEnv, { open })).toBe(false);
  });
  it("the staging exception holds on a staging Preview with its switch on, and nowhere else", () => {
    expect(stagingSellsClosedTools(staging)).toBe(true);
    expect(saleBlocked(["ZERO_DATA_ENTRY"], staging, { open })).toBe(false);
    for (const env of [{ ...staging, VERCEL_ENV: "production" }, { ...staging, NODE_ENV: "production" }, { ...staging, VERCEL_GIT_COMMIT_REF: "main" }, { ...staging, STORE_TEST_SELL_CLOSED_TOOLS: "true" }])
      expect(saleBlocked(["ZERO_DATA_ENTRY"], env as NodeJS.ProcessEnv, { open })).toBe(true);
  });
  it("production refuses a closed tool whatever the switch says, and the owner's hand-recorded transfer never takes the exception", () => {
    expect(saleBlocked(["ZERO_DATA_ENTRY"], { VERCEL_ENV: "production", STORE_TEST_SELL_CLOSED_TOOLS: "1" } as NodeJS.ProcessEnv, { open })).toBe(true);
    expect(saleBlocked(["ZERO_DATA_ENTRY"], staging, { open, manual: true })).toBe(true);
  });
  it("NEGATIVE: a tool open for its trial week only is not sold by any route, alone or in a bundle, and the buyer reads why", () => {
    for (const id of ["BOOKING_AGENT", "SHIFT_PLANNER", "EXAM_BUILDER", "CV_STUDIO", "FOLLOW_UP_MANAGER", "FEASIBILITY_BUILDER"]) { expect(SALE_HELD).toContain(id); expect(ownFileOpen(id)).toBe(true); expect(saleRefusal([id], {} as NodeJS.ProcessEnv)).toBe("PROJECT_OS_SALE_HELD"); }
    expect(SALE_HELD).toContain("LIFE_BUDGET"); expect(ownFileOpen("LIFE_BUDGET")).toBe(true); expect(saleRefusal(["LIFE_BUDGET"], {} as NodeJS.ProcessEnv)).toBe("PROJECT_OS_SALE_HELD");
    expect(SALE_HELD).toContain("COLLECTIONS"); expect(ownFileOpen("COLLECTIONS")).toBe(true);
    for (const tool of SALE_HELD) for (const manual of [false, true]) expect(saleBlocked([tool], { VERCEL_ENV: "production" } as NodeJS.ProcessEnv, { manual }), tool).toBe(true);
    expect(saleRefusal(["COLLECTIONS"], {} as NodeJS.ProcessEnv)).toBe("PROJECT_OS_SALE_HELD"); expect(saleRefusal(["COLLECTIONS", "ZERO_DATA_ENTRY"], {} as NodeJS.ProcessEnv)).toBe("PROJECT_OS_OWN_FILE_CLOSED");
  });
  it("uses the store's own list: every tool on OWN_FILE_CLOSED is refused", () => {
    for (const tool of OWN_FILE_CLOSED) expect(saleBlocked([tool], {} as NodeJS.ProcessEnv)).toBe(true);
  });
  it("a tool open to try but held from sale (SALE_HELD) is refused by every route, with its own line; a closed one keeps the closed line", () => {
    const fileOpen = (id: string) => id !== "ZERO_DATA_ENTRY";
    const sale = (id: string) => fileOpen(id) && id !== "PROFIT_LENS";
    const none = {} as NodeJS.ProcessEnv;
    expect(saleRefusal(["PROFIT_LENS"], none, { open: sale, fileOpen })).toBe("PROJECT_OS_SALE_HELD");
    expect(saleRefusal(["PROFIT_LENS"], none, { open: sale, fileOpen, manual: true })).toBe("PROJECT_OS_SALE_HELD");
    expect(saleRefusal(["PROFIT_LENS"], { VERCEL_ENV: "production", STORE_TEST_SELL_CLOSED_TOOLS: "1" } as NodeJS.ProcessEnv, { open: sale, fileOpen })).toBe("PROJECT_OS_SALE_HELD");
    expect(saleRefusal(["PROFIT_LENS", "ZERO_DATA_ENTRY"], none, { open: sale, fileOpen })).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    expect(saleRefusal(["AUTOPILOT"], none, { open: sale, fileOpen })).toBeNull();
  });
  it("uses the store's own hold list: every tool on SALE_HELD is refused, with the held line once it is open to try", () => {
    expect(SALE_HELD).toEqual(expect.arrayContaining(["PROFIT_LENS", "COLLECTIONS"]));
    for (const tool of SALE_HELD) expect(saleRefusal([tool], {} as NodeJS.ProcessEnv), tool).toBe(ownFileOpen(tool) ? "PROJECT_OS_SALE_HELD" : "PROJECT_OS_OWN_FILE_CLOSED");
  });
});
