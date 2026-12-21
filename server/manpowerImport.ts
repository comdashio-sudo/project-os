// «استيراد تقرير القوى العاملة» (owner's order 2026-12-20): the site's MANPOWER workbook read into the labour matrix of one daily report.
//
// Who and when: the report's own preparer with the save's permission (project.field.manage and the site section), on a draft or a report sent back (rejected);
// a sent or approved report is refused. The file travels inside the request (at most 3 MB) and is read by server/manpowerSheet.ts.
// Matching: a role by its normalised name (letter case, spaces, punctuation, trailing dots folded) against the project's ACTIVE roles of the SAME category; a company
// by its normalised name without the slot number («1- ») against the project's active companies; the file's first pair (column B) is the project's main contractor
// (project_companies.role = 'main'), whatever it is called. What does not match is listed with its choices: map it to one of the project's entries, add it to the
// project's lists, or skip it (its cells are not imported). Owner 2026-12-21: a row or a company that carries a headcount and matches nothing is ADDED by default,
// under the save's own permission (no blocking choice; the audit row names each addition); one whose name is already used elsewhere still asks. One without a headcount
// is skipped unless the person adds it.
// Preview writes nothing. Confirm replaces the report's labour matrix — only that section — creates what was chosen to be added, and writes one audit row (file name,
// sha256, counts, the mapping used), all in one transaction. The same file imported again into the same report changes nothing and says so.
import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { auditLogs, projectCompanies, projectLabourRoles, siteDailyReportLabour, siteDailyReports } from "../drizzle/schema";
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot } from "./db";
import { assertTenantAccess, holdsPermission } from "./domain/authorization";
import { sectionsOf } from "./siteReports";
import { parseManpowerWorkbook, parsedTotals, type ManpowerProblem } from "./manpowerSheet";
import { cleanRoleName, normalizeCompanyName, roleMatchKey, type ManpowerCategory, type ManpowerShift } from "../shared/manpowerSheet";

type Scope = { userId: number; tenantId: string; projectId: string };
export const MANPOWER_IMPORT_MAX_BYTES = 3 * 1024 * 1024;
export type ManpowerDecision = { action: "map"; id: string } | { action: "add" } | { action: "skip" };
export type ManpowerImportInput = Scope & { reportId: string; fileName: string; fileBase64: string; companyChoices?: Record<string, ManpowerDecision>; roleChoices?: Record<string, ManpowerDecision>; acceptDate?: boolean };
const refuse = (code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT" | "FORBIDDEN", message: string) => new TRPCError({ code, message });
const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, input: Scope) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
const AUDIT_ACTION = "site_report.manpower_imported";

type Match = { id: string; name: string } | null;
type CompanyPlan = { key: string; name: string; isMain: boolean; cells: number; total: number; match: Match; matchedBy: "main" | "name" | "choice" | null; decision: "matched" | "map" | "add" | "skip" | "undecided"; nameDiffers: boolean; problem: string | null; auto?: boolean };
type RolePlan = { choiceKey: string; category: ManpowerCategory; key: string; name: string; cells: number; total: number; match: Match; matchedBy: "name" | "choice" | null; decision: "matched" | "map" | "add" | "skip" | "undecided"; taken: Match; problem: string | null; auto?: boolean };

