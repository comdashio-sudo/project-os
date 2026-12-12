import { describe, expect, it } from "vitest";
import { calculateOperationalCashFlow, cashFlowSourceDate, monthlyNetCashFlow, unapprovedExcluded } from "./cashFlow";

describe("operational cash flow", () => {
  it("يجمع الميزانية والتكلفة الفعلية والالتزامات ويستبعد السجلات الملغاة", () => {
    expect(calculateOperationalCashFlow({ budgetAmounts: [1000, 500], costEntries: [{ amount: 200, status: "posted" }, { amount: 75, status: "draft" }, { amount: 50, status: "void" }], commitments: [{ amount: 300, status: "draft" }, { amount: 90, status: "cancelled" }] })).toEqual({ plannedBudget: 1500, actualCost: 275, committedAmount: 300, inventoryValue: 0, totalExposure: 575, remainingBudget: 925 });
  });

  it("does not count received goods twice: only the unsettled part of a commitment is exposure", () => {
    // A 1,000 order of which 400 was received (and is already in the actual cost) is 600 of open commitment, not 1,000.
    const result = calculateOperationalCashFlow({ budgetAmounts: [2000], costEntries: [{ amount: 400, status: "posted" }], commitments: [{ amount: 1000, status: "approved", settledAmount: 400 }, { amount: 300, status: "approved" }, { amount: 500, status: "cancelled" }, { amount: 100, status: "approved", settledAmount: 150 }] });
    expect(result).toEqual({ plannedBudget: 2000, actualCost: 400, committedAmount: 900, inventoryValue: 0, totalExposure: 1300, remainingBudget: 700 }); // 600 + 300 + 0 (over-settled is never negative)
  });

  it("counts goods on the shelf as exposure, and issuing them to work changes nothing in the total", () => {
    // A 1,000 order, all received into a warehouse (cost not booked yet): the commitment is settled, the 1,000 sits on the shelf.
    const received = calculateOperationalCashFlow({ budgetAmounts: [2000], costEntries: [], commitments: [{ amount: 1000, status: "approved", settledAmount: 1000 }], inventoryValue: 1000 });
    expect(received).toEqual({ plannedBudget: 2000, actualCost: 0, committedAmount: 0, inventoryValue: 1000, totalExposure: 1000, remainingBudget: 1000 });
    // 400 of it is issued to a WBS item: it leaves the shelf and becomes actual cost. The project is exposed to exactly the same amount.
    const issued = calculateOperationalCashFlow({ budgetAmounts: [2000], costEntries: [{ amount: 400, status: "posted" }], commitments: [{ amount: 1000, status: "approved", settledAmount: 1000 }], inventoryValue: 600 });
    expect(issued.totalExposure).toBe(received.totalExposure);
    expect(issued.remainingBudget).toBe(received.remainingBudget);
  });

  it("never lets a negative shelf value reduce exposure", () => {
    expect(calculateOperationalCashFlow({ budgetAmounts: [100], costEntries: [], commitments: [], inventoryValue: -50 }).totalExposure).toBe(0);
  });
});

// Hand calculation: docs/CASH_FLOW_HAND_CHECKS.md
describe("net cash flow by month", () => {
  const at = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
  it("puts each movement in its month, fills the quiet months, and accumulates", () => {
    const result = monthlyNetCashFlow({
      receipts: [{ amount: 500, at: at("2026-08-20") }, { amount: 250, at: at("2026-10-02") }, { amount: 100, at: at("2026-10-30") }],
      outflows: [{ amount: 300, at: at("2026-08-05") }, { amount: 120, at: at("2026-08-31") }, { amount: 200, at: at("2026-09-15") }, { amount: 90, at: at("2026-10-31") }],
    });
    expect(result.months).toEqual([
      { month: "2026-08", receipts: 500, outflows: 420, net: 80, cumulative: 80 },
      { month: "2026-09", receipts: 0, outflows: 200, net: -200, cumulative: -120 },
      { month: "2026-10", receipts: 350, outflows: 90, net: 260, cumulative: 140 },
    ]);
    expect(result.totals).toEqual({ receipts: 850, outflows: 710, net: 140 });
    expect(result.lowestCumulative).toEqual({ month: "2026-09", cumulative: -120 });
  });

  it("crosses a year end, and is empty when nothing moved", () => {
    const result = monthlyNetCashFlow({ receipts: [{ amount: 10, at: at("2026-12-31") }], outflows: [{ amount: 4, at: at("2027-02-01") }] });
    expect(result.months.map(row => [row.month, row.net, row.cumulative])).toEqual([["2026-12", 10, 10], ["2027-01", 0, 10], ["2027-02", -4, 6]]);
    expect(monthlyNetCashFlow({ receipts: [], outflows: [] })).toEqual({ months: [], totals: { receipts: 0, outflows: 0, net: 0 }, lowestCumulative: null });
    expect(() => monthlyNetCashFlow({ receipts: [{ amount: Number.NaN, at: at("2026-01-01") }], outflows: [] })).toThrow(RangeError);
  });
});

describe("Q-102: the date behind a cash-flow source", () => {
  const now = new Date("2026-12-12T12:00:00.000Z");
  it("full data: the newest date, its age, not stale", () => {
    expect(cashFlowSourceDate([new Date("2026-12-01T00:00:00.000Z"), new Date("2026-12-10T00:00:00.000Z")], now)).toEqual({ asOf: "2026-12-10T00:00:00.000Z", ageDays: 2, stale: false });
  });
  it("no data: null, never today", () => {
    expect(cashFlowSourceDate([], now)).toBeNull();
  });
  it("stale: past 30 days, with its age", () => {
    expect(cashFlowSourceDate([new Date("2026-11-01T00:00:00.000Z")], now)).toEqual({ asOf: "2026-11-01T00:00:00.000Z", ageDays: 41, stale: true });
    expect(cashFlowSourceDate([new Date("2026-11-12T12:00:00.000Z")], now)).toMatchObject({ ageDays: 30, stale: false });
  });
});

describe("Q-102: unapproved money left out of the executive figures", () => {
  it("counts the draft cost entries and draft commitments, and only those", () => {
    expect(unapprovedExcluded({ costs: [{ amount: 75, status: "draft" }, { amount: 0.1, status: "draft" }, { amount: 200, status: "posted" }, { amount: 50, status: "void" }], commitments: [{ amount: 300, status: "draft" }, { amount: 90, status: "cancelled" }, { amount: 40, status: "committed" }] }))
      .toEqual({ costCount: 2, costAmount: 75.1, commitmentCount: 1, commitmentAmount: 300 });
  });
  it("no drafts: zero counts", () => {
    expect(unapprovedExcluded({ costs: [{ amount: 1, status: "posted" }], commitments: [] })).toEqual({ costCount: 0, costAmount: 0, commitmentCount: 0, commitmentAmount: 0 });
  });
});
