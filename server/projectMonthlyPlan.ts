import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import { auditLogs, pmcPlanMonths, projects } from "../drizzle/schema";
import { parseProjectMonthlyPlan } from "../shared/projectMonthlyPlan";
import { pmcGate, type Scope } from "./wo22Shared";

export async function saveProjectMonthlyPlan(input: Scope & { text: string }) {
  const db = await pmcGate(input, "project.pmc.manage");
  const points = parseProjectMonthlyPlan(input.text);
  if (!points) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_IMPORT_VALIDATION_FAILED" });
  const { tenantId, projectId, userId } = input;
  const scope = and(eq(pmcPlanMonths.tenantId, tenantId), eq(pmcPlanMonths.projectId, projectId));

  return db.transaction(async tx => {
    await tx.select({ id: projects.id }).from(projects).where(and(eq(projects.tenantId, tenantId), eq(projects.id, projectId))).for("update");
    const existing = await tx.select({ month: pmcPlanMonths.month }).from(pmcPlanMonths).where(scope);
    const months = new Set(points.map(point => point.month.slice(0, 7)));
    if (existing.some(point => !months.has(point.month.slice(0, 7)))) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_IMPORT_VALIDATION_FAILED" });
    }

    // Preserve the date key used by an existing month so month-end imports do not create a duplicate.
    const existingDates = new Map(existing.map(point => [point.month.slice(0, 7), point.month]));
    if (existingDates.size !== existing.length) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_IMPORT_VALIDATION_FAILED" });
    await tx.insert(pmcPlanMonths).values(points.map(point => ({
      ...point, month: existingDates.get(point.month.slice(0, 7)) ?? point.month, id: randomUUID(), tenantId, projectId,
    }))).onConflictDoUpdate({
      target: [pmcPlanMonths.projectId, pmcPlanMonths.month],
      set: { plannedPercent: sql`excluded.planned_percent`, cumulativePercent: sql`excluded.cumulative_percent` },
    });
    await tx.insert(auditLogs).values({
      id: randomUUID(), tenantId, actorUserId: userId, action: "pmc.project_monthly_plan_saved",
      entityType: "project", entityId: projectId, metadata: JSON.stringify({ projectId, months: points.length }),
    });
    return { months: points.length };
  });
}