/** The gate of the import: the save's own (tenant, project, permission, licence), and the reference-lists permission for adding to the lists. */
async function gate(input: Scope) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  if (!snapshot) throw refuse("FORBIDDEN", "PROJECT_OS_TENANT_ACCESS_DENIED");
  assertTenantAccess(snapshot, { tenantId: input.tenantId, product: "PROJECT", permission: "project.field.manage", scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  const access = await sectionsOf(input);
  if (!access.edit.includes("site")) throw refuse("FORBIDDEN", "PROJECT_OS_SITE_REPORT_SECTION_NOT_YOURS");
  // owner 2026-12-21 («أي شيء غير مدرج أضفه فورًا»): the import adds the companies and roles the project's lists lack under the save's own permission, so a site
  // engineer's import works without the reference-lists permission; every addition is named in the import's audit row (and whether the person held that permission)
  return { db, canAddToLists: true, holdsListsPermission: holdsPermission(snapshot, "project.manage", { type: "project", id: input.projectId }) };
}

/** Everything the preview shows and the confirm writes, computed the same way for both. */
async function planImport(input: ManpowerImportInput) {
  const { db, canAddToLists, holdsListsPermission } = await gate(input);
  const [report] = await db.select({ id: siteDailyReports.id, reportDate: siteDailyReports.reportDate, status: siteDailyReports.status }).from(siteDailyReports)
    .where(and(mine(siteDailyReports, input), eq(siteDailyReports.id, input.reportId), eq(siteDailyReports.preparedByUserId, input.userId), sql`${siteDailyReports.contractorId} IS NULL`)).limit(1);
  if (!report) throw refuse("NOT_FOUND", "PROJECT_OS_SITE_REPORT_NOT_FOUND");
  if (report.status !== "draft" && report.status !== "rejected") throw refuse("CONFLICT", "PROJECT_OS_SITE_REPORT_LOCKED");
  const bytes = Buffer.from(input.fileBase64, "base64");
  if (!bytes.length) throw refuse("BAD_REQUEST", "PROJECT_OS_MANPOWER_FILE_INVALID");
  if (bytes.length > MANPOWER_IMPORT_MAX_BYTES) throw refuse("BAD_REQUEST", "PROJECT_OS_MANPOWER_FILE_TOO_LARGE");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const parsed = await parseManpowerWorkbook(bytes);

  const [companies, roles, current, last] = await Promise.all([
    db.select({ id: projectCompanies.id, name: projectCompanies.name, role: projectCompanies.role, active: projectCompanies.active }).from(projectCompanies).where(mine(projectCompanies, input)),
    db.select({ id: projectLabourRoles.id, name: projectLabourRoles.name, category: projectLabourRoles.category, active: projectLabourRoles.active, sortOrder: projectLabourRoles.sortOrder }).from(projectLabourRoles).where(mine(projectLabourRoles, input)),
    db.select({ companyId: siteDailyReportLabour.companyId, labourRoleId: siteDailyReportLabour.labourRoleId, shift: siteDailyReportLabour.shift, headcount: siteDailyReportLabour.headcount }).from(siteDailyReportLabour).where(and(mine(siteDailyReportLabour, input), eq(siteDailyReportLabour.reportId, report.id))),
    db.select({ metadata: auditLogs.metadata }).from(auditLogs).where(and(eq(auditLogs.tenantId, input.tenantId), eq(auditLogs.entityType, "site_daily_report"), eq(auditLogs.entityId, report.id), eq(auditLogs.action, AUDIT_ACTION))).orderBy(desc(auditLogs.createdAt)).limit(1),
  ]);
  const activeCompanies = companies.filter(company => company.active);
  const activeRoles = roles.filter(role => role.active);
  const allCells = parsed.blocks.flatMap(block => block.roles.flatMap(role => role.cells.map(cell => ({ ...cell, category: block.category, roleKey: role.key, roleName: role.name }))));

  // the companies of the file
  const main = activeCompanies.find(company => company.role === "main") ?? null;
  const choiceProblem = (choice: ManpowerDecision | undefined, valid: (id: string) => boolean) => (choice?.action === "map" && !valid(choice.id) ? "CHOICE_INVALID" : choice?.action === "add" && !canAddToLists ? "ADD_NOT_ALLOWED" : null);
  const companyPlans: CompanyPlan[] = parsed.companies.map(company => {
    const own = allCells.filter(cell => cell.companyKey === company.key);
    const byName = activeCompanies.filter(item => item.id !== main?.id && normalizeCompanyName(item.name) === normalizeCompanyName(company.name));
    const auto: Match = company.isMain ? (main ? { id: main.id, name: main.name } : null) : byName.length === 1 ? { id: byName[0].id, name: byName[0].name } : null;
    const choice = input.companyChoices?.[company.key];
    const problem = choiceProblem(choice, id => activeCompanies.some(item => item.id === id));
    const base = { key: company.key, name: company.name, isMain: company.isMain, cells: own.length, total: own.reduce((sum, cell) => sum + cell.headcount, 0), nameDiffers: false, problem };
    if (choice && !problem) {
      if (choice.action === "map") { const target = activeCompanies.find(item => item.id === choice.id)!; return { ...base, match: { id: target.id, name: target.name }, matchedBy: "choice", decision: "map" }; }
      return { ...base, match: null, matchedBy: null, decision: choice.action };
    }
    if (auto) return { ...base, match: auto, matchedBy: company.isMain ? "main" : "name", decision: "matched", nameDiffers: company.isMain && normalizeCompanyName(auto.name) !== normalizeCompanyName(company.name) };
    // two of the project's companies by the same name: the first one (the import goes under an existing entry, never a second copy)
    if (!company.isMain && byName.length > 1) return { ...base, match: { id: byName[0].id, name: byName[0].name }, matchedBy: "name", decision: "matched" };
    // not on the project's list: added to it by default (the preview says so and the person may map or skip it instead)
    return { ...base, match: null, matchedBy: null, decision: own.length ? "add" : "skip", auto: own.length > 0 };
  });

  // the role rows of the file, per block
  const rolePlans: RolePlan[] = parsed.blocks.flatMap(block => block.roles.map(role => {
    const choiceKey = `${block.category}:${role.key}`;
    const byName = activeRoles.filter(item => item.category === block.category && roleMatchKey(item.name) === role.key);
    // a name the project already uses (another category, or an inactive role) cannot be added again: the list's names are unique whatever the letter case
    const takenRow = roles.find(item => item.name.trim().toLowerCase() === cleanRoleName(role.name).toLowerCase() && !(item.active && item.category === block.category));
    const choice = input.roleChoices?.[choiceKey];
    const problem = choiceProblem(choice, id => activeRoles.some(item => item.id === id && item.category === block.category)) ?? (choice?.action === "add" && takenRow ? "NAME_TAKEN" : null);
    const base = { choiceKey, category: block.category, key: role.key, name: role.name, cells: role.cells.length, total: role.cells.reduce((sum, cell) => sum + cell.headcount, 0), taken: takenRow ? { id: takenRow.id, name: takenRow.name } : null, problem };
    if (choice && !problem) {
      if (choice.action === "map") { const target = activeRoles.find(item => item.id === choice.id)!; return { ...base, match: { id: target.id, name: target.name }, matchedBy: "choice" as const, decision: "map" as const }; }
      return { ...base, match: null, matchedBy: null, decision: choice.action };
    }
    if (byName.length >= 1) return { ...base, match: { id: byName[0].id, name: byName[0].name }, matchedBy: "name" as const, decision: "matched" as const };
    // not on the project's list: added to it by default, unless its name is already used (another category, or an inactive role) — then the person chooses
    if (role.cells.length && !takenRow) return { ...base, match: null, matchedBy: null, decision: "add" as const, auto: true };
    return { ...base, match: null, matchedBy: null, decision: role.cells.length ? ("undecided" as const) : ("skip" as const) };
  }));

  // the matrix the confirm would write: a «new:» id is created by the confirm
  const companyId = (key: string) => { const plan = companyPlans.find(item => item.key === key)!; return plan.match ? plan.match.id : plan.decision === "add" ? `new:${key}` : null; };
  const roleId = (category: ManpowerCategory, key: string) => { const plan = rolePlans.find(item => item.choiceKey === `${category}:${key}`)!; return plan.match ? plan.match.id : plan.decision === "add" ? `new:${category}:${key}` : null; };
  const target = new Map<string, { companyId: string; labourRoleId: string; shift: ManpowerShift; headcount: number }>();
  const warnings: ManpowerProblem[] = [...parsed.warnings];
  let skippedCells = 0;
  for (const cell of allCells) {
    const company = companyId(cell.companyKey); const role = roleId(cell.category, cell.roleKey);
    if (!company || !role) { skippedCells += 1; continue; }
    const key = `${company}|${role}|${cell.shift}`;
    const existing = target.get(key);
    if (existing) { existing.headcount += cell.headcount; warnings.push({ code: "MERGED_CELLS", address: cell.address }); }
    else target.set(key, { companyId: company, labourRoleId: role, shift: cell.shift, headcount: cell.headcount });
  }
  const now = new Map(current.map(row => [`${row.companyId}|${row.labourRoleId}|${row.shift}`, row.headcount]));
  const nameOfCompany = (id: string) => companies.find(item => item.id === id)?.name ?? companyPlans.find(item => `new:${item.key}` === id)?.name ?? id;
  const nameOfRole = (id: string) => roles.find(item => item.id === id)?.name ?? rolePlans.find(item => `new:${item.choiceKey}` === id)?.name ?? id;
  const changes: Array<{ company: string; role: string; shift: ManpowerShift; from: number; to: number }> = [];
  for (const [key, cell] of Array.from(target.entries())) { const from = now.get(key) ?? 0; if (from !== cell.headcount) changes.push({ company: nameOfCompany(cell.companyId), role: nameOfRole(cell.labourRoleId), shift: cell.shift, from, to: cell.headcount }); }
  for (const [key, from] of Array.from(now.entries())) if (!target.has(key)) { const [c, r, shift] = key.split("|"); changes.push({ company: nameOfCompany(c), role: nameOfRole(r), shift: shift as ManpowerShift, from, to: 0 }); }

  const unresolved = companyPlans.filter(plan => plan.decision === "undecided").length + rolePlans.filter(plan => plan.decision === "undecided").length;
  const choiceProblems = companyPlans.filter(plan => plan.problem).length + rolePlans.filter(plan => plan.problem).length;
  const dateMatches = parsed.date === report.reportDate;
  const lastSha = (() => { try { return (JSON.parse(String(last[0]?.metadata ?? "{}")) as { sha256?: string }).sha256 ?? null; } catch { return null; } })();
  const additions = companyPlans.some(plan => plan.decision === "add") || rolePlans.some(plan => plan.decision === "add");
  return {
    db, report, parsed, sha256, canAddToLists, holdsListsPermission, companyPlans, rolePlans, target, changes, skippedCells, warnings, unresolved, choiceProblems, dateMatches, additions,
    sameFileAsLast: lastSha === sha256,
    ready: parsed.errors.length === 0 && unresolved === 0 && choiceProblems === 0 && (dateMatches || input.acceptDate === true),
  };
}

function view(plan: Awaited<ReturnType<typeof planImport>>, input: ManpowerImportInput) {
  const totals = parsedTotals(plan.parsed);
  return {
    fileName: input.fileName, sha256: plan.sha256, sheetName: plan.parsed.sheetName, fileDate: plan.parsed.date, reportDate: plan.report.reportDate, dateMatches: plan.dateMatches,
    errors: plan.parsed.errors, warnings: plan.warnings, canAddToLists: plan.canAddToLists,
    companies: plan.companyPlans, roles: plan.rolePlans,
    cells: Array.from(plan.target.values()).map(cell => ({ ...cell })),
    fileCells: plan.parsed.blocks.reduce((sum, block) => sum + block.roles.reduce((s, role) => s + role.cells.length, 0), 0),
    skippedCells: plan.skippedCells,
    totals: { ...totals, fileSummary: plan.parsed.fileSummary, fileSubTotals: plan.parsed.fileSubTotals },
    changes: plan.changes, unresolved: plan.unresolved, choiceProblems: plan.choiceProblems, ready: plan.ready,
    alreadyImported: plan.sameFileAsLast && plan.changes.length === 0 && !plan.additions,
  };
}

/** siteReports.manpowerPreview: what the file holds and what the confirm would change. Writes nothing. */
export async function previewManpowerImportForTenant(input: ManpowerImportInput) {
  return view(await planImport(input), input);
}

/** siteReports.manpowerImport: the report's labour matrix replaced by the file's, the chosen additions created, one audit row — one transaction. */
export async function confirmManpowerImportForTenant(input: ManpowerImportInput) {
  const plan = await planImport(input);
  if (plan.parsed.errors.length) throw refuse("BAD_REQUEST", "PROJECT_OS_MANPOWER_FILE_INVALID");
  if (plan.companyPlans.some(item => item.problem === "ADD_NOT_ALLOWED") || plan.rolePlans.some(item => item.problem === "ADD_NOT_ALLOWED")) throw refuse("FORBIDDEN", "PROJECT_OS_MANPOWER_ADD_NOT_ALLOWED");
  if (plan.rolePlans.some(item => item.problem === "NAME_TAKEN")) throw refuse("CONFLICT", "PROJECT_OS_MANPOWER_ROLE_NAME_TAKEN");
  if (plan.choiceProblems) throw refuse("BAD_REQUEST", "PROJECT_OS_MANPOWER_CHOICE_INVALID");
  if (plan.unresolved) throw refuse("BAD_REQUEST", "PROJECT_OS_MANPOWER_UNMATCHED");
  if (!plan.dateMatches && input.acceptDate !== true) throw refuse("BAD_REQUEST", "PROJECT_OS_MANPOWER_DATE_MISMATCH");
  const result = view(plan, input);
  if (!plan.changes.length && !plan.additions) return { ...result, imported: false as const, noop: true as const };

  const db = plan.db;
  const created = await db.transaction(async tx => {
    // the report must still be open to editing (a send in between is not overwritten)
    const touched = await tx.update(siteDailyReports).set({ status: "draft", reviewNote: null, checkedByUserId: null, checkedAt: null, checkNote: null, updatedAt: new Date() })
      .where(and(mine(siteDailyReports, input), eq(siteDailyReports.id, plan.report.id), inArray(siteDailyReports.status, ["draft", "rejected"]))).returning({ id: siteDailyReports.id });
    if (!touched.length) throw refuse("CONFLICT", "PROJECT_OS_SITE_REPORT_LOCKED");
    const ids = new Map<string, string>();
    // the companies to add, in the file's order (their creation time keeps that order in the sheet); the file's main contractor is added as the main one
    const stamp = Date.now();
    const toAdd = plan.companyPlans.filter(item => item.decision === "add");
    let mainTaken = plan.companyPlans.some(item => item.isMain && item.match) || (await tx.select({ id: projectCompanies.id }).from(projectCompanies).where(and(mine(projectCompanies, input), eq(projectCompanies.role, "main"), eq(projectCompanies.active, true))).limit(1)).length > 0;
    for (const [index, company] of Array.from(toAdd.entries())) {
      const id = randomUUID(); ids.set(`new:${company.key}`, id);
      const role = company.isMain && !mainTaken ? "main" : "sub"; if (role === "main") mainTaken = true;
      await tx.insert(projectCompanies).values({ id, tenantId: input.tenantId, projectId: input.projectId, name: company.name, role, createdAt: new Date(stamp + index), updatedAt: new Date(stamp + index) });
    }
    const rolesToAdd = plan.rolePlans.filter(item => item.decision === "add");
    if (rolesToAdd.length) {
      const [{ top }] = await tx.select({ top: sql<number>`coalesce(max(${projectLabourRoles.sortOrder}), 0)` }).from(projectLabourRoles).where(mine(projectLabourRoles, input));
      for (const [index, role] of Array.from(rolesToAdd.entries())) {
        const id = randomUUID(); ids.set(`new:${role.choiceKey}`, id);
        await tx.insert(projectLabourRoles).values({ id, tenantId: input.tenantId, projectId: input.projectId, name: cleanRoleName(role.name), category: role.category, sortOrder: Number(top) + (index + 1) * 10 });
      }
    }
    const real = (id: string) => ids.get(id) ?? id;
    await tx.delete(siteDailyReportLabour).where(and(mine(siteDailyReportLabour, input), eq(siteDailyReportLabour.reportId, plan.report.id)));
    const rows = Array.from(plan.target.values()).map(cell => ({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, reportId: plan.report.id, companyId: real(cell.companyId), labourRoleId: real(cell.labourRoleId), shift: cell.shift, headcount: cell.headcount }));
    if (rows.length) await tx.insert(siteDailyReportLabour).values(rows);
    const mapping = {
      companies: Object.fromEntries(plan.companyPlans.map(item => [item.key, item.match ? item.match.id : item.decision === "add" ? `added:${real(`new:${item.key}`)}` : "skip"])),
      roles: Object.fromEntries(plan.rolePlans.map(item => [item.choiceKey, item.match ? item.match.id : item.decision === "add" ? `added:${real(`new:${item.choiceKey}`)}` : "skip"])),
    };
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: AUDIT_ACTION, entityType: "site_daily_report", entityId: plan.report.id, metadata: JSON.stringify({
      projectId: input.projectId, reportDate: plan.report.reportDate, fileName: input.fileName.slice(0, 255), sha256: plan.sha256, fileDate: plan.parsed.date, dateAccepted: !plan.dateMatches,
      cells: rows.length, headcount: rows.reduce((sum, row) => sum + row.headcount, 0), changed: plan.changes.length, skippedCells: plan.skippedCells,
      addedCompanies: toAdd.length, addedRoles: rolesToAdd.length, mapping,
      // owner 2026-12-21: what the import added to the project's lists, by name and id, and whether the person holds the reference-lists permission
      added: { companies: toAdd.map(item => ({ id: real(`new:${item.key}`), name: item.name })), roles: rolesToAdd.map(item => ({ id: real(`new:${item.choiceKey}`), name: cleanRoleName(item.name), category: item.category })) },
      listsPermission: plan.holdsListsPermission,
    }) });
    return { rows, ids };
  });
  return { ...result, imported: true as const, noop: false as const, labour: created.rows.map(row => ({ companyId: row.companyId, labourRoleId: row.labourRoleId, shift: row.shift, headcount: row.headcount })) };
}
