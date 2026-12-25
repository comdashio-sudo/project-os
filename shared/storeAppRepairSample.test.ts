import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_FAULTS, APP_REPAIR_REPORT, appFaultPicture } from "./storeAppRepairSample";

describe("the worked samples of the app repair: two shops that are not real (owner's order GPT-V8-AI-SERVICES)", () => {
  it("every complaint has its two pictures and its words in three languages", () => {
    expect(APP_FAULTS).toHaveLength(4);
    for (const fault of APP_FAULTS) {
      for (const fixed of [false, true]) { const file = `client/public${appFaultPicture(fault.id, fixed)}`; expect(existsSync(file), file).toBe(true); expect(statSync(file).size, file).toBeLessThan(60_000); }
      for (const words of [fault.name, fault.saw, fault.cost, fault.fix]) for (const language of ["ar", "en", "ur"] as const) expect(words[language].length).toBeGreaterThan(8);
      expect([fault.name.en, fault.saw.en, fault.cost.en, fault.fix.en].join("")).not.toMatch(/[\u0600-\u06FF]/);
    }
  });

  it("the before and after file is there to open, and the figures are the ones the check recounted", () => {
    expect(existsSync(`client/public${APP_REPAIR_REPORT.path}`)).toBe(true);
    expect([APP_REPAIR_REPORT.devices, APP_REPAIR_REPORT.checks, APP_REPAIR_REPORT.lost]).toEqual([475, 12, 0]);
  });
});
