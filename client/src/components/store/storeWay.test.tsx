// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error a build helper in plain JavaScript, with no types of its own
import { toolWayStrip } from "../../../../scripts/lib/toolWay.mjs";
import { StoreWay, WAY_WORDS } from "./StoreWay";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(() => { cleanup(); state.language = "ar"; });

const root = join(__dirname, "../../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

// Owner 2026-12-26 («عند الدخول الى اي قسم لا يوجد زر العودة للخلف او الصفحة الرئيسية في المتجر»), after the same ask on 2026-12-23: this file fails when a
// store page loses either way out, so it cannot come back
describe("every store page has «رجوع» and «الرئيسية»", () => {
  it("draws both as real links, in the page's language", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      const { container } = render(<StoreWay back="/services" />);
      const back = container.querySelector('a[data-way="back"]')!;
      const home = container.querySelector('a[data-way="home"]')!;
      expect(back.getAttribute("href"), language).toBe("/services");
      expect(back.textContent, language).toBe(WAY_WORDS[language].back);
      expect(home.getAttribute("href"), language).toBe("/");
      expect(home.textContent, language).toBe(WAY_WORDS[language].home);
      cleanup();
    }
  });

  it("makes both 44px to tap and keeps the bar on the store's sticky top", () => {
    const css = read("client/src/components/store/storeNav.css");
    expect(css).toMatch(/\.sl-back,\.sl-prod,\.sl-home\{[^}]*min-height:44px/);
    expect(read("client/src/components/store/liveShift.css")).toMatch(/\.sl-top\{position:sticky;top:0/);
    expect(css).toMatch(/\.sl-trybar\{position:sticky;top:0/);
    expect(read("client/src/components/store/storeFront.css")).toMatch(/\.sf-open-head\{position:sticky/);
  });

  it("puts them on every store route the app serves", () => {
    const app = read("client/src/App.tsx");
    const routes = Array.from(app.matchAll(/<Route path="([^"]+)" component=\{(\w+)\}/g)).map(match => ({ path: match[1], component: match[2] }));
    const store = routes.filter(route => /^\/($|products|assistant|services|policies|for-companies|free\/|pay\/|redeem|try\/|zero-data-entry|collections\/try|login)/.test(route.path));
    expect(store.length).toBeGreaterThan(15);
    // each page's file: follow «const X = …(Y)» until an import("./pages/…")
    const fileOf = (name: string, depth = 0): string | null => {
      const line = new RegExp(`const ${name} = (.*)`).exec(app)?.[1];
      if (!line) {
        const imported = new RegExp(`import ${name} from "\\./pages/([\\w]+)"`).exec(app)?.[1] ?? (app.includes(`import("./pages/${name}")`) ? name : null);
        return imported ? `client/src/pages/${imported}.tsx` : null;
      }
      const page = /import\("\.\/pages\/([\w]+)"\)/.exec(line)?.[1];
      if (page) return `client/src/pages/${page}.tsx`;
      const inner = Array.from(line.matchAll(/\b([A-Z]\w+)\b/g)).map(match => match[1]).find(word => word !== name && new RegExp(`const ${word} = `).test(app));
      return inner && depth < 4 ? fileOf(inner, depth + 1) : null;
    };
    // the store's own frames that draw the two ways (the page's own imports are followed: the services pages' Frame, the front, and the one-price pages' ServiceFlat)
    const USES = /<StoreWay\b|<TryBar\b|<StoreNav\b|<WayBack\b/;
    // a page that only sends the buyer on to a tool page, whose strip the build draws (scripts/lib/toolWay.mjs)
    const SENDS_ON = new Set(["client/src/pages/CollectionsTry.tsx"]);
    const missing: string[] = [];
    for (const route of store) {
      const file = fileOf(route.component);
      if (!file) { missing.push(`${route.path}: no page file found for ${route.component}`); continue; }
      if (SENDS_ON.has(file)) continue;
      const text = read(file);
      const near = (source: string) => Array.from(source.matchAll(/from "(\.\/\w+|@\/components\/store\/StoreFront)"/g)).map(match => match[1].startsWith("@/") ? "client/src/components/store/StoreFront.tsx" : join("client/src/pages", `${match[1].slice(2)}.tsx`));
      const local = near(text).flatMap(path => { try { return [path, ...near(read(path))]; } catch { return [path]; } });
      const ok = USES.test(text) || local.some(path => { try { return USES.test(read(path)); } catch { return false; } });
      if (!ok) missing.push(`${route.path} (${file})`);
    }
    expect(missing).toEqual([]);
  });

  it("draws the strip into every tool page, with both links, before any script runs", () => {
    const strip = toolWayStrip("/products/report-factory") as string;
    expect(strip).toContain('<a href="/products/report-factory" data-way="back"');
    expect(strip).toContain('<a href="/" data-way="home"');
    for (const word of ["رجوع", "Back", "واپس", "الرئيسية", "Home", "ہوم"]) expect(strip).toContain(word);
    expect(strip).toMatch(/\.dk-way a\{[^}]*min-height:44px/);
    expect(strip).toContain(".dk-way{position:sticky;top:0"); expect(strip).toContain("html{scroll-padding-top:132px}"); expect(strip).toContain("@media print{.dk-way{display:none!important}}");
    const tools = readdirSync(join(root, "client/public/tools")).filter(name => name !== "kit");
    expect(tools.length).toBeGreaterThan(20);
    for (const slug of tools) expect(read(`client/public/tools/${slug}/index.html`), slug).toMatch(/<body[^>]*>/);
    expect(read("scripts/build-vercel.mjs")).toMatch(/toolWayStrip\(/);
  });
});
