import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WEEKLY_ONLY_MUST_NOT_MATCH, WEEKLY_ONLY_TABLES, backupMode, compareCounts, dumpIsSuspicious, expectedCounts, majorOf, missingSecrets, publicDifferences, publicErrorLine, publicTableList, splitTables, storageChanges, tableDataEntries } from "../scripts/backup/lib.mjs";

const root = path.resolve(import.meta.dirname, "..");
const workflow = readFileSync(path.join(root, ".github/workflows/backup.yml"), "utf8");
const oldWorkflow = readFileSync(path.join(root, ".github/workflows/daily-backup.yml"), "utf8");

describe("daily backup: the decisions", () => {
  it("compares the exact row count of every table: a missing table and a different count are both a failed restore, an extra table is not", () => {
    const source = { "public.users": 10, "public.audit_logs": 4000, "auth.users": 3 };
    expect(compareCounts(source, { ...source })).toMatchObject({ ok: true, tables: 3, rows: 4013 });
    expect(compareCounts(source, { ...source, "public.users": 9 })).toMatchObject({ ok: false, different: [{ table: "public.users", source: 10, restored: 9 }] });
    const { "auth.users": _gone, ...withoutAuth } = source;
    expect(compareCounts(source, withoutAuth)).toMatchObject({ ok: false, missing: ["auth.users"] });
    expect(compareCounts(source, { ...source, "public.extra": 1 })).toMatchObject({ ok: true, extra: ["public.extra"] });
    expect(compareCounts({ "public.users": 0 }, { "public.users": "0" }).ok).toBe(true);
  });
  it("a dump under the floor, or one whose size is not a number, is not believed", () => {
    expect(dumpIsSuspicious({ bytes: 1_000, floor: 150_000 })).toBe(true);
    expect(dumpIsSuspicious({ bytes: Number.NaN, floor: 150_000 })).toBe(true);
    expect(dumpIsSuspicious({ bytes: 150_000, floor: 150_000 })).toBe(false);
  });
  it("reads the server major from server_version_num and the tables a dump will fill from pg_restore --list", () => {
    expect(majorOf("170004")).toBe(17);
    expect(majorOf("160015")).toBe(16);
    const listing = [
      "; Archive created at 2026-10-25 01:17:00 UTC",
      "215; 1259 16394 TABLE public users postgres",
      "4101; 0 16394 TABLE DATA public users postgres",
      "4102; 0 16400 TABLE DATA public audit_logs postgres",
      "4103; 0 16410 TABLE DATA auth users supabase_auth_admin",
    ].join("\n");
    expect(tableDataEntries(listing)).toEqual(["public.users", "public.audit_logs", "auth.users"]);
  });
  it("names the secrets that are missing and never looks at a value beyond present or blank", () => {
    expect(missingSecrets({ A: "x", B: "  ", C: undefined }, ["A", "B", "C", "D"])).toEqual(["B", "C", "D"]);
  });
});

