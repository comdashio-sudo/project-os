// I4 04-12 15:45 (4 د): the company dashboards' first-view answer — for each project the caller may read PMC on: its data date, planned to date
// against actual, how far behind, and the villa and the activity that explain it. Each project's figures are pmc.progressBoard's own (the same
// dataset, the same plan rule, the same ranking as the project's «where the project stands» strip): nothing new is measured here.
//
// Scope: the projects an assignment of the caller covers with executive.read, pmo.read or project.pmc.read (resolveScopedAccess — not the pooled
// snapshot), the PMC feature of the licence,
// and every read filtered by the company (loadPmcDatasets reads each table once with tenant_id = … AND project_id IN (…)). A project with no villa
// is not listed (it has nothing to answer); a project with villas but no plan, or no recorded progress, is listed with those answers null — the
// screen says «البيانات غير متاحة», never 0.
import { and, eq, inArray, isNull, max } from "drizzle-orm";
import { pmcUnitActivityHistory, projects } from "../drizzle/schema";
import { delayRanking } from "../shared/delayRanking";
import { assertTenantFeatureAccess, getDb } from "./db";
import { progressBoard } from "./domain/pmcScreens";
import { loadPmcDatasets } from "./pmcScreensService";
import { resolveScopedAccess } from "./scopeAccess";

export type PortfolioDelayProject = {
  projectId: string; code: string; name: string;
  dataDate: Date | null; planned: number | null; actual: number | null; variance: number | null;
  villas: number; lateVillas: number; lateActivities: number;
  worstVilla: { unitNumber: number; blockCode: string; variancePercent: number } | null;
  worstActivity: { code: string; name: string; actual: number; planned: number } | null;
};

/** The per-project answer from one project's board (pure; tested). */
export function portfolioDelayOf(project: { id: string; code: string; name: string }, board: ReturnType<typeof progressBoard>): PortfolioDelayProject {
  const ranking = delayRanking(board, 1);
  const planned = board.kpi.plannedToday;
  const villa = planned === null ? undefined : ranking.villas[0];
  const activity = planned === null ? undefined : ranking.activities[0];
  return {
    projectId: project.id, code: project.code, name: project.name,
    dataDate: board.dataDate, planned, actual: ranking.actualKnown ? board.kpi.actual : null,
    variance: ranking.actualKnown && board.kpi.variance !== null ? board.kpi.variance : null,
    villas: board.counts.villas, lateVillas: planned === null ? 0 : ranking.lateVillaCount, lateActivities: planned === null ? 0 : ranking.lateActivityCount,
    worstVilla: villa ? { unitNumber: villa.unitNumber, blockCode: villa.blockCode, variancePercent: villa.variancePercent! } : null,
    worstActivity: activity ? { code: activity.code, name: activity.name, actual: activity.actual, planned: activity.planned! } : null,
  };
}

/** Most behind first; a project with no variance (no plan or no actual) after every known one, then by code. */
export function sortPortfolioDelay<R extends PortfolioDelayProject>(rows: R[]): R[] {
  return rows.slice().sort((a, b) => (a.variance ?? Number.POSITIVE_INFINITY) - (b.variance ?? Number.POSITIVE_INFINITY) || a.code.localeCompare(b.code, undefined, { numeric: true }));
}

/**
 * Who may read it: whoever opens either dashboard (executive.read, pmo.read — the same people the levels already show each project's PMC progress
 * to) or the progress itself (project.pmc.read), each decided per assignment. `canOpenLog` says per project whether the caller may open its update
 * log (project.pmc.read there): the screen links the villa and the activity only then, never to a page that would refuse them.
 */
const GRANTS = [
  { product: "PROJECT", permission: "project.pmc.read" },
  { product: "PMO", permission: "pmo.read" },
  { product: "EXECUTIVE", permission: "executive.read" },
] as const;

export async function getPortfolioDelay(input: { userId: number; tenantId: string; now?: Date }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const visible = new Set<string>(); let logIds = new Set<string>(); let granted: { product: (typeof GRANTS)[number]["product"]; permission: string; projectId: string } | null = null; let refusal: unknown = null;
  for (const grant of GRANTS) {
    try {
      const access = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: grant.product, permissions: [grant.permission] });
      access.projectIds.forEach(id => visible.add(id));
      if (grant.permission === "project.pmc.read") logIds = access.projectIds;
      if (!granted && access.projectIds.size) granted = { ...grant, projectId: Array.from(access.projectIds)[0] };
    } catch (error) { refusal ??= error; }
  }
  if (!granted) { if (refusal && !visible.size) throw refusal; return { projects: [] as PortfolioDelayProject[] }; }
  // the licence's PMC feature (tenant-wide), through the grant that let the caller in
  await assertTenantFeatureAccess({ userId: input.userId, tenantId: input.tenantId, product: granted.product, permission: granted.permission, featureCode: "PMC", scope: { type: "project", id: granted.projectId } });
  const ids = Array.from(visible);
  const now = input.now ?? new Date();
  // The board reads a project's whole status history only for figures this answer does not show (the S-curve's past months). It reads this month's
  // history (what this month added, the activities completed this month) and the latest change (the data date) — so only those are read: this
  // month's rows by (tenant, project, changed_at), and the newest change per project by the same index. The figures equal the board's (tested).
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [rows, datasets, lastChange] = await Promise.all([
    db.select({ id: projects.id, code: projects.code, name: projects.name }).from(projects).where(and(isNull(projects.removedAt), eq(projects.tenantId, input.tenantId), inArray(projects.id, ids))),
    loadPmcDatasets(db, input.tenantId, ids, now, { historySince: monthStart }),
    db.select({ projectId: pmcUnitActivityHistory.projectId, at: max(pmcUnitActivityHistory.changedAt) }).from(pmcUnitActivityHistory).where(and(eq(pmcUnitActivityHistory.tenantId, input.tenantId), inArray(pmcUnitActivityHistory.projectId, ids))).groupBy(pmcUnitActivityHistory.projectId),
  ]);
  const lastChangeOf = new Map(lastChange.map(row => [row.projectId, row.at ? new Date(row.at) : null]));
  const answers = rows.flatMap(project => {
    const dataset = datasets.get(project.id);
    if (!dataset || dataset.units.length === 0) return [];
    const board = progressBoard(dataset);
    const historyAt = lastChangeOf.get(project.id) ?? null;
    if (historyAt && (!board.dataDate || historyAt > board.dataDate)) board.dataDate = historyAt;
    return [{ ...portfolioDelayOf(project, board), canOpenLog: logIds.has(project.id) }];
  });
  return { projects: sortPortfolioDelay(answers) };
}
