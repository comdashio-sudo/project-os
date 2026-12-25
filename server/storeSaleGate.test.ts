import { describe, expect, it } from "vitest";
import { OWN_FILE_CLOSED } from "@shared/storeCatalog";
import { TRIAL_ONLY } from "@shared/storeTrialOnly";
import { closedTools, OWN_FILE_CLOSED_SALE, SALE_NOT_OPEN, saleBlocked, saleRefusal, stagingSellsClosedTools } from "./storeSaleGate";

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
    expect(TRIAL_ONLY).toContain("COLLECTIONS");
    for (const tool of TRIAL_ONLY) for (const manual of [false, true]) expect(saleBlocked([tool], { VERCEL_ENV: "production" } as NodeJS.ProcessEnv, { manual }), tool).toBe(true);
    expect(saleRefusal(["COLLECTIONS"])).toBe(SALE_NOT_OPEN); expect(saleRefusal(["COLLECTIONS", "ZERO_DATA_ENTRY"])).toBe(OWN_FILE_CLOSED_SALE);
  });
  it("uses the store's own list: every tool on OWN_FILE_CLOSED is refused", () => {
    for (const tool of OWN_FILE_CLOSED) expect(saleBlocked([tool], {} as NodeJS.ProcessEnv)).toBe(true);
  });
});
