import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Owner, 2026-12-23: a visitor from TikTok or Instagram opening the site's root landed on the platform page, «ما بيفتح المتجر». The root is now the store for a
// visitor and the workspace for a signed-in person; the platform's own page is /dashio.
describe("the site's root (owner, 2026-12-23)", () => {
  it("routes / to the store for a visitor and /dashio to the platform page", () => {
    const app = readFileSync(join(__dirname, "App.tsx"), "utf8");
    expect(app).toContain('<Route path="/" component={Root} />');
    expect(app).toContain('<Route path="/dashio" component={PlatformLanding} />');
    expect(app).toMatch(/function Workspace\(\) \{\s*useDropFirstPaint\(\);\s*return <Home \/>;/);
    const build = readFileSync(join(__dirname, "..", "..", "scripts", "build-vercel.mjs"), "utf8");
    expect(build).toContain('{ src: "^/$", dest: "/products.html"');
    expect(build.indexOf('{ src: "^/$", dest: "/products.html"')).toBeLessThan(build.indexOf('handle: "filesystem"'));
    expect(readFileSync(join(__dirname, "pages", "ForCompanies.tsx"), "utf8")).toContain('<Link href="/dashio"');
    expect(readFileSync(join(__dirname, "pages", "Products.tsx"), "utf8")).toContain('<Link href="/dashio"');
    expect(app).toMatch(/function Root\(\) \{\s*const \{ user, loading \} = useAuth\(\);\s*return !loading && user \? <Workspace \/> : <Products \/>;/);
  });
});
