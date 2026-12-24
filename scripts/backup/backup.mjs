// Daily backup of the platform's data, off Supabase, encrypted, with the restore PROVEN in the same run (work order 18, section 0 item 6; docs/TASLEEM_LESSONS.md section 4).
//
//   node scripts/backup/backup.mjs        (run by .github/workflows/backup.yml, daily and weekly; the database URL comes from `scripts/bootstrap/run.ts direct`)
//   BACKUP_MODE=daily: no data for the weekly-only tables (lib.mjs WEEKLY_ONLY_TABLES; every other table, a new one included, is daily) and only the storage files that changed
//   since BACKUP_STORAGE_INDEX_IN; BACKUP_MODE=weekly: everything. Empty: weekly on Sunday (UTC), daily otherwise.
//
// What it does, in this order, and stops at the first thing that is wrong:
//   1. refuses to start without the secrets it needs, naming each one that is missing (never a value);
//   2. reads the server's version and refuses a pg_dump older than the server;
//   3. opens ONE repeatable-read, read-only snapshot, counts every row of every table in the schemas, and takes pg_dump (custom format) in that same snapshot,
//      so the counts and the dump describe the same instant even while people are working;
//   4. refuses a dump that is smaller than a floor or that lacks a TABLE DATA entry for any table;
//   5. packs the storage buckets' files (the S3 endpoint) with a manifest of sizes and SHA-256, and checks the count against storage.objects;
//   6. encrypts both with gpg (AES-256, passphrase from BACKUP_ENCRYPTION_PASSPHRASE) and deletes the plain files;
//   7. DECRYPTS the dump again and RESTORES it into a scratch database on a different server, then compares the exact row count of every table with step 3.
// The encrypted files and manifest.json are left in BACKUP_OUT for the workflow to upload (an artifact outside Supabase). A restore that does not reproduce the data
// exits 1 AFTER the files are written, so the run is red and the evidence is still kept. Prints names, counts and sizes; never a URL, a password or a key.
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import pg from "pg";
import { backupMode, compareCounts, dumpIsSuspicious, expectedCounts, majorOf, missingSecrets, publicDifferences, publicErrorLine, publicSet, publicTableList, splitTables, storageChanges, tableDataEntries } from "./lib.mjs";

const env = process.env;
const out = path.resolve(env.BACKUP_OUT ?? "backup-out");
const wantedSchemas = (env.BACKUP_SCHEMAS ?? "public,drizzle,auth,storage").split(",").map(item => item.trim()).filter(Boolean);
let schemas = wantedSchemas;
const floor = Number(env.BACKUP_MIN_DUMP_BYTES ?? 150_000);
const withStorage = (env.BACKUP_STORAGE ?? "on") !== "off";
// daily: the database without the data of the weekly-only tables, and only the storage files that changed since the previous run; weekly: everything (lib.mjs)
const mode = backupMode(env.BACKUP_MODE);
// the previous run's storage index (decrypted by the workflow from its cache) and where to write this run's, encrypted; without a previous index the storage part is full
const indexIn = env.BACKUP_STORAGE_INDEX_IN ? path.resolve(env.BACKUP_STORAGE_INDEX_IN) : null;
const indexOut = path.resolve(env.BACKUP_STORAGE_INDEX_OUT ?? path.join(out, "..", "storage-index.json"));
// BACKUP_LOG=private (backup.yml, 2026-12-24): the repository is public, so its run log shows only that the run passed or failed and when. Every step's
// detail goes into manifest.json, which is encrypted like the backup itself (manifest.json.gpg) and kept only in the private store. Without it (the old
// daily-backup.yml), the steps print as before, with sizes and never a row count per table or a value (lib.mjs publicTableList, publicErrorLine).
const privateLog = env.BACKUP_LOG === "private";
const steps = [];
let lastStep = "start";
const say = (step, detail = {}) => { lastStep = step; if (privateLog) steps.push({ at: new Date().toISOString(), step, ...detail }); else console.log(JSON.stringify({ step, ...detail })); };
const fail = (message, detail = {}) => {
  if (privateLog) { steps.push({ at: new Date().toISOString(), step: "FAILED", after: lastStep, message, ...detail }); console.log(JSON.stringify({ step: "FAILED", after: lastStep })); }
  else say("FAILED", { message, ...detail });
  process.exitCode = 1;
};

const required = ["DATABASE_URL", "BACKUP_ENCRYPTION_PASSPHRASE", "BACKUP_RESTORE_ADMIN_URL", ...(withStorage ? ["STORAGE_S3_ACCESS_KEY_ID", "STORAGE_S3_SECRET_ACCESS_KEY", "STORAGE_S3_ENDPOINT"] : [])];
const absent = missingSecrets(env, required);
if (absent.length) { console.log(JSON.stringify({ step: "FAILED", message: `these settings are missing: ${absent.join(", ")}` })); process.exit(1); }

