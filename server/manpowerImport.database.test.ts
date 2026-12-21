import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { buildManpowerWorkbook } from "./manpowerSheet";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// The manpower sheet import (owner's order 2026-12-20) on a real database, through the real router, as the restricted application role. Every company, role and
// figure is made up; the workbooks are written in code. Proved: the preview writes nothing; the import writes exactly the file's cells into the labour section of the
// report and nothing else; an unmatched role is refused until it is mapped, added or skipped; an added role gets the block's category; adding needs the
// reference-lists permission; another company, a role without the save's permission and a sent report are refused; the same file again changes nothing.
const SLUG = "manpower-import";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@mi.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const A = "ab000000-0000-4000-8000-000000000001";
const B = "ab000000-0000-4000-8000-000000000002";
const KEYS = ["owner", "manager", "engineer", "lead", "reader", "otherOwner"] as const;
const ids = {} as Record<(typeof KEYS)[number], number>;
const callers = {} as Record<(typeof KEYS)[number], ReturnType<typeof callerFor>>;
let connection: fixtureDb.Connection;
let s3: FakeS3;
let tenantId = ""; let otherTenantId = "";
const at = (projectId = A) => ({ tenantId, projectId });
const count = async (sql: string, params: unknown[]) => Number((await connection.query<{ n: number }[]>(sql, params))[0][0].n);

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug IN (?, ?)", [SLUG, `${SLUG}-other`]);
  for (const { id } of companies) {
    for (const table of ["site_daily_report_labour", "site_daily_report_equipment", "site_daily_report_lines", "site_daily_report_obstacles", "site_daily_report_tomorrow", "site_daily_reports", "project_report_counters", "project_labour_roles", "project_companies", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["roles", "memberships", "tenant_entitlements", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'mi-%'");
}

// the file: the main contractor (named differently from the project's), «Sub Alpha» (on the project), «Sub Gamma» (not); four indirect / direct rows,
// «PROJECT MANAGER (EXAMPLE)» matching the project's «Project manager (example)» by normalising, «Scaffolder (example)» on no list
const fileCompanies = [
  { id: "f-main", name: "MAIN-CO (EXAMPLE)", role: "main" as const, active: true, createdAt: new Date("2026-01-01") },
  { id: "f-alpha", name: "Sub Alpha (example)", role: "sub" as const, active: true, createdAt: new Date("2026-01-02") },
  { id: "f-gamma", name: "Sub Gamma (example)", role: "sub" as const, active: true, createdAt: new Date("2026-01-03") },
];
const fileRoles = [
  { id: "f-pm", name: "PROJECT MANAGER (EXAMPLE)", category: "indirect" as const, active: true, sortOrder: 1 },
  { id: "f-dr", name: "Driver (example).", category: "indirect" as const, active: true, sortOrder: 2 },
  { id: "f-hl", name: "Helper (example)", category: "direct" as const, active: true, sortOrder: 1 },
  { id: "f-sc", name: "Scaffolder (example)", category: "direct" as const, active: true, sortOrder: 2 },
];
const fileCells = { "f-main|f-pm|day": 1, "f-main|f-dr|day": 2, "f-alpha|f-dr|night": 1, "f-main|f-hl|day": 4, "f-alpha|f-hl|night": 5, "f-gamma|f-hl|day": 6, "f-alpha|f-sc|day": 3 };
const file = async (reportDate: string, cells: Record<string, number> = fileCells) => (await buildManpowerWorkbook({ reportDate, locale: "en", companies: fileCompanies, roles: fileRoles, cells })).toString("base64");

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("importing the manpower sheet into a daily report (owner's order 2026-12-20)", () => {
  const company = { main: "", alpha: "" };
  const role = { pm: "", driver: "", helper: "", welder: "", scaffoldInd: "" };
  let reportId = ""; let leadReport = ""; let lockedReport = "";
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`mi-${key}`, `MI ${key}`, `mi-${key}@mi.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'mi-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `mi-${key}`)!.id; callers[key] = callerFor(ids[key], `mi-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Manpower Import Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await callers.otherOwner.tenant.create({ legalName: "Other Manpower Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'MI-A', 'Manpower A', 'villas', 'SAR', 'active'), (?, ?, 'MI-B', 'Manpower B', 'villas', 'SAR', 'active')", [A, tenantId, B, tenantId]);
    const manager = await callers.owner.tenant.createRole({ tenantId, code: "MI_MANAGER", name: "Project manager", productCode: "PROJECT", permissionCodes: ["project.read", "project.manage"] });
    const field = await callers.owner.tenant.createRole({ tenantId, code: "MI_FIELD", name: "Site engineer", productCode: "PROJECT", permissionCodes: ["project.field.manage"] });
    const lead = await callers.owner.tenant.createRole({ tenantId, code: "MI_LEAD", name: "Site lead", productCode: "PROJECT", permissionCodes: ["project.field.manage", "project.manage"] });
    const reader = await callers.owner.tenant.createRole({ tenantId, code: "MI_READER", name: "Reader", productCode: "PROJECT", permissionCodes: ["project.read"] });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.manager, roleId: manager.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.engineer, roleId: field.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.lead, roleId: lead.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.reader, roleId: reader.id, scopeType: "project", scopeId: A });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
    company.main = (await callers.manager.projects.companies.save({ ...at(), name: "Main Contractor (example)", role: "main" })).id;
    company.alpha = (await callers.manager.projects.companies.save({ ...at(), name: "SUB ALPHA (EXAMPLE)", role: "sub" })).id;
    role.pm = (await callers.manager.projects.labourRoles.save({ ...at(), name: "Project manager (example)", category: "indirect" })).id;
    role.driver = (await callers.manager.projects.labourRoles.save({ ...at(), name: "Driver (example)", category: "indirect" })).id;
    role.helper = (await callers.manager.projects.labourRoles.save({ ...at(), name: "Helper (example)", category: "direct" })).id;
    role.welder = (await callers.manager.projects.labourRoles.save({ ...at(), name: "Welder (example)", category: "direct" })).id;
    reportId = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-10", summary: "Kept summary", obstacles: "Kept obstacle", lines: [{ lineType: "labour", label: "Free-text crew", quantity: 3 }],
      labour: [{ companyId: company.main, labourRoleId: role.pm, shift: "day", headcount: 9 }, { companyId: company.alpha, labourRoleId: role.welder, shift: "night", headcount: 2 }] })).id;
    leadReport = (await callers.lead.siteReports.save({ ...at(), reportDate: "2026-12-11", lines: [] })).id;
    lockedReport = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-09", summary: "Sent day", lines: [] })).id;
    await callers.engineer.siteReports.submit({ ...at(), reportId: lockedReport });
  }, 120_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } if (s3) await s3.close(); });

  const labourOf = async (id: string) => (await connection.query<{ companyId: string; labourRoleId: string; shift: string; headcount: number }[]>("SELECT companyId, labourRoleId, shift, headcount FROM site_daily_report_labour WHERE tenantId = ? AND reportId = ? ORDER BY companyId, labourRoleId, shift", [tenantId, id]))[0]
    .map(row => `${row.companyId}|${row.labourRoleId}|${row.shift}=${row.headcount}`).sort();
  const audits = (id: string) => count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'site_report.manpower_imported'", [tenantId, id]);

  it("the preview matches by label and normalised name, adds what is not on the lists by default (owner 2026-12-21), and writes nothing", async () => {
    const before = { labour: await labourOf(reportId), audit: await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ?", [tenantId]), roles: await count("SELECT COUNT(*) AS n FROM project_labour_roles WHERE tenantId = ?", [tenantId]) };
    const preview = await callers.engineer.siteReports.manpowerPreview({ ...at(), reportId, fileName: "manpower-example.xlsx", fileBase64: await file("2026-12-10") });
    expect(preview.errors).toEqual([]);
    expect(preview.dateMatches).toBe(true);
    // owner 2026-12-21: the import adds to the lists under the save's own permission (the engineer holds no project.manage)
    expect(preview.canAddToLists).toBe(true);
    // the B-column company is the project's main contractor, whatever it is called; «SUB ALPHA (EXAMPLE)» matches «1- Sub Alpha (example)»
    expect(preview.companies.map(item => [item.name, item.decision, item.match?.id ?? null])).toEqual([["MAIN-CO (EXAMPLE)", "matched", company.main], ["Sub Alpha (example)", "matched", company.alpha], ["Sub Gamma (example)", "add", null]]);
    expect(preview.companies[2]).toMatchObject({ auto: true });
    expect(preview.companies[0]).toMatchObject({ isMain: true, matchedBy: "main", nameDiffers: true });
    expect(preview.roles.map(item => [item.name, item.category, item.decision])).toEqual([["PROJECT MANAGER (EXAMPLE)", "indirect", "matched"], ["Driver (example).", "indirect", "matched"], ["Helper (example)", "direct", "matched"], ["Scaffolder (example)", "direct", "add"]]);
    expect(preview.roles[3]).toMatchObject({ auto: true });
    expect(preview).toMatchObject({ unresolved: 0, ready: true, totals: { indirectMain: 3, directMain: 4, indirectSubs: 1, directSubs: 14, overall: 22 } });
    // the change list: what the draft holds against what the file brings (the 9 project managers become 1; the welders the file does not name become 0)
    expect(preview.changes).toEqual(expect.arrayContaining([{ company: "Main Contractor (example)", role: "Project manager (example)", shift: "day", from: 9, to: 1 }, { company: "SUB ALPHA (EXAMPLE)", role: "Welder (example)", shift: "night", from: 2, to: 0 }]));
    expect(await labourOf(reportId)).toEqual(before.labour);
    expect(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ?", [tenantId])).toBe(before.audit);
    expect(await count("SELECT COUNT(*) AS n FROM project_labour_roles WHERE tenantId = ?", [tenantId])).toBe(before.roles);
  });

  it("NEGATIVE: a «map» to a role of the other category is refused, and nothing is written", async () => {
    const fileBase64 = await file("2026-12-10");
    const before = await labourOf(reportId);
    const added = { ...at(), reportId, fileName: "m.xlsx", fileBase64, roleChoices: { "direct:scaffolderexample": { action: "map" as const, id: role.pm } }, companyChoices: { subgammaexample: { action: "skip" as const } } };
    expect((await callers.engineer.siteReports.manpowerPreview(added)).roles.find(item => item.name === "Scaffolder (example)")).toMatchObject({ problem: "CHOICE_INVALID" });
    expect(await code(callers.engineer.siteReports.manpowerImport(added))).toBe("PROJECT_OS_MANPOWER_CHOICE_INVALID");
    expect(await labourOf(reportId)).toEqual(before);
    expect(await audits(reportId)).toBe(0);
  });

  it("with the role mapped and the unknown company skipped, writes exactly the file's cells into the labour section only, with one audit row; the same file again changes nothing", async () => {
    const fileBase64 = await file("2026-12-10");
    const input = { ...at(), reportId, fileName: "manpower-example.xlsx", fileBase64, roleChoices: { "direct:scaffolderexample": { action: "map" as const, id: role.welder } }, companyChoices: { subgammaexample: { action: "skip" as const } } };
    const result = await callers.engineer.siteReports.manpowerImport(input);
    expect(result).toMatchObject({ imported: true, noop: false, skippedCells: 1 });
    expect(await labourOf(reportId)).toEqual([
      `${company.main}|${role.pm}|day=1`, `${company.main}|${role.driver}|day=2`, `${company.alpha}|${role.driver}|night=1`, `${company.main}|${role.helper}|day=4`, `${company.alpha}|${role.helper}|night=5`, `${company.alpha}|${role.welder}|day=3`,
    ].sort());
    // the other sections are as they were
    const report = await callers.engineer.siteReports.get({ ...at(), reportId });
    expect(report.report).toMatchObject({ summary: "Kept summary", obstacles: "Kept obstacle", status: "draft" });
    expect(report.lines.map(line => line.label)).toEqual(["Free-text crew"]);
    expect(report.totals.labour.total).toBe(16);
    const [[audit]] = await connection.query<{ metadata: string; actorUserId: number }[]>("SELECT metadata, actorUserId FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'site_report.manpower_imported'", [tenantId, reportId]);
    const metadata = JSON.parse(audit.metadata);
    expect(audit.actorUserId).toBe(ids.engineer);
    expect(metadata).toMatchObject({ projectId: A, fileName: "manpower-example.xlsx", cells: 6, headcount: 16, skippedCells: 1, addedRoles: 0, addedCompanies: 0 });
    expect(metadata.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(metadata.mapping.roles["direct:scaffolderexample"]).toBe(role.welder);
    expect(metadata.mapping.companies.subgammaexample).toBe("skip");
    // again: nothing changes, no second audit row, and the preview says the file is already in
    expect((await callers.engineer.siteReports.manpowerPreview(input)).alreadyImported).toBe(true);
    expect(await callers.engineer.siteReports.manpowerImport(input)).toMatchObject({ imported: false, noop: true });
    expect(await audits(reportId)).toBe(1);
  });

  it("with the reference-lists permission, an added role takes the block's category and an added company joins as a subcontractor", async () => {
    const result = await callers.lead.siteReports.manpowerImport({ ...at(), reportId: leadReport, fileName: "m.xlsx", fileBase64: await file("2026-12-11"),
      roleChoices: { "direct:scaffolderexample": { action: "add" } }, companyChoices: { subgammaexample: { action: "add" } } });
    expect(result.imported).toBe(true);
    const [[added]] = await connection.query<{ id: string; name: string; category: string; active: boolean }[]>("SELECT id, name, category, active FROM project_labour_roles WHERE tenantId = ? AND projectId = ? AND name = 'Scaffolder (example)'", [tenantId, A]);
    expect({ category: added.category, active: Boolean(added.active) }).toEqual({ category: "direct", active: true });
    const [[gamma]] = await connection.query<{ id: string; role: string }[]>("SELECT id, role FROM project_companies WHERE tenantId = ? AND projectId = ? AND name = 'Sub Gamma (example)'", [tenantId, A]);
    expect(gamma.role).toBe("sub");
    expect(await labourOf(leadReport)).toEqual(expect.arrayContaining([`${gamma.id}|${role.helper}|day=6`, `${company.alpha}|${added.id}|day=3`]));
    expect((await labourOf(leadReport)).length).toBe(7);
    // the export in the same layout carries the added company in its slot and the same total
    const exported = await callers.lead.siteReports.export({ ...at(), reportId: leadReport, format: "manpower", locale: "en" });
    expect(exported.fileName).toMatch(/-manpower\.xlsx$/);
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(await (await fetch(exported.url)).arrayBuffer()) as never);
    const sheet = book.worksheets[0];
    expect([sheet.getCell("A2").value, sheet.getCell("B2").value, sheet.getCell("E2").value, sheet.getCell("G2").value]).toEqual(["INDIRECT MANPOWER", "Main Contractor (example)", "1- SUB ALPHA (EXAMPLE)", "2- Sub Gamma (example)"]);
    const overall = (sheet.getColumn(5).values as unknown[]).indexOf("Overall Total Manpower");
    expect((sheet.getCell(overall, 9).value as { result: number }).result).toBe(22);
  });

  it("a file of another day is imported only when the person chooses the open report's day", async () => {
    const input = { ...at(), reportId, fileName: "m.xlsx", fileBase64: await file("2026-12-03", { "f-main|f-pm|day": 2 }), roleChoices: { "direct:scaffolderexample": { action: "skip" as const } }, companyChoices: { subgammaexample: { action: "skip" as const } } };
    const preview = await callers.engineer.siteReports.manpowerPreview(input);
    expect(preview).toMatchObject({ fileDate: "2026-12-03", reportDate: "2026-12-10", dateMatches: false, ready: false });
    expect(await code(callers.engineer.siteReports.manpowerImport(input))).toBe("PROJECT_OS_MANPOWER_DATE_MISMATCH");
    expect(await callers.engineer.siteReports.manpowerImport({ ...input, acceptDate: true })).toMatchObject({ imported: true });
    expect(await labourOf(reportId)).toEqual([`${company.main}|${role.pm}|day=2`]);
  });

  it("refused: another company, a role without the save's permission, a report that is not the caller's, a sent report, a file that is not the sheet", async () => {
    const fileBase64 = await file("2026-12-10");
    const before = await labourOf(reportId);
    const input = { reportId, fileName: "m.xlsx", fileBase64 };
    expect(await code(callers.otherOwner.siteReports.manpowerPreview({ ...at(), ...input }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(callers.otherOwner.siteReports.manpowerImport({ tenantId: otherTenantId, projectId: A, ...input }))).toBe("PROJECT_OS_PROJECT_NOT_FOUND");
    expect(await code(callers.reader.siteReports.manpowerImport({ ...at(), ...input }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callers.engineer.siteReports.manpowerImport({ ...at(B), ...input }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callers.lead.siteReports.manpowerPreview({ ...at(), ...input }))).toBe("PROJECT_OS_SITE_REPORT_NOT_FOUND");
    expect(await code(callers.engineer.siteReports.manpowerPreview({ ...at(), ...input, reportId: lockedReport }))).toBe("PROJECT_OS_SITE_REPORT_LOCKED");
    expect(await code(callers.engineer.siteReports.manpowerImport({ ...at(), ...input, reportId: lockedReport }))).toBe("PROJECT_OS_SITE_REPORT_LOCKED");
    const empty = new ExcelJS.Workbook(); empty.addWorksheet("Sheet1").getCell("A1").value = "Not a manpower sheet";
    const notSheet = { ...at(), ...input, fileBase64: Buffer.from(await empty.xlsx.writeBuffer()).toString("base64") };
    expect((await callers.engineer.siteReports.manpowerPreview(notSheet)).errors).toEqual([{ code: "NO_BLOCK" }]);
    expect(await code(callers.engineer.siteReports.manpowerImport(notSheet))).toBe("PROJECT_OS_MANPOWER_FILE_INVALID");
    expect(await labourOf(reportId)).toEqual(before);
    expect(await audits(lockedReport)).toBe(0);
  });

  it("owner 2026-12-21: with no choice made, the site engineer's import (no project.manage) adds the company and role the lists lack, names them in its audit row; a taken name still asks", async () => {
    const day = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-12", summary: "Auto-add day", lines: [] })).id;
    const companies = [...fileCompanies, { id: "f-delta", name: "Sub Delta (example)", role: "sub" as const, active: true, createdAt: new Date("2026-01-04") }];
    const roles = [...fileRoles, { id: "f-rg", name: "Rigger (example)", category: "direct" as const, active: true, sortOrder: 3 }];
    const fileBase64 = (await buildManpowerWorkbook({ reportDate: "2026-12-12", locale: "en", companies, roles, cells: { "f-main|f-hl|day": 2, "f-delta|f-rg|day": 4 } })).toString("base64");
    const before = { companies: await count("SELECT COUNT(*) AS n FROM project_companies WHERE tenantId = ?", [tenantId]), roles: await count("SELECT COUNT(*) AS n FROM project_labour_roles WHERE tenantId = ?", [tenantId]) };
    const result = await callers.engineer.siteReports.manpowerImport({ ...at(), reportId: day, fileName: "auto.xlsx", fileBase64 });
    expect(result).toMatchObject({ imported: true });
    const [[delta]] = await connection.query<{ id: string; role: string }[]>("SELECT id, role FROM project_companies WHERE tenantId = ? AND projectId = ? AND name = 'Sub Delta (example)'", [tenantId, A]);
    const [[rigger]] = await connection.query<{ id: string; category: string }[]>("SELECT id, category FROM project_labour_roles WHERE tenantId = ? AND projectId = ? AND name = 'Rigger (example)'", [tenantId, A]);
    expect({ company: delta.role, role: rigger.category }).toEqual({ company: "sub", role: "direct" });
    expect(await count("SELECT COUNT(*) AS n FROM project_companies WHERE tenantId = ?", [tenantId])).toBe(before.companies + 1);
    expect(await count("SELECT COUNT(*) AS n FROM project_labour_roles WHERE tenantId = ?", [tenantId])).toBe(before.roles + 1);
    expect(await labourOf(day)).toEqual([`${company.main}|${role.helper}|day=2`, `${delta.id}|${rigger.id}|day=4`].sort());
    // the audit row names every addition and says the person did not hold the reference-lists permission
    const [[audit]] = await connection.query<{ metadata: string; actorUserId: number }[]>("SELECT metadata, actorUserId FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'site_report.manpower_imported'", [tenantId, day]);
    expect(audit.actorUserId).toBe(ids.engineer);
    expect(JSON.parse(audit.metadata)).toMatchObject({ addedCompanies: 1, addedRoles: 1, listsPermission: false, added: { companies: [{ id: delta.id, name: "Sub Delta (example)" }], roles: [{ id: rigger.id, name: "Rigger (example)", category: "direct" }] } });
    // NEGATIVE: a name the project already uses in the other category cannot be added again — that row still asks, and the import waits for the choice
    await callers.manager.projects.labourRoles.save({ ...at(), name: "Pump operator (example)", category: "indirect" });
    const taken = (await buildManpowerWorkbook({ reportDate: "2026-12-12", locale: "en", companies, roles: [...roles, { id: "f-pump", name: "Pump operator (example)", category: "direct" as const, active: true, sortOrder: 4 }], cells: { "f-main|f-pump|day": 1 } })).toString("base64");
    const preview = await callers.engineer.siteReports.manpowerPreview({ ...at(), reportId: day, fileName: "taken.xlsx", fileBase64: taken });
    expect(preview.roles.find(item => item.name === "Pump operator (example)")).toMatchObject({ decision: "undecided", taken: expect.objectContaining({ name: "Pump operator (example)" }) });
    expect(await code(callers.engineer.siteReports.manpowerImport({ ...at(), reportId: day, fileName: "taken.xlsx", fileBase64: taken }))).toBe("PROJECT_OS_MANPOWER_UNMATCHED");
    expect(await audits(day)).toBe(1);
  });
});
