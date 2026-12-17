// Q-102 follow-up (proposal, NOT wired into any screen or report until the cost officer approves it — docs/DECISIONS_2026-12-13.md §2).
//
// One calculation for the money figures, each its own number: approved actual cost, approved commitments (committed, not yet spent) and the
// drafts apart. A draft is never added to either approved number; a commitment past draft is never dropped from the commitments number.
export type MoneyRow = { amount: number; status: string };
const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const sum = (rows: readonly MoneyRow[]) => round2(rows.reduce((total, row) => total + row.amount, 0));

export function unifiedFinancialFigures(input: { costs: readonly MoneyRow[]; commitments: readonly MoneyRow[] }) {
  for (const row of [...input.costs, ...input.commitments]) if (!Number.isFinite(row.amount)) throw new RangeError("A money row is not a finite number.");
  const approvedCosts = input.costs.filter(row => row.status !== "draft");
  const approvedCommitments = input.commitments.filter(row => row.status !== "draft");
  const draftCosts = input.costs.filter(row => row.status === "draft");
  const draftCommitments = input.commitments.filter(row => row.status === "draft");
  return {
    approvedActual: sum(approvedCosts),
    approvedCommitments: sum(approvedCommitments),
    drafts: { costCount: draftCosts.length, costAmount: sum(draftCosts), commitmentCount: draftCommitments.length, commitmentAmount: sum(draftCommitments) },
  };
}
