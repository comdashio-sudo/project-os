import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-91 (owner's orders 09-12 16:46 and 22:24): the encrypted daily backup, restored the way docs/BACKUP_RESTORE.md says, gives back a database whose two
// companies are still apart. The backup is made by the real script (scripts/backup/backup.mjs: pg_dump, gpg) with a test passphrase that is not a secret;
// it is decrypted with that passphrase, restored with pg_restore into a scratch database on the test server, and then read as the restricted application
// role (project_os_app) under row-level security: company A sees only A's project, B only B's, a statement without a company sees neither, and A cannot
// write into B. The live run on GitHub still waits for the owner's BACKUP_ENCRYPTION_PASSPHRASE (docs/OWNER_ACTIONS.md §10); nothing here reads it.
// Synthetic companies only, created and removed by this test; the production database is never named (the vitest guard refuses any other database).
const ownerUrl = process.env.TEST_DATABASE_URL;
const appUrl = process.env.TEST_APP_DATABASE_URL ?? (process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).username === "project_os_app" ? process.env.DATABASE_URL : undefined);
const has = (command: string) => spawnSync(command, ["--version"]).status === 0;
const tooling = has("pg_dump") && has("pg_restore") && has("gpg");
const mustHaveTools = process.env.CI === "true";
const script = path.resolve(import.meta.dirname, "../scripts/backup/backup.mjs");
const PASSPHRASE = "q91-restore-test-passphrase-not-a-secret";

const A = "00000000-0000-4000-8000-0000000091a1";
const B = "00000000-0000-4000-8000-0000000091b1";
const PA = "00000000-0000-4000-8000-0000000091a2";
const PB = "00000000-0000-4000-8000-0000000091b2";
const PX = "00000000-0000-4000-8000-0000000091a3";
const scratch = `q91_restore_${Date.now()}_${randomBytes(3).toString("hex")}`;
const folders: string[] = [];
const onDatabase = (url: string, name: string) => { const next = new URL(url); next.pathname = `/${name}`; return next.toString(); };
const libpq = (url: string) => { const u = new URL(url); return { PGHOST: u.hostname, PGPORT: u.port || "5432", PGUSER: decodeURIComponent(u.username), PGPASSWORD: decodeURIComponent(u.password) }; };

