import { describe, expect, it, vi } from "vitest";

// Review of #611 (A, note 3): the two background import jobs run under the longer statement limit; a refactor that drops withStatementTimeout fails here.
const h = vi.hoisted(() => ({ limits: [] as number[] }));
vi.mock("./_core/database", async importOriginal => ({
  ...(await importOriginal<typeof import("./_core/database")>()),
  withStatementTimeout: (ms: number) => { h.limits.push(ms); return Promise.resolve("held"); },
}));
import { IMPORT_STATEMENT_TIMEOUT_MS } from "./_core/database";
import { runImportAnalysis, runImportConfirmation } from "./importJobs";

describe("Q-73 (7): the import jobs' statement limit", () => {
  it("analysis and confirmation each run inside withStatementTimeout(4 min)", async () => {
    const job = { importId: "00000000-0000-4000-8000-000000000001", tenantId: "00000000-0000-4000-8000-000000000002", projectId: "00000000-0000-4000-8000-000000000003", userId: 1 };
    expect(await runImportAnalysis(job as never)).toBe("held");
    expect(await runImportConfirmation(job as never)).toBe("held");
    expect(h.limits).toEqual([IMPORT_STATEMENT_TIMEOUT_MS, IMPORT_STATEMENT_TIMEOUT_MS]);
    expect(IMPORT_STATEMENT_TIMEOUT_MS).toBe(240_000);
  });
});
