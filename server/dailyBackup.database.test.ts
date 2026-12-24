import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { fakeS3 } from "./testing/fakeS3";

// Work order 18, section 0 item 6. The daily backup script run for real against the test database with the real pg_dump, gpg and pg_restore: the dump, the encryption,
// the decryption, the restore into a scratch database, the comparison of every table's count. Storage is off here (there is no bucket); the schemas are public + drizzle.
// The scratch database the script creates is dropped by the script itself. Run as the OWNER (a superuser locally and in CI), against project_os_integration_test.
const ownerUrl = process.env.TEST_DATABASE_URL;
const has = (command: string) => spawnSync(command, ["--version"]).status === 0;
const tooling = has("pg_dump") && has("pg_restore") && has("gpg");
const mustHaveTools = process.env.CI === "true"; // on CI the tools exist, so their absence is a failure, not a skip
const scripts = path.resolve(import.meta.dirname, "../scripts/backup/backup.mjs");
const folders: string[] = [];
const adminUrl = () => { const url = new URL(ownerUrl!); url.pathname = "/postgres"; return url.toString(); };

function run(extra: Record<string, string>) {
  const out = mkdtempSync(path.join(tmpdir(), "backup-test-"));
  folders.push(out);
  const result = spawnSync(process.execPath, [scripts], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", DATABASE_URL: ownerUrl!, BACKUP_RESTORE_ADMIN_URL: adminUrl(), BACKUP_ENCRYPTION_PASSPHRASE: "local-test-passphrase-not-a-secret", BACKUP_MODE: "weekly", BACKUP_SCHEMAS: "public,drizzle", BACKUP_STORAGE: "off", BACKUP_OUT: out, ...extra },
  });
  const lines = result.stdout.trim().split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return { raw: line }; } });
  return { out, status: result.status, lines, stdout: result.stdout, stderr: result.stderr };
}
afterAll(() => { for (const folder of folders) rmSync(folder, { recursive: true, force: true }); });

