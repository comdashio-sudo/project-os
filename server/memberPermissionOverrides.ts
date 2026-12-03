// Q-80 (2): a manager widens or narrows ONE member's permissions on ONE project, on top of the member's role (owner's order 02-12). The overrides are rows of
// membership_permission_overrides; getTenantAccessSnapshot folds them into the member's grants (grant) and denials (revoke), so every server check and the side
// menu follow them — a page taken away is refused by the server, not only hidden.
// Who may: the company manager (tenant.manage, company scope) or whoever holds project.team.invite on THAT project. Never on oneself. Never wider than the manager:
// every code granted must be held by the manager on that project, must be a project code of the operational catalogue, and never one a project inviter may not give
// (project.create, project.team.invite, staff or pay data). Each change writes one audit row in the same transaction.
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { auditLogs, membershipPermissionOverrides, membershipRoles, memberships, permissions, rolePermissions, roles } from "../drizzle/schema";
import { assertProjectWithinTenant, assertTenantManager, getDb, getTenantAccessSnapshot } from "./db";
import { holdsPermission } from "./domain/authorization";
import { operationalPermissionCatalog, projectInviteRoleRefusal } from "./domain/operationalRoles";
import { findPermissionConflict } from "./domain/operationalPermissions";

type Target = { tenantId: string; projectId: string; membershipId: string };
const fail = (code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST", message: string): never => { throw new TRPCError({ code, message }); };
const CATALOGUE = new Set<string>(operationalPermissionCatalog.map(entry => entry.code));

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  return db;
}

/** The actor may manage members' permissions on this project. Returns the actor's snapshot (the ceiling of what they may grant). */
async function authorizeManager(actorUserId: number, input: Target) {
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  const snapshot = await getTenantAccessSnapshot({ userId: actorUserId, tenantId: input.tenantId });
  if (!snapshot || snapshot.membershipStatus !== "active") fail("FORBIDDEN", "PROJECT_OS_TENANT_ACCESS_DENIED");
  let companyManager = true;
  try { await assertTenantManager(actorUserId, input.tenantId); } catch { companyManager = false; }
  if (!companyManager && !holdsPermission(snapshot!, "project.team.invite", { type: "project", id: input.projectId })) fail("FORBIDDEN", "PROJECT_OS_PERMISSION_DENIED");
  return { snapshot: snapshot!, companyManager };
}

/** The member is of this company and placed on this project (a project assignment there, or a company-wide one). Never the actor. */
async function loadMember(actorUserId: number, input: Target) {
  const db = await database();
  const [member] = await db.select({ id: memberships.id, userId: memberships.userId }).from(memberships).where(and(eq(memberships.id, input.membershipId), eq(memberships.tenantId, input.tenantId))).limit(1);
  if (!member) fail("NOT_FOUND", "PROJECT_OS_MEMBER_NOT_FOUND");
  if (member!.userId === actorUserId) fail("FORBIDDEN", "PROJECT_OS_SELF_PRIVILEGE_CHANGE_FORBIDDEN");
  const placed = await db.select({ id: membershipRoles.id }).from(membershipRoles)
    .where(and(eq(membershipRoles.membershipId, member!.id), or(and(eq(membershipRoles.scopeType, "project"), eq(membershipRoles.scopeId, input.projectId)), and(eq(membershipRoles.scopeType, "company"), isNull(membershipRoles.scopeId))))).limit(1);
  if (!placed.length) fail("NOT_FOUND", "PROJECT_OS_MEMBER_NOT_ON_PROJECT");
  return member!;
}

/** The codes the member's roles carry on this project (a project assignment there, or a company-wide one). */
async function roleCodesOnProject(membershipId: string, projectId: string) {
  const db = await database();
  const rows = await db.select({ code: permissions.code }).from(membershipRoles)
    .innerJoin(roles, eq(membershipRoles.roleId, roles.id)).innerJoin(rolePermissions, eq(roles.id, rolePermissions.roleId)).innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(and(eq(membershipRoles.membershipId, membershipId), or(and(eq(membershipRoles.scopeType, "project"), eq(membershipRoles.scopeId, projectId)), eq(membershipRoles.scopeType, "company"))));
  return Array.from(new Set(rows.map(row => row.code))).sort();
}

async function overridesOf(input: Target) {
  const db = await database();
  return db.select({ code: membershipPermissionOverrides.permissionCode, effect: membershipPermissionOverrides.effect }).from(membershipPermissionOverrides)
    .where(and(eq(membershipPermissionOverrides.tenantId, input.tenantId), eq(membershipPermissionOverrides.membershipId, input.membershipId), eq(membershipPermissionOverrides.projectId, input.projectId)));
}

/** Q-80 (3): the member's permission changes on this project, newest first (the audit rows the save and the reset write). */
async function historyOf(input: Target) {
  const db = await database();
  const rows = await db.select({ action: auditLogs.action, actorUserId: auditLogs.actorUserId, metadata: auditLogs.metadata, createdAt: auditLogs.createdAt }).from(auditLogs)
    .where(and(eq(auditLogs.tenantId, input.tenantId), eq(auditLogs.entityType, "membership"), eq(auditLogs.entityId, input.membershipId), inArray(auditLogs.action, ["tenant.member_permissions_changed", "tenant.member_permissions_reset"])))
    .orderBy(desc(auditLogs.createdAt)).limit(50);
  return rows.flatMap(row => {
    let meta: { projectId?: string; granted?: string[]; revoked?: string[]; removed?: string[] } = {};
    try { meta = JSON.parse(row.metadata ?? "{}"); } catch { meta = {}; }
    if (meta.projectId !== input.projectId) return [];
    return [{ kind: row.action === "tenant.member_permissions_reset" ? "reset" as const : "changed" as const, actorUserId: row.actorUserId, at: row.createdAt, granted: meta.granted ?? [], revoked: meta.revoked ?? [] }];
  });
}

