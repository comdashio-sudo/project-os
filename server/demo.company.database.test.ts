import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { process.env.JWT_SECRET ||= "demo-company-test-only-secret-0123456789"; }); // the sign-in check below signs a session; the suite must not depend on the shell having set one
import fixtureDb, { type Connection } from "./testing/pgCompat";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { wbsProgressFromPmc } from "./domain/pmcEvmBridge";
import { sdk } from "./_core/sdk";
import { DEMO_PEOPLE } from "../scripts/demo/demoData";
const DEMO_PEOPLE_COUNT = DEMO_PEOPLE.length;

// Work order 15, item 1: the demonstration company "شركة العرض" is built on a real database, is built once, touches no other company, is complete enough to sell with,
// and is erased by the platform's audited erasure with a verification that nothing of it is left. The seed runs as the OWNER role (it is a setup script, like a migration);
// what the people see is then asked through the platform's own procedures, each as the person of that level.
const ownerUrl = process.env.TEST_DATABASE_URL;
const run = ownerUrl && isTestDatabaseUrl(ownerUrl);
if (run) process.env.DATABASE_URL = ownerUrl; // the seed script writes directly, which row-level security would refuse for the application role

describe.skipIf(!run)("the demonstration company", () => {
  let connection: Connection;
  let seed: typeof import("../scripts/demo/demoCompany");
  let routers: typeof import("./routers");
  const OWNER = "demo.admin@example.test";
  const asPerson = async (email: string) => {
    const [[row]] = await connection.query<{ id: number; openId: string; name: string; email: string }[]>("SELECT id, openId, name, email FROM users WHERE email = ?", [email]);
    return routers.appRouter.createCaller({ user: { ...row, loginMethod: "email", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} }, res: {} } as never);
  };
  let tenantId = ""; let projectId = ""; let warehouseId = ""; let project2Id = ""; let reportsMode: { reports: number; weeks: string[]; wirs: number; rfis: number; days: string[] } | undefined; let weightsMode: { imports: Array<{ newlyReceived: number }> } | undefined;
  const count = async (table: string, extra = "") => Number(((await connection.query<{ n: number }[]>(`SELECT count(*)::int AS n FROM ${table} WHERE tenantId = ? ${extra}`, [tenantId]))[0][0]).n);

  // a storage service for the whole suite (the S3 test server, loopback): the consultant's exports and the photos are files, and an import record points at its file
  let s3: import("./testing/fakeS3").FakeS3 | undefined; let savedEnv: Record<string, unknown> = {};
  beforeAll(async () => {
    const { startFakeS3 } = await import("./testing/fakeS3"); const { ENV } = await import("./_core/env");
    s3 = await startFakeS3(); savedEnv = { ...ENV };
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(ownerUrl!);
    seed = await import("../scripts/demo/demoCompany");
    routers = await import("./routers");
    await seed.deleteDemoCompany({ ownerEmail: OWNER }).catch(() => undefined); // a leftover from an interrupted run
  }, 120_000);
  afterAll(async () => {
    await seed.deleteDemoCompany({ ownerEmail: OWNER }).catch(() => undefined); await connection.end();
    const { ENV } = await import("./_core/env"); Object.assign(ENV, savedEnv); await s3?.close();
  }, 120_000);

  it("is built once, with everything a presentation needs", async () => {
    const [before] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM companies WHERE slug <> 'demo-show-company'");
    const result = await seed.seedDemoCompany({ ownerEmail: OWNER });
    expect(result.created).toBe(true);
    tenantId = result.tenantId; projectId = result.projectId!;
    if (result.created) { project2Id = result.project2Id; reportsMode = result.reportsMode; weightsMode = result.weightsMode; }
    const [[wh]] = await connection.query<{ id: string }[]>("SELECT id FROM project_warehouses WHERE tenantId = ? AND code = 'WH-MAIN'", [tenantId]); warehouseId = wh.id;
    expect(await count("pmc_units")).toBe(500 + 24);
    expect(await count("site_daily_reports")).toBeGreaterThanOrEqual(55);
    expect(await count("consultant_submittals")).toBeGreaterThanOrEqual(40);
    const [codes] = await connection.query<{ replyCode: string }[]>("SELECT DISTINCT replyCode FROM consultant_submittals WHERE tenantId = ? AND replyCode IS NOT NULL ORDER BY 1", [tenantId]);
    expect(codes.map(row => (row as unknown as { replyCode: string }).replyCode)).toEqual(["A", "B", "C", "D"]);
    expect(await count("pmc_inspection_requests")).toBeGreaterThanOrEqual(30);
    expect(await count("ncrs")).toBe(12);
    expect(await count("material_issues")).toBeGreaterThanOrEqual(100);
    expect(await count("warehouse_inventory_transactions")).toBeGreaterThanOrEqual(100);
    expect(await count("master_plan_spatial_entities")).toBe(525);
    expect(await count("contracts")).toBeGreaterThanOrEqual(5);
    expect(await count("change_requests")).toBe(2);
    expect(await count("project_commercial_invoices")).toBe(3);
    const [[snapshots]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM evm_snapshots WHERE tenantId = ? AND projectId = ?", [tenantId, projectId]);
    expect(Number(snapshots.n)).toBe(3);
    // work order 17, item 4: human resources, "my indicators", photos (only with a storage service), knowledge
    expect(await count("employees")).toBe(DEMO_PEOPLE_COUNT + 6); // the people of the demonstration (Q-55 (3) added the safety engineer and the operations manager) and six of the site's workforce
    expect(await count("employee_attendance")).toBeGreaterThanOrEqual(150);
    expect(await count("knowledge_articles", "AND status = 'published'")).toBe(5);
    const photos = await count("site_daily_report_photos");
    // with a storage service every stored-file row points at a file that is there (photos, the consultant's exports)
    expect(photos).toBeGreaterThan(0);
    const [keys] = await connection.query<{ k: string }[]>("SELECT storageKey AS k FROM site_daily_report_photos WHERE tenantId = ? UNION ALL SELECT fileKey AS k FROM data_imports WHERE tenantId = ? AND fileKey IS NOT NULL", [tenantId, tenantId]);
    for (const { k } of keys) expect(s3!.objects.has(k), `${k} among ${Array.from(s3!.objects.keys()).slice(0, 3).join(" , ")}`).toBe(true);
    const [[linked]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM employees WHERE tenantId = ? AND linkedUserId IS NOT NULL", [tenantId]);
    expect(Number(linked.n)).toBe(DEMO_PEOPLE_COUNT); // every person of the demonstration has an employee record linked to their account
    for (const email of ["site.engineer.1@show.example.test", "site.engineer.2@show.example.test", "quality.manager@show.example.test"]) {
      const mine = await (await asPerson(email)).performance.get({ tenantId, projectId });
      expect(mine.employee.isOwn, email).toBe(true);
      expect(mine.metrics.sources.length, `${email} has records behind "my indicators"`).toBeGreaterThan(0);
    }
    const [after] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM companies WHERE slug <> 'demo-show-company'");
    expect(after[0].n).toBe(before[0].n); // no other company was created, changed or removed
  }, 180_000);

  // Q-55 batch 2: the second project is the «reports mode» demonstration — three weeks of approved daily reports, each week's and the month's report
  // computed from them by the platform's own period engine (what the report says = what the dailies add up to), and the day's export opens
  it("Q-55 (2): the reports-mode project — every working day of three weeks approved, and the week and month the engine computes are the dailies' own sums", async () => {
    expect(reportsMode, "the seed reports what it built").toBeDefined();
    const { days, weeks } = reportsMode!;
    expect(days.length).toBeGreaterThanOrEqual(14); // three weeks of Sunday-to-Thursday, today left out
    const p2 = (sql: string) => `${sql} AND projectId = '${project2Id}'`;
    expect(await count("site_daily_reports", p2("AND status = 'approved'"))).toBe(days.length);
    expect(await count("site_daily_reports", p2("AND status <> 'approved'"))).toBe(0);
    for (const table of ["site_daily_report_labour", "site_daily_report_equipment", "site_daily_report_hse", "site_daily_report_tomorrow"]) expect(await count(table, p2("")), table).toBeGreaterThanOrEqual(days.length);
    expect(await count("site_daily_report_materials", p2(""))).toBeGreaterThan(0);
    expect(await count("site_daily_report_obstacles", p2(""))).toBeGreaterThan(0);
    expect(await count("project_companies", p2(""))).toBe(3); // the main contractor and two subcontractors
    expect(await count("weekly_reports", p2(""))).toBe(weeks.length);
    const pm = await asPerson("project.manager@show.example.test");
    for (const weekStart of weeks) {
      expect(new Date(`${weekStart}T00:00:00Z`).getUTCDay(), `${weekStart} is the Saturday the weekly page opens on`).toBe(6);
      const week = await pm.reportPeriods.get({ tenantId, projectId: project2Id, kind: "week", anchor: weekStart });
      const { start, end } = week.period;
      const inWeek = days.filter(day => day >= start && day <= end);
      expect(week.reports.map(report => report.date).sort(), weekStart).toEqual(inWeek);
      expect(week.missingWorkingDays.filter(day => day >= days[0] && day <= days[days.length - 1]), `no working day missing in ${weekStart}`).toEqual([]);
      const [[labour]] = await connection.query<{ n: number }[]>("SELECT coalesce(sum(l.headcount), 0)::int AS n FROM site_daily_report_labour l JOIN site_daily_reports r ON r.id = l.reportId WHERE r.tenantId = ? AND r.projectId = ? AND r.status = 'approved' AND r.reportDate BETWEEN ? AND ?", [tenantId, project2Id, start, end]);
      expect(week.labour.period.direct + week.labour.period.indirect, `labour ${weekStart}`).toBe(Number(labour.n));
      const [[wir]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_inspection_requests WHERE tenantId = ? AND projectId = ? AND ((requestedAt AT TIME ZONE 'UTC') + interval '3 hours')::date BETWEEN ? AND ?", [tenantId, project2Id, start, end]);
      expect(week.quality.wir.A + week.quality.wir.B + week.quality.wir.C + week.quality.wir.pending, `WIR ${weekStart}`).toBe(Number(wir.n));
      const [[nearMiss]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM site_daily_report_hse h JOIN site_daily_reports r ON r.id = h.reportId WHERE r.tenantId = ? AND r.projectId = ? AND r.status = 'approved' AND h.kind = 'near_miss' AND r.reportDate BETWEEN ? AND ?", [tenantId, project2Id, start, end]);
      expect(week.safety.near_miss, `near misses ${weekStart}`).toBe(Number(nearMiss.n));
      expect(week.equipment.length, `plant ${weekStart}`).toBeGreaterThan(0);
      // the activity table: each of the project's three activities has a planned and an actual for the week, equal to its approved lines' sums
      const [activitySums] = await connection.query<{ id: string; planned: string; actual: string }[]>("SELECT l.pmcActivityDefinitionId AS id, sum(l.plannedQuantity)::text AS planned, sum(l.actualQuantity)::text AS actual FROM site_daily_report_lines l JOIN site_daily_reports r ON r.id = l.reportId WHERE r.tenantId = ? AND r.projectId = ? AND r.status = 'approved' AND l.pmcActivityDefinitionId IS NOT NULL AND r.reportDate BETWEEN ? AND ? GROUP BY 1", [tenantId, project2Id, start, end]);
      expect(activitySums.length, `activities ${weekStart}`).toBe(3);
      for (const row of activitySums) {
        const figure = week.activities.find(activity => activity.activityId === row.id)!;
        expect([figure.period.planned, figure.period.actual], `activity ${row.id} ${weekStart}`).toEqual([Number(row.planned), Number(row.actual)]);
      }
      // the narrative the manager wrote over that week
      expect((await pm.reportPeriods.weekly({ tenantId, projectId: project2Id, weekStart })).report?.summary, weekStart).toMatch(/\(عرض\)/);
    }
    // the month of the latest report: every approved report of that month, no more and no fewer
    const month = days[days.length - 1].slice(0, 7);
    const monthly = await pm.reportPeriods.monthly({ tenantId, projectId: project2Id, month });
    expect(monthly.reports.map(report => report.date).sort()).toEqual(days.filter(day => day.startsWith(month)));
    // the dailies were prepared by the site engineer and approved by the project manager, through the chain
    const [chain] = await connection.query<{ preparer: string; reviewer: string }[]>("SELECT DISTINCT p.email AS preparer, v.email AS reviewer FROM site_daily_reports r JOIN users p ON p.id = r.preparedByUserId JOIN users v ON v.id = r.reviewedByUserId WHERE r.tenantId = ? AND r.projectId = ?", [tenantId, project2Id]);
    expect(chain).toEqual([{ preparer: "site.engineer.2@show.example.test", reviewer: "project.manager@show.example.test" }]);
  }, 120_000);

  it("Q-55 (1): the weights-mode project — two languages, QC receipts, the site's list linked, two consultant exports, and a comparison that is the cells' own difference", async () => {
    const pm = await asPerson("project.manager@show.example.test");
    const scope = { tenantId, projectId };
    // the catalogue in two languages, a WIR number on every activity
    expect(await count("pmc_activity_definitions", `AND projectId = '${projectId}' AND (nameEn IS NULL OR wirCode IS NULL)`)).toBe(0);
    expect(await count("pmc_activity_groups", `AND projectId = '${projectId}' AND nameEn IS NULL`)).toBe(0);
    // QC receipts: some, and only on work the site has completed
    expect(await count("pmc_qc_receipts", `AND projectId = '${projectId}'`)).toBeGreaterThan(500);
    const [[orphanReceipts]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_qc_receipts r LEFT JOIN pmc_unit_activity_progress p ON p.unitId = r.unitId AND p.activityDefinitionId = r.activityDefinitionId WHERE r.tenantId = ? AND (p.status IS NULL OR p.status <> 'COMPLETE')", [tenantId]);
    expect(Number(orphanReceipts.n)).toBe(0);
    // two exports imported a week apart, the second bringing new receipts; the two columns whose WIR differs were matched by the owner
    const [imports] = await connection.query<{ summaryJson: string }[]>("SELECT summaryJson FROM data_imports WHERE tenantId = ? AND projectId = ? AND moduleCode = 'pmcConsultant' ORDER BY createdAt", [tenantId, projectId]);
    expect(imports).toHaveLength(2);
    expect(weightsMode!.imports[1].newlyReceived).toBeGreaterThan(0);
    const columns = await pm.pmcSite.consultantColumns(scope);
    expect(columns).toHaveLength(12);
    expect(columns.filter(column => column.linkMethod === "owner")).toHaveLength(2);
    // the comparison the screen shows is the difference of the stored cells: site done (done, inspection requested, QC approved) against the consultant's latest state
    const comparison = await pm.pmcSite.comparison({ ...scope, limit: 1 });
    expect(comparison.notCompared).toBe(0);
    const [[expected]] = await connection.query<{ siteDone: number; received: number }[]>(
      `SELECT count(*) FILTER (WHERE s.status IN ('DONE','INSPECTION_REQUESTED','QC_APPROVED') AND COALESCE(c.status, 'NOT_RECEIVED') = 'NOT_RECEIVED')::int AS "siteDone",
              count(*) FILTER (WHERE c.status = 'RECEIVED' AND (s.status IS NULL OR s.status NOT IN ('DONE','INSPECTION_REQUESTED','QC_APPROVED')))::int AS "received"
       FROM pmc_units u CROSS JOIN pmc_site_activities a
       JOIN pmc_site_activity_links l ON l.siteActivityId = a.id AND l.confirmed
       JOIN pmc_consultant_columns k ON k.projectId = u.projectId AND k.activityCode = l.activityCode
       LEFT JOIN pmc_site_cells s ON s.unitId = u.id AND s.siteActivityId = a.id
       LEFT JOIN pmc_consultant_cells c ON c.unitId = u.id AND c.columnId = k.id
       WHERE u.tenantId = ? AND u.projectId = ? AND a.projectId = u.projectId`, [tenantId, projectId]);
    expect(comparison.totals).toEqual({ siteDoneNotReceived: Number(expected.siteDone), receivedNotDone: Number(expected.received) });
    expect(comparison.totals.siteDoneNotReceived).toBeGreaterThan(0);
    expect(comparison.totals.receivedNotDone).toBeGreaterThan(0);
    // a sound project with a few problems in sight (adviser, I57): between 8 and 12 villas the stall rule calls stalled — the rule unchanged, its default threshold
    const stalled = await pm.pmc.stalledUnits(scope);
    const stopped = stalled.counts.stalled + stalled.counts.long;
    expect(stopped).toBeGreaterThanOrEqual(8);
    expect(stopped).toBeLessThanOrEqual(12);
    expect(weightsMode.stalled.kept).toBe(stopped);
    // NEGATIVE: a consultant column left unmatched is not compared (never guessed), and the count of what is not compared says so
    const owner = await asPerson(OWNER);
    const matched = columns.find(column => column.linkMethod === "owner")!;
    await owner.pmcSite.linkConsultantColumns({ ...scope, links: [{ columnId: matched.id, activityCode: null }] });
    expect((await pm.pmcSite.comparison({ ...scope, limit: 1 })).notCompared).toBeGreaterThan(0);
    await owner.pmcSite.linkConsultantColumns({ ...scope, links: [{ columnId: matched.id, activityCode: matched.activityCode }] });
    expect((await pm.pmcSite.comparison({ ...scope, limit: 1 })).totals).toEqual(comparison.totals);
  });

  it("Q-55 (3a): the safety engineer's register (incidents, permits, rates) and the project manager's meetings with their minutes and actions, through the platform's own procedures", async () => {
    const scope = { tenantId, projectId };
    const pm = await asPerson("project.manager@show.example.test");
    // the register is the reports-mode project's (its dailies give the man-hours), read by the safety engineer who keeps it
    const register = await (await asPerson("safety.engineer@show.example.test")).safety.register({ tenantId, projectId: project2Id });
    expect(register.incidents.map(incident => incident.incidentNumber).sort()).toEqual(["INC-001", "INC-002", "INC-003", "INC-004"]);
    expect(register.incidents.filter(incident => incident.status === "closed")).toHaveLength(2);
    expect(register.permits.map(permit => permit.permitNumber).sort()).toEqual(["PTW-101", "PTW-102", "PTW-103", "PTW-104", "PTW-105"]);
    expect(register.permits.filter(permit => permit.state === "closed")).toHaveLength(2);
    // the man-hours of the reports-mode project's approved dailies make the rates real numbers: one lost-time incident, which is also the one recordable (a first-aid case is not recordable)
    expect(register.rates.manHours).toBeGreaterThan(0);
    expect(register.rates).toMatchObject({ lostTime: 1, recordable: 1 });
    expect(register.rates.ltifr).toBeGreaterThan(0);
    // every incident is the safety engineer's, as the audit trail says
    const [[hse]] = await connection.query<{ id: number }[]>("SELECT id FROM users WHERE email = ?", ["safety.engineer@show.example.test"]);
    const [[recorded]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND actorUserId = ? AND entityType IN ('safety_incident', 'work_permit')", [tenantId, hse.id]);
    expect(recorded.n).toBeGreaterThanOrEqual(4 + 5);
    const meetings = await pm.meetings.list(scope);
    expect(meetings).toHaveLength(3);
    expect(meetings.filter(meeting => meeting.status === "issued")).toHaveLength(2);
    expect(meetings.reduce((sum, meeting) => sum + meeting.openActions, 0)).toBe(5);
    const first = await pm.meetings.get({ ...scope, meetingId: meetings.find(meeting => meeting.title.startsWith("اجتماع التقدم"))!.id });
    expect(first.items).toHaveLength(3);
    // the operations manager reads every project of the company, the safety engineer only this one
    const ops = await asPerson("operations.manager@show.example.test");
    expect((await ops.operations.overview({ tenantId })).projects.length).toBeGreaterThanOrEqual(2);
    // NEGATIVE: the operations manager writes no safety record (no project.hse.manage)
    // (review of #530) the refusal is for the missing project.hse.manage, not any other error
    await expect(ops.safety.recordIncident({ ...scope, incidentNumber: "INC-X", occurredOn: "2026-01-01", kind: "near_miss", title: "x (عرض)", description: "x (عرض)" })).rejects.toMatchObject({ message: "PROJECT_OS_PERMISSION_DENIED" });
  });

  it("Q-55 (3b): every role template has a made-up account in the demonstration, a member of the company with that role", async () => {
    const { operationalRoleDefinitions } = await import("./domain/operationalRoles");
    const templates = operationalRoleDefinitions.map(role => role.code).filter(code => code !== "TENANT_OWNER");
    expect(templates.filter(code => !DEMO_PEOPLE.some(person => person.role === code))).toEqual([]);
    const [rows] = await connection.query<{ email: string; code: string; scopeType: string }[]>(
      `SELECT u.email, r.code, mr.scopeType FROM memberships m JOIN users u ON u.id = m.userId JOIN membership_roles mr ON mr.membershipId = m.id JOIN roles r ON r.id = mr.roleId
       WHERE m.tenantId = ? AND m.status = 'active'`, [tenantId]);
    // the role at the level the person is shown at (a company role given on a project, or the reverse, would show a different page set)
    for (const person of DEMO_PEOPLE) expect(rows.some(row => row.email === person.email && row.code === person.role && row.scopeType === person.scope), `${person.email} as ${person.role} on ${person.scope}`).toBe(true);
    // every one of them is an obviously made-up address
    expect(DEMO_PEOPLE.every(person => person.email.endsWith("@show.example.test"))).toBe(true);
  });

  it("Q-55 (3b): contractor work confirmations on SC-002 — two approved by the contracts manager and pulled into draft IPC-004 (priced from the BOQ), one sent back with its reason, one waiting; NEGATIVE: the site engineer cannot approve", async () => {
    const site = await asPerson("site.engineer.1@show.example.test");
    const listed = await site.workConfirmations.list({ tenantId, projectId });
    expect(listed.map(item => [item.number, item.status, item.subcontractCode]).sort()).toEqual([["WC-001", "approved", "SC-002"], ["WC-002", "approved", "SC-002"], ["WC-003", "rejected", "SC-002"], ["WC-004", "submitted", "SC-002"]]);
    // the separation of duties held: nobody reviewed what they prepared; the one sent back says why
    expect(listed.filter(item => item.reviewedByUserId !== null && item.reviewedByUserId === item.preparedByUserId)).toEqual([]);
    expect(listed.find(item => item.number === "WC-003")!.rejectionReason).toBeTruthy();
    const pulled = listed.filter(item => item.certificateId);
    expect(pulled.map(item => item.number).sort()).toEqual(["WC-001", "WC-002"]);
    const contracts = await asPerson("contracts.manager@show.example.test");
    const certificates = await contracts.subcontracts.listCertificates({ tenantId, projectId, subcontractId: pulled[0].subcontractId });
    const ipc = certificates.find(item => item.certificateNumber === "IPC-004")!;
    expect(ipc.status).toBe("draft");
    expect(ipc.id).toBe(pulled[0].certificateId);
    // one line per BOQ item: 12 + 15 of BOQ-08 and 9 + 11 of BOQ-09, each at its BOQ rate
    expect(ipc.lines.map(line => Number(line.currentQuantity)).sort((x, y) => x - y)).toEqual([20, 27]);
    expect(ipc.lines.every(line => Number(line.unitRate) > 0 && Math.abs(Number(line.currentAmount) - Number(line.currentQuantity) * Number(line.unitRate)) < 0.01)).toBe(true);
    const waiting = listed.find(item => item.number === "WC-004")!;
    await expect(site.workConfirmations.transition({ tenantId, projectId, confirmationId: waiting.id, nextStatus: "approved" })).rejects.toThrow();
    expect((await site.workConfirmations.list({ tenantId, projectId })).find(item => item.number === "WC-004")!.status).toBe("submitted");
  });

  it("Q-55 (3b): the live schedule in PRJ-DEMO-3 — a baseline from a P6 file and two updates the planning engineer saved; the other projects' activities untouched; NEGATIVE: a site engineer of the first project does not read it", async () => {
    const owner = await asPerson(OWNER);
    const project3 = (await owner.projects.list({ tenantId })).find(item => item.code === "PRJ-DEMO-3")!;
    expect(project3).toBeTruthy();
    // read as the owner: the planning engineer's role template holds the schedule's write (project.schedule.manage) but not project.read, which the screen asks
    const live = await owner.schedule.live({ tenantId, projectId: project3.id });
    expect(live.baseline).toMatchObject({ source: "p6_import", isBaseline: true, activityCount: 16 });
    expect(live.snapshots.map(item => item.source)).toEqual(["p6_update", "p6_update", "p6_import"]); // newest first; the «before» copies are left out of the list
    expect(live.summary).toMatchObject({ activities: 16, started: 6, finished: 5, lateFinishing: 5 });
    expect(live.rows.every(row => row.inBaseline)).toBe(true);
    expect(live.summary.critical).toBeGreaterThan(0);
    // the two projects' own figures are untouched: no activity of the P6 file is in them
    const [[foreign]] = await connection.query<{ n: number }[]>("SELECT COUNT(*)::int AS n FROM activities WHERE tenantId = ? AND projectId IN (?, ?) AND code LIKE 'D3-%'", [tenantId, projectId, project2Id]);
    expect(Number(foreign.n)).toBe(0);
    await expect((await asPerson("site.engineer.1@show.example.test")).schedule.live({ tenantId, projectId: project3.id })).rejects.toThrow();
  });

  it("Q-55 (3b): the planning centre — twelve assumptions (ten approved by someone other than their writer), three competitors and their SWOT, five opportunities, four goals and six initiatives", async () => {
    const owner = await asPerson(OWNER);
    const assumptions = await owner.strategy.assumptions({ tenantId });
    expect(assumptions).toHaveLength(12);
    expect(assumptions.filter(item => item.status === "approved")).toHaveLength(10);
    expect(assumptions.filter(item => item.status === "pending")).toHaveLength(1);
    expect(assumptions.filter(item => item.module === "market")).toHaveLength(6);
    // the separation of duties held: whoever approved an assumption neither wrote nor sent it
    const [approvals] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM strategy_assumptions WHERE tenantId = ? AND status = 'approved' AND (approvedByUserId = createdByUserId OR approvedByUserId = submittedByUserId)", [tenantId]);
    expect(approvals[0].n).toBe(0);
    expect(await owner.strategy.competitors({ tenantId })).toHaveLength(3);
    expect((await owner.strategy.swot({ tenantId })).length).toBe(7);
    const opportunities = await owner.strategy.opportunities({ tenantId });
    expect(opportunities.map(item => item.status).sort()).toEqual(["lost", "open", "submitted", "submitted", "won"]);
    const pipeline = await owner.strategy.pipeline({ tenantId });
    expect(pipeline).toBeTruthy();
    expect(await owner.strategy.goals({ tenantId })).toHaveLength(4);
    expect(await owner.strategy.initiatives({ tenantId })).toHaveLength(6);
    // the board member reads the centre and approves, and enters nothing (NEGATIVE: no strategy.manage)
    const board = await asPerson("board.member@show.example.test");
    expect(await board.strategy.assumptions({ tenantId })).toHaveLength(12);
    await expect(board.strategy.createAssumption({ tenantId, code: "X-NOPE", name: "لا (عرض)", unit: "percent", sourceType: "management", confidence: "low", reviewFrequency: "annual", values: { conservative: 1, base: 2, optimistic: 3 } })).rejects.toThrow();
  });

  it("Q-55 (2): the latest report of the reports-mode project exports as Word, with its parties and its sections", async () => {
    const { startFakeS3 } = await import("./testing/fakeS3"); const { ENV } = await import("./_core/env"); const JSZip = (await import("jszip")).default;
    const s3 = await startFakeS3();
    const saved = { ...ENV };
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    try {
      const [[latest]] = await connection.query<{ id: string }[]>("SELECT id FROM site_daily_reports WHERE tenantId = ? AND projectId = ? ORDER BY reportDate DESC LIMIT 1", [tenantId, project2Id]);
      const file = await (await asPerson("project.manager@show.example.test")).siteReports.export({ tenantId, projectId: project2Id, reportId: latest.id, format: "docx", locale: "ar" });
      const zip = await JSZip.loadAsync(Buffer.from(await (await fetch(file.url)).arrayBuffer()));
      const text = (await zip.file("word/document.xml")!.async("string")).replace(/<[^>]+>/g, "");
      for (const phrase of ["التقرير اليومي", "مالك المبنى (عرض)", "استشاري العرض أ", "شركة العرض — المقاول الرئيسي", "مقاول الكهروميكانيك (عرض)", "العمالة", "المعدات", "السلامة والصحة المهنية", "خطة الغد", "RPT-"]) expect(text, phrase).toContain(phrase);
    } finally { Object.assign(ENV, saved); await s3.close(); }
  }, 60_000);

  it("a second run changes nothing: still one company, the same rows", async () => {
    const rows = await count("pmc_units"); const reports = await count("site_daily_reports"); const labour = await count("site_daily_report_labour"); const weekly = await count("weekly_reports");
    const again = await seed.seedDemoCompany({ ownerEmail: OWNER });
    expect(again.created).toBe(false);
    expect(again.tenantId).toBe(tenantId);
    const [companies] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM companies WHERE slug = 'demo-show-company'");
    expect(companies[0].n).toBe(1);
    expect(await count("pmc_units")).toBe(rows); expect(await count("site_daily_reports")).toBe(reports);
    expect(await count("site_daily_report_labour")).toBe(labour); expect(await count("weekly_reports")).toBe(weekly); // Q-55 (2): the reports-mode project is not built twice
  }, 60_000);

  it("each level sees its own answers, and the figures agree with each other", async () => {
    const board = await asPerson("board.member@show.example.test"); const pmo = await asPerson("portfolio.lead@show.example.test");
    const pm = await asPerson("project.manager@show.example.test"); const keeper = await asPerson("warehouse.keeper@show.example.test");
    const company = await board.scopes.company({ tenantId });
    expect(company.readOnly).toBe(true);
    expect(company.projects.map(item => item.code)).toEqual(["PRJ-DEMO-1", "PRJ-DEMO-2", "PRJ-DEMO-3"]); // the third: the live schedule's own project (I57, 08:41)
    const portfolio = await pmo.scopes.portfolio({ tenantId });
    expect(portfolio.totals.projectCount).toBe(2);
    const project = (await pm.scopes.project({ tenantId, projectId })).project;
    const evm = project.evm as { cpi: number; spi: number; ev: number; ac: number; bac: number; eac: number };
    expect(evm.bac).toBe(380_000_000);
    expect(evm.cpi).toBeGreaterThan(0.9); expect(evm.cpi).toBeLessThan(1);
    expect(evm.spi).toBeGreaterThan(0.8); expect(evm.spi).toBeLessThan(1);
    expect((project.progress as { percent: number }).percent).toBeGreaterThan(14); expect((project.progress as { percent: number }).percent).toBeLessThan(19);
    // owner's order 16-12: the demo's WBS items carry progress (the bridge), so EV is measured; the schedule indicator is the weights board's own SPI
    expect((project.evm as { measured: boolean }).measured).toBe(true);
    const boardKpi = (await pm.pmc.progressBoard({ tenantId, projectId })).kpi;
    expect(project.schedule).toMatchObject({ planned: boardKpi.plannedToday, actual: boardKpi.actual, spi: boardKpi.spi });
    if ("measuredAt" in project.schedule) { expect(Number.isNaN(Date.parse(project.schedule.measuredAt))).toBe(false); expect(project.schedule.evLink.total).toBeGreaterThan(0); expect(project.schedule.evLink.linked).toBeLessThanOrEqual(project.schedule.evLink.total); } else throw new Error("schedule unavailable");
    // the profit the board sees is the adjusted contract (450 M + the approved 9 M change) less the forecast at completion, to the cent
    const expected = Math.round((459_000_000 - evm.eac) * 100) / 100;
    expect((project.expectedProfit as { value: number }).value).toBeCloseTo(expected, 1);
    const board1 = company.projects.find(item => item.code === "PRJ-DEMO-1")!;
    expect((board1.expectedProfit as { value: number }).value).toBeCloseTo(expected, 1);
    expect(company.totals.stockValue).toBeGreaterThan(0);
    expect(company.totals.materialsBelowReorder).toBeGreaterThanOrEqual(1);
    const store = await keeper.scopes.warehouse({ tenantId, projectId, warehouseId });
    expect(store.totals.materials).toBeGreaterThanOrEqual(5);
    // narrower people are refused the wider level
    await expect(pm.scopes.company({ tenantId })).rejects.toThrow();
    await expect(keeper.scopes.project({ tenantId, projectId })).rejects.toThrow();
  }, 60_000);

  it("the progress the project carries is what the platform's own bridge computes from the cells (no jump on the first real change)", async () => {
    const [defs] = await connection.query<{ id: string; modelCode: string; weightPercent: number; wbsItemId: string }[]>("SELECT id, modelCode, weightPercent, wbsItemId FROM pmc_activity_definitions WHERE tenantId = ? AND projectId = ? AND wbsItemId IS NOT NULL", [tenantId, projectId]);
    const [units] = await connection.query<{ id: string; modelCode: string }[]>("SELECT id, modelCode FROM pmc_units WHERE tenantId = ? AND projectId = ?", [tenantId, projectId]);
    const [cells] = await connection.query<{ unitId: string; definitionId: string; status: "COMPLETE" }[]>("SELECT unitId, activityDefinitionId AS definitionId, status FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, projectId]);
    const computed = wbsProgressFromPmc({ units: units.map(unit => ({ id: unit.id, modelCode: unit.modelCode, weight: 1 })), definitions: defs.map(item => ({ id: item.id, modelCode: item.modelCode, weightPercent: Number(item.weightPercent), wbsItemId: item.wbsItemId })), cells, factors: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 1 } });
    const [latest] = await connection.query<{ wbsItemId: string; progressPercent: number }[]>("SELECT DISTINCT ON (wbsItemId) wbsItemId, progressPercent FROM progress_entries WHERE tenantId = ? AND projectId = ? AND status = 'submitted' ORDER BY wbsItemId, measuredAt DESC", [tenantId, projectId]);
    expect(latest.length).toBeGreaterThanOrEqual(5); // a package nobody has started has no entry
    for (const row of latest) expect(Number(row.progressPercent)).toBeCloseTo(computed.get(row.wbsItemId)!, 2);
  }, 60_000);

  it("NEGATIVE: the erasure refuses a company that has someone in it who is not the demonstration's own, and changes nothing", async () => {
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('demo-stranger', 'Stranger', 'stranger@elsewhere.example.test', 'user') ON CONFLICT DO NOTHING");
    const [[stranger]] = await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'demo-stranger'");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES (gen_random_uuid(), ?, ?, 'active')", [tenantId, stranger.id]);
    const rows = await count("pmc_units");
    await expect(seed.deleteDemoCompany({ ownerEmail: OWNER })).rejects.toThrow(/not the demonstration's own/);
    expect(await count("pmc_units")).toBe(rows);
    await connection.query("DELETE FROM memberships WHERE tenantId = ? AND userId = ?", [tenantId, stranger.id]);
    await connection.query("DELETE FROM users WHERE id = ?", [stranger.id]);
  }, 60_000);

  it("work order 17: the owner is a member of this company alone; erasing it removes the membership, never the person, and they can still sign in", async () => {
    const [[ownerBefore]] = await connection.query<{ id: number; openId: string; name: string; email: string; role: string }[]>("SELECT id, openId, name, email, role FROM users WHERE email = ?", [OWNER]);
    const [[others]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM memberships WHERE userId = ? AND tenantId <> ?", [ownerBefore.id, tenantId]);
    expect(others.n, "the owner belongs to the demonstration company only").toBe(0);
    const token = await sdk.issueSession(ownerBefore.openId, { name: ownerBefore.name });
    const result = await seed.deleteDemoCompany({ ownerEmail: OWNER });
    expect(result).toMatchObject({ deleted: true, verification: "PASS" });
    // the person: the very same row, untouched
    const [[ownerAfter]] = await connection.query<{ id: number; openId: string; name: string; email: string; role: string }[]>("SELECT id, openId, name, email, role FROM users WHERE id = ?", [ownerBefore.id]);
    expect(ownerAfter).toEqual(ownerBefore);
    const [[memberships]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM memberships WHERE userId = ?", [ownerBefore.id]);
    expect(memberships.n, "the membership went with the company").toBe(0);
    // and the sign-in still resolves to that person (a session minted before the erasure, and a fresh one)
    const fresh = await sdk.issueSession(ownerAfter.openId, { name: ownerAfter.name });
    for (const cookie of [token, fresh]) expect((await sdk.authenticateRequest({ headers: { cookie: `app_session_id=${cookie}` } } as never)).id).toBe(ownerBefore.id);
    // everyone else the demonstration created keeps their account too
    const [[people]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM users WHERE email LIKE '%@show.example.test'");
    expect(people.n).toBeGreaterThanOrEqual(10);
    // the database itself refuses to blank or replace an administrator's identity
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('wo17-admin', 'Admin', 'wo17.admin@example.test', 'admin') ON CONFLICT DO NOTHING");
    await expect(connection.query("UPDATE users SET email = NULL WHERE openId = 'wo17-admin'")).rejects.toThrow(/never erased/);
    await expect(connection.query("UPDATE users SET openId = 'deleted:' || gen_random_uuid()::text WHERE openId = 'wo17-admin'")).rejects.toThrow(/never erased/);
    await connection.query("UPDATE users SET name = 'Renamed' WHERE openId = 'wo17-admin'"); // an ordinary change is still allowed
    await connection.query("DELETE FROM users WHERE openId = 'wo17-admin'");
    // build it again for the next test
    await seed.seedDemoCompany({ ownerEmail: OWNER });
    tenantId = (await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug = 'demo-show-company' AND status = 'active'"))[0][0].id;
  }, 240_000);

  it("is erased by the audited erasure, with a verification that nothing is left, and can then be built again", async () => {
    const result = await seed.deleteDemoCompany({ ownerEmail: OWNER });
    expect(result).toMatchObject({ deleted: true, verification: "PASS", remaining: [] });
    expect((result as { rowsDeleted: number }).rowsDeleted).toBeGreaterThan(8000);
    const [left] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM companies WHERE slug = 'demo-show-company'");
    expect(left[0].n).toBe(0);
    expect(await count("pmc_units")).toBe(0); expect(await count("site_daily_reports")).toBe(0);
    const again = await seed.seedDemoCompany({ ownerEmail: OWNER });
    expect(again.created).toBe(true);
    expect(again.tenantId).not.toBe(tenantId);
  }, 180_000);
});
