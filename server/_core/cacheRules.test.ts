import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cacheControlFor, IMMUTABLE, NO_CACHE } from "./cacheRules";

// I3 04-12 (network and caching): what each static file of a build is told about caching — the same table for the Vercel CDN and Express.
describe("static cache rules", () => {
  it("hashed build files — scripts, styles, and the fonts and images the styles import — are kept a year, immutable", () => {
    for (const file of ["/assets/index-DqGufNeO.js", "/assets/directions-B1zi9w-m.css", "/assets/inter-latin-wght-normal-BOeWTOD4.woff2", "/assets/ibm-plex-sans-arabic-arabic-400-normal-EA1o-u_Q.woff", "/assets/map-CyU-ddYS.svg", "/assets/photo-CyU-ddYS.webp"]) expect(cacheControlFor(file), file).toBe(IMMUTABLE);
  });
  it("NEGATIVE: a file under /assets with no hash in its name is never immutable", () => {
    expect(cacheControlFor("/assets/logo.svg")).toBeNull();
    expect(cacheControlFor("/assets/nested/app-DqGufNeO.js")).toBeNull();
  });
  it("the page and the service worker are always asked again; the preloaded fonts a week; brand marks a day", () => {
    for (const page of ["/", "/index.html", "/sw.js"]) expect(cacheControlFor(page), page).toBe(NO_CACHE);
    expect(cacheControlFor("/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2")).toMatch(/^public, max-age=604800,/);
    expect(cacheControlFor("/brand/favicon.svg")).toMatch(/^public, max-age=86400,/);
    expect(cacheControlFor("/manifest.webmanifest")).toMatch(/^public, max-age=86400,/);
    expect(cacheControlFor("/guide/contracts-1.webp")).toMatch(/^public, max-age=86400,/);
  });
  it("NEGATIVE: nothing under /api is cached by these rules", () => {
    for (const path of ["/api/trpc/auth.me", "/api/assets/x-DqGufNeO.js", "/healthz"]) expect(cacheControlFor(path), path).toBeNull();
  });
  it("every font file the design styles reference by URL is covered by a cache rule", () => {
    const css = readFileSync("client/src/index.css", "utf8");
    const urls = Array.from(css.matchAll(/url\('([^']+\.woff2?)'\)/g), match => match[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(cacheControlFor(url), url).not.toBeNull();
    for (const file of readdirSync("client/public/fonts").filter(name => /\.woff2?$/.test(name))) expect(cacheControlFor(`/fonts/${file}`), file).not.toBeNull();
  });
  it("the Vercel build uses this table and ends with the page as no-cache", () => {
    const build = readFileSync("scripts/build-vercel.mjs", "utf8");
    expect(build).toContain("staticCacheRules.map(");
    expect(build).toMatch(/dest: "\/index\.html", headers: \{ "Cache-Control": NO_CACHE \}/);
  });
});
