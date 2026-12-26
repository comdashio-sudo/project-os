import { describe, expect, it, vi } from "vitest";

vi.mock("./_core/database", async original => ({ ...(await original<typeof import("./_core/database")>()), getDb: async () => { throw new Error("database down"); } }));
vi.mock("./_core/logger", async original => ({ ...(await original<typeof import("./_core/logger")>()), logError: vi.fn() }));

describe("the first use of a paid tool never stops the buyer's work", () => {
  it("answers 0 and logs, without throwing, when it cannot be written", async () => {
    const { recordFirstPaidUse } = await import("./productTrials");
    const { logError } = await import("./_core/logger");
    await expect(recordFirstPaidUse(1, "ZERO_DATA_ENTRY")).resolves.toBe(0);
    expect(logError).toHaveBeenCalledWith("store.first_use.not_recorded", expect.any(Error), { product: "ZERO_DATA_ENTRY" });
  });
});
