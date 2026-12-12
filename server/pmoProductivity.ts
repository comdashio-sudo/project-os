// Q-103 (batch 3b): the PMO board's productivity per project for a period (dashboards.pmoProductivity), from the #762 report.
//
// Which projects: those the board shows this person (visiblePmoProjectIds: project.read / pmo.read / executive.read, per assignment). Each project's
// figures are then read through its own gate, getActivityProductivityReport → pmcGate(project.pmc.read): the PMC licence, the permission at that
// project's scope, the project inside the company. A project the person may see on the board but whose PMC data they may not read says so
// («no_pmc_access») and shows no figure; a project whose read fails says «source_failed» — the rest of the board still answers.
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { projects } from "../drizzle/schema";
import { getActivityProductivityReport } from "./activityProductivity";
import { getDb } from "./db";
import { logError } from "./_core/logger";
import { pmoProductivityOf, type PmoProductivitySummary } from "./domain/pmoProductivity";
import { visiblePmoProjectIds } from "./pmoSchedule";

export type PmoProductivityProject = { projectId: string; code: string; name: string; summary: PmoProductivitySummary | null; reason: "no_pmc_access" | "source_failed" | null };

export async function getPmoProductivity(input: { userId: number; tenantId: string; from: string; to: string }) {
  if (input.from > input.to) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PRODUCTIVITY_PERIOD_INVALID" });
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const ids = await visiblePmoProjectIds(input);
  if (!ids.length) return { from: input.from, to: input.to, projects: [] as PmoProductivityProject[] };
  const rows = await db.select({ id: projects.id, code: projects.code, name: projects.name }).from(projects)
    .where(and(eq(projects.tenantId, input.tenantId), inArray(projects.id, ids), isNull(projects.removedAt)));
  const result: PmoProductivityProject[] = [];
  // one project after another: each passes its own gate, and a failure stays with its project
  for (const project of rows.sort((a, b) => a.code.localeCompare(b.code))) {
    try {
      const report = await getActivityProductivityReport({ userId: input.userId, tenantId: input.tenantId, projectId: project.id, from: input.from, to: input.to });
      result.push({ projectId: project.id, code: project.code, name: project.name, summary: pmoProductivityOf(report.rows), reason: null });
    } catch (error) {
      if (error instanceof TRPCError && error.code === "FORBIDDEN") { result.push({ projectId: project.id, code: project.code, name: project.name, summary: null, reason: "no_pmc_access" }); continue; }
      logError("pmo_productivity.project_read_failed", error, { projectId: project.id, projectCode: project.code });
      result.push({ projectId: project.id, code: project.code, name: project.name, summary: null, reason: "source_failed" });
    }
  }
  return { from: input.from, to: input.to, projects: result };
}
