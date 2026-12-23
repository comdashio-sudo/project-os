// The ready tools' pages write all their words from script, so the page is held hidden until the scripts ran (no empty frame that then jumps)
// and their Arabic fonts are fetched at once (no late swap that moves the text). This keeps both on every tool page that uses the kit.
import { readdirSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const dir = "client/public/tools";
const pages = readdirSync(dir).filter(name => name !== "kit").map(name => `${dir}/${name}/index.html`).filter(file => { try { return readFileSync(file, "utf8").includes("kit/kit.css"); } catch { return false; } });

describe("the ready tools open steady", () => {
  it("finds the kit's tool pages", () => expect(pages.length).toBeGreaterThanOrEqual(7));
  for (const file of pages) it(`${file} is held until written and fetches its Arabic fonts at once`, () => {
    const html = readFileSync(file, "utf8");
    expect(html).toMatch(/<html [^>]*class="dk-boot"/);
    for (const weight of ["400", "700"]) expect(html).toContain(`<link rel="preload" href="../kit/fonts/plex-ar-${weight}.woff2" as="font" type="font/woff2" crossorigin>`);
  });
  it("shows the page after 4 s even if a script never runs", () => {
    const css = readFileSync(`${dir}/kit/kit.css`, "utf8");
    expect(css).toContain("html.dk-boot body{visibility:hidden;animation:dk-boot-show 0s 4s forwards}");
    expect(css).toContain("@keyframes dk-boot-show{to{visibility:visible}}");
  });
  it("kit.js shows the page once every script ran", () => {
    const listeners: Record<string, () => void> = {};
    // more than one script part may wait for the page (kit.js also runs the own-data lock then): keep them all and call them in order
    const classes = new Set(["dk-boot"]);
    const document = { readyState: "loading", documentElement: { classList: { remove: (name: string) => classes.delete(name) } }, addEventListener: (type: string, fn: () => void) => { const before = listeners[type]; listeners[type] = before ? () => { before(); fn(); } : fn; } };
    runInNewContext(readFileSync(`${dir}/kit/kit.js`, "utf8"), { window: undefined, document, globalThis: {} });
    expect(classes.has("dk-boot")).toBe(true);
    listeners.DOMContentLoaded();
    expect(classes.has("dk-boot")).toBe(false);
  });
});
