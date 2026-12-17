// Q-68: a SYNTHETIC project with the SHAPE of the owner's real one, for the page sweep: 1,230 villas in 58 blocks over 4 phases, 7 models with codes that carry
// a hyphen or a plus (A-End, B+, C+), 216 weighted items in 30 groups where some models lack some items (their weights add to less than 100), a project with
// no programme and no progress yet — as a project looks right after its lists were imported. Invented names only; nothing real in it.
//
//   . env (DATABASE_URL naming project_os_integration_test, JWT_SECRET)
//   node --import tsx scripts/demo/seed-owner-shaped.mjs <sessionOutFile>
//
// It refuses to run on any other database. It writes the token of the synthetic owner to the file you name (mode 600), never to stdout, and prints the ids the audit needs.
import { createHash, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { users } from "../../drizzle/schema.ts";
import { sdk } from "../../server/_core/sdk.ts";
import { createProjectForTenant, createTenantForUser, getDb, upsertUser } from "../../server/db.ts";

const dbUrl = new URL(process.env.DATABASE_URL ?? "");
if (dbUrl.pathname !== "/project_os_integration_test") { console.error("Refusing to run: DATABASE_URL must name project_os_integration_test."); process.exit(2); }
const sessionFile = process.argv[2];
if (!sessionFile) { console.error("usage: node --import tsx scripts/demo/seed-owner-shaped.mjs <sessionOutFile>"); process.exit(2); }

// SEED_SHAPE=asala: the shape of the owner's newer file (390 villas, 15 blocks, 4 zones, 3 models, 114 items, every model with every item), with a
// linked synthetic drawing, a P6 month curve and site updates spread over the last six months — for the board's design and timing (owner's order 06-12 20:27)
const ASALA = process.env.SEED_SHAPE === "asala";
const VILLAS = ASALA ? 390 : 1230; const BLOCKS = ASALA ? 15 : 58; const PHASES = 4; const GROUPS = ASALA ? 12 : 30; const ITEMS = ASALA ? 114 : 216;
const MODELS = ASALA ? ["A", "B", "C"] : ["A-End", "A-Mid", "B", "B+", "C", "C+", "D"];
const pad = (n, width) => String(n).padStart(width, "0");

const email = "owner.shaped@example.test";
const openId = `email:${createHash("sha256").update(email).digest("hex").slice(0, 40)}`;
await upsertUser({ openId, name: "مالك المشروع (مختلق)", email, loginMethod: "email" });
const db = await getDb();
const [owner] = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
const { tenantId } = await createTenantForUser({ userId: owner.id, legalName: "شركة الشكل الواقعي (مختلقة)", slug: `owner-shaped-${randomUUID().slice(0, 8)}`, packageCode: "ALL-IN-ONE" });
const { id: projectId } = await createProjectForTenant({ userId: owner.id, tenantId, code: "SHAPED-1", name: "مشروع بشكل مشروع المالك (مختلق)", projectType: "villas", currency: "SAR" });

const client = await db.$client.connect();
async function bulk(table, columns, rows) {
  const per = Math.max(1, Math.floor(60_000 / columns.length));
  for (let start = 0; start < rows.length; start += per) {
    const part = rows.slice(start, start + per); const values = [];
    const tuples = part.map(row => `(${row.map(value => { values.push(value); return `$${values.length}`; }).join(",")})`);
    await client.query(`INSERT INTO ${table} (${columns.join(",")}) VALUES ${tuples.join(",")}`, values);
  }
}
try {
  const zoneIds = Array.from({ length: PHASES }, () => randomUUID());
  await bulk("pmc_zones", ["id", "tenant_id", "project_id", "code", "name"], zoneIds.map((id, index) => [id, tenantId, projectId, `PH${index + 1}`, `المرحلة ${index + 1}`]));
  const blockIds = Array.from({ length: BLOCKS }, () => randomUUID());
  await bulk("pmc_blocks", ["id", "tenant_id", "project_id", "zone_id", "code", "name"], blockIds.map((id, index) => [id, tenantId, projectId, zoneIds[Math.floor(index * PHASES / BLOCKS)], `BLK ${pad(index + 1, 2)}`, `BLK ${pad(index + 1, 2)}`]));
  const unitRows = Array.from({ length: VILLAS }, (_unused, index) => [randomUUID(), tenantId, projectId, blockIds[Math.floor(index * BLOCKS / VILLAS)], index + 1, MODELS[index % MODELS.length], 1]);
  await bulk("pmc_units", ["id", "tenant_id", "project_id", "block_id", "unit_number", "model_code", "unit_weight"], unitRows);
  const groupIds = Array.from({ length: GROUPS }, () => randomUUID());
  await bulk("pmc_activity_groups", ["id", "tenant_id", "project_id", "code", "name"], groupIds.map((id, index) => [id, tenantId, projectId, `Q${pad(index + 1, 2)}`, `المجموعة Q${pad(index + 1, 2)}`]));
  const stageIds = Array.from({ length: ITEMS }, () => randomUUID());
  const stageRows = stageIds.map((id, index) => [id, tenantId, projectId, groupIds[index % GROUPS], `IP-${pad(index + 1, 3)}`, `البند ${index + 1}`]);
  await bulk("pmc_activity_stages", ["id", "tenant_id", "project_id", "group_id", "code", "name"], stageRows);
  // every model has every item except the ones it lacks (about one in ten): its weights then add to less than 100, as the owner's did
  const definitions = [];
  for (const [modelIndex, model] of MODELS.entries()) {
    const present = stageIds.map((_id, index) => (!ASALA && (index * 7 + modelIndex * 3) % 10 === 0 ? -1 : index)).filter(index => index >= 0);
    const share = 100 / ITEMS; // a fixed share per item of the full list, so a model that lacks items sums to less than 100
    for (const index of present) definitions.push([randomUUID(), tenantId, projectId, groupIds[index % GROUPS], stageIds[index], null, model, `IP-${pad(index + 1, 3)}`, `البند ${index + 1}`, Number(share.toFixed(6))]);
  }
  await bulk("pmc_activity_definitions", ["id", "tenant_id", "project_id", "group_id", "stage_id", "wbs_item_id", "model_code", "code", "name", "weight_percent"], definitions);
  // optional: SEED_CELLS_PERCENT=40 gives that share of every villa's activities a status and a history row, as a project with a few weeks of site updates has (default 0: a project just imported)
  const share = Math.max(0, Math.min(100, Number(process.env.SEED_CELLS_PERCENT ?? 0)));
  let cells = 0;
  if (share > 0) {
    const defsOfModel = new Map(); for (const row of definitions) (defsOfModel.get(row[6]) ?? defsOfModel.set(row[6], []).get(row[6])).push(row[0]);
    const cellRows = []; const historyRows = []; const now = new Date();
    // with the Asala shape the updates are spread over the last six months (the S-curve needs months), else all now
    const when = (unitIndex, defIndex) => (ASALA ? new Date(now.getTime() - (((unitIndex * 7 + defIndex * 13) % 180) * 86_400_000)) : now);
    for (const [unitIndex, unit] of unitRows.entries()) for (const [defIndex, definitionId] of (defsOfModel.get(unit[5]) ?? []).entries()) {
      if (((unitIndex * 31 + defIndex * 17) % 100) >= share) continue;
      const id = randomUUID(); const done = (unitIndex + defIndex) % 3 === 0;
      const at = when(unitIndex, defIndex);
      cellRows.push([id, tenantId, projectId, unit[0], definitionId, done ? "COMPLETE" : "IN_PROGRESS", owner.id, owner.id, at]);
      historyRows.push([randomUUID(), tenantId, projectId, id, "NOT_STARTED", done ? "COMPLETE" : "IN_PROGRESS", owner.id, at, "تحديث تجريبي"]);
    }
    await bulk("pmc_unit_activity_progress", ["id", "tenant_id", "project_id", "unit_id", "activity_definition_id", "status", "assigned_user_id", "last_changed_by_user_id", "last_changed_at"], cellRows);
    await bulk("pmc_unit_activity_history", ["id", "tenant_id", "project_id", "unit_activity_progress_id", "from_status", "to_status", "changed_by_user_id", "changed_at", "note"], historyRows);
    cells = cellRows.length;
  }
  if (ASALA) {
    // the P6 months: an S-curve from twelve months ago to eighteen months ahead, stored as the site workbook stores it (fractions of 1)
    const start = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 12, 1)); const months = 31; let previous = 0;
    const planRows = Array.from({ length: months }, (_unused, index) => {
      const t = (index + 1) / months; const cumulative = Number((t * t * (3 - 2 * t)).toFixed(8)); const row = [randomUUID(), tenantId, projectId, new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1)).toISOString().slice(0, 10), Number((cumulative - previous).toFixed(8)), cumulative];
      previous = cumulative; return row;
    });
    await bulk("pmc_plan_months", ["id", "tenant_id", "project_id", "month", "planned_percent", "cumulative_percent"], planRows);
    // a linked drawing: the blocks in rows of five, each villa a rectangle in its block
    const plan = randomUUID(); const version = randomUUID(); const drawing = randomUUID();
    await client.query("INSERT INTO master_plans (id, tenant_id, project_id, code, title, created_by_user_id) VALUES ($1, $2, $3, 'ASL-MP', 'مخطط عام (مختلق)', $4)", [plan, tenantId, projectId, owner.id]);
    await client.query("INSERT INTO master_plan_versions (id, tenant_id, project_id, master_plan_id, version_number, version_kind, uploaded_by_user_id) VALUES ($1, $2, $3, $4, 1, 'original', $5)", [version, tenantId, projectId, plan, owner.id]);
    await client.query("INSERT INTO master_plan_drawings (id, tenant_id, project_id, master_plan_version_id, created_by_user_id) VALUES ($1, $2, $3, $4, $5)", [drawing, tenantId, projectId, version, owner.id]);
    const polygons = []; const links = [];
    for (const [index, unit] of unitRows.entries()) {
      const block = Math.floor(index * BLOCKS / VILLAS); const inBlock = index - Math.ceil(block * VILLAS / BLOCKS);
      const bx = (block % 5) * 140, by = Math.floor(block / 5) * 120; const x = bx + (inBlock % 7) * 18, y = by + Math.floor(inBlock / 7) * 26;
      const id = randomUUID();
      polygons.push([id, tenantId, projectId, drawing, `V${index + 1}`, "", JSON.stringify([{ x, y }, { x: x + 15, y }, { x: x + 15, y: y + 22 }, { x, y: y + 22 }])]);
      links.push([randomUUID(), tenantId, projectId, drawing, id, unit[0], owner.id]);
    }
    await bulk("master_plan_drawing_polygons", ["id", "tenant_id", "project_id", "drawing_id", "ref", "label", "points"], polygons);
    await bulk("master_plan_drawing_links", ["id", "tenant_id", "project_id", "drawing_id", "polygon_id", "pmc_unit_id", "confirmed_by_user_id"], links);
  }
  // the planner's statistics, as the real import refreshes them after a bulk load (bulkLoadStats.ts): without this every first read is planned on
  // «1 row» and the completion report runs past the statement timeout — a seed artefact, not what the imported project sees
  await client.query("ANALYZE pmc_zones, pmc_blocks, pmc_units, pmc_activity_groups, pmc_activity_stages, pmc_activity_definitions, pmc_unit_activity_progress, pmc_unit_activity_history, pmc_plan_months, master_plan_drawing_polygons, master_plan_drawing_links");
  console.log(JSON.stringify({ seeded: true, tenantId, projectId, villas: VILLAS, blocks: BLOCKS, models: MODELS.length, definitions: definitions.length, cells }));
} finally { client.release(); }
const token = await sdk.issueSession(openId, { name: "مالك المشروع (مختلق)" });
writeFileSync(sessionFile, token, { mode: 0o600 });
process.exit(0);
