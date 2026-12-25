import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_FAULTS, SITE_TEST_REPORT, siteFaultPicture } from "./storeSiteTestSample";

describe("the worked sample of the website test: our own store (owner's order GPT-V8-AI-SERVICES)", () => {
  it("every fault has its two pictures and its words in three languages", () => {
    expect(SITE_FAULTS).toHaveLength(5);
    for (const fault of SITE_FAULTS) {
      for (const fixed of [false, true]) { const file = `client/public${siteFaultPicture(fault.id, fixed)}`; expect(existsSync(file), file).toBe(true); expect(statSync(file).size, file).toBeLessThan(60_000); }
      for (const words of [fault.name, fault.saw, fault.cost, fault.fix]) for (const language of ["ar", "en", "ur"] as const) expect(words[language].length).toBeGreaterThan(8);
      expect([fault.name.en, fault.saw.en, fault.cost.en, fault.fix.en].join("")).not.toMatch(/[\u0600-\u06FF]/);
    }
  });

  it("the report's sample is there to open, and the counts are the report's", () => {
    expect(existsSync(`client/public${SITE_TEST_REPORT.path}`)).toBe(true);
    expect([SITE_TEST_REPORT.pages, SITE_TEST_REPORT.faults, SITE_TEST_REPORT.conflicts]).toEqual([54, 16, 17]);
  });
});