export async function getMemberProjectPermissions(input: Target & { actorUserId: number }) {
  const { snapshot } = await authorizeManager(input.actorUserId, input);
  await loadMember(input.actorUserId, input);
  const roleCodes = await roleCodesOnProject(input.membershipId, input.projectId);
  const rows = await overridesOf(input);
  const granted = rows.filter(row => row.effect === "grant").map(row => row.code).sort();
  const revoked = rows.filter(row => row.effect === "revoke").map(row => row.code).sort();
  const effective = Array.from(new Set([...roleCodes, ...granted])).filter(code => !revoked.includes(code)).sort();
  // Q-80 (3): what this actor may add (the same rule the save applies), so the screen never offers a widening the server would refuse
  const grantable = Array.from(CATALOGUE).filter(code => !projectInviteRoleRefusal({ productCode: "PROJECT" }, [code]) && holdsPermission(snapshot, code, { type: "project", id: input.projectId })).sort();
  return { roleCodes, granted, revoked, effective, grantable, history: await historyOf(input) };
}

export async function saveMemberProjectPermissions(input: Target & { actorUserId: number; grants: readonly string[]; revokes: readonly string[] }) {
  const { snapshot } = await authorizeManager(input.actorUserId, input);
  await loadMember(input.actorUserId, input);
  const grants = Array.from(new Set(input.grants)).sort();
  const revokes = Array.from(new Set(input.revokes)).sort();
  if (grants.some(code => revokes.includes(code))) fail("BAD_REQUEST", "PROJECT_OS_PERMISSION_OVERRIDE_CONFLICT");
  for (const code of [...grants, ...revokes]) if (!CATALOGUE.has(code)) fail("BAD_REQUEST", "PROJECT_OS_PERMISSION_OVERRIDE_NOT_ALLOWED");
  // never wider than a project inviter may give, and never wider than the actor holds on this project
  const refused = projectInviteRoleRefusal({ productCode: "PROJECT" }, grants);
  if (refused) fail("FORBIDDEN", "PROJECT_OS_PERMISSION_OVERRIDE_NOT_ALLOWED");
  for (const code of grants) if (!holdsPermission(snapshot, code, { type: "project", id: input.projectId })) fail("FORBIDDEN", "PROJECT_OS_PERMISSION_OVERRIDE_EXCEEDS_GRANTOR");
  const roleCodes = await roleCodesOnProject(input.membershipId, input.projectId);
  const effective = Array.from(new Set([...roleCodes, ...grants])).filter(code => !revokes.includes(code));
  if (findPermissionConflict(effective)) fail("FORBIDDEN", "PROJECT_OS_SEPARATION_OF_DUTIES_CONFLICT");
  const before = await overridesOf(input);
  const db = await database();
  await db.transaction(async tx => {
    await tx.delete(membershipPermissionOverrides).where(and(eq(membershipPermissionOverrides.tenantId, input.tenantId), eq(membershipPermissionOverrides.membershipId, input.membershipId), eq(membershipPermissionOverrides.projectId, input.projectId)));
    const rows = [...grants.map(code => ({ code, effect: "grant" })), ...revokes.map(code => ({ code, effect: "revoke" }))];
    if (rows.length) await tx.insert(membershipPermissionOverrides).values(rows.map(row => ({ id: crypto.randomUUID(), tenantId: input.tenantId, membershipId: input.membershipId, projectId: input.projectId, permissionCode: row.code, effect: row.effect, createdByUserId: input.actorUserId })));
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.actorUserId, action: "tenant.member_permissions_changed", entityType: "membership", entityId: input.membershipId,
      metadata: JSON.stringify({ membershipId: input.membershipId, projectId: input.projectId, granted: grants, revoked: revokes, before: before.map(row => `${row.effect}:${row.code}`).sort() }) });
  });
  return getMemberProjectPermissions(input);
}

export async function resetMemberProjectPermissions(input: Target & { actorUserId: number }) {
  await authorizeManager(input.actorUserId, input);
  await loadMember(input.actorUserId, input);
  const before = await overridesOf(input);
  const db = await database();
  await db.transaction(async tx => {
    await tx.delete(membershipPermissionOverrides).where(and(eq(membershipPermissionOverrides.tenantId, input.tenantId), eq(membershipPermissionOverrides.membershipId, input.membershipId), eq(membershipPermissionOverrides.projectId, input.projectId)));
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.actorUserId, action: "tenant.member_permissions_reset", entityType: "membership", entityId: input.membershipId,
      metadata: JSON.stringify({ membershipId: input.membershipId, projectId: input.projectId, removed: before.map(row => `${row.effect}:${row.code}`).sort() }) });
  });
  return getMemberProjectPermissions(input);
}