describe("daily backup: what goes daily and what weekly (2026-12-23)", () => {
  const migrations = readdirSync(path.join(root, "drizzle")).filter(file => file.endsWith(".sql")).map(file => readFileSync(path.join(root, "drizzle", file), "utf8")).join("\n");
  const created = new Set([...migrations.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"?(?:public"?\.)?"?([a-z_0-9]+)"?/g)].map(match => `public.${match[1]}`));

  it("no table that holds accounts, orders, payments, purchases, trials, leads, settings or content is weekly-only", () => {
    for (const name of WEEKLY_ONLY_TABLES) expect(name, name).not.toMatch(WEEKLY_ONLY_MUST_NOT_MATCH);
    for (const name of ["public.users", "public.product_tool_purchases", "public.product_trials", "public.payment_records", "public.invoices", "public.subscriptions", "public.store_offers", "public.store_prices", "public.tenant_settings", "public.knowledge_articles", "public.support_tickets", "public.store_marketing_consents", "auth.users", "storage.objects"]) {
      expect(created.has(name) || !name.startsWith("public."), `${name} exists in the migrations`).toBe(true);
      expect(WEEKLY_ONLY_TABLES, name).not.toContain(name);
    }
  });
  it("every weekly-only public table exists in the migrations (a renamed table would otherwise drop back to daily without anyone noticing, or the list would rot)", () => {
    for (const name of WEEKLY_ONLY_TABLES.filter(table => table.startsWith("public."))) expect(created.has(name), name).toBe(true);
  });
  it("a table that is not on the weekly-only list, including one added tomorrow, is daily", () => {
    const sets = splitTables(["public.orders_of_tomorrow", "public.data_import_row_results", "public.users"]);
    expect(sets.daily).toEqual(["public.orders_of_tomorrow", "public.users"]);
    expect(sets.weeklyOnly).toEqual(["public.data_import_row_results"]);
  });
  it("a daily restore must bring back every daily table exactly and the weekly-only tables empty; a weekly one, everything", () => {
    const counts = { "public.users": 3, "public.data_import_row_results": 900 };
    expect(expectedCounts(counts, "daily")).toEqual({ "public.users": 3, "public.data_import_row_results": 0 });
    expect(expectedCounts(counts, "weekly")).toEqual(counts);
    expect(compareCounts(expectedCounts(counts, "daily"), { "public.users": 3, "public.data_import_row_results": 0 }).ok).toBe(true);
    expect(compareCounts(expectedCounts(counts, "daily"), { "public.users": 2, "public.data_import_row_results": 0 }).ok).toBe(false);
  });
  it("weekly on Sunday (UTC) or when asked, daily otherwise", () => {
    expect(backupMode("", new Date("2026-12-27T01:17:00Z"))).toBe("weekly");
    expect(backupMode(undefined, new Date("2026-12-24T01:17:00Z"))).toBe("daily");
    expect(backupMode("weekly", new Date("2026-12-24T01:17:00Z"))).toBe("weekly");
    expect(backupMode("daily", new Date("2026-12-27T01:17:00Z"))).toBe("daily");
  });
  it("storage: only new and changed files are fetched, deleted ones recorded; with no previous index, all of them", () => {
    const now = { "b/a": { etag: "1", bytes: 10 }, "b/c": { etag: "2", bytes: 5 }, "b/new": { etag: "3", bytes: 1 } };
    expect(storageChanges(null, now)).toMatchObject({ full: true, fetch: ["b/a", "b/c", "b/new"] });
    const change = storageChanges({ "b/a": { etag: "1", bytes: 10 }, "b/c": { etag: "old", bytes: 5 }, "b/gone": { etag: "9", bytes: 4 } }, now);
    expect(change).toEqual({ full: false, fetch: ["b/c", "b/new"], deleted: ["b/gone"], unchanged: 1 });
    expect(storageChanges({ "b/a": { etag: "1", bytes: 11 } }, { "b/a": { etag: "1", bytes: 10 } }).fetch).toEqual(["b/a"]); // same tag, other size: fetched
  });
});

