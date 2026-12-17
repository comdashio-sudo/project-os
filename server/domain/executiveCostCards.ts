// Q-102: the three money cards at the top of the executive dashboard, each with its source, its formula and its date — or «not available» and why.
// Before this, the cards summed projects.current_budget / actual_cost / forecast_cost: columns no screen or service in the platform writes (they stay 0
// unless set by hand), so a real company always saw 0 — a financial number with no known source. Now:
//  - budget  = Σ budget_lines.current_amount            (the same figure as «planned budget» in the cash-flow section)
//  - actual  = Σ cost_entries.amount where status ≠ void (the same figure as «actual cost» in the cash-flow section)
//  - forecast: the platform has no company-wide forecast-cost method; per-project forecast profit is in the profitability section → not available.
// A stored project figure that differs from the computed one is a CONFLICT: both are shown and neither is chosen. A stored figure of 0 is the column's
// default (never written), not a value, so it does not conflict. A date older than STALE_AFTER_DAYS marks the card stale with its age.

export const STALE_AFTER_DAYS = 30;

export type CostCardKey = "budget" | "actual" | "forecast";
export type CostCardReason = "NO_BUDGET_LINES" | "NO_COST_ENTRIES" | "NO_FORECAST_METHOD" | "NO_PROJECTS";
export type CostCard = {
  key: CostCardKey;
  state: "ok" | "unavailable" | "conflict";
  value: number | null;
  source: "budget_lines" | "cost_entries" | null;
  reason: CostCardReason | null;
  conflict: { stored: number; computed: number } | null;
  asOf: string | null;
  ageDays: number | null;
  stale: boolean;
};

export type CostCardsInput = {
  projectCount: number;
  stored: { budget: number; actual: number; forecast: number };
  /** null when there is no budget line / no non-void cost entry in the covered projects */
  computed: { budget: number | null; actual: number | null };
  lastBudgetAt: Date | null;
  lastCostAt: Date | null;
  now: Date;
};

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100);
const DAY = 86_400_000;

function card(key: CostCardKey, source: "budget_lines" | "cost_entries", stored: number, computed: number | null, at: Date | null, now: Date, missing: CostCardReason, noProjects: boolean): CostCard {
  const dated = at && computed !== null ? { asOf: at.toISOString(), ageDays: Math.max(0, Math.floor((now.getTime() - at.getTime()) / DAY)) } : { asOf: null, ageDays: null };
  const stale = dated.ageDays !== null && dated.ageDays > STALE_AFTER_DAYS;
  if (noProjects) return { key, state: "unavailable", value: null, source: null, reason: "NO_PROJECTS", conflict: null, asOf: null, ageDays: null, stale: false };
  if (computed === null) return { key, state: "unavailable", value: null, source: null, reason: missing, conflict: null, asOf: null, ageDays: null, stale: false };
  if (cents(stored) !== 0 && cents(stored) !== cents(computed)) return { key, state: "conflict", value: null, source, reason: null, conflict: { stored, computed }, ...dated, stale };
  return { key, state: "ok", value: computed, source, reason: null, conflict: null, ...dated, stale };
}

export function executiveCostCards(input: CostCardsInput): CostCard[] {
  const noProjects = input.projectCount === 0;
  return [
    card("budget", "budget_lines", input.stored.budget, input.computed.budget, input.lastBudgetAt, input.now, "NO_BUDGET_LINES", noProjects),
    card("actual", "cost_entries", input.stored.actual, input.computed.actual, input.lastCostAt, input.now, "NO_COST_ENTRIES", noProjects),
    { key: "forecast", state: "unavailable", value: null, source: null, reason: noProjects ? "NO_PROJECTS" : "NO_FORECAST_METHOD", conflict: null, asOf: null, ageDays: null, stale: false },
  ];
}
