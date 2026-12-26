import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const text = (file: string) => readFileSync(path.join(root, file), "utf8");
const build = text("scripts/build-vercel.mjs");
const guide = text("docs/GO_LIVE.md");
const vercel = JSON.parse(text("vercel.json")) as Record<string, unknown>;

describe("vercel.json and the Vercel build", () => {
  it("builds with one command, installs from the lockfile, and names no framework (the build writes the whole output itself)", () => {
    expect(vercel).toMatchObject({ framework: null, installCommand: "pnpm install --frozen-lockfile", buildCommand: "pnpm build:vercel" });
    expect(JSON.parse(text("package.json")).scripts["build:vercel"]).toBe("node --import tsx scripts/build-vercel.mjs");
  });

  it("no branch creates a Vercel deployment from Git: production is deployed by the release's CLI step only, and Vercel's bot stays silent on pull requests", () => {
    // Vercel's rule (docs: project-configuration/git-configuration): patterns are minimatch; a branch matching several rules deploys when at least one is true; a branch matching none deploys.
    // «*» does not cross a slash, so «claude/x» needs «**» — the reason both are listed. Dec 23: the free plan's 100 deployments a day were used up by a Preview of every push to main
    // (nothing used it since the promote button was retired) and by a second, Git build of production after the CLI had already deployed it.
    const rules = (vercel.git as { deploymentEnabled: Record<string, boolean> }).deploymentEnabled;
    const deploys = (branch: string) => { const hits = Object.entries(rules).filter(([pattern]) => path.matchesGlob(branch, pattern)); return hits.length ? hits.some(([, enabled]) => enabled) : true; };
    for (const branch of ["main", "production", "claude/q-57-export-print-xax28c", "codex/dashio-review-fixes", "q51-workbook-prefill", "feature/a/b", "dependabot/npm_and_yarn/x"]) expect(deploys(branch), branch).toBe(false);
    expect(vercel.github).toEqual({ silent: true });
    expect(vercel.ignoreCommand).toBe("bash scripts/ci/vercel-ignore.sh"); // the build-skip script stays as a second layer
    expect(existsSync(path.join(root, ".github/workflows/promote-production.yml"))).toBe(false); // it waited for a main Preview and pushed production without the migrations
  });

  it("the release stops before any migration when the CLI cannot deploy, since Git no longer deploys production", () => {
    const release = text(".github/workflows/migrate-production.yml");
    const access = release.indexOf('bash scripts/ci/vercel-access.sh "$GITHUB_OUTPUT"');
    const guard = release.indexOf("grep -qx 'cli=true' \"$GITHUB_OUTPUT\" || {");
    expect(access).toBeGreaterThan(0);
    expect(guard).toBeGreaterThan(access);
    expect(guard).toBeLessThan(release.indexOf("- name: 1. Migrations are backward compatible"));
  });

  it("a branch of pictures pushed by a workflow (it has no vercel.json of its own) carries one that turns its deployment off", () => {
    for (const workflow of readdirSync(path.join(root, ".github/workflows"))) {
      const body = text(`.github/workflows/${workflow}`);
      if (!/git init -q -b \S+-images/.test(body)) continue;
      expect(body, workflow).toContain(`printf '{"git":{"deploymentEnabled":false}}\\n' > vercel.json`);
    }
  });

  it("the old address dashio-lovat.vercel.app sends every visitor to dashio.tasleemsa.com, path kept, and only that host is redirected", () => {
    // a Build Output API deployment ignores vercel.json's routing, so the rule is the first route of the built config
    expect(vercel.redirects).toBeUndefined();
    expect(build).toContain('{ src: "/(.*)", has: [{ type: "host", value: "dashio-lovat.vercel.app" }], status: 308, headers: { Location: "https://dashio.tasleemsa.com/$1" } },');
    expect(build.indexOf('value: "dashio-lovat.vercel.app"')).toBeLessThan(build.indexOf('{ src: "/api/(.*)", dest: "/api" }'));
  });

  it("holds no secret: vercel.json and the build script carry no key, password, token or connection string", () => {
    for (const file of ["vercel.json", "scripts/build-vercel.mjs"]) expect(text(file), file).not.toMatch(/postgres(ql)?:\/\/[^\s'"`]*@|eyJ[A-Za-z0-9_-]{20,}|sk_[a-z]+_|service_role/);
  });

  it("serves the API as one function and everything else from the CDN, with the single-page fallback last", () => {
    expect(build).toContain('{ src: "/api/(.*)", dest: "/api" }');
    expect(build).toContain('{ src: "/healthz", dest: "/api" }');
    expect(build.indexOf('handle: "filesystem"')).toBeLessThan(build.indexOf('dest: "/index.html"'));
    expect(build).toContain('runtime: "nodejs22.x"');
    expect(build).toContain("supportsResponseStreaming: true");
  });

  it("attaches the same security headers to every response the CDN serves, before any other route", () => {
    expect(build).toContain('{ src: "/(.*)", headers: responseSecurityHeaders(true), continue: true }');
    expect(build.indexOf("responseSecurityHeaders(true)")).toBeLessThan(build.indexOf('dest: "/api"'));
  });

  it("schedules ONE daily job on the free plan, and the four separate jobs only when the build is told it is a paid plan", () => {
    const crons = [...build.matchAll(/\{ path: "(\/api\/scheduled\/\w+)", schedule: "([^"]+)" \}/g)].map(match => [match[1], match[2]]);
    expect(crons).toEqual([["/api/scheduled/licenseExpiry", "0 2 * * *"], ["/api/scheduled/profitabilitySnapshots", "10 2 * * *"], ["/api/scheduled/emailNotifications", "0 * * * *"], ["/api/scheduled/importJobs", "*/5 * * * *"], ["/api/scheduled/weightsReports", "30 21 * * *"], ["/api/scheduled/daily", "0 4 * * *"]]);
    expect(build).toContain('const PRO_CRONS = process.env.CRON_PLAN === "pro"');
    expect(build).toMatch(/: \[\{ path: "\/api\/scheduled\/daily", schedule: "0 4 \* \* \*" \}\]/); // the default (free plan) is the single daily job
    const app = text("server/_core/app.ts");
    for (const [route] of crons) expect(app, route).toContain(route);
    expect(app).toContain("app.get(path, asSystem(reason), handler)"); // Vercel Cron calls with GET
  });

  it("runs the functions in Singapore, next to the database", () => {
    expect(vercel.regions).toEqual(["sin1"]);
    expect(build).toContain('const REGION = "sin1"');
    expect(build).toContain("regions: [REGION]");
  });

  it("keeps a file below the host's 4.5 MB request ceiling once it is base64 (3,000,000 bytes -> about 4.0 MB)", () => {
    const limit = Number(/VITE_MAX_UPLOAD_BYTES \?\? "(\d+)"/.exec(build)?.[1]);
    expect(limit).toBeGreaterThan(0);
    expect(Math.ceil(limit / 3) * 4 + 4096).toBeLessThan(4.5 * 1024 * 1024);
  });
});

describe("the go-live guide", () => {
  it("names the two separate projects and keeps other platforms' keys out", () => {
    for (const needed of ["Supabase", "Vercel", "`dashio`", "Transaction pooler", "provision:app-role", "verify:db-security", "/healthz", "Email OTP", "Private", "service_role"]) expect(guide, needed).toContain(needed);
    for (const gone of ["TiDB", "Resend", "Cloudflare", "R2", "Render", "render.yaml"]) expect(guide, gone).not.toContain(gone);
  });

  it("lists every environment variable the server reads (tests, tooling and the platform's own are excluded)", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(path.join(root, dir))) {
        const relative = `${dir}/${name}`;
        if (statSync(path.join(root, relative)).isDirectory()) { if (name !== "testing") walk(relative); continue; }
        if (/\.(ts|mjs)$/.test(name) && !/\.test\./.test(name)) files.push(relative);
      }
    };
    walk("server");
    const used = new Set<string>();
    for (const file of files) for (const m of text(file).matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) used.add(m[1]);
    // Set by the platform, by a test, or only by a local rehearsal — never needed in the production project.
    const notForProduction = new Set(["VITEST", "TEST_DATABASE_URL", "PORT", "APP_ID", "NODE_ENV", "TEST_DB_NO_FALLBACK", "PROJECT_OS_USE_ADMIN_DATABASE_URL", "SUPABASE_AUTH_URL", "DATABASE_SSL", "DATABASE_SSL_VERIFY", "STORAGE_TEST_BUCKET"]);
    const missing = [...used].filter(name => !notForProduction.has(name) && !guide.includes(name));
    expect(missing).toEqual([]);
  });

  it("forbids the local-only and unsafe variables rather than recommending them", () => {
    for (const forbidden of ["TEST_DATABASE_URL", "PROJECT_OS_USE_ADMIN_DATABASE_URL", "SUPABASE_AUTH_URL", "DATABASE_SSL=off", "DATABASE_SSL_VERIFY=off"]) {
      for (const line of guide.split("\n").filter(entry => entry.includes(forbidden))) expect(line, forbidden).toMatch(/لا تضع أبدًا/);
    }
  });
});