const isLocal = url => ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname);
const sslFor = url => (isLocal(url) || env.DATABASE_SSL === "off" ? undefined : { rejectUnauthorized: true, ...(env.DATABASE_SSL_CA ? { ca: env.DATABASE_SSL_CA.replace(/\\n/g, "\n").trim() } : {}) });
const quote = name => `"${name.replace(/"/g, '""')}"`;
const run = (command, args, { input, envExtra, quiet } = {}) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { env: { ...env, ...envExtra }, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"] });
  let stdout = "", stderr = "";
  child.stdout.on("data", chunk => { stdout += chunk; });
  child.stderr.on("data", chunk => { stderr += chunk; });
  if (input !== undefined) child.stdin.end(input);
  child.on("error", reject);
  child.on("close", code => (code === 0 || quiet ? resolve({ code, stdout, stderr }) : reject(new Error(`${command} exited ${code}: ${stderr.trim().slice(0, 400)}`))));
});
const sha256 = file => new Promise((resolve, reject) => { const hash = createHash("sha256"); createReadStream(file).on("data", chunk => hash.update(chunk)).on("error", reject).on("end", () => resolve(hash.digest("hex"))); });

// Connection settings for the child processes: the certificate goes to a file for libpq. The URL itself is passed as an argument, which `ps` could show on a shared
// machine, so it is passed in the environment (PGHOST etc. are not enough with a pooler user name), via the `--dbname` of a service-less connection string in PGSERVICE-free form.
mkdirSync(out, { recursive: true });
const sslEnv = (url) => {
  if (isLocal(url) || env.DATABASE_SSL === "off") return { PGSSLMODE: "disable" };
  if (!env.DATABASE_SSL_CA) return { PGSSLMODE: "require" };
  const caFile = path.join(out, `.ca-${randomBytes(4).toString("hex")}.pem`);
  writeFileSync(caFile, env.DATABASE_SSL_CA.replace(/\\n/g, "\n").trim() + "\n", { mode: 0o600 });
  return { PGSSLMODE: "verify-ca", PGSSLROOTCERT: caFile };
};
const libpq = url => { const u = new URL(url); return { PGHOST: u.hostname, PGPORT: u.port || "5432", PGUSER: decodeURIComponent(u.username), PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: decodeURIComponent(u.pathname.slice(1)) || "postgres", ...sslEnv(url) }; };

