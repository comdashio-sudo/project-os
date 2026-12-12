// Q-103 (owner's order 12-12 00:06): the PMO board's schedule comparison per project (dashboards.pmoSchedule). The figures are computed by
// server/domain/pmoSchedule.ts; this file only decides who sees which projects and reads their rows.
//
// Scope, per assignment (resolveScopedAccess, never the pooled snapshot): a project team member sees the projects their project.read covers, the PMO
// the projects its pmo.read covers, the executive the projects its executive.read covers — a company-wide assignment covers them all. Every read is
// filtered by the company and by the visible projects (and RLS on every table). No amount of money is returned: SPI and CPI are ratios.
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { activities, evmSnapshots, projects, scheduleSnapshotActivities, scheduleSnapshots } from "../drizzle/schema";
import { getDb } from "./db";
import { pmoScheduleOf, sortPmoSchedule, type PmoScheduleInput } from "./domain/pmoSchedule";
import { resolveScopedAccess } from "./scopeAccess";

const GRANTS = [
  { product: "PROJECT", permission: "project.read" },
  { product: "PMO", permission: "pmo.read" },
  { product: "EXECUTIVE", permission: "executive.read" },
] as const;

const num = (value: string | null) => (value === null ? null : Number(value));

/** The projects the PMO board shows this person: the union of what each grant's assignments cover. None of the three grants: refused (FORBIDDEN), never an empty board. */
export async function visiblePmoProjectIds(input: { userId: number; tenantId: string }): Promise<string[]> {
  const visible = new Set<string>(); let answered = false; let refusal: unknown = null;
  for (const grant of GRANTS) {
    try {
      const access = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: grant.product, permissions: [grant.permission] });
      access.projectIds.forEach(id => visible.add(id)); answered = true;
    } catch (error) { refusal ??= error; }
  }
  if (!answered) throw refusal;
  return Array.from(visible);
}

export async function getPmoSchedule(input: { userId: number; tenantId: string; now?: Date }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const ids = await visiblePmoProjectIds(input);
  return { projects: sortPmoSchedule(await pmoScheduleRowsFor(db, input.tenantId, ids, input.now ?? new Date())) };
}

/** The schedule comparison of these projects (already scoped by the caller); also read by the executive's exceptions (server/executiveExceptions.ts). */
export async function pmoScheduleRowsFor(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, t: string, ids: string[], now: Date): Promise<ReturnType<typeof pmoScheduleOf>[]> {
  if (!ids.length) return [];
  const [projectRows, activityRows, snapshotRows, evmRows] = await Promise.all([
    db.select({ id: projects.id, code: projects.code, name: projects.name, forecastFinishAt: projects.forecastFinishAt }).from(projects)
      .where(and(eq(projects.tenantId, t), inArray(projects.id, ids), isNull(projects.removedAt))),
    db.select({ id: activities.id, projectId: activities.projectId, code: activities.code, name: activities.name, status: activities.status, taskType: activities.taskType,
      plannedStartAt: activities.plannedStartAt, plannedFinishAt: activities.plannedFinishAt, actualFinishAt: activities.actualFinishAt, totalFloatHours: activities.totalFloatHours })
      .from(activities).where(and(eq(activities.tenantId, t), inArray(activities.projectId, ids))),
    db.select({ id: scheduleSnapshots.id, projectId: scheduleSnapshots.projectId, dataDate: scheduleSnapshots.dataDate, isBaseline: scheduleSnapshots.isBaseline, createdAt: scheduleSnapshots.createdAt })
      .from(scheduleSnapshots).where(and(eq(scheduleSnapshots.tenantId, t), inArray(scheduleSnapshots.projectId, ids))).orderBy(desc(scheduleSnapshots.createdAt)),
    db.select({ projectId: evmSnapshots.projectId, pv: evmSnapshots.pv, ev: evmSnapshots.ev, ac: evmSnapshots.ac, bac: evmSnapshots.bac, periodAt: evmSnapshots.periodAt })
      .from(evmSnapshots).where(and(eq(evmSnapshots.tenantId, t), inArray(evmSnapshots.projectId, ids))).orderBy(desc(evmSnapshots.periodAt)),
  ]);
  const baselineByProject = new Map<string, (typeof snapshotRows)[number]>(); const latestByProject = new Map<string, (typeof snapshotRows)[number]>();
  for (const row of snapshotRows) {
    if (!latestByProject.has(row.projectId)) latestByProject.set(row.projectId, row);
    if (row.isBaseline && !baselineByProject.has(row.projectId)) baselineByProject.set(row.projectId, row);
  }
  const baselineIds = Array.from(baselineByProject.values()).map(row => row.id);
  const baselineRows = baselineIds.length
    ? await db.select({ snapshotId: scheduleSnapshotActivities.snapshotId, activityId: scheduleSnapshotActivities.activityId, plannedFinishAt: scheduleSnapshotActivities.plannedFinishAt })
      .from(scheduleSnapshotActivities).where(and(eq(scheduleSnapshotActivities.tenantId, t), inArray(scheduleSnapshotActivities.projectId, ids), inArray(scheduleSnapshotActivities.snapshotId, baselineIds)))
    : [];
  const latestEvm = new Map<string, (typeof evmRows)[number]>(); evmRows.forEach(row => { if (!latestEvm.has(row.projectId)) latestEvm.set(row.projectId, row); });
  const rows = projectRows.map(project => {
    const baseline = baselineByProject.get(project.id);
    const evm = latestEvm.get(project.id);
    const scheduleInput: PmoScheduleInput = {
      project,
      baseline: baseline ? { dataDate: baseline.dataDate, activities: baselineRows.filter(row => row.snapshotId === baseline.id) } : null,
      latestSnapshot: latestByProject.has(project.id) ? { dataDate: latestByProject.get(project.id)!.dataDate } : null,
      activities: activityRows.filter(row => row.projectId === project.id).map(row => ({ ...row, totalFloatHours: num(row.totalFloatHours) })),
      evm: evm ? { pv: Number(evm.pv), ev: Number(evm.ev), ac: Number(evm.ac), bac: Number(evm.bac), periodAt: evm.periodAt } : null,
      now,
    };
    return pmoScheduleOf(scheduleInput);
  });
  return rows;
}
