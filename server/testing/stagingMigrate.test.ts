import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRODUCTION_PROJECT_REF, stagingMigrationPlan } from "../../scripts/lib/stagingMigrate.mjs";

// The Moyasar test environment (2026-12-23): only a staging Preview migrates, only its own test database, never production, never with live payments on.
describe("migrations from the build: the staging Preview alone", () => {
  const test = "postgresql://postgres.abcdefghijklmnopqrst:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres";
  const signIn = { JWT_SECRET: "a".repeat(40), SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", SUPABASE_ANON_KEY: "anon-test" };
  it("does nothing for main, production or any other branch", () => {
    for (const env of [{ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "production", DATABASE_URL: test }, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "main", DATABASE_URL: test }, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "claude/x", DATABASE_URL: test }, {}])
      expect(stagingMigrationPlan(env)).toEqual({ action: "none" });
  });
  it("migrates the staging Preview's own test database", () => {
    expect(stagingMigrationPlan({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging", DATABASE_URL: test, ...signIn })).toEqual({ action: "migrate" });
  });
  it("NEGATIVE: refuses a staging build with no database, the production database, or live payments on", () => {
    expect(stagingMigrationPlan({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging" }).action).toBe("refuse");
    expect(stagingMigrationPlan({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging", DATABASE_URL: `postgresql://postgres.${PRODUCTION_PROJECT_REF}:pw@pooler.supabase.com:5432/postgres` }).action).toBe("refuse");
    expect(stagingMigrationPlan({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging", DATABASE_URL: test, MOYASAR_LIVE_ENABLED: "true" }).action).toBe("refuse");
  });
  it("NEGATIVE: refuses a staging build that could not sign anyone in, or would sign them in on production, with a message that names the fix", () => {
    const base = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging", DATABASE_URL: test };
    const short = stagingMigrationPlan({ ...base, ...signIn, JWT_SECRET: "short-one" });
    expect(short).toMatchObject({ action: "refuse" });
    expect((short as { reason: string }).reason).toContain("JWT_SECRET");
    expect(stagingMigrationPlan({ ...base, ...signIn, SUPABASE_ANON_KEY: "" }).action).toBe("refuse");
    expect(stagingMigrationPlan({ ...base, ...signIn, SUPABASE_URL: `https://${PRODUCTION_PROJECT_REF}.supabase.co` }).action).toBe("refuse");
  });
  it("names the same production project as the bootstrap scripts", () => {
    expect(readFileSync(new URL("../../scripts/bootstrap/lib.ts", import.meta.url), "utf8")).toContain(`export const SUPABASE_PROJECT_REF = "${PRODUCTION_PROJECT_REF}";`);
  });
});
