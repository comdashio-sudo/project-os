// Exact row counts of every table in `public`, before and after a release's migrations (owner, 2026-12-25: «عدم التأثير على مستخدمي DASHIO وTASLEEM
// الحاليين», count every table before the update and compare after). Read-only: one SELECT count(*) per table.
//   node scripts/ci/row-counts.mjs snapshot <file>   writes the counts to <file> (the job's temp folder, never uploaded)
//   node scripts/ci/row-counts.mjs compare <file>    counts again and compares
// The log is public (a public repository), so it names no count: it says how many tables kept their count, and for each table whose count moved, the
// table and the signed difference only. The comparison fails when any existing table LOST rows or was dropped (a migration of this project never deletes a
// row). Rows that grew between the two counts are named (live traffic can add a session or a log line meanwhile), and so is each new table, empty or seeded.
// Three tables empty themselves as part of normal work (an expired sign-in session, a used sign-in code attempt, a passed rate-limit window), so a row they
// lose between the two counts is reported, not failed: SELF_CLEANING below.
// The connection is the release's own (DATABASE_URL and DATABASE_SSL_CA from scripts/bootstrap/run.ts direct).
import { readFile, writeFile } from "node:fs/promises";
import pg from "pg";

const SELF_CLEANING = new Set(["auth_sessions", "auth_code_attempts", "api_rate_windows"]);
const [mode, file] = process.argv.slice(2);
if (!["snapshot", "compare"].includes(mode) || !file) {
  console.error("usage: row-counts.mjs snapshot|compare <file>");
  process.exit(2);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(2);
}
const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname);
const client = new pg.Client({ connectionString: url, ssl: local || process.env.DATABASE_SSL === "off" ? undefined : { rejectUnauthorized: true, ...(process.env.DATABASE_SSL_CA ? { ca: process.env.DATABASE_SSL_CA.replace(/\\n/g, "\n").trim() } : {}) } });

async function counts() {
  const tables = (await client.query(`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') ORDER BY 1`)).rows.map(row => row.name);
  const out = {};
  for (const name of tables) out[name] = Number((await client.query(`SELECT count(*)::bigint AS n FROM public."${name.replace(/"/g, '""')}"`)).rows[0].n);
  return out;
}

try {
  await client.connect();
  const now = await counts();
  if (mode === "snapshot") {
    await writeFile(file, JSON.stringify(now));
    console.log(`row counts taken: ${Object.keys(now).length} tables`);
  } else {
    const before = JSON.parse(await readFile(file, "utf8"));
    const kept = [], grew = [], lost = [], created = [], gone = [];
    for (const [name, n] of Object.entries(now)) {
      if (!(name in before)) created.push([name, n]);
      else if (n === before[name]) kept.push(name);
      else (n > before[name] ? grew : lost).push([name, n - before[name]]);
    }
    for (const name of Object.keys(before)) if (!(name in now)) gone.push(name);
    console.log(`tables with the same count: ${kept.length} of ${Object.keys(before).length}`);
    for (const [name, d] of grew) console.log(`grew: ${name} +${d}`);
    for (const [name, d] of lost) console.log(SELF_CLEANING.has(name) ? `fewer (empties itself in normal work): ${name} ${d}` : `LOST ROWS: ${name} ${d}`);
    for (const [name, n] of created) console.log(`new table: ${name} (${n === 0 ? "empty" : "seeded"})`);
    for (const name of gone) console.log(`TABLE GONE: ${name}`);
    if (lost.some(([name]) => !SELF_CLEANING.has(name)) || gone.length) {
      console.error("::error::an existing table lost rows or was dropped: production keeps its previous release");
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(`row counts failed: ${error instanceof Error ? error.message.replace(url, "[DATABASE_URL]") : "unknown error"}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
