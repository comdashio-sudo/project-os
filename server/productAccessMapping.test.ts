import { describe, expect, it } from "vitest";
import { toProductAccess } from "./productAccessProviders";

// Daily improvement 2026-12-23: the trial layer's files left reach the product, so the trial line can say them beside the time left.
const base = { product: "ZERO_DATA_ENTRY", trialEndsAt: "2026-12-30T07:00:00.000Z", remainingMs: 1, trialLengthMs: 1, reviewRequired: false, identity: null, allowed: [] } as never;
describe("toProductAccess", () => {
  it("a running trial carries its files left", () => {
    expect(toProductAccess({ ...(base as object), state: "trial_active", resultsLeft: 24 } as never)).toEqual({ state: "trial_running", trialEndsAt: new Date("2026-12-30T07:00:00.000Z"), resultsLeft: 24 });
  });
  it("an expired trial carries no files left", () => {
    expect(toProductAccess({ ...(base as object), state: "trial_expired", resultsLeft: 0 } as never)).toEqual({ state: "trial_ended", trialEndsAt: new Date("2026-12-30T07:00:00.000Z") });
  });
});
