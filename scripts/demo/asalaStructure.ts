// Q-19 (D): a fabricated villa project with the structure of a large villa compound — 491 villas, 17 zones, 8 sections, 136 activities — to look at
// the project board with: a P6 plan (activities with an external id and planned dates) and partial actuals (approved daily reports whose work lines
// complete villas' activities). A second project carries the same plan with no daily report at all, so the board's «البيانات غير متاحة» shows.
// Everything here is invented and says so («(عرض)»); no name, number or place of any real project. It runs on the test database only.
//
//   DATABASE_URL=<owner url of project_os_integration_test> node --import tsx scripts/demo/asalaStructure.ts <tenantId> <ownerUserId>
//
// It prints the two project ids. Running it again adds two more projects (it never changes or deletes anything).
import { randomUUID } from "node:crypto";
import pg from "pg";

export const ASALA = { villas: 491, zones: 17, sections: 8, activitiesPerSection: 17 } as const;
const SECTIONS = ["أعمال الموقع والحفر", "الهيكل الإنشائي", "المباني والعزل", "التمديدات الكهروميكانيكية", "اللياسة والتشطيبات الأولية", "التشطيبات النهائية", "الأعمال الخارجية والأسوار", "الفحص والتسليم"];
const DAY = 86_400_000;
const ymd = (date: Date) => date.toISOString().slice(0, 10);

async function bulk(client: pg.PoolClient, table: string, columns: string[], rows: unknown[][]) {
  const per = Math.max(1, Math.floor(60_000 / columns.length));
  for (let start = 0; start < rows.length; start += per) {
    const values: unknown[] = [];
    const tuples = rows.slice(start, start + per).map(row => `(${row.map(value => { values.push(value); return `$${values.length}`; }).join(",")})`);
    await client.query(`INSERT INTO ${table} (${columns.join(",")}) VALUES ${tuples.join(",")}`, values);
  }
}

