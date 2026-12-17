// Q-102 (batch 4): what waits on management, for the executive's own scope (dashboards.executiveExceptions). The figures are computed by
// server/domain/executiveExceptions.ts; this file decides which projects the caller sees and reads their rows.
//
// Scope: executive.read, per assignment (resolveScopedAccess, never the pooled snapshot) — a company-wide assignment covers every project, a project one
// that project only. Every read is filtered by the company and by those projects (and RLS on every table).
// Three sources, each read on its own: the schedule comparison, the open decisions, and the control records (health, risks, issues, actions, changes);
// the top risks (batch 8, domain/executiveTopRisks.ts) are computed from the control records' risk rows.
// One that fails is named in `failed` and the other two are still returned — the section says which part could not be read, the page stays up.
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { actions, changeRequests, decisions, issues, projectHealthSnapshots, projects, risks } from "../drizzle/schema";
import { getDb, getTenantAccessSnapshot, projectMoneyVisible } from "./db";
import { assertTenantAccess } from "./domain/authorization";
import { buildExecutiveItems, executiveDelayOf, type ExecutiveDelay } from "./domain/executiveExceptions";
import { buildPmoTodayExceptions, type TodayException } from "./domain/pmoTodayExceptions";
import { topRisksOf, type TopRisks } from "./domain/executiveTopRisks";
import { pmoScheduleRowsFor } from "./pmoSchedule";
import { resolveScopedAccess } from "./scopeAccess";
import { logError } from "./_core/logger";

export const EXECUTIVE_EXCEPTION_SOURCES = ["schedule", "decisions", "controls"] as const;
export type ExecutiveExceptionSource = (typeof EXECUTIVE_EXCEPTION_SOURCES)[number];

/** Runs one source; a failure is logged by name (never its data) and returned as null so the others still answer. */
export async function readSource<T>(name: ExecutiveExceptionSource, tenantId: string, failed: ExecutiveExceptionSource[], run: () => Promise<T>): Promise<T | null> {
  try { return await run(); } catch (error) {
    failed.push(name);
    logError("executive.exceptions.source_failed", error, { tenantId, source: name });
    return null;
  }
}

