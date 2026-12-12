// Q-102 (batch 8): the executive's top risks — the open risks of the projects in the executive's own scope, ranked by exposure, read by
// server/executiveExceptions.ts (the «controls» source, so a failed read is named there and the rest of the dashboard stays up).
//
// Exposure = probability × severity, each 1–5 as the register stores them (createRisk), so 1–25. Never a number without its parts: each risk carries
// its probability, severity and, when both are recorded, its residual exposure. A residual exposure higher than the inherent one is a contradiction
// in the register: it is flagged and both are shown — neither is chosen, and the ranking stays on the inherent exposure.
// A risk last changed more than STALE_RISK_DAYS ago is marked stale with its age; a passed due date or review date is flagged.
// Ranking: exposure (highest first), then the nearest due date (none last), then the nearest review date, then the project and risk codes.
export const STALE_RISK_DAYS = 30;
export const TOP_RISK_LIMIT = 5;
const DAY = 86_400_000;

export type RiskRow = {
  id: string; projectId: string; code: string; title: string; status: string;
  probability: number; severity: number; residualProbability: number | null; residualSeverity: number | null;
  ownerMembershipId: string | null; dueAt: Date | null; nextReviewAt: string | null; updatedAt: Date;
};
export type TopRisk = {
  id: string; projectId: string; projectCode: string; projectName: string; code: string; title: string; status: string;
  probability: number; severity: number; exposure: number;
  /** residual probability × residual severity, only when both are recorded */
  residualExposure: number | null;
  /** the residual exposure exceeds the inherent one: a contradiction shown as such, neither value chosen */
  residualConflict: boolean;
  hasOwner: boolean;
  dueAt: Date | null; overdue: boolean;
  nextReviewAt: string | null; reviewOverdue: boolean;
  updatedAt: Date; ageDays: number; stale: boolean;
};
export type TopRisks = {
  /** risks recorded for the projects in scope, closed ones included — 0 means the register is empty, not «no risk» */
  recorded: number;
  open: number;
  items: TopRisk[];
};

const ymd = (date: Date) => date.toISOString().slice(0, 10);
const far = Number.POSITIVE_INFINITY;

export function topRisksOf(rows: RiskRow[], projects: Array<{ id: string; code: string; name: string }>, now: Date, limit = TOP_RISK_LIMIT): TopRisks {
  const byId = new Map(projects.map(project => [project.id, project]));
  const inScope = rows.filter(row => byId.has(row.projectId));
  const open = inScope.filter(row => row.status !== "closed");
  const today = ymd(now);
  const items = open.map((row): TopRisk => {
    const project = byId.get(row.projectId)!;
    const exposure = row.probability * row.severity;
    const residualExposure = row.residualProbability !== null && row.residualSeverity !== null ? row.residualProbability * row.residualSeverity : null;
    const ageDays = Math.max(0, Math.floor((now.getTime() - row.updatedAt.getTime()) / DAY));
    return {
      id: row.id, projectId: row.projectId, projectCode: project.code, projectName: project.name, code: row.code, title: row.title, status: row.status,
      probability: row.probability, severity: row.severity, exposure, residualExposure, residualConflict: residualExposure !== null && residualExposure > exposure,
      hasOwner: row.ownerMembershipId !== null,
      dueAt: row.dueAt, overdue: row.dueAt !== null && row.dueAt.getTime() < now.getTime(),
      nextReviewAt: row.nextReviewAt, reviewOverdue: row.nextReviewAt !== null && row.nextReviewAt < today,
      updatedAt: row.updatedAt, ageDays, stale: ageDays > STALE_RISK_DAYS,
    };
  });
  items.sort((a, b) => b.exposure - a.exposure
    || (a.dueAt?.getTime() ?? far) - (b.dueAt?.getTime() ?? far)
    || (a.nextReviewAt ?? "9999-12-31").localeCompare(b.nextReviewAt ?? "9999-12-31")
    || a.projectCode.localeCompare(b.projectCode) || a.code.localeCompare(b.code));
  return { recorded: inScope.length, open: open.length, items: items.slice(0, limit) };
}
