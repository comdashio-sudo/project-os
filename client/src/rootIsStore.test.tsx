import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Owner, 2026-12-23: a visitor from TikTok or Instagram opening the site's root landed on the platform page, «ما بيفتح المتجر». Then, signed in, the root
// showed the store for a moment and replaced it with the workspace (coordinator's buyer check). The root is now the store for everyone, signed in or not;
// the workspace has its own address, /workspace, and the platform's own page is /dashio. The drawn store page stays the root's first paint.
describe("the site's root (owner, 2026-12-23)", () => {
  const app = readFileSync(join(__dirname, "App.tsx"), "utf8");
  it("routes / to the store for everyone, with no switch on the session", () => {
    expect(app).toContain('<Route path="/" component={Products} />');
    expect(app).not.toMatch(/function Root\(/);
    expect(app).toContain('<Route path="/dashio" component={PlatformLanding} />');
    const build = readFileSync(join(__dirname, "..", "..", "scripts", "build-vercel.mjs"), "utf8");
    // the store's drawn list, in the visitor's language (scripts/lib/storePages.mjs languageRoutes)
    expect(build).toContain('...languageRoutes("^/$", "products.html"');
    expect(build.indexOf('...languageRoutes("^/$", "products.html"')).toBeLessThan(build.indexOf('handle: "filesystem"'));
  });
  it("puts the workspace at /workspace, behind sign-in, and links the store's header to it", () => {
    expect(app).toContain('<Route path="/workspace" component={ProtectedWorkspace} />');
    expect(app).toContain("const ProtectedWorkspace = withAuth(Home);");
    for (const page of ["Products.tsx", "ProductDetail.tsx"]) {
      const source = readFileSync(join(__dirname, "pages", page), "utf8");
      expect(source).toContain("<StoreAccountButton myWorkspace={t.myWorkspace} signIn={t.signIn} />");
      expect(source).toContain('myWorkspace: "مساحة عملي"');
    }
    expect(readFileSync(join(__dirname, "components", "store", "StoreAccountButton.tsx"), "utf8")).toContain('<Link key="workspace" href="/workspace" className="sl-btn sl-btn-ghost" data-cta="my-workspace"');
    expect(readFileSync(join(__dirname, "pages", "ForCompanies.tsx"), "utf8")).toContain('<Link href="/dashio"');
    expect(readFileSync(join(__dirname, "pages", "Products.tsx"), "utf8")).toContain('<Link href="/dashio"');
  });
  it("sends the platform's own «home» links to the workspace, not to the store", () => {
    for (const file of ["components/ProductShell.tsx", "components/FieldShell.tsx", "components/FieldMenu.tsx", "components/EnterpriseNavigation.tsx", "pages/PmoDashboard.tsx", "pages/ProjectRegistry.tsx", "pages/UserProfile.tsx"])
      expect(readFileSync(join(__dirname, file), "utf8"), file).toContain('"/workspace"');
  });
});