export async function getExecutiveExceptions(input: { userId: number; tenantId: string; now?: Date; failSource?: ExecutiveExceptionSource }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  if (!snapshot) throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TENANT_ACCESS_DENIED" });
  assertTenantAccess(snapshot, { tenantId: input.tenantId, product: "EXECUTIVE", permission: "executive.read" });
  const covered = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: "EXECUTIVE", permissions: ["executive.read"] });
  const now = input.now ?? new Date();
  const t = input.tenantId;
  const projectRows = (await db.select({ id: projects.id, code: projects.code, name: projects.name }).from(projects)
    .where(and(eq(projects.tenantId, t), isNull(projects.removedAt)))).filter(project => covered.projectIds.has(project.id));
  const ids = projectRows.map(project => project.id);
  const failed: ExecutiveExceptionSource[] = [];
  // test hook only: makes one named source fail so the partial answer can be exercised against the real database (never set by the router)
  const guard = (name: ExecutiveExceptionSource) => { if (input.failSource === name) throw new Error("source failure requested by test"); };
  if (!ids.length) return { asOf: now, projectCount: 0, delays: [] as ExecutiveDelay[], items: [], topRisks: { recorded: 0, open: 0, items: [] } as TopRisks | null, failed };

  const [delays, decisionRows, control] = await Promise.all([
    readSource("schedule", t, failed, async () => { guard("schedule"); return (await pmoScheduleRowsFor(db, t, ids, now)).map(executiveDelayOf); }),
    readSource("decisions", t, failed, async () => {
      guard("decisions");
      const rows = await db.select({ id: decisions.id, projectId: decisions.projectId, problem: decisions.problem, status: decisions.status, scheduleImpactDays: decisions.scheduleImpactDays, costImpact: decisions.costImpact, createdAt: decisions.createdAt })
        .from(decisions).where(and(eq(decisions.tenantId, t), inArray(decisions.projectId, ids), inArray(decisions.status, ["draft", "submitted"])));
      return rows.map(row => ({ ...row, costImpact: row.costImpact === null ? null : Number(row.costImpact) }));
    }),
    readSource("controls", t, failed, async () => {
      guard("controls");
      const [healthRows, riskRows, issueRows, actionRows, changeRows] = await Promise.all([
        db.select({ projectId: projectHealthSnapshots.projectId, status: projectHealthSnapshots.status, periodAt: projectHealthSnapshots.periodAt }).from(projectHealthSnapshots)
          .where(and(eq(projectHealthSnapshots.tenantId, t), inArray(projectHealthSnapshots.projectId, ids))).orderBy(desc(projectHealthSnapshots.periodAt)),
        db.select({ id: risks.id, projectId: risks.projectId, code: risks.code, title: risks.title, probability: risks.probability, severity: risks.severity, status: risks.status,
          residualProbability: risks.residualProbability, residualSeverity: risks.residualSeverity, ownerMembershipId: risks.ownerMembershipId, dueAt: risks.dueAt, nextReviewAt: risks.nextReviewAt, updatedAt: risks.updatedAt }).from(risks)
          .where(and(eq(risks.tenantId, t), inArray(risks.projectId, ids))),
        db.select({ id: issues.id, projectId: issues.projectId, code: issues.code, title: issues.title, priority: issues.priority, status: issues.status }).from(issues)
          .where(and(eq(issues.tenantId, t), inArray(issues.projectId, ids))),
        db.select({ id: actions.id, projectId: actions.projectId, title: actions.title, priority: actions.priority, status: actions.status, dueAt: actions.dueAt }).from(actions)
          .where(and(eq(actions.tenantId, t), inArray(actions.projectId, ids))),
        db.select({ id: changeRequests.id, projectId: changeRequests.projectId, changeNumber: changeRequests.changeNumber, title: changeRequests.title, impactScheduleDays: changeRequests.impactScheduleDays, impactCost: changeRequests.impactCost, currency: changeRequests.currency, status: changeRequests.status })
          .from(changeRequests).where(and(eq(changeRequests.tenantId, t), inArray(changeRequests.projectId, ids))),
      ]);
      const latestHealth = new Map<string, (typeof healthRows)[number]>(); healthRows.forEach(row => { if (!latestHealth.has(row.projectId)) latestHealth.set(row.projectId, row); });
      const changes = changeRows.map(change => ({ ...change, impactCost: Number(change.impactCost), costVisible: projectMoneyVisible(snapshot, change.projectId) }));
      // the schedule category is left to the schedule comparison above (the project's stored forecast alone is not a source): no planned finish passed
      const exceptions: TodayException[] = buildPmoTodayExceptions({
        projects: projectRows.map(project => ({ ...project, plannedFinishAt: null, forecastFinishAt: null, health: latestHealth.get(project.id) ? { status: latestHealth.get(project.id)!.status } : null })),
        risks: riskRows, issues: issueRows, actions: actionRows, changes, materialShortages: [], today: now,
      });
      // Q-102 (batch 8): the top risks come from the same read — a failed «controls» source leaves them null (named in `failed`), never an empty list
      return { exceptions, changes, topRisks: topRisksOf(riskRows, projectRows, now) };
    }),
  ]);
  const items = buildExecutiveItems({
    projects: projectRows, delays, decisions: decisionRows, controls: control?.exceptions ?? null, changes: control?.changes ?? [],
    moneyVisible: projectId => projectMoneyVisible(snapshot, projectId),
  });
  return { asOf: now, projectCount: ids.length, delays: delays ?? null, items, topRisks: (control?.topRisks ?? null) as TopRisks | null, failed };
}
