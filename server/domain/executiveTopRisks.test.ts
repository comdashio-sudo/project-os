import { describe, expect, it } from "vitest";
import { STALE_RISK_DAYS, topRisksOf, type RiskRow } from "./executiveTopRisks";

// Q-102 (batch 8): the executive's top risks. Synthetic rows only.
const NOW = new Date("2026-12-12T12:00:00.000Z");
const P1 = { id: "p1", code: "SYN-1", name: "Synthetic one" };
const P2 = { id: "p2", code: "SYN-2", name: "Synthetic two" };
const risk = (over: Partial<RiskRow>): RiskRow => ({
  id: over.code ?? "r", projectId: "p1", code: "R-1", title: "Synthetic risk", status: "open", probability: 3, severity: 3,
  residualProbability: null, residualSeverity: null, ownerMembershipId: "m1", dueAt: null, nextReviewAt: null, updatedAt: new Date("2026-12-10T00:00:00.000Z"), ...over,
});

describe("Q-102: topRisksOf", () => {
  it("FULL DATA: exposure = probability × severity, highest first, then the nearest due date; closed risks are left out but counted as recorded", () => {
    const result = topRisksOf([
      risk({ code: "R-LOW", probability: 2, severity: 2 }),
      risk({ code: "R-LATE", probability: 4, severity: 5, dueAt: new Date("2026-12-20T00:00:00.000Z") }),
      risk({ code: "R-SOON", probability: 5, severity: 4, dueAt: new Date("2026-12-15T00:00:00.000Z"), projectId: "p2" }),
      risk({ code: "R-CLOSED", probability: 5, severity: 5, status: "closed" }),
    ], [P1, P2], NOW);
    expect(result.items.map(item => [item.code, item.exposure])).toEqual([["R-SOON", 20], ["R-LATE", 20], ["R-LOW", 4]]);
    expect(result).toMatchObject({ recorded: 4, open: 3 });
    expect(result.items[0]).toMatchObject({ projectCode: "SYN-2", probability: 5, severity: 4, hasOwner: true, overdue: false, stale: false });
  });

  it("keeps only the first five and only the projects in scope", () => {
    const rows = Array.from({ length: 7 }, (_, i) => risk({ code: `R-${i}`, probability: 1 + (i % 5), severity: 1 }));
    const result = topRisksOf([...rows, risk({ code: "R-OUT", projectId: "p-other", probability: 5, severity: 5 })], [P1], NOW);
    expect(result.items).toHaveLength(5);
    expect(result.items.some(item => item.code === "R-OUT")).toBe(false);
    expect(result).toMatchObject({ recorded: 7, open: 7 });
  });

  it("NO DATA: an empty register reads recorded 0 — the screen tells «none recorded» from «none open»", () => {
    expect(topRisksOf([], [P1], NOW)).toEqual({ recorded: 0, open: 0, items: [] });
    expect(topRisksOf([risk({ status: "closed" })], [P1], NOW)).toEqual({ recorded: 1, open: 0, items: [] });
  });

  it("STALE: a risk not changed for more than 30 days is marked with its age; a passed due date and review date are flagged", () => {
    const old = new Date(NOW.getTime() - (STALE_RISK_DAYS + 5) * 86_400_000);
    const [item] = topRisksOf([risk({ updatedAt: old, dueAt: new Date("2026-12-01T00:00:00.000Z"), nextReviewAt: "2026-12-01" })], [P1], NOW).items;
    expect(item).toMatchObject({ stale: true, ageDays: STALE_RISK_DAYS + 5, overdue: true, reviewOverdue: true });
  });

  it("CONFLICT: a residual exposure above the inherent one is flagged and both are kept — the ranking stays on the inherent exposure", () => {
    const [a, b] = topRisksOf([
      risk({ code: "R-ODD", probability: 2, severity: 2, residualProbability: 5, residualSeverity: 5 }),
      risk({ code: "R-OK", probability: 3, severity: 3, residualProbability: 1, residualSeverity: 2 }),
    ], [P1], NOW).items;
    expect([a.code, a.exposure, a.residualExposure, a.residualConflict]).toEqual(["R-OK", 9, 2, false]);
    expect([b.code, b.exposure, b.residualExposure, b.residualConflict]).toEqual(["R-ODD", 4, 25, true]);
  });

  it("a residual exposure needs both its parts; one missing reads null, not 0", () => {
    const [item] = topRisksOf([risk({ residualProbability: 2, residualSeverity: null })], [P1], NOW).items;
    expect(item.residualExposure).toBeNull();
    expect(item.residualConflict).toBe(false);
    expect(topRisksOf([risk({ ownerMembershipId: null })], [P1], NOW).items[0].hasOwner).toBe(false);
  });
});
