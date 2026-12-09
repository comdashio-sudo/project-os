// Owner's order 05-12 22:57 (item 3): the platform owner removes a project from the company's project list, and restores it. NOTHING is deleted: the project's
// row and everything under it stay as they are; `removed_at` takes it out of every project list (server/scopeAccess.ts reads only listed projects) until a restore
// clears it. Only the platform owner (users.role = admin) may do either, checked here on the server whatever the screen shows; each is one audit row written in
// the same transaction. The preview names the project (name, code, id, company) and what it holds, so the owner sees what disappears from the lists.
import { TRPCError } from "@trpc/server";
import { and, count, eq, isNotNull, isNull } from "drizzle-orm";
import { auditLogs, companies, users, dataImports, membershipRoles, pmcUnitActivityProgress, pmcUnits, projects, siteDailyReports } from "../drizzle/schema";
import { assertProjectWithinTenant, getDb } from "./db";

async function database() { const db = await getDb(); if (!db) throw new Error("Database connection is not available"); return db; }
/** The platform owner, read from the users table (never from what the request says about itself). */
async function assertPlatformOwner(db: Awaited<ReturnType<typeof database>>, userId: number) {
  const [user] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
  if (user?.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_PLATFORM_OWNER_ONLY" });
}

async function projectOf(db: Awaited<ReturnType<typeof database>>, tenantId: string, projectId: string) {
  const [row] = await db.select({ id: projects.id, tenantId: projects.tenantId, code: projects.code, name: projects.name, status: projects.status, removedAt: projects.removedAt, removedByUserId: projects.removedByUserId, removalReason: projects.removalReason, companyName: companies.legalName })
    .from(projects).innerJoin(companies, eq(companies.id, projects.tenantId)).where(and(eq(projects.id, projectId), eq(projects.tenantId, tenantId))).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" });
  return row;
}

/** What the project is and what it holds: shown before removing (and before restoring). Reads only. */
export async function previewProjectRemoval(input: { userId: number; tenantId: string; projectId: string }) {
  const db = await database();
  await assertPlatformOwner(db, input.userId);
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId, allowRemoved: true });
  const project = await projectOf(db, input.tenantId, input.projectId);
  const scope = (table: { tenantId: never; projectId: never }) => and(eq(table.tenantId, input.tenantId), eq(table.projectId, input.projectId));
  const counted = async (table: any) => Number((await db.select({ n: count() }).from(table).where(scope(table)))[0]?.n ?? 0);
  const [units, cells, imports, dailyReports] = await Promise.all([counted(pmcUnits), counted(pmcUnitActivityProgress), counted(dataImports), counted(siteDailyReports)]);
  const members = Number((await db.select({ n: count() }).from(membershipRoles).where(and(eq(membershipRoles.scopeType, "project"), eq(membershipRoles.scopeId, input.projectId))))[0]?.n ?? 0);
  return { project, holds: { units, cells, imports, dailyReports, projectMembers: members }, deletesNothing: true as const };
}

export async function removeProject(input: { userId: number; tenantId: string; projectId: string; typedName: string; reason?: string }) {
  const db = await database();
  await assertPlatformOwner(db, input.userId);
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId, allowRemoved: true });
  const project = await projectOf(db, input.tenantId, input.projectId);
  // the name typed by hand: the owner reads which project this is, it is never a click on the wrong row
  if (input.typedName.trim() !== project.name.trim()) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PROJECT_NAME_MISMATCH" });
  if (project.removedAt) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_PROJECT_ALREADY_REMOVED" });
  const at = new Date();
  await db.transaction(async tx => {
    const changed = await tx.update(projects).set({ removedAt: at, removedByUserId: input.userId, removalReason: input.reason?.trim().slice(0, 500) || null, updatedAt: at })
      .where(and(eq(projects.id, input.projectId), eq(projects.tenantId, input.tenantId), isNull(projects.removedAt))).returning({ id: projects.id });
    if (!changed.length) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_PROJECT_ALREADY_REMOVED" });
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "project.removed", entityType: "project", entityId: input.projectId, metadata: JSON.stringify({ code: project.code, name: project.name, reason: input.reason?.trim() || null }) });
  });
  return { projectId: input.projectId, removedAt: at };
}

export async function restoreProject(input: { userId: number; tenantId: string; projectId: string }) {
  const db = await database();
  await assertPlatformOwner(db, input.userId);
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId, allowRemoved: true });
  const project = await projectOf(db, input.tenantId, input.projectId);
  const removedAt = project.removedAt;
  if (!removedAt) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_PROJECT_NOT_REMOVED" });
  await db.transaction(async tx => {
    const changed = await tx.update(projects).set({ removedAt: null, removedByUserId: null, removalReason: null, updatedAt: new Date() })
      .where(and(eq(projects.id, input.projectId), eq(projects.tenantId, input.tenantId), isNotNull(projects.removedAt))).returning({ id: projects.id });
    if (!changed.length) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_PROJECT_NOT_REMOVED" });
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "project.restored", entityType: "project", entityId: input.projectId, metadata: JSON.stringify({ code: project.code, name: project.name, removedAt: removedAt.toISOString() }) });
  });
  return { projectId: input.projectId };
}

/** The company's removed projects, newest first: where a restore starts. */
export async function listRemovedProjects(input: { userId: number; tenantId: string }) {
  const db = await database();
  await assertPlatformOwner(db, input.userId);
  const rows = await db.select({ id: projects.id, code: projects.code, name: projects.name, removedAt: projects.removedAt, removalReason: projects.removalReason })
    .from(projects).where(and(eq(projects.tenantId, input.tenantId), isNotNull(projects.removedAt)));
  return rows.sort((a, b) => (b.removedAt?.getTime() ?? 0) - (a.removedAt?.getTime() ?? 0));
}