describe("daily backup: the workflow", () => {
  it("runs every day and by hand, with read-only repository permission (and issues, for the alert) and no overlapping runs", () => {
    expect(workflow).toMatch(/schedule:\s*\n\s*- cron: "\d+ \d+ \* \* \*"/);
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toMatch(/permissions:\s*\n\s*contents: read\s*\n\s*issues: write\s*\n/);
    expect(workflow).toMatch(/concurrency:\s*\n\s*group: backup-tiers\s*\n\s*cancel-in-progress: false/);
    expect(workflow).toMatch(/timeout-minutes: \d+/);
  });
  it("uses a PostgreSQL 17 client and a scratch PostgreSQL 17 (the server is 17: an older pg_dump refuses, and the proof restore must be of the same family)", () => {
    expect(workflow).toContain("postgresql-client-17");
    expect(workflow).toContain("image: postgres:17");
    expect(workflow).toContain("scripts/backup/backup.mjs");
  });
  it("stops before touching anything when a secret is missing, and names each one", () => {
    for (const name of ["SUPABASE_DB_PASSWORD", "STORAGE_S3_ACCESS_KEY_ID", "STORAGE_S3_SECRET_ACCESS_KEY", "BACKUP_ENCRYPTION_PASSPHRASE"]) {
      expect(workflow, name).toContain(`secrets.${name}`);
      expect(workflow, `${name} in the refusal loop`).toMatch(new RegExp(`for name in [^\\n]*${name}`));
    }
    expect(workflow).toContain("exit 1");
  });
  it("stores only after a good run: a backup whose restore proof failed is not kept, and the storage index is saved only after the files are stored", () => {
    const store = workflow.slice(workflow.indexOf("Keep the encrypted files in the private store"));
    expect(store.slice(0, store.indexOf("run:"))).not.toContain("always()");
    expect(workflow.indexOf("Keep the encrypted files in the private store")).toBeLessThan(workflow.indexOf("actions/cache/save"));
    expect(store).toMatch(/\*\.gpg/);
    expect(store).not.toMatch(/\.dump\b(?!\.gpg)/);
  });
  it("takes the database connection from the password-only step (the project is fixed in the code); it reads no Supabase access token (D-104: its pooler endpoint answered 403)", () => {
    expect(workflow).toContain("scripts/bootstrap/run.ts direct");
    expect(workflow).not.toContain("run.ts database");
    expect(workflow).not.toContain("SUPABASE_ACCESS_TOKEN: ${{");
    expect(workflow).not.toMatch(/DATABASE_URL:\s*\$\{\{/);
  });
  it("keeps the storage index only after a good run, encrypted, and never uploads it with the backup", () => {
    const save = workflow.slice(workflow.indexOf("actions/cache/save@v4") - 200, workflow.indexOf("actions/cache/save@v4") + 200);
    expect(save).toContain("if: ${{ success() }}");
    expect(save).toContain("storage-index.json.gpg");
    expect(workflow.slice(workflow.indexOf("upload-artifact"))).not.toContain("storage-index");
  });
  it("a failed run opens one issue (or comments on the open one) with the run's link only, and a good run closes it", () => {
    const alert = workflow.slice(workflow.indexOf("Alert when the backup failed"), workflow.indexOf("Close the alert after a good run"));
    expect(alert).toContain("if: ${{ failure() }}");
    expect(alert).toContain("labels=backup-failed");
    expect(alert).not.toMatch(/manifest|\.log|cat /);
    expect(workflow.slice(workflow.indexOf("Close the alert after a good run"))).toContain("state=closed");
  });
  it("the old full backup keeps running, as a full one, until the new one has proved a restore (it is removed in its own change)", () => {
    expect(oldWorkflow).toContain("BACKUP_MODE: weekly");
    expect(oldWorkflow).toContain("scripts/backup/backup.mjs");
    expect(oldWorkflow).not.toContain("BACKUP_STORAGE_INDEX"); // no index: every storage file, as before
  });
});

describe("daily backup: what the public log and plain manifest may show (the repository is public)", () => {
  it("sizes per table to a tenth of a megabyte, never a row count", () => {
    expect(publicTableList([{ name: "public.users", set: "daily", rows: 4321, bytes: 3_460_000 }])).toEqual([{ name: "public.users", set: "daily", mb: 3.3 }]);
  });
  it("NEGATIVE: a restore error line keeps its reason and drops the values it quotes", () => {
    const line = publicErrorLine("pg_restore: error: COPY failed for table \"users\": ERROR:  duplicate key value violates unique constraint \"users_email_key\" DETAIL:  Key (email)=(someone@example.test) already exists.");
    expect(line).toContain("duplicate key value violates unique constraint");
    expect(line).not.toContain("someone@example.test");
    expect(publicErrorLine("ERROR:  invalid input syntax for type integer: 'Ahmad 0501234567' at (id)=(98765)")).not.toMatch(/Ahmad|0501234567|98765/);
  });
  it("NEGATIVE: the restore proof names a wrong table without the counts it compared", () => {
    expect(publicDifferences([{ table: "public.payments", source: 120, restored: 119 }])).toEqual(["public.payments"]);
  });
});

describe("backup.yml keeps the backup only in the private store (2026-12-24: this repository is public)", () => {
  const workflow = readFileSync(new URL("../.github/workflows/backup.yml", import.meta.url), "utf8");
  it("NEGATIVE: nothing is uploaded as an artifact of this repository, plain or encrypted", () => {
    expect(workflow).not.toContain("upload-artifact");
    expect(workflow).not.toMatch(/backup-out\/manifest\.json\b(?!\.gpg)/);
  });
  it("refuses to run without the store's token, or when the store is not private: no fallback to a public upload", () => {
    const refuse = workflow.slice(workflow.indexOf("Refuse to run without the secrets"), workflow.indexOf("uses: actions/checkout"));
    expect(refuse).toContain("BACKUP_STORE_TOKEN");
    expect(refuse).toContain("Refuse to run unless the store is reachable and private");
    expect(refuse).toContain(`if [ "$private" != "true" ]`);
    expect(workflow.indexOf("Refuse to run unless the store is reachable and private")).toBeLessThan(workflow.indexOf("Back up, encrypt, restore, compare"));
  });
  it("the log is private (only passed or failed and the date), only .gpg files leave, and each stored file is read back and compared", () => {
    expect(workflow).toMatch(/BACKUP_LOG: private/);
    expect(workflow).toContain("an unencrypted file was left in the folder");
    expect(workflow).toContain("a stored file does not match what was uploaded");
    expect(workflow).toMatch(/BACKUP_STORE: comdashio-sudo\/project-os-backups/);
  });
});
