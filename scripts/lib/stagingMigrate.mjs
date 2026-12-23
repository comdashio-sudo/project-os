// The Moyasar test environment for DASHIO (coordinator, 2026-12-23: the owner wants to start selling and link Moyasar; a full sandbox purchase needs a
// database that is not production). Vercel builds the `staging` branch as a Preview (vercel.json, scripts/ci/vercel-ignore.sh), with Preview variables
// scoped to that branch alone: the test database and Moyasar's TEST publishable key. Before such a build, the migrations run against that test database
// here, so no GitHub secret is needed. Every other build (main, production, any other branch) never runs a migration from the build.
// Refused outright: a staging build whose DATABASE_URL is missing, or names the production project (scripts/bootstrap/lib.ts SUPABASE_PROJECT_REF).
export const PRODUCTION_PROJECT_REF = "dzfxgxccnlyhcjgqstgn";

/** What a build does about migrations: "none" for every build but a staging Preview, otherwise "migrate" or the reason it refuses. */
export function stagingMigrationPlan(env) {
  if (env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "staging") return { action: "none" };
  const url = (env.DATABASE_URL ?? "").trim();
  if (!url) return { action: "refuse", reason: "staging: DATABASE_URL (the test database) is not set for the staging branch in Vercel's Preview variables" };
  if (url.includes(PRODUCTION_PROJECT_REF)) return { action: "refuse", reason: "staging: DATABASE_URL names the production database; a staging build never migrates it" };
  if (/^(1|true|yes)$/i.test((env.MOYASAR_LIVE_ENABLED ?? "").trim())) return { action: "refuse", reason: "staging: MOYASAR_LIVE_ENABLED is on; the test environment takes test payments only" };
  return { action: "migrate" };
}
