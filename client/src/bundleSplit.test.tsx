// Q-73 (4): what the first screen must not carry. Each of these was a static import of the start path; a static import puts the module (and the
// error table, QR encoder and frame it pulls in) back in the main bundle, so the test reads the sources and fails on any of them.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = (file: string) => readFileSync(join(__dirname, file), "utf8");
const staticImport = (code: string, target: RegExp) => code.split("\n").some(line => /^\s*import\s/.test(line) && !/^\s*import\s+type\s/.test(line) && target.test(line));

describe("main bundle split (Q-73 (4))", () => {
  it("the router loads the home, sign-in and not-found pages and the product frame lazily", () => {
    const app = source("App.tsx");
    for (const target of [/["']\.\/pages\/Home["']/, /["']\.\/pages\/Login["']/, /["']\.\/pages\/NotFound["']/, /components\/ProductShell["']/]) expect(staticImport(app, target), String(target)).toBe(false);
    expect(app).toMatch(/lazy\(\(\) => import\("\.\/pages\/Login"\)\)/);
    expect(app).toMatch(/import\("\.\/components\/ProductShell"\)/);
  });
  it("the two-step gate is lazy behind the session, and the QR encoder is fetched only when a QR is drawn", () => {
    expect(staticImport(source("components/RequireAuth.tsx"), /components\/MfaGate["']/)).toBe(false);
    for (const file of ["components/MfaGate.tsx", "components/OwnTwoStepCard.tsx"]) {
      const code = source(file);
      expect(staticImport(code, /["']qrcode["']/), file).toBe(false);
      expect(code, file).toMatch(/import\("qrcode"\)/);
    }
  });
  it("owner's order 06-12 (speed): the notification area is lazy and no app-wide tooltip provider is loaded — neither sonner nor the tooltip library is in the first download", () => {
    const app = source("App.tsx");
    expect(staticImport(app, /components\/ui\/sonner["']/)).toBe(false);
    expect(staticImport(app, /components\/ui\/tooltip["']/)).toBe(false);
    expect(app).toMatch(/lazy\(\(\) => import\("@\/components\/ui\/sonner"\)/);
    // each tooltip brings its own provider, so dropping the app-wide one leaves every tooltip working
    expect(source("components/ui/tooltip.tsx")).toMatch(/function Tooltip\([\s\S]*?<TooltipProvider>/);
  });

  it("NEGATIVE: the check itself sees a static import", () => {
    expect(staticImport('import Login from "./pages/Login";', /["']\.\/pages\/Login["']/)).toBe(true);
    expect(staticImport('import type { X } from "./components/ProductShell";', /components\/ProductShell["']/)).toBe(false);
  });
});