describe.skipIf(!isTestDatabaseUrl(ownerUrl) || !appUrl || (!tooling && !mustHaveTools))("Q-91: an encrypted backup restores with the companies still apart", () => {
  let owner: pg.Client;
  let admin: pg.Client;
  let dumpFile = "";

  beforeAll(async () => {
    owner = new pg.Client({ connectionString: ownerUrl }); await owner.connect();
    admin = new pg.Client({ connectionString: onDatabase(ownerUrl!, "postgres") }); await admin.connect();
    await owner.query("DELETE FROM projects WHERE id IN ($1, $2, $3)", [PA, PB, PX]);
    await owner.query("DELETE FROM companies WHERE id IN ($1, $2)", [A, B]);
    await owner.query("INSERT INTO companies (id, legal_name, slug) VALUES ($1, 'Q91 Restore A (synthetic)', 'q91-restore-a'), ($2, 'Q91 Restore B (synthetic)', 'q91-restore-b')", [A, B]);
    await owner.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) VALUES ($1, $2, 'Q91-A', 'Restore project A', 'villas', 'SAR', 'active'), ($3, $4, 'Q91-B', 'Restore project B', 'villas', 'SAR', 'active')", [PA, A, PB, B]);
  });

  afterAll(async () => {
    await admin?.query(`DROP DATABASE IF EXISTS "${scratch}" WITH (FORCE)`).catch(() => undefined);
    await owner?.query("DELETE FROM projects WHERE id IN ($1, $2, $3)", [PA, PB, PX]).catch(() => undefined);
    await owner?.query("DELETE FROM companies WHERE id IN ($1, $2)", [A, B]).catch(() => undefined);
    await owner?.end(); await admin?.end();
    for (const folder of folders) rmSync(folder, { recursive: true, force: true });
  });

  it("the tools are installed where this must run", () => { if (mustHaveTools) expect(tooling).toBe(true); });

  it("the real backup script writes only the encrypted dump, and only the test passphrase opens it", () => {
    const out = mkdtempSync(path.join(tmpdir(), "q91-backup-")); folders.push(out);
    const made = spawnSync(process.execPath, [script], { encoding: "utf8", env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", DATABASE_URL: ownerUrl!, BACKUP_RESTORE_ADMIN_URL: onDatabase(ownerUrl!, "postgres"), BACKUP_ENCRYPTION_PASSPHRASE: PASSPHRASE, BACKUP_SCHEMAS: "public,drizzle", BACKUP_STORAGE: "off", BACKUP_OUT: out } });
    expect(made.status, made.stdout + made.stderr).toBe(0);
    expect(readdirSync(out).sort()).toEqual(["database.dump.gpg", "manifest.json"]);
    const decrypt = (passphrase: string, target: string) => spawnSync("gpg", ["--batch", "--yes", "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--decrypt", "--output", target, path.join(out, "database.dump.gpg")], { input: passphrase });
    expect(decrypt("not-the-test-passphrase", path.join(out, "wrong.dump")).status).not.toBe(0);
    dumpFile = path.join(out, "plain.dump");
    expect(decrypt(PASSPHRASE, dumpFile).status).toBe(0);
  });

  it("restores into a scratch database; until the documented grants run, the application role cannot read it (the restore alone is not enough)", async () => {
    expect(dumpFile).not.toBe("");
    await admin.query(`CREATE DATABASE "${scratch}"`);
    const target = new pg.Client({ connectionString: onDatabase(ownerUrl!, scratch) }); await target.connect();
    try {
      await target.query("CREATE SCHEMA IF NOT EXISTS extensions");
      for (const extension of ["pgcrypto", "uuid-ossp"]) await target.query(`CREATE EXTENSION IF NOT EXISTS "${extension}" SCHEMA extensions`).catch(() => undefined);
    } finally { await target.end(); }
    const restored = spawnSync("pg_restore", ["--no-owner", "--no-privileges", `--dbname=${scratch}`, dumpFile], { encoding: "utf8", env: { ...process.env, ...libpq(ownerUrl!) } });
    // pg_restore exits non-zero for warnings it can skip (an existing extension); what counts is that the data came back
    const check = new pg.Client({ connectionString: onDatabase(ownerUrl!, scratch) }); await check.connect();
    try {
      const rows = (await check.query("SELECT id, tenant_id, code, name FROM projects WHERE id IN ($1, $2) ORDER BY code", [PA, PB])).rows;
      expect(rows, restored.stderr.slice(0, 500)).toEqual([{ id: PA, tenant_id: A, code: "Q91-A", name: "Restore project A" }, { id: PB, tenant_id: B, code: "Q91-B", name: "Restore project B" }]);
      expect((await check.query("SELECT count(*)::int AS n FROM pg_policies WHERE tablename = 'projects'")).rows[0].n).toBeGreaterThan(0);
    } finally { await check.end(); }
    const app = new pg.Client({ connectionString: onDatabase(appUrl!, scratch) }); await app.connect();
    try {
      const refused = await app.query("SELECT id FROM projects LIMIT 1").then(() => null, (error: { code?: string }) => error.code);
      expect(refused).toBe("42501"); // NEGATIVE: --no-privileges drops the grants; docs step 5 brings them back
    } finally { await app.end(); }
  });

  it("after the documented grants (step 5), company A sees only its project, B only its own, no company sees neither, and A cannot write into B", async () => {
    const target = new pg.Client({ connectionString: onDatabase(ownerUrl!, scratch) }); await target.connect();
    try {
      await target.query("GRANT USAGE ON SCHEMA public TO project_os_app");
      expect(Number((await target.query("SELECT project_os_apply_conventions() AS n")).rows[0].n)).toBeGreaterThan(100);
    } finally { await target.end(); }
    const app = new pg.Client({ connectionString: onDatabase(appUrl!, scratch) }); await app.connect();
    const asCompany = async <T>(tenantIds: string[], work: () => Promise<T>) => {
      await app.query("BEGIN");
      try { await app.query("SELECT set_config('app.user_id', '', true), set_config('app.tenant_ids', $1, true), set_config('app.system', 'off', true)", [tenantIds.join(",")]); return await work(); }
      finally { await app.query("ROLLBACK"); }
    };
    const visible = (tenantIds: string[]) => asCompany(tenantIds, async () => (await app.query("SELECT code FROM projects WHERE id IN ($1, $2) ORDER BY code", [PA, PB])).rows.map(row => row.code));
    try {
      expect(await visible([A])).toEqual(["Q91-A"]);
      expect(await visible([B])).toEqual(["Q91-B"]);
      expect(await visible([])).toEqual([]);
      expect(await visible([A, B])).toEqual(["Q91-A", "Q91-B"]);
      const intoB = await asCompany([A], () => app.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) VALUES ($1, $2, 'Q91-X', 'Written across', 'villas', 'SAR', 'active')", [PX, B]).then(() => null, (error: { code?: string }) => error.code));
      expect(intoB).toBe("42501");
      const changedB = await asCompany([A], async () => (await app.query("UPDATE projects SET name = 'Changed across' WHERE id = $1", [PB])).rowCount);
      expect(changedB).toBe(0);
    } finally { await app.end(); }
    const check = new pg.Client({ connectionString: onDatabase(ownerUrl!, scratch) }); await check.connect();
    try { expect((await check.query("SELECT name FROM projects WHERE id = $1", [PB])).rows[0].name).toBe("Restore project B"); }
    finally { await check.end(); }
  });
});