export async function seedAsalaProject(client: pg.PoolClient, input: { tenantId: string; ownerId: number; code: string; name: string; withActuals: boolean; now?: Date }) {
  const { tenantId, ownerId } = input;
  const now = input.now ?? new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const t0 = new Date(today - 150 * DAY);
  const day = (n: number) => new Date(t0.getTime() + n * DAY);
  const projectId = randomUUID();
  await bulk(client, "projects", ["id", "tenant_id", "code", "name", "project_type", "lifecycle_stage", "status", "currency", "planned_start_at", "planned_finish_at"], [[projectId, tenantId, input.code, input.name, "villas", "execution", "active", "SAR", t0, day(480)]]);

  // 17 zones, one block (section of the master plan) each; 491 villas spread over them (15 zones of 29, 2 of 28)
  const zones = Array.from({ length: ASALA.zones }, (_, i) => ({ id: randomUUID(), block: randomUUID(), code: `Z${String(i + 1).padStart(2, "0")}` }));
  await bulk(client, "pmc_zones", ["id", "tenant_id", "project_id", "code", "name"], zones.map((zone, i) => [zone.id, tenantId, projectId, zone.code, `المنطقة ${i + 1} (عرض)`]));
  await bulk(client, "pmc_blocks", ["id", "tenant_id", "project_id", "zone_id", "code", "name"], zones.map((zone, i) => [zone.block, tenantId, projectId, zone.id, `B${String(i + 1).padStart(2, "0")}`, `مجموعة فلل ${i + 1} (عرض)`]));
  const units: Array<{ id: string; number: number }> = [];
  for (let i = 0; i < ASALA.villas; i++) units.push({ id: randomUUID(), number: i + 1 });
  const zoneOf = (index: number) => Math.min(ASALA.zones - 1, Math.floor(index / 29));
  await bulk(client, "pmc_units", ["id", "tenant_id", "project_id", "block_id", "unit_number", "model_code"], units.map((unit, i) => [unit.id, tenantId, projectId, zones[zoneOf(i)]!.block, unit.number, "A"]));

  // 8 sections (activity groups) of 17 activities each = 136, equal weights summing to 100
  const weight = Math.round((100 / (ASALA.sections * ASALA.activitiesPerSection)) * 10_000) / 10_000;
  const activities: Array<{ id: string; code: string; name: string; start: number; finish: number }> = [];
  for (let s = 0; s < ASALA.sections; s++) {
    const groupId = randomUUID();
    await bulk(client, "pmc_activity_groups", ["id", "tenant_id", "project_id", "code", "name"], [[groupId, tenantId, projectId, `S${s + 1}`, `${SECTIONS[s]} (عرض)`]]);
    const stageRows: unknown[][] = []; const definitionRows: unknown[][] = [];
    for (let a = 0; a < ASALA.activitiesPerSection; a++) {
      const code = `S${s + 1}-A${String(a + 1).padStart(2, "0")}`; const name = `${SECTIONS[s]} — بند ${a + 1} (عرض)`;
      const stageId = randomUUID(); const id = randomUUID();
      stageRows.push([stageId, tenantId, projectId, groupId, code, name]);
      definitionRows.push([id, tenantId, projectId, groupId, stageId, "A", code, name, weight]);
      const start = s * 45 + a * 3; activities.push({ id, code, name, start, finish: start + 90 });
    }
    await bulk(client, "pmc_activity_stages", ["id", "tenant_id", "project_id", "group_id", "code", "name"], stageRows);
    await bulk(client, "pmc_activity_definitions", ["id", "tenant_id", "project_id", "group_id", "stage_id", "model_code", "code", "name", "weight_percent"], definitionRows);
  }
  // the P6 plan: one schedule activity per activity, with an external id (imported) and planned dates
  await bulk(client, "activities", ["id", "tenant_id", "project_id", "code", "name", "status", "planned_value", "planned_start_at", "planned_finish_at", "external_id", "task_type"],
    activities.map(activity => [randomUUID(), tenantId, projectId, activity.code, activity.name, activity.start < 150 ? "in_progress" : "not_started", 100_000, day(activity.start), day(activity.finish), `P6-${activity.code}`, "TT_Task"]));
  if (!input.withActuals) return { projectId, reports: 0, completions: 0 };

  // the actuals: an approved daily report for every working day (Sunday–Thursday) up to yesterday; each villa completes an activity a little behind plan
  const reportOf = new Map<string, string>(); const reportRows: unknown[][] = []; const lineRows: unknown[][] = [];
  for (let n = 0; n < 150; n++) {
    const date = day(n); const dow = date.getUTCDay(); if (dow === 5 || dow === 6) continue;
    const id = randomUUID(); reportOf.set(ymd(date), id);
    reportRows.push([id, tenantId, projectId, ymd(date), "صافٍ", 30, "تقرير يومي (عرض)", "approved", ownerId, new Date(date.getTime() + 0.6 * DAY), ownerId, new Date(date.getTime() + 0.8 * DAY)]);
    lineRows.push([randomUUID(), tenantId, projectId, id, "labour", null, null, "عمال (عرض)", 120 + (n % 40), 8, null, null, 0]);
  }
  const progressRows: unknown[][] = []; let completions = 0;
  for (const activity of activities) {
    units.forEach((unit, u) => {
      let finish = Math.round(activity.start + 12 + (u / ASALA.villas) * 90 * 1.2);
      if (finish >= 150) { if (finish - 150 < 6 && activity.start < 150) progressRows.push([randomUUID(), tenantId, projectId, unit.id, activity.id, "IN_PROGRESS", ownerId, ownerId, day(Math.max(activity.start, 120))]); return; }
      while (finish < 150 && !reportOf.has(ymd(day(finish)))) finish++;
      const reportId = reportOf.get(ymd(day(finish))); if (!reportId) return;
      completions++;
      lineRows.push([randomUUID(), tenantId, projectId, reportId, "work", activity.id, unit.id, null, 1, null, "اكتمل (عرض)", "COMPLETE", 1]);
      progressRows.push([randomUUID(), tenantId, projectId, unit.id, activity.id, "COMPLETE", ownerId, ownerId, day(finish)]);
    });
  }
  await bulk(client, "site_daily_reports", ["id", "tenant_id", "project_id", "report_date", "weather", "temperature_c", "summary", "status", "prepared_by_user_id", "submitted_at", "reviewed_by_user_id", "reviewed_at"], reportRows);
  await bulk(client, "site_daily_report_lines", ["id", "tenant_id", "project_id", "report_id", "line_type", "pmc_activity_definition_id", "pmc_unit_id", "label", "quantity", "hours", "description", "reported_status", "sort_order"], lineRows);
  await bulk(client, "pmc_unit_activity_progress", ["id", "tenant_id", "project_id", "unit_id", "activity_definition_id", "status", "assigned_user_id", "last_changed_by_user_id", "last_changed_at"], progressRows);
  return { projectId, reports: reportRows.length, completions };
}

if (process.argv[1]?.endsWith("asalaStructure.ts")) {
  const [tenantId, owner] = process.argv.slice(2);
  const url = process.env.DATABASE_URL ?? "";
  if (new URL(url).pathname.slice(1) !== "project_os_integration_test") throw new Error("asalaStructure: runs on project_os_integration_test only");
  if (!tenantId || !owner) throw new Error("usage: asalaStructure.ts <tenantId> <ownerUserId>");
  const pool = new pg.Pool({ connectionString: url }); const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const a = await seedAsalaProject(client, { tenantId, ownerId: Number(owner), code: "VIL-491", name: "مجمع فلل نموذجي (عرض)", withActuals: true });
    const b = await seedAsalaProject(client, { tenantId, ownerId: Number(owner), code: "VIL-491-B", name: "مجمع فلل نموذجي — بلا فعلي (عرض)", withActuals: false });
    await client.query("COMMIT");
    console.log(JSON.stringify({ withActuals: a, withoutActuals: b }));
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); await pool.end(); }
}
