import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, IMPORT_STATEMENT_TIMEOUT_MS, isStatementTimeout, runWithDbContext, statementTimeoutMs, withStatementTimeout, type DbContext } from "./_core/database";
import { getProjectError } from "../shared/projectErrors";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-73 (7): every statement a request makes carries statement_timeout (25 s by default), set with the tenant context in the same transaction so it
// also holds behind a transaction-mode pooler; a background import job runs with a longer limit; a statement stopped by it is said as «took too long».
// On the real test database, as the restricted application role. Synthetic: no rows are read or written.
const request: DbContext = { userId: null, tenantIds: [], system: false };
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-73 (7): the statement time limit", () => {
  it("a request's statement runs with statement_timeout 25 s; an import job's with 4 minutes; the setting does not outlive its statement", async () => {
    const db = (await getDb())!;
    const show = async () => ((await db.execute(sql`SHOW statement_timeout`)).rows[0] as { statement_timeout: string }).statement_timeout;
    expect(statementTimeoutMs()).toBe(25_000);
    expect(await runWithDbContext(request, show)).toBe("25s");
    expect(await runWithDbContext(request, () => withStatementTimeout(IMPORT_STATEMENT_TIMEOUT_MS, show))).toBe("4min");
    // inside a drizzle transaction too (the settings follow its BEGIN)
    expect(await runWithDbContext(request, () => db.transaction(async tx => ((await tx.execute(sql`SHOW statement_timeout`)).rows[0] as { statement_timeout: string }).statement_timeout))).toBe("25s");
  });
  it("NEGATIVE: a statement past its limit is stopped by the database (57014), and the error is the catalogue's «took too long»", async () => {
    const db = (await getDb())!;
    // (awaited inside: a drizzle query runs when awaited, so it must be awaited within the context it should run in)
    const started = Date.now();
    const error = await runWithDbContext({ ...request, statementTimeoutMs: 200 }, async () => await db.execute(sql`SELECT pg_sleep(2)`)).then(() => null, e => e);
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(isStatementTimeout(error)).toBe(true);
    expect(getProjectError("PROJECT_OS_REQUEST_TIMEOUT").messages.ar).toContain("أطول من المسموح");
    // the next statement on the pool is not affected
    expect(await runWithDbContext(request, async () => ((await db.execute(sql`SELECT 1 AS one`)).rows[0] as { one: number }).one)).toBe(1);
  });
});
