// Pure helpers of the daily backup (scripts/backup/backup.mjs): what "the same data" means, and when a dump is too small to be believed. No I/O here, so every
// branch is tested without a database (server/dailyBackup.test.ts).

/** PostgreSQL's server_version_num (170004) -> 17. pg_dump must be at least as new as the server it reads (an older one refuses, or worse, writes a dump the newer server's features break). */
export const majorOf = versionNum => Math.floor(Number(versionNum) / 10000);

/**
 * Compares the exact row counts read from the source in the snapshot the dump was taken in (`source`) with the counts read from the database the dump was restored into
 * (`restored`). Both are { "schema.table": number }. A table that is missing, or whose count differs, is a restore that did NOT reproduce the data.
 */
export function compareCounts(source, restored) {
  const missing = [], different = [];
  for (const [table, count] of Object.entries(source)) {
    if (!(table in restored)) missing.push(table);
    else if (Number(restored[table]) !== Number(count)) different.push({ table, source: Number(count), restored: Number(restored[table]) });
  }
  const extra = Object.keys(restored).filter(table => !(table in source));
  return { ok: missing.length === 0 && different.length === 0, missing, different, extra, tables: Object.keys(source).length, rows: Object.values(source).reduce((sum, count) => sum + Number(count), 0) };
}

/** A dump smaller than the floor is a failed dump that exited 0 (an empty schema list, a revoked privilege, a pooler that closed early). */
export const dumpIsSuspicious = ({ bytes, floor }) => !Number.isFinite(bytes) || bytes < floor;

/** The TABLE DATA entries of `pg_restore --list` output: one per table the dump will fill. */
export function tableDataEntries(listing) {
  return listing.split("\n").filter(line => /\sTABLE DATA\s/.test(line)).map(line => line.replace(/^.*\sTABLE DATA\s+/, "").trim().split(/\s+/).slice(0, 2).join("."));
}

/** The names of the secrets a run needs and does not have. Values are never inspected beyond "present", never printed. */
export const missingSecrets = (env, names) => names.filter(name => !String(env[name] ?? "").trim());

/**
 * Tables whose DATA is kept only by the weekly full backup. Every other table, including any table added later, goes into the daily backup: a new table is never left out
 * silently. These hold copies, logs or snapshots that are rebuilt or re-imported from their source (an uploaded file, a schedule, an outside system) or that only record that
 * something happened; nothing a customer paid for, bought, tried, asked for or set lives only here (WEEKLY_ONLY_MUST_NOT_MATCH, tested). Their tables are still created by the
 * daily dump, empty, so a daily restore has the whole schema. Owner/coordinator, 2026-12-23: daily = what matters for customers and money; weekly = everything.
 */
export const WEEKLY_ONLY_TABLES = [
  // rows of an import as it was read, and the errors per row: the file itself is kept in storage, and the import can be run again
  "public.data_import_row_results", "public.data_import_errors",
  // what an outside system sent and the items of each sync run: fetched again from that system
  "public.integration_inbound_records", "public.integration_sync_items", "public.integration_sync_runs",
  // frozen copies of a schedule, earned value and health at a date: rebuilt from the schedule and its history
  "public.schedule_snapshots", "public.schedule_snapshot_activities", "public.evm_snapshots", "public.evm_wbs_snapshots", "public.project_health_snapshots", "public.master_plan_snapshots",
  // counters that only slow down repeated tries
  "public.api_rate_windows", "public.auth_code_attempts",
  // Supabase Auth's own log of sign-in events
  "auth.audit_log_entries",
];

/** A weekly-only table may never be one of these: accounts, orders, payments, purchases, trials, leads, settings and content stay in the daily backup. */
export const WEEKLY_ONLY_MUST_NOT_MATCH = /user|account|tenant|compan|member|role|permission|order|payment|purchase|invoice|subscription|licen|price|offer|redemption|trial|lead|support|ticket|campaign|consent|setting|polic|content|article|store|object|file|document/;

/** Splits "schema.table" names into the daily set and the weekly-only set. A name not in WEEKLY_ONLY_TABLES is daily. */
export function splitTables(names, weeklyOnly = WEEKLY_ONLY_TABLES) {
  const weekly = new Set(weeklyOnly);
  return { daily: names.filter(name => !weekly.has(name)), weeklyOnly: names.filter(name => weekly.has(name)) };
}

/**
 * What a daily storage run must fetch, given the index of the previous run ({ "bucket/key": { etag, bytes } }) and the current listing (same shape).
 * A file is fetched when it is new or its ETag or size changed; a file that is gone is recorded as deleted. Without a previous index everything is fetched (a full pack).
 */
export function storageChanges(previous, current) {
  if (!previous) return { full: true, fetch: Object.keys(current), deleted: [], unchanged: 0 };
  const fetch = [], deleted = [];
  let unchanged = 0;
  for (const [key, item] of Object.entries(current)) {
    const before = previous[key];
    if (!before || before.etag !== item.etag || Number(before.bytes) !== Number(item.bytes)) fetch.push(key); else unchanged += 1;
  }
  for (const key of Object.keys(previous)) if (!(key in current)) deleted.push(key);
  return { full: false, fetch, deleted, unchanged };
}

/** The counts a restore of this backup must reproduce: in a daily backup the weekly-only tables come back empty, by design. */
export const expectedCounts = (counts, mode, weeklyOnly = WEEKLY_ONLY_TABLES) => (mode === "daily" ? Object.fromEntries(Object.entries(counts).map(([name, n]) => [name, weeklyOnly.includes(name) ? 0 : n])) : { ...counts });

/** "daily" or "weekly": BACKUP_MODE when it is one of them, otherwise weekly on Sundays (UTC) and daily on the other days. */
export const backupMode = (value, date = new Date()) => (value === "daily" || value === "weekly" ? value : date.getUTCDay() === 0 ? "weekly" : "daily");

// The repository is public, so its Actions logs and the plain manifest kept beside the encrypted files can be read by anyone signed in to GitHub.
// What they show of the database is the table names (already in the code) and each table's size to a tenth of a megabyte: never a row count per
// table, and never a value. Row counts stay inside the run, where the restore proof uses them.
export const publicTableList = tableList => tableList.map(({ name, set, bytes }) => ({ name, set, mb: Math.round((Number(bytes) || 0) / 104857.6) / 10 }));
export const publicSet = ({ tables, bytes }) => ({ tables, mb: Math.round((Number(bytes) || 0) / 104857.6) / 10 });
// a restore error line without the values it may quote (a key, a string, a number from a row): kept short so the reason still shows
export const publicErrorLine = line => String(line)
  .replace(/\bDETAIL:.*$/s, "")
  .replace(/\(([^()]*)\)=\(([^()]*)\)/g, "(…)=(…)")
  .replace(/'(?:[^']|'')*'/g, "'…'")
  .replace(/\b\d{4,}\b/g, "…")
  .slice(0, 160);
// which table the restore proof found wrong, without the counts it compared
export const publicDifferences = different => different.map(({ table }) => table);