const source = new pg.Client({ connectionString: env.DATABASE_URL, ssl: sslFor(env.DATABASE_URL) });
await source.connect();
const manifest = { startedAt: new Date().toISOString(), mode, schemas, files: {} };
let counts = {};
try {
  // ---- 2. versions
  const serverNum = (await source.query("SHOW server_version_num")).rows[0].server_version_num;
  const dumpVersion = (await run("pg_dump", ["--version"])).stdout.match(/(\d+)(?:\.\d+)?/)?.[1];
  manifest.serverMajor = majorOf(serverNum); manifest.pgDumpMajor = Number(dumpVersion);
  say("versions", { serverMajor: manifest.serverMajor, pgDumpMajor: manifest.pgDumpMajor });
  if (!Number.isFinite(manifest.pgDumpMajor) || manifest.pgDumpMajor < manifest.serverMajor) throw new Error(`pg_dump ${dumpVersion} is older than the server (${manifest.serverMajor}): install the matching client`);

  // a schema that does not exist here (drizzle on a database the migrations never touched) is left out; `public` missing is an error
  const present = new Set((await source.query("SELECT nspname FROM pg_namespace WHERE nspname = ANY($1::text[])", [wantedSchemas])).rows.map(row => row.nspname));
  schemas = wantedSchemas.filter(schema => present.has(schema));
  if (!schemas.includes("public")) throw new Error("the schema public was not found: this is not the platform's database");
  manifest.schemas = schemas;

  // ---- 3. one snapshot for the counts and the dump
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const snapshot = (await source.query("SELECT pg_export_snapshot() AS id")).rows[0].id;
  const tables = (await source.query(`SELECT n.nspname AS schema, c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind IN ('r', 'p') AND n.nspname = ANY($1::text[]) AND NOT c.relispartition ORDER BY 1, 2`, [schemas])).rows;
  if (!tables.length) throw new Error(`no table found in the schemas ${schemas.join(", ")}`);
  const sizes = {};
  for (const table of tables) {
    const name = `${table.schema}.${table.name}`;
    counts[name] = Number((await source.query(`SELECT count(*)::bigint AS n FROM ${quote(table.schema)}.${quote(table.name)}`)).rows[0].n);
    sizes[name] = Number((await source.query("SELECT pg_total_relation_size($1::regclass)::bigint AS b", [`${quote(table.schema)}.${quote(table.name)}`])).rows[0].b);
  }
  // which tables go where, with their rows and size on the server, written every run so no table is dropped silently (a new table is daily: lib.mjs WEEKLY_ONLY_TABLES)
  const sets = splitTables(Object.keys(counts));
  const describe = names => ({ tables: names.length, bytes: names.reduce((sum, name) => sum + sizes[name], 0) });
  manifest.sets = { daily: describe(sets.daily), weeklyOnly: describe(sets.weeklyOnly) };
  manifest.tableList = Object.keys(counts).map(name => ({ name, set: sets.weeklyOnly.includes(name) ? "weekly" : "daily", rows: counts[name], bytes: sizes[name] })).sort((a, b) => b.bytes - a.bytes);
  // the log and the plain manifest are public (lib.mjs publicTableList): sizes only, no row count per table
  manifest.sets = { daily: publicSet(manifest.sets.daily), weeklyOnly: publicSet(manifest.sets.weeklyOnly) };
  manifest.tableList = publicTableList(manifest.tableList);
  say("sets", { mode, daily: manifest.sets.daily, weeklyOnly: manifest.sets.weeklyOnly, largestDaily: manifest.tableList.filter(row => row.set === "daily").slice(0, 15), weeklyOnlyTables: manifest.tableList.filter(row => row.set === "weekly") });
  const skipData = mode === "daily" ? sets.weeklyOnly.map(name => { const [schema, ...rest] = name.split("."); return `--exclude-table-data=${quote(schema)}.${quote(rest.join("."))}`; }) : [];
  const databaseFile = path.join(out, "database.dump");
  await run("pg_dump", ["--format=custom", "--no-owner", "--no-privileges", `--snapshot=${snapshot}`, ...schemas.map(schema => `--schema=${schema}`), ...skipData, `--file=${databaseFile}`], { envExtra: libpq(env.DATABASE_URL) });
  await source.query("ROLLBACK");
  const bytes = statSync(databaseFile).size;
  say("dump", { tables: tables.length, rows: Object.values(counts).reduce((a, b) => a + b, 0), bytes });

  // ---- 4. believable?
  if (dumpIsSuspicious({ bytes, floor })) throw new Error(`the dump is ${bytes} bytes, under the floor of ${floor}: refusing it`);
  const listing = (await run("pg_restore", ["--list", databaseFile])).stdout;
  const dataEntries = new Set(tableDataEntries(listing));
  const notInDump = Object.keys(counts).filter(table => !dataEntries.has(table) && !(mode === "daily" && sets.weeklyOnly.includes(table)));
  if (notInDump.length) throw new Error(`the dump has no data entry for ${notInDump.length} table(s), e.g. ${notInDump.slice(0, 5).join(", ")}`);
  manifest.tables = tables.length; manifest.rows = Object.values(counts).reduce((a, b) => a + b, 0);

  // ---- 5. the files of the storage buckets: the whole listing every run (it is small), the files themselves only when new or changed since the previous run's index,
  //         all of them in the weekly run or when there is no previous index. Restoring = the newest full pack, then every daily pack after it in order (deleted = removed).
  let storageFile = null;
  if (withStorage) {
    const { S3Client, ListBucketsCommand, ListObjectsV2Command, GetObjectCommand } = await import("@aws-sdk/client-s3");
    const s3 = new S3Client({ region: env.STORAGE_S3_REGION || "us-east-1", endpoint: env.STORAGE_S3_ENDPOINT, forcePathStyle: true, credentials: { accessKeyId: env.STORAGE_S3_ACCESS_KEY_ID, secretAccessKey: env.STORAGE_S3_SECRET_ACCESS_KEY } });
    const root = path.join(out, "storage");
    const listing = {};
    for (const bucket of (await s3.send(new ListBucketsCommand({}))).Buckets ?? []) {
      let token;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket.Name, ContinuationToken: token }));
        for (const object of page.Contents ?? []) if (!object.Key.endsWith("/")) listing[`${bucket.Name}/${object.Key}`] = { bucket: bucket.Name, key: object.Key, etag: object.ETag ?? "", bytes: Number(object.Size ?? 0) };
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
    }
    let previous = null;
    if (mode === "daily" && indexIn) { try { previous = JSON.parse(readFileSync(indexIn, "utf8")).objects ?? null; } catch { previous = null; } }
    const change = storageChanges(previous, listing);
    const files = [];
    for (const id of change.fetch) {
      const { bucket, key } = listing[id];
      const target = path.join(root, bucket, key);
      if (!path.resolve(target).startsWith(path.resolve(root) + path.sep)) throw new Error("an object key leaves the backup folder: refusing it");
      mkdirSync(path.dirname(target), { recursive: true });
      const body = (await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }))).Body;
      await pipeline(body, createWriteStream(target));
      files.push({ bucket, key, bytes: statSync(target).size, sha256: await sha256(target) });
    }
    mkdirSync(root, { recursive: true });
    const pack = { kind: change.full ? "full" : "changes", since: previous ? "the previous run's index" : null, objectsNow: Object.keys(listing).length, files, deleted: change.deleted };
    await writeFile(path.join(root, "MANIFEST.json"), JSON.stringify(pack, null, 1));
    storageFile = path.join(out, "storage.tar.gz");
    await run("tar", ["-czf", storageFile, "-C", out, "storage"]);
    rmSync(root, { recursive: true, force: true });
    // proof for the files: the pack is read back and every file in it has the size and SHA-256 that was recorded when it was fetched
    const check = path.join(out, `.storage-check-${randomBytes(4).toString("hex")}`);
    mkdirSync(check, { recursive: true });
    await run("tar", ["-xzf", storageFile, "-C", check]);
    const bad = [];
    for (const file of files) { const local = path.join(check, "storage", file.bucket, file.key); if (statSync(local, { throwIfNoEntry: false })?.size !== file.bytes || (await sha256(local)) !== file.sha256) bad.push(`${file.bucket}/${file.key}`); }
    rmSync(check, { recursive: true, force: true });
    manifest.storage = { kind: pack.kind, objects: pack.objectsNow, fetched: files.length, fetchedBytes: files.reduce((sum, file) => sum + file.bytes, 0), unchanged: change.unchanged, deleted: change.deleted.length, packCheck: bad.length ? { ok: false, bad: bad.slice(0, 10) } : { ok: true } };
    manifest.storageObjects = pack.objectsNow;
    say("storage", manifest.storage);
    if (bad.length) throw new Error(`${bad.length} file(s) in the storage pack do not match what was fetched`);
    if ("storage.objects" in counts && counts["storage.objects"] !== pack.objectsNow) manifest.storageMismatch = { database: counts["storage.objects"], files: pack.objectsNow };
    // the index the next daily run compares with (encrypted by step 6 like everything else)
    writeFileSync(indexOut, JSON.stringify({ writtenAt: new Date().toISOString(), objects: Object.fromEntries(Object.entries(listing).map(([id, item]) => [id, { etag: item.etag, bytes: item.bytes }])) }));
  }

  // ---- 6. encrypt, then remove the plain files
  const encrypt = async file => {
    const target = `${file}.gpg`;
    await run("gpg", ["--batch", "--yes", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--symmetric", "--cipher-algo", "AES256", "--s2k-mode", "3", "--s2k-digest-algo", "SHA512", "--s2k-count", "65011712", "--output", target, file], { input: env.BACKUP_ENCRYPTION_PASSPHRASE });
    return target;
  };
  const encryptedDatabase = await encrypt(databaseFile);
  const encryptedStorage = storageFile ? await encrypt(storageFile) : null;
  if (storageFile && statSync(indexOut, { throwIfNoEntry: false })) { await encrypt(indexOut); rmSync(indexOut, { force: true }); }
  for (const file of [encryptedDatabase, encryptedStorage].filter(Boolean)) manifest.files[path.basename(file)] = { bytes: statSync(file).size, sha256: await sha256(file) };
  rmSync(databaseFile, { force: true });
  if (storageFile) rmSync(storageFile, { force: true });
  say("encrypted", manifest.files);
  manifest.finishedAt = new Date().toISOString();
  writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 1));

  // ---- 7. restore proof: decrypt again, restore into a scratch database on ANOTHER server, compare every table's exact count
  const plainAgain = path.join(out, `.restore-${randomBytes(4).toString("hex")}.dump`);
  await run("gpg", ["--batch", "--yes", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--decrypt", "--output", plainAgain, encryptedDatabase], { input: env.BACKUP_ENCRYPTION_PASSPHRASE });
  const adminUrl = env.BACKUP_RESTORE_ADMIN_URL;
  const scratchName = `restore_check_${Date.now()}_${randomBytes(3).toString("hex")}`;
  const admin = new pg.Client({ connectionString: adminUrl, ssl: sslFor(adminUrl) });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${quote(scratchName)}`);
    const scratchUrl = new URL(adminUrl); scratchUrl.pathname = `/${scratchName}`;
    // a plain PostgreSQL has none of Supabase's roles and extensions; the dump needs the names to exist (it is restored without owners and privileges)
    const scratch = new pg.Client({ connectionString: scratchUrl.toString(), ssl: sslFor(adminUrl) });
    await scratch.connect();
    try {
      if (schemas.some(schema => ["auth", "storage"].includes(schema))) {
        for (const role of ["anon", "authenticated", "service_role", "authenticator", "supabase_auth_admin", "supabase_storage_admin", "supabase_admin", "dashboard_user", "pgbouncer"]) await admin.query(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN CREATE ROLE ${role} NOLOGIN; END IF; END $$`);
        await scratch.query('CREATE SCHEMA IF NOT EXISTS extensions');
        for (const extension of ["pgcrypto", "uuid-ossp"]) await scratch.query(`CREATE EXTENSION IF NOT EXISTS "${extension}" SCHEMA extensions`).catch(() => undefined);
      }
      const restored = await run("pg_restore", ["--no-owner", "--no-privileges", `--dbname=${scratchName}`, plainAgain], { envExtra: libpq(scratchUrl.toString()), quiet: true });
      const errors = restored.stderr.split("\n").filter(line => /error/i.test(line) && !/schema "public" already exists/.test(line) && !/errors ignored on restore/.test(line)); // `public` exists in every database; that one is not a fault
      const after = {};
      for (const name of Object.keys(counts)) {
        const [schema, ...rest] = name.split("."); const table = rest.join(".");
        const exists = (await scratch.query("SELECT to_regclass($1) IS NOT NULL AS present", [`${quote(schema)}.${quote(table)}`])).rows[0].present;
        if (exists) after[name] = Number((await scratch.query(`SELECT count(*)::bigint AS n FROM ${quote(schema)}.${quote(table)}`)).rows[0].n);
      }
      const verdict = compareCounts(expectedCounts(counts, mode), after);
      manifest.restoreProof = { mode, ok: verdict.ok, tables: verdict.tables, rows: verdict.rows, missing: verdict.missing, different: publicDifferences(verdict.different), restoreErrors: errors.length };
      say("restore-proof", { ok: verdict.ok, tables: verdict.tables, rows: verdict.rows, missing: verdict.missing.slice(0, 10), different: publicDifferences(verdict.different).slice(0, 10), restoreErrors: errors.length, firstErrors: errors.slice(0, 5).map(publicErrorLine) });
      if (!verdict.ok) process.exitCode = 1;
    } finally { await scratch.end().catch(() => undefined); }
  } finally {
    await admin.query(`DROP DATABASE IF EXISTS ${quote(scratchName)} WITH (FORCE)`).catch(() => undefined);
    await admin.end().catch(() => undefined);
    rmSync(plainAgain, { force: true });
  }
  writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 1));
  if (manifest.storageMismatch) { say("storage-mismatch", manifest.storageMismatch); process.exitCode = 1; }
} catch (error) {
  await source.query("ROLLBACK").catch(() => undefined);
  fail(String(error?.message ?? error).slice(0, 500));
} finally {
  await source.end().catch(() => undefined);
  // whatever happened, no unencrypted copy of the data stays in the folder the workflow uploads
  if (statSync(indexOut, { throwIfNoEntry: false })) rmSync(indexOut, { force: true });
  if (privateLog) {
    // the manifest holds every step's detail: encrypted like the backup, and the plain copy removed, so nothing readable is left for the log or an upload
    manifest.steps = steps;
    const plainManifest = path.join(out, "manifest.json");
    writeFileSync(plainManifest, JSON.stringify(manifest, null, 1));
    try {
      await run("gpg", ["--batch", "--yes", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--symmetric", "--cipher-algo", "AES256", "--s2k-mode", "3", "--s2k-digest-algo", "SHA512", "--s2k-count", "65011712", "--output", `${plainManifest}.gpg`, plainManifest], { input: env.BACKUP_ENCRYPTION_PASSPHRASE });
    } catch { process.exitCode = 1; }
    rmSync(plainManifest, { force: true });
    writeFileSync(path.join(out, ".mode"), mode);
    console.log(JSON.stringify({ step: "result", ok: process.exitCode !== 1, date: new Date().toISOString().slice(0, 10) }));
  }
  for (const file of readdirSync(out)) if (file.startsWith(".ca-") || file.startsWith(".storage-check-") || file === "database.dump" || file === "storage.tar.gz" || file.startsWith(".restore-") || file === "storage") rmSync(path.join(out, file), { force: true, recursive: true });
}
