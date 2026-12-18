import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
vi.mock("./storage", async importOriginal => (await import("./testing/memoryStorage")).memoryStorageModule(await importOriginal<typeof import("./storage")>()));
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The owner's order 18-12 on a real database (project_os_integration_test, the app's restricted role), with invented codes: a WBS file imported onto a
// project that already holds WBS rows. The differences preview (dataImports.diff, whole list with `full`) names every row the confirm changes — the parent
// the confirm derives from the code's «.» levels included — and the stored rows the file no longer holds; after the confirm every other row is the same.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("WBS import onto existing WBS rows: the preview lists exactly what the confirm changes", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client;
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const csv = (lines: string[]) => Buffer.from(lines.join("\n"), "utf8").toString("base64");
  const rows = async () => new Map((await client.query("SELECT code, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM wbs_items t WHERE project_id = $1", [a.projectId])).rows.map(row => [row.code as string, row.h as string]));
  const others = async () => (await client.query("SELECT md5(string_agg((to_jsonb(t) - 'updated_at')::text, '|' ORDER BY id)) AS h FROM activities t WHERE project_id = $1", [a.projectId])).rows[0].h;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "wbs-impact" }); other = await createRoleFixture({ label: "wbs-impact-b" });
    // stored flat, as a schedule import with another shape left them: no parents
    for (const [code, name, value] of [["Q", "Synthetic root", 0], ["Q.1", "Synthetic one", 100], ["Q.2", "Synthetic two", 50], ["Q.9", "Synthetic nine", 10]] as const) {
      await client.query("INSERT INTO wbs_items (id, tenant_id, project_id, code, name, planned_value) VALUES ($1, $2, $3, $4, $5, $6)", [randomUUID(), a.tenantId, a.projectId, code, name, value]);
    }
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("the preview: name changes and the parent each row would get, the new row, the rows absent from the file (kept); the confirm writes exactly those", async () => {
    const analysis = await a.asOwner.dataImports.analyze({ ...scope(), moduleCode: "wbs", fileName: "wbs-impact.csv", sourceFormat: "csv", base64: csv(["Code,Name,Planned Value", "Q,Synthetic root,0", "Q.1,Synthetic one,100", "Q.2,Synthetic two renamed,50", "Q.3,Synthetic three,5"]), duplicateMode: "upsert" });
    expect(analysis.status).toBe("validated");
    const diff = await a.asOwner.dataImports.diff({ ...scope(), importId: analysis.id, full: true });
    if (!diff.supported) throw new Error("diff not supported");
    const entry = (key: string) => diff.entries.find(row => row.key === key);
    // equal in name and value, but the confirm hangs it under «Q»: modified, by its parent
    expect(entry("Q.1")).toMatchObject({ kind: "modified", changes: [{ field: "parentCode", oldValue: "", newValue: "Q" }] });
    expect(entry("Q.2")).toMatchObject({ kind: "modified", changes: [{ field: "name", oldValue: "Synthetic two", newValue: "Synthetic two renamed" }, { field: "parentCode", oldValue: "", newValue: "Q" }] });
    expect(entry("Q.3")).toMatchObject({ kind: "new", changes: expect.arrayContaining([{ field: "parentCode", oldValue: "", newValue: "Q" }]) });
    expect(entry("Q")).toBeUndefined(); // unchanged
    expect(diff.missing.map(row => row.key)).toContain("Q.9");
    expect(diff.summary).toMatchObject({ new: 1, modified: 2, unchanged: 1 });

    const before = await rows(); const activitiesBefore = await others();
    expect(await a.asOwner.dataImports.confirm({ ...scope(), importId: analysis.id, approvedDiffHash: diff.diffHash })).toMatchObject({ status: "completed", createdRows: 1 });
    const after = await rows();
    const changed = Array.from(before.keys()).filter(code => after.get(code) !== before.get(code)).sort();
    expect(changed).toEqual(diff.entries.filter(row => row.kind === "modified").map(row => row.key).sort());
    expect(Array.from(before.keys()).filter(code => !after.has(code))).toEqual([]); // nothing deleted: Q.9 and every absent row kept
    expect(Array.from(after.keys()).filter(code => !before.has(code))).toEqual(["Q.3"]);
    expect(await others()).toBe(activitiesBefore);
    const tree = Object.fromEntries((await client.query("SELECT w.code, p.code AS parent FROM wbs_items w LEFT JOIN wbs_items p ON p.id = w.parent_id WHERE w.project_id = $1 AND w.code LIKE 'Q%'", [a.projectId])).rows.map(row => [row.code, row.parent]));
    expect(tree).toEqual({ Q: null, "Q.1": "Q", "Q.2": "Q", "Q.3": "Q", "Q.9": null });
  });

  it("NEGATIVE: another company cannot read this import's differences", async () => {
    const analysis = await a.asOwner.dataImports.analyze({ ...scope(), moduleCode: "wbs", fileName: "wbs-impact-2.csv", sourceFormat: "csv", base64: csv(["Code,Name,Planned Value", "Q.4,Synthetic four,1"]), duplicateMode: "upsert" });
    await expect(other.asOwner.dataImports.diff({ ...scope(), importId: analysis.id, full: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
