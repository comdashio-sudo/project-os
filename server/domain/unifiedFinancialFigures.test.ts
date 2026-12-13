import { describe, expect, it } from "vitest";
import { unifiedFinancialFigures } from "./unifiedFinancialFigures";
import { unapprovedExcluded } from "./cashFlow";

describe("unified financial figures (proposal, not enabled)", () => {
  const costs = [{ amount: 100, status: "posted" }, { amount: 70, status: "draft" }];
  it("an approved commitment of 40 stays in the commitments total; the draft 70 is shown apart and joins neither approved number", () => {
    const figures = unifiedFinancialFigures({ costs, commitments: [{ amount: 40, status: "approved" }] });
    expect(figures.approvedActual).toBe(100);
    expect(figures.approvedCommitments).toBe(40);
    expect(figures.drafts).toEqual({ costCount: 1, costAmount: 70, commitmentCount: 0, commitmentAmount: 0 });
  });
  it("NEGATIVE: the same 40 as a draft commitment is excluded from the approved number and shown in the drafts", () => {
    const figures = unifiedFinancialFigures({ costs, commitments: [{ amount: 40, status: "draft" }] });
    expect(figures.approvedCommitments).toBe(0);
    expect(figures.drafts.commitmentAmount).toBe(40);
  });
  it("the drafts it reports are the very drafts the dashboard already reports (no second rule)", () => {
    const commitments = [{ amount: 40, status: "draft" }, { amount: 15.5, status: "approved" }];
    expect(unifiedFinancialFigures({ costs, commitments }).drafts).toEqual(unapprovedExcluded({ costs, commitments }));
  });
  it("rounds to the halala and refuses a non-finite amount", () => {
    expect(unifiedFinancialFigures({ costs: [{ amount: 0.1, status: "posted" }, { amount: 0.2, status: "posted" }], commitments: [] }).approvedActual).toBe(0.3);
    expect(() => unifiedFinancialFigures({ costs: [{ amount: Number.NaN, status: "posted" }], commitments: [] })).toThrow(RangeError);
  });
});