describe.skipIf(!isTestDatabaseUrl(ownerUrl) || (!tooling && !mustHaveTools))("daily backup on a real database (real pg_dump, gpg and pg_restore)", () => {
  it("the tools are installed where this must run", () => { if (mustHaveTools) expect(tooling).toBe(true); });

  it("BACKUP_LOG=private (the public repository's log, 2026-12-24): the log says only passed and the date; every detail is in the encrypted manifest; only .gpg files are left", () => {
    const result = run({ BACKUP_LOG: "private" });
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.lines).toEqual([{ step: "result", ok: true, date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }]);
    expect(result.stdout).not.toMatch(/audit_logs|users|rows|bytes|mb/);
    expect(readdirSync(result.out).filter(name => !name.startsWith(".")).sort()).toEqual(["database.dump.gpg", "manifest.json.gpg"]);
    expect(readFileSync(path.join(result.out, ".mode"), "utf8")).toBe("weekly");
    const opened = spawnSync("gpg", ["--batch", "--quiet", "--pinentry-mode", "loopback", "--passphrase", "local-test-passphrase-not-a-secret", "--decrypt", path.join(result.out, "manifest.json.gpg")], { encoding: "utf8" });
    expect(opened.status, opened.stderr).toBe(0);
    const manifest = JSON.parse(opened.stdout);
    expect(manifest.restoreProof).toMatchObject({ ok: true, missing: [], different: [] });
    expect(manifest.steps.map((step: { step: string }) => step.step)).toEqual(expect.arrayContaining(["dump", "encrypted", "restore-proof"]));
    // the wrong passphrase opens nothing
    expect(spawnSync("gpg", ["--batch", "--quiet", "--pinentry-mode", "loopback", "--passphrase", "wrong", "--decrypt", path.join(result.out, "manifest.json.gpg")]).status).not.toBe(0);
  });

  it("dumps in one snapshot, encrypts, decrypts again, restores into a scratch database and finds EVERY table's row count equal — then leaves only encrypted files", () => {
    const result = run({});
    expect(result.status, result.stdout + result.stderr).toBe(0);
    const proof = result.lines.find(line => line.step === "restore-proof");
    expect(proof).toMatchObject({ ok: true, missing: [], different: [] });
    expect(proof.tables).toBeGreaterThan(100);
    const files = readdirSync(result.out).sort();
    expect(files).toEqual(["database.dump.gpg", "manifest.json"]);
    const manifest = JSON.parse(readFileSync(path.join(result.out, "manifest.json"), "utf8"));
    expect(manifest).toMatchObject({ schemas: ["public", "drizzle"], restoreProof: { ok: true } });
    expect(manifest.files["database.dump.gpg"].bytes).toBeGreaterThan(10_000);
    // the file is encrypted: no readable SQL or table name inside it
    expect(readFileSync(path.join(result.out, "database.dump.gpg")).includes("CREATE TABLE")).toBe(false);
    expect(readFileSync(path.join(result.out, "database.dump.gpg")).includes("audit_logs")).toBe(false);
  });

  it("the daily kind leaves out the data of the weekly-only tables (their tables still come back, empty) and keeps every other row; the weekly kind keeps them too", () => {
    const owner = (sql: string) => { const result = spawnSync("psql", [ownerUrl!, "-v", "ON_ERROR_STOP=1", "-tAc", sql], { encoding: "utf8" }); if (result.status !== 0) throw new Error(result.stderr); return result.stdout.trim(); };
    owner("INSERT INTO auth_code_attempts (email_hash, failures) VALUES ('backup-daily-test', 2) ON CONFLICT (email_hash) DO NOTHING");
    try {
      const daily = run({ BACKUP_MODE: "daily" });
      expect(daily.status, daily.stdout + daily.stderr).toBe(0);
      const sets = daily.lines.find(line => line.step === "sets");
      expect(sets.mode).toBe("daily");
      expect(sets.weeklyOnlyTables.map((row: { name: string }) => row.name)).toContain("public.auth_code_attempts");
      expect(sets.daily.tables + sets.weeklyOnly.tables).toBe(daily.lines.find(line => line.step === "dump").tables); // every table is in one set or the other
      const manifest = JSON.parse(readFileSync(path.join(daily.out, "manifest.json"), "utf8"));
      expect(manifest).toMatchObject({ mode: "daily", restoreProof: { mode: "daily", ok: true, missing: [], different: [] } });
      expect(manifest.tableList.find((row: { name: string }) => row.name === "public.auth_code_attempts")).toMatchObject({ set: "weekly", mb: expect.any(Number) });
      // the repository is public: neither the plain manifest nor the log holds a row count per table
      for (const row of [...manifest.tableList, ...sets.largestDaily, ...sets.weeklyOnlyTables]) expect(row).not.toHaveProperty("rows");
      expect(manifest.sets.daily).not.toHaveProperty("rows");
      const weekly = run({ BACKUP_MODE: "weekly" });
      expect(weekly.status, weekly.stdout + weekly.stderr).toBe(0);
      expect(JSON.parse(readFileSync(path.join(weekly.out, "manifest.json"), "utf8"))).toMatchObject({ mode: "weekly", restoreProof: { ok: true } });
      // the daily file is smaller only by what it left out: the restore check above compared the weekly-only tables with 0 and found them so
    } finally { owner("DELETE FROM auth_code_attempts WHERE email_hash = 'backup-daily-test'"); }
  });

  it("storage: the first run takes every file, a daily run takes only the new and changed ones and records the deleted, a weekly run takes everything; each pack is read back and checked", async () => {
    const objects = new Map<string, Buffer>([["files/a.pdf", Buffer.from("first file")], ["files/dir/b.png", Buffer.from("second file")], ["backups/c.txt", Buffer.from("third")]]);
    const s3 = fakeS3(objects);
    const endpoint = await s3.start();
    const index = path.join(mkdtempSync(path.join(tmpdir(), "backup-index-")), "storage-index.json");
    folders.push(path.dirname(index));
    const storageEnv = { BACKUP_STORAGE: "on", STORAGE_S3_ENDPOINT: endpoint, STORAGE_S3_ACCESS_KEY_ID: "test", STORAGE_S3_SECRET_ACCESS_KEY: "test", BACKUP_STORAGE_INDEX_OUT: index };
    const asyncRun = (extra: Record<string, string>) => new Promise<{ status: number | null; out: string; lines: Array<Record<string, any>>; text: string }>(resolve => {
      const out = mkdtempSync(path.join(tmpdir(), "backup-test-")); folders.push(out);
      const child = spawn(process.execPath, [scripts], { env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", DATABASE_URL: ownerUrl!, BACKUP_RESTORE_ADMIN_URL: adminUrl(), BACKUP_ENCRYPTION_PASSPHRASE: "local-test-passphrase-not-a-secret", BACKUP_SCHEMAS: "public,drizzle", BACKUP_OUT: out, ...storageEnv, ...extra } });
      let text = ""; child.stdout.on("data", chunk => { text += chunk; }); child.stderr.on("data", chunk => { text += chunk; });
      child.on("close", status => resolve({ status, out, text, lines: text.trim().split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return { raw: line }; } }) }));
    });
    const open = (file: string) => { const plain = `${file}.plain`; const result = spawnSync("gpg", ["--batch", "--yes", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--decrypt", "--output", plain, file], { input: "local-test-passphrase-not-a-secret" }); if (result.status !== 0) throw new Error(String(result.stderr)); return plain; };
    try {
      const first = await asyncRun({ BACKUP_MODE: "daily" }); // no previous index: everything
      expect(first.status, first.text).toBe(0);
      expect(first.lines.find(line => line.step === "storage")).toMatchObject({ kind: "full", objects: 3, fetched: 3, packCheck: { ok: true } });
      expect(existsSync(`${index}.gpg`) && !existsSync(index)).toBe(true); // the index is kept only encrypted
      const previous = open(`${index}.gpg`);

      objects.set("files/a.pdf", Buffer.from("first file, changed")); objects.delete("backups/c.txt"); objects.set("files/new.csv", Buffer.from("new"));
      s3.gets.length = 0;
      const daily = await asyncRun({ BACKUP_MODE: "daily", BACKUP_STORAGE_INDEX_IN: previous });
      expect(daily.status, daily.text).toBe(0);
      expect(daily.lines.find(line => line.step === "storage")).toMatchObject({ kind: "changes", objects: 3, fetched: 2, unchanged: 1, deleted: 1, packCheck: { ok: true } });
      expect(s3.gets.sort()).toEqual(["files/a.pdf", "files/new.csv"]); // the unchanged file was not read out of storage again
      const pack = open(path.join(daily.out, "storage.tar.gz.gpg"));
      const listing = spawnSync("tar", ["-xzOf", pack, "storage/MANIFEST.json"], { encoding: "utf8" });
      expect(JSON.parse(listing.stdout)).toMatchObject({ kind: "changes", deleted: ["backups/c.txt"], objectsNow: 3 });

      s3.gets.length = 0;
      const weekly = await asyncRun({ BACKUP_MODE: "weekly", BACKUP_STORAGE_INDEX_IN: previous });
      expect(weekly.status, weekly.text).toBe(0);
      expect(weekly.lines.find(line => line.step === "storage")).toMatchObject({ kind: "full", fetched: 3 });
      expect(s3.gets).toHaveLength(3);
      expect(readdirSync(weekly.out).sort()).toEqual(["database.dump.gpg", "manifest.json", "storage.tar.gz.gpg"]);
    } finally { await s3.stop(); }
  }, 120_000);

  it("the right passphrase opens it and a wrong one does not", () => {
    const result = run({});
    const decrypt = (passphrase: string) => spawnSync("gpg", ["--batch", "--yes", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--decrypt", "--output", path.join(result.out, "plain.dump"), path.join(result.out, "database.dump.gpg")], { input: passphrase, encoding: "utf8" });
    expect(decrypt("not-the-passphrase").status).not.toBe(0);
    expect(existsSync(path.join(result.out, "plain.dump")) && readFileSync(path.join(result.out, "plain.dump")).length > 0).toBe(false);
    expect(decrypt("local-test-passphrase-not-a-secret").status).toBe(0);
    expect(readFileSync(path.join(result.out, "plain.dump")).subarray(0, 5).toString()).toBe("PGDMP");
  });

  it("refuses to start without the passphrase and names it; nothing is written", () => {
    const result = run({ BACKUP_ENCRYPTION_PASSPHRASE: "" });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("BACKUP_ENCRYPTION_PASSPHRASE");
    expect(readdirSync(result.out)).toEqual([]);
  });

  it("refuses a dump smaller than the floor (an empty dump that exited 0 must not pass as a backup)", () => {
    const result = run({ BACKUP_MIN_DUMP_BYTES: "999999999" });
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/under the floor/);
    expect(readdirSync(result.out)).toEqual([]); // no plain dump left behind either
  });

  it("a restore that cannot be done (no scratch server) is a failed run, not a quiet success", () => {
    const result = run({ BACKUP_RESTORE_ADMIN_URL: "postgres://postgres@127.0.0.1:1/postgres" });
    expect(result.status).toBe(1);
    expect(readdirSync(result.out)).not.toContain("database.dump"); // still no unencrypted copy
  });
});
