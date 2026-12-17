import { describe, expect, it, vi } from "vitest";

vi.mock("./_core/logger", () => ({ logError: vi.fn() }));
import { logError } from "./_core/logger";
import { countWithPresence, stateOf } from "./scopeDashboards";

// Q-102: each count of the level dashboards says whether its source has data. A failed read marks that source "failed" (logged) and does not
// throw, so one source never takes the page down; a project with no record in the source is "none", told apart from a real 0.
const A = "a"; const B = "b"; const C = "c";

describe("level counts with their source state", () => {
  it("tells data, no record and a real 0 apart", async () => {
    const counted = await countWithPresence("schedule", "t", [A, B, C], async () => [{ projectId: A, n: 2, all: 5 }, { projectId: C, n: 0, all: 3 }]);
    expect(counted.failed).toBe(false);
    expect(counted.n.get(A)).toBe(2);
    expect([stateOf(A, counted), stateOf(B, counted), stateOf(C, counted)]).toEqual(["ok", "none", "ok"]);
  });

  it("a failed read is logged and marks the source failed for every project, without throwing", async () => {
    const counted = await countWithPresence("quality.ncrs", "t", [A, B], async () => { throw new Error("relation is gone"); });
    expect(counted.failed).toBe(true);
    expect(stateOf(A, counted)).toBe("failed");
    expect(logError).toHaveBeenCalledWith("levels.source_failed", expect.any(Error), { tenantId: "t", source: "quality.ncrs" });
  });

  it("a source made of two reads is ok when either has a record, and failed when either fails", async () => {
    const requests = await countWithPresence("consultant.requests", "t", [A, B], async () => [{ projectId: A, n: 0, all: 1 }]);
    const submittals = await countWithPresence("consultant.submittals", "t", [A, B], async () => [{ projectId: B, n: 1, all: 1 }]);
    expect([stateOf(A, requests, submittals), stateOf(B, requests, submittals)]).toEqual(["ok", "ok"]);
    const broken = await countWithPresence("consultant.submittals", "t", [A, B], async () => { throw new Error("timeout"); });
    expect(stateOf(A, requests, broken)).toBe("failed");
  });
});
