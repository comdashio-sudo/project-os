import { describe, expect, it } from "vitest";
import { executiveCostCards, STALE_AFTER_DAYS } from "./executiveCostCards";

const now = new Date("2026-12-11T12:00:00.000Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const base = { projectCount: 2, stored: { budget: 0, actual: 0, forecast: 0 }, computed: { budget: 1_000, actual: 400 }, lastBudgetAt: daysAgo(3), lastCostAt: daysAgo(1), now };
const byKey = (input: Parameters<typeof executiveCostCards>[0]) => Object.fromEntries(executiveCostCards(input).map(card => [card.key, card]));

describe("Q-102 executive money cards", () => {
  it("full data: the computed figures with their source and date; a stored 0 is the column default, not a conflict", () => {
    const cards = byKey(base);
    expect(cards.budget).toMatchObject({ state: "ok", value: 1_000, source: "budget_lines", asOf: daysAgo(3).toISOString(), ageDays: 3, stale: false });
    expect(cards.actual).toMatchObject({ state: "ok", value: 400, source: "cost_entries", ageDays: 1 });
    expect(cards.forecast).toMatchObject({ state: "unavailable", value: null, reason: "NO_FORECAST_METHOD" });
  });

  it("no data: unavailable with its reason, never 0", () => {
    const cards = byKey({ ...base, computed: { budget: null, actual: null }, lastBudgetAt: null, lastCostAt: null });
    expect(cards.budget).toMatchObject({ state: "unavailable", value: null, reason: "NO_BUDGET_LINES", asOf: null });
    expect(cards.actual).toMatchObject({ state: "unavailable", value: null, reason: "NO_COST_ENTRIES" });
    expect(Object.values(byKey({ ...base, projectCount: 0 })).map(card => card.reason)).toEqual(["NO_PROJECTS", "NO_PROJECTS", "NO_PROJECTS"]);
  });

  it("stale: older than the threshold is marked with its age; at the threshold it is not", () => {
    expect(byKey({ ...base, lastBudgetAt: daysAgo(STALE_AFTER_DAYS + 1) }).budget).toMatchObject({ stale: true, ageDays: STALE_AFTER_DAYS + 1, value: 1_000 });
    expect(byKey({ ...base, lastBudgetAt: daysAgo(STALE_AFTER_DAYS) }).budget.stale).toBe(false);
  });

  it("conflict: a stored figure that differs from the computed one shows both and chooses neither; equal to the cent is not a conflict", () => {
    const cards = byKey({ ...base, stored: { budget: 1_000, actual: 450, forecast: 9 } });
    expect(cards.budget).toMatchObject({ state: "ok", value: 1_000 });
    expect(cards.actual).toMatchObject({ state: "conflict", value: null, conflict: { stored: 450, computed: 400 } });
    expect(byKey({ ...base, stored: { budget: 1_000.004, actual: 0, forecast: 0 } }).budget.state).toBe("ok");
  });
});
