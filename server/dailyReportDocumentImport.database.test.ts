import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";
import { buildReportDocx, buildReportPdf } from "./testing/dailyReportDocumentFixture";

// The daily report document import (owner's order 2026-12-20) on a real database, through the real router, as the restricted application role. Every company,
// machine, activity and figure is made up; the Word and PDF files are written in code. Proved: the preview writes nothing; the import writes the header, the work,
// the labour matrix, the equipment, the materials, HSE, constraints, the next day and the photos as stated in server/dailyReportDocumentImport.ts, and one audit
// row; what is not on the project's lists is ADDED by default under the save's permission, named in the audit row (owner 2026-12-21); another company, project,
// preparer and a sent report are refused; the same file again writes nothing; nothing in the villas' progress moves.
const SLUG = "daily-doc-import";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@ddi.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const A = "ac000000-0000-4000-8000-000000000001";
const B = "ac000000-0000-4000-8000-000000000002";
const UNIT7 = "ac000000-0000-4000-8000-000000000007";
const DEF = "ac000000-0000-4000-8000-0000000000d1";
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
    for (const table of ["site_daily_report_photos", "site_daily_report_materials", "site_daily_report_hse", "site_daily_report_obstacles", "site_daily_report_tomorrow", "site_daily_report_labour", "site_daily_report_equipment", "site_daily_report_lines", "site_daily_reports",
      "pmc_unit_activity_progress", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones", "project_report_counters", "project_equipment", "project_labour_roles", "project_companies", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE FROM stored_files WHERE key LIKE ?", [`%${id}%`]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["roles", "memberships", "tenant_entitlements", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'ddi-%'");
}
const b64 = (bytes: Buffer) => bytes.toString("base64");

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("importing the daily report document into a daily report (owner's order 2026-12-20)", () => {
  const company = { main: "", beta: "" };
  const role = { labourer: "", engineer: "" };
  const machine = { crane: "", loader1: "", loader2: "" };
  let reportId = ""; let leadReport = ""; let lockedReport = ""; let keptReport = "";
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`ddi-${key}`, `DDI ${key}`, `ddi-${key}@ddi.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'ddi-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `ddi-${key}`)!.id; callers[key] = callerFor(ids[key], `ddi-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Daily Doc Import Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await callers.otherOwner.tenant.create({ legalName: "Other Daily Doc Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'DDI-A', 'Doc A', 'villas', 'SAR', 'active'), (?, ?, 'DDI-B', 'Doc B', 'villas', 'SAR', 'active')", [A, tenantId, B, tenantId]);
    const manager = await callers.owner.tenant.createRole({ tenantId, code: "DDI_MANAGER", name: "Project manager", productCode: "PROJECT", permissionCodes: ["project.read", "project.manage"] });
    const field = await callers.owner.tenant.createRole({ tenantId, code: "DDI_FIELD", name: "Site engineer", productCode: "PROJECT", permissionCodes: ["project.field.manage"] });
    const lead = await callers.owner.tenant.createRole({ tenantId, code: "DDI_LEAD", name: "Site lead", productCode: "PROJECT", permissionCodes: ["project.field.manage", "project.manage"] });
    const reader = await callers.owner.tenant.createRole({ tenantId, code: "DDI_READER", name: "Reader", productCode: "PROJECT", permissionCodes: ["project.read"] });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.manager, roleId: manager.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.engineer, roleId: field.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.lead, roleId: lead.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.reader, roleId: reader.id, scopeType: "project", scopeId: A });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
    // the project's main contractor is named differently from the file's first company; the subcontractor matches by its normalised name
    company.main = (await callers.manager.projects.companies.save({ ...at(), name: "Prime Contractor (example)", role: "main" })).id;
    company.beta = (await callers.manager.projects.companies.save({ ...at(), name: "SUB BETA (EXAMPLE)", role: "sub" })).id;
    role.labourer = (await callers.manager.projects.labourRoles.save({ ...at(), name: "General labourer", category: "direct" })).id;
    role.engineer = (await callers.manager.projects.labourRoles.save({ ...at(), name: "Site engineer (example)", category: "indirect" })).id;
    machine.crane = (await callers.manager.projects.equipment.save({ ...at(), equipmentType: "MOBILE CRANE (EXAMPLE)", model: null, plateOrSize: "EX-1", ownerCompanyId: null })).id;
    machine.loader1 = (await callers.manager.projects.equipment.save({ ...at(), equipmentType: "Wheel loader (example)", model: null, plateOrSize: "EX-2", ownerCompanyId: null })).id;
    machine.loader2 = (await callers.manager.projects.equipment.save({ ...at(), equipmentType: "Wheel loader (example)", model: null, plateOrSize: "EX-3", ownerCompanyId: null })).id;
    // villa 7 of model M1, whose activity «Blockwork (example)» the file's first work row names
    await connection.query("INSERT INTO pmc_zones (id, tenantId, projectId, code, name) VALUES ('ddi-z', ?, ?, 'Z1', 'Zone (example)')", [tenantId, A]);
    await connection.query("INSERT INTO pmc_blocks (id, tenantId, projectId, zoneId, code, name) VALUES ('ddi-b', ?, ?, 'ddi-z', 'B1', 'Block (example)')", [tenantId, A]);
    await connection.query("INSERT INTO pmc_units (id, tenantId, projectId, blockId, unitNumber, modelCode) VALUES (?, ?, ?, 'ddi-b', 7, 'M1')", [UNIT7, tenantId, A]);
    await connection.query("INSERT INTO pmc_activity_groups (id, tenantId, projectId, code, name) VALUES ('ddi-g', ?, ?, 'G1', 'Works')", [tenantId, A]);
    await connection.query("INSERT INTO pmc_activity_stages (id, tenantId, projectId, groupId, code, name) VALUES ('ddi-s', ?, ?, 'ddi-g', 'S1', 'Stage')", [tenantId, A]);
    await connection.query("INSERT INTO pmc_activity_definitions (id, tenantId, projectId, groupId, stageId, modelCode, code, name, nameEn, weightPercent) VALUES (?, ?, ?, 'ddi-g', 'ddi-s', 'M1', 'BLK', 'بلوك (مثال)', 'Blockwork (example)', 100)", [DEF, tenantId, A]);
    reportId = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-16", summary: "My own words", lines: [{ lineType: "labour", label: "Free-text crew", quantity: 3 }, { lineType: "work", description: "Old work line" }] })).id;
    leadReport = (await callers.lead.siteReports.save({ ...at(), reportDate: "2026-12-16", lines: [] })).id;
    keptReport = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-15", lines: [], label: "kept",
      labour: [{ companyId: company.main, labourRoleId: role.labourer, shift: "day", headcount: 12 }, { companyId: company.main, labourRoleId: role.engineer, shift: "night", headcount: 5 }, { companyId: company.beta, labourRoleId: role.labourer, shift: "day", headcount: 6 }, { companyId: company.beta, labourRoleId: role.engineer, shift: "day", headcount: 1 }] })).id;
    lockedReport = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-09", summary: "Sent day", lines: [] })).id;
    await callers.engineer.siteReports.submit({ ...at(), reportId: lockedReport });
  }, 120_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } if (s3) await s3.close(); });

  const audits = (id: string) => count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'site_report.document_imported'", [tenantId, id]);
  const snapshot = async (id: string) => {
    const r = await callers.engineer.siteReports.get({ ...at(), reportId: id }).catch(() => callers.lead.siteReports.get({ ...at(), reportId: id }));
    return JSON.stringify({ report: { weather: r.report.weather, temperatureC: r.report.temperatureC, wind: r.report.wind, workHours: r.report.workHours, summary: r.report.summary }, lines: r.lines.map(line => line.description), labour: r.labour, equipment: r.equipment, materials: r.materials.length, hse: r.hse.length, obstacles: r.obstacleItems.length, tomorrow: r.tomorrow.length, photos: r.photos.length });
  };

  it("the preview shows every section with its matches and choices, and writes nothing", async () => {
    const before = { report: await snapshot(reportId), audit: await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ?", [tenantId]), photos: await count("SELECT COUNT(*) AS n FROM site_daily_report_photos WHERE tenantId = ?", [tenantId]) };
    const preview = await callers.engineer.siteReports.documentPreview({ ...at(), reportId, fileName: "daily-example.docx", fileBase64: b64(await buildReportDocx()), locale: "en" });
    expect(preview).toMatchObject({ format: "docx", errors: [], dateMatches: true, reportDate: "2026-12-16", canAddToLists: true, missing: [] });
    expect(preview.header).toEqual({
      weather: { file: "Foggy", value: null, rule: "notes" }, temperature: { file: "12 - 19 °C", value: 19, rule: "max" },
      wind: { file: "Moderate - 11 km/h", value: "moderate", rule: "option" }, workHours: { file: "6:30 AM to 4:30 PM", value: 10, rule: "length" },
    });
    expect(preview.notes).toEqual(expect.arrayContaining(["Report No. in the file: 12", "Weather: Foggy", "Temperature: 12 - 19 °C", "Wind: Moderate - 11 km/h", "Working hours: 6:30 AM to 4:30 PM"]));
    // the first company is the project's main contractor whatever it is called; the second matches by its normalised name
    expect(preview.manpower.companies.map(item => [item.name, item.decision, item.matchedBy, item.match?.id])).toEqual([["Main Builder (example)", "matched", "main", company.main], ["Sub Beta (example)", "matched", "name", company.beta]]);
    expect(preview.manpower.roles.map(item => [item.category, item.decision, item.match?.id ?? null])).toEqual([["direct", "matched", role.labourer], ["indirect", "add", null]]);
    // owner 2026-12-21: the generic indirect role the project lacks is added by default (the preview says so; the person may map it instead)
    expect(preview.manpower.roles[1]).toMatchObject({ auto: true, addName: "Indirect manpower" });
    expect(preview.manpower.state).toBe("empty");
    expect(preview.equipment.rows.map(item => [item.name, item.decision, item.candidates.length])).toEqual([["Mobile crane (example)", "matched", 0], ["Wheel loader (example)", "matched", 2]]);
    // two machines of that name: the import goes under the first one in the register (the other stays a choice)
    expect(preview.equipment.rows[1].match?.id).toBe(machine.loader1);
    expect(preview.work).toMatchObject({ write: true, replaces: 1 });
    expect(preview.work.lines[0].match).toMatchObject({ unitId: UNIT7, activityDefinitionId: DEF });
    // owner 2026-12-21: a line in words keeps the activity as its own text, and the area, unit and cumulative as labelled parts
    expect(preview.work.lines[1]).toMatchObject({ match: null, text: "Install concrete barriers (example)", description: "Area: Boundary wall · Unit: LM · Cumulative to date: 1750" });
    expect(preview.work.lines[0]).toMatchObject({ text: null, description: "Unit: m2 · Cumulative to date: 300 · Remarks: Slow delivery" });
    expect(preview.inspections.file[0]).toMatchObject({ type: "wir", submitted: 2 });
    expect(preview.inspections.platform.wir.submitted).toBe(0);
    expect(preview.materials.rows).toHaveLength(2);
    expect(preview.hse.rows.map(row => [row.kind, row.peopleCount ?? null])).toEqual([["meeting", 25], ["violation", null]]);
    expect(preview.photos.map(photo => [photo.caption, photo.skip, Boolean(photo.thumbnail)])).toEqual([["Blockwork at villa 7 (example)", null, true], ["Barriers along the boundary (example)", null, true]]);
    expect(preview.approval.map(row => row.role)).toEqual(["Prepared by", "Reviewed by", "Approved by"]);
    expect(preview).toMatchObject({ unresolved: 0, ready: true, alreadyImported: false });
    expect(await snapshot(reportId)).toBe(before.report);
    expect(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ?", [tenantId])).toBe(before.audit);
    expect(await count("SELECT COUNT(*) AS n FROM site_daily_report_photos WHERE tenantId = ?", [tenantId])).toBe(before.photos);
  });

  it("NEGATIVE: a choice that is not one is refused, and nothing is written", async () => {
    const fileBase64 = b64(await buildReportDocx());
    const before = await snapshot(reportId);
    // a machine that is not in the register is no choice
    expect(await code(callers.engineer.siteReports.documentImport({ ...at(), reportId, fileName: "d.docx", fileBase64, roleChoices: { indirect: { action: "map", id: role.engineer } }, equipmentChoices: { "wheelloaderexample:2": { action: "map", id: role.labourer } } }))).toBe("PROJECT_OS_DAILY_DOC_CHOICE_INVALID");
    // a direct role is no choice for the indirect category
    expect(await code(callers.engineer.siteReports.documentImport({ ...at(), reportId, fileName: "d.docx", fileBase64, roleChoices: { indirect: { action: "map", id: role.labourer } }, equipmentChoices: { "wheelloaderexample:2": { action: "skip" } } }))).toBe("PROJECT_OS_DAILY_DOC_CHOICE_INVALID");
    expect(await snapshot(reportId)).toBe(before);
    expect(await audits(reportId)).toBe(0);
  });

  it("imports every section as stated, with one audit row; the villas' progress does not move; the same file again writes nothing", async () => {
    const fileBase64 = b64(await buildReportDocx());
    const input = { ...at(), reportId, fileName: "daily-example.docx", fileBase64, locale: "en" as const, roleChoices: { indirect: { action: "map" as const, id: role.engineer } }, equipmentChoices: { "wheelloaderexample:2": { action: "map" as const, id: machine.loader2 } } };
    const result = await callers.engineer.siteReports.documentImport(input);
    expect(result).toMatchObject({ imported: true, noop: false, counts: { labour: 4, equipment: 2, work: 3, materials: 2, hse: 2, constraints: 1, tomorrow: 2, photos: 2 } });
    const report = await callers.engineer.siteReports.get({ ...at(), reportId });
    expect(report.report).toMatchObject({ weather: null, temperatureC: "19.0", wind: "moderate", workHours: 10, status: "draft" });
    expect(report.report.summary).toMatch(/^My own words\n\n— From the imported daily report —\ndaily-example\.docx\n• Report No\. in the file: 12\n/);
    expect(report.report.summary).toContain("• Materials received: Concrete barriers (example): Approval request / status: MAR-EX-7 / approved; Sealant (example) (Remarks: awaiting)");
    expect(report.labour.map(row => `${row.companyId}|${row.labourRoleId}|${row.shift}=${row.headcount}`).sort()).toEqual([`${company.main}|${role.labourer}|day=12`, `${company.main}|${role.engineer}|day=5`, `${company.beta}|${role.labourer}|day=6`, `${company.beta}|${role.engineer}|day=1`].sort());
    expect(report.equipment.map(row => [row.equipmentId, row.count]).sort()).toEqual([[machine.crane, 1], [machine.loader2, 2]].sort());
    // the hand-typed labour line stays; the old work line is replaced by the file's three
    expect(report.lines.map(line => [line.lineType, line.label, line.description])).toEqual([["labour", "Free-text crew", null], ["work", null, "Unit: m2 · Cumulative to date: 300 · Remarks: Slow delivery"], ["work", "Install concrete barriers (example)", "Area: Boundary wall · Unit: LM · Cumulative to date: 1750"], ["work", "Soil sampling (example)", "Area: Boundary wall"]]);
    expect(report.lines[1]).toMatchObject({ pmcUnitId: UNIT7, pmcActivityDefinitionId: DEF, reportedStatus: null, plannedQuantity: 40, actualQuantity: 35, variance: -5 });
    expect(report.lines[3]).toMatchObject({ pmcUnitId: null, plannedQuantity: null, actualQuantity: null });
    expect(report.materials.map(row => [row.material, row.quantity, row.unit, row.supplier])).toEqual([["Concrete barriers (example)", 36, "Lm", "Supplier Delta (example)"], ["Plywood sheets (example)", 44, "Lm", null]]);
    expect(report.hse.map(row => [row.kind, row.peopleCount])).toEqual([["meeting", 25], ["violation", null]]);
    expect(report.obstacleItems.map(row => [row.issue, row.responsible])).toEqual([["Late steel delivery (example)", "Procurement"]]);
    expect(report.tomorrow.map(row => [row.area, row.activity, row.quantity, row.unit])).toEqual([["Boundary wall", "Install concrete barriers (example)", 36, null], ["Villa 7", "Blockwork (example)", 40, "m2"]]);
    expect(report.photos.map(photo => [photo.caption, photo.contentType])).toEqual([["Blockwork at villa 7 (example)", "image/png"], ["Barriers along the boundary (example)", "image/png"]]);
    expect(await count("SELECT COUNT(*) AS n FROM pmc_unit_activity_progress WHERE tenantId = ?", [tenantId])).toBe(0);
    // no name from the approval section is stored anywhere
    expect(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND metadata LIKE '%Engineer Alpha%'", [tenantId])).toBe(0);
    expect(report.report.summary).not.toContain("Engineer Alpha");
    const [[audit]] = await connection.query<{ metadata: string; actorUserId: number }[]>("SELECT metadata, actorUserId FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'site_report.document_imported'", [tenantId, reportId]);
    const metadata = JSON.parse(audit.metadata);
    expect(audit.actorUserId).toBe(ids.engineer);
    expect(metadata).toMatchObject({ projectId: A, fileName: "daily-example.docx", format: "docx", counts: { labour: 4, photos: 2 }, labour: "empty", mapping: { roles: { direct: role.labourer, indirect: role.engineer }, work: 1 } });
    expect(metadata.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(metadata.photoHashes).toHaveLength(2);
    // nothing was missing from the lists here (the indirect role was mapped): no addition, named as such
    expect(metadata).toMatchObject({ added: { companies: [], roles: [], equipment: [] }, listsPermission: false });
    // again: nothing written, no second audit row, no second set of photos
    expect((await callers.engineer.siteReports.documentPreview(input)).alreadyImported).toBe(true);
    expect(await callers.engineer.siteReports.documentImport(input)).toMatchObject({ imported: false, noop: true });
    expect(await audits(reportId)).toBe(1);
    expect((await callers.engineer.siteReports.get({ ...at(), reportId })).photos).toHaveLength(2);
  });

  it("a labour section already filled: kept when its company totals equal the file's («matches»); when they differ the person chooses replace or keep", async () => {
    const choices = { roleChoices: { indirect: { action: "map" as const, id: role.engineer } }, equipmentChoices: { "wheelloaderexample:2": { action: "skip" as const } }, acceptDate: true };
    const breakdown = (await callers.engineer.siteReports.get({ ...at(), reportId: keptReport })).labour.map(row => `${row.labourRoleId}|${row.shift}=${row.headcount}`).sort();
    const same = await callers.engineer.siteReports.documentImport({ ...at(), reportId: keptReport, fileName: "d.docx", fileBase64: b64(await buildReportDocx()), ...choices });
    expect(same.manpower).toMatchObject({ state: "matches", write: false });
    expect((await callers.engineer.siteReports.get({ ...at(), reportId: keptReport })).labour.map(row => `${row.labourRoleId}|${row.shift}=${row.headcount}`).sort()).toEqual(breakdown); // the night shift stays
    const other = b64(await buildReportDocx({ companies: [["Main Builder (example)", 20, 5]] }));
    const preview = await callers.engineer.siteReports.documentPreview({ ...at(), reportId: keptReport, fileName: "d2.docx", fileBase64: other, ...choices });
    expect(preview.manpower).toMatchObject({ state: "differs", undecided: true });
    expect(preview.warnings).toContainEqual({ code: "LABOUR_DIFFERS", section: "manpower" });
    expect(await code(callers.engineer.siteReports.documentImport({ ...at(), reportId: keptReport, fileName: "d2.docx", fileBase64: other, ...choices }))).toBe("PROJECT_OS_DAILY_DOC_UNMATCHED");
    await callers.engineer.siteReports.documentImport({ ...at(), reportId: keptReport, fileName: "d2.docx", fileBase64: other, ...choices, labourMode: "keep" });
    expect((await callers.engineer.siteReports.get({ ...at(), reportId: keptReport })).totals.labour.total).toBe(24);
    const third = b64(await buildReportDocx({ companies: [["Main Builder (example)", 20, 4]] }));
    await callers.engineer.siteReports.documentImport({ ...at(), reportId: keptReport, fileName: "d3.docx", fileBase64: third, ...choices, labourMode: "replace" });
    expect((await callers.engineer.siteReports.get({ ...at(), reportId: keptReport })).labour.map(row => `${row.companyId}|${row.labourRoleId}|${row.shift}=${row.headcount}`).sort()).toEqual([`${company.main}|${role.labourer}|day=20`, `${company.main}|${role.engineer}|day=4`].sort());
  });

  it("with the reference-lists permission: adds the generic indirect role and the machine; a PDF through the direct upload; another day only when chosen", async () => {
    const upload = await callers.lead.directUploads.create({ ...at(), purpose: "dailyReportDocument", fileName: "daily.pdf", contentType: "application/pdf" });
    expect((await fetch(upload.uploadUrl, { method: "PUT", headers: upload.headers, body: await buildReportPdf({ date: "15/Dec/2026" }) })).status).toBe(200);
    const input = { ...at(), reportId: leadReport, fileName: "daily.pdf", uploadKey: upload.uploadKey, locale: "ar" as const, roleChoices: { indirect: { action: "add" as const } }, equipmentChoices: { "wheelloaderexample:2": { action: "add" as const } } };
    const preview = await callers.lead.siteReports.documentPreview(input);
    expect(preview).toMatchObject({ format: "pdf", dateMatches: false, ready: false, canAddToLists: true });
    expect(preview.warnings).toContainEqual({ code: "PDF_PHOTOS_NOT_READ", section: "photos" });
    expect(await code(callers.lead.siteReports.documentImport(input))).toBe("PROJECT_OS_DAILY_DOC_DATE_MISMATCH");
    const result = await callers.lead.siteReports.documentImport({ ...input, acceptDate: true });
    expect(result).toMatchObject({ imported: true, counts: { photos: 0, labour: 4, equipment: 2 } });
    const [[added]] = await connection.query<{ id: string; category: string }[]>("SELECT id, category FROM project_labour_roles WHERE tenantId = ? AND projectId = ? AND name = 'عمالة غير مباشرة'", [tenantId, A]);
    expect(added.category).toBe("indirect");
    expect(await count("SELECT COUNT(*) AS n FROM project_equipment WHERE tenantId = ? AND projectId = ? AND equipmentType = 'Wheel loader (example)'", [tenantId, A])).toBe(3);
    const report = await callers.lead.siteReports.get({ ...at(), reportId: leadReport });
    expect(report.report.summary).toContain("— من التقرير اليومي المستورد —");
    expect(report.labour.some(row => row.labourRoleId === added.id && row.headcount === 5)).toBe(true);
    // the upload is consumed by the import
    expect(await code(callers.lead.siteReports.documentPreview(input))).toBe("PROJECT_OS_IMPORT_UPLOAD_MISSING");
  });

  it("owner 2026-12-21: with no choice made, the site engineer's import (no project.manage) adds the company and the machine the lists lack, and names them in its audit row", async () => {
    const day = (await callers.engineer.siteReports.save({ ...at(), reportDate: "2026-12-14", summary: "Auto-add day", lines: [] })).id;
    const fileBase64 = b64(await buildReportDocx({ date: "14/Dec/2026", companies: [["Main Builder (example)", 4, 2], ["Sub Omega (example)", 3, 0]], equipment: [["Mobile crane (example)", "50 t", 1], ["Boom truck (example)", "20 t", 1]] }));
    const preview = await callers.engineer.siteReports.documentPreview({ ...at(), reportId: day, fileName: "auto.docx", fileBase64, locale: "en" });
    expect(preview.canAddToLists).toBe(true);
    expect(preview.manpower.companies.map(item => [item.name, item.decision, item.auto])).toEqual([["Main Builder (example)", "matched", false], ["Sub Omega (example)", "add", true]]);
    expect(preview.equipment.rows.map(item => [item.name, item.decision, item.auto])).toEqual([["Mobile crane (example)", "matched", false], ["Boom truck (example)", "add", true]]);
    expect(preview).toMatchObject({ ready: true, unresolved: 0 });
    const result = await callers.engineer.siteReports.documentImport({ ...at(), reportId: day, fileName: "auto.docx", fileBase64, locale: "en" });
    expect(result).toMatchObject({ imported: true });
    const [[omega]] = await connection.query<{ id: string; role: string }[]>("SELECT id, role FROM project_companies WHERE tenantId = ? AND projectId = ? AND name = 'Sub Omega (example)'", [tenantId, A]);
    // the generic indirect role the lead's import added (above) is found by its name: it goes under it, not a second one
    const [[indirect]] = await connection.query<{ id: string; category: string }[]>("SELECT id, category FROM project_labour_roles WHERE tenantId = ? AND projectId = ? AND name = 'عمالة غير مباشرة'", [tenantId, A]);
    expect(preview.manpower.roles.find(item => item.category === "indirect")).toMatchObject({ decision: "matched", match: { id: indirect.id } });
    const [[truck]] = await connection.query<{ id: string; model: string }[]>("SELECT id, model FROM project_equipment WHERE tenantId = ? AND projectId = ? AND equipmentType = 'Boom truck (example)'", [tenantId, A]);
    expect({ omega: omega.role, indirect: indirect.category, truck: truck.model }).toEqual({ omega: "sub", indirect: "indirect", truck: "20 t" });
    const report = await callers.engineer.siteReports.get({ ...at(), reportId: day });
    expect(report.labour.map(row => `${row.companyId}|${row.labourRoleId}=${row.headcount}`).sort()).toEqual([`${company.main}|${role.labourer}=4`, `${company.main}|${indirect.id}=2`, `${omega.id}|${role.labourer}=3`].sort());
    expect(report.equipment.map(row => [row.equipmentId, row.count]).sort()).toEqual([[machine.crane, 1], [truck.id, 1]].sort());
    const [[audit]] = await connection.query<{ metadata: string; actorUserId: number }[]>("SELECT metadata, actorUserId FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'site_report.document_imported'", [tenantId, day]);
    expect(audit.actorUserId).toBe(ids.engineer);
    expect(JSON.parse(audit.metadata)).toMatchObject({ listsPermission: false, added: { companies: [{ id: omega.id, name: "Sub Omega (example)" }], roles: [], equipment: [{ id: truck.id, name: "Boom truck (example)" }] } });
    // and the second import of the same names goes under what was added — no second copy
    const again = b64(await buildReportDocx({ date: "14/Dec/2026", companies: [["Main Builder (example)", 5, 2], ["Sub Omega (example)", 3, 0]], equipment: [["Boom truck (example)", "20 t", 2]] }));
    const second = await callers.engineer.siteReports.documentPreview({ ...at(), reportId: day, fileName: "again.docx", fileBase64: again, locale: "en", labourMode: "replace" });
    expect(second.manpower.companies[1]).toMatchObject({ decision: "matched", match: { id: omega.id } });
    expect(second.manpower.roles.find(item => item.category === "indirect")).toMatchObject({ decision: "matched", match: { id: indirect.id } });
    expect(second.equipment.rows[0]).toMatchObject({ decision: "matched", match: { id: truck.id } });
  });

  it("refused: another company, another project, a reader, a report that is not the caller's, a sent report, a file that is not a report, a file too large", async () => {
    const fileBase64 = b64(await buildReportDocx());
    const before = await snapshot(reportId);
    const input = { reportId, fileName: "d.docx", fileBase64 };
    expect(await code(callers.otherOwner.siteReports.documentPreview({ ...at(), ...input }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(callers.otherOwner.siteReports.documentImport({ tenantId: otherTenantId, projectId: A, ...input }))).toBe("PROJECT_OS_PROJECT_NOT_FOUND");
    expect(await code(callers.reader.siteReports.documentImport({ ...at(), ...input }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callers.engineer.siteReports.documentImport({ ...at(B), ...input }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callers.lead.siteReports.documentPreview({ ...at(), ...input }))).toBe("PROJECT_OS_SITE_REPORT_NOT_FOUND");
    expect(await code(callers.engineer.siteReports.documentImport({ ...at(), ...input, reportId: lockedReport }))).toBe("PROJECT_OS_SITE_REPORT_LOCKED");
    const notReport = { ...at(), ...input, fileBase64: Buffer.from("plain text, not a report").toString("base64") };
    expect((await callers.engineer.siteReports.documentPreview(notReport)).errors).toEqual([{ code: "NOT_A_DOCUMENT", detail: "d.docx" }]);
    expect(await code(callers.engineer.siteReports.documentImport(notReport))).toBe("PROJECT_OS_DAILY_DOC_FILE_INVALID");
    expect(await code(callers.engineer.siteReports.documentPreview({ ...at(), ...input, fileBase64: Buffer.alloc(3 * 1024 * 1024 + 10, 1).toString("base64") }))).toBe("PROJECT_OS_DAILY_DOC_FILE_TOO_LARGE");
    expect(await snapshot(reportId)).toBe(before);
    expect(await audits(lockedReport)).toBe(0);
  });
});
