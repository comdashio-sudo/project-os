import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// D-33 (G-100): what client/public/sw.js does with each request, read from the file itself in a sandbox. The rule that matters: nothing under /api/
// (every company figure, list or file) and nothing of another origin is ever answered from or written to the worker's cache.
const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
const listeners: Record<string, (event: unknown) => void> = {};
const self: Record<string, unknown> = { location: { origin: "https://app.example.test" }, addEventListener: (name: string, handler: (event: unknown) => void) => { listeners[name] = handler; } };
runInNewContext(source, { self, URL, caches: {}, fetch: () => undefined, Response, Request: class { input: unknown; init: unknown; constructor(input: unknown, init?: unknown) { this.input = input; this.init = init; } } });
const routeOf = self.dashioRouteOf as (request: { method: string; url: string; mode?: string }) => string;
const at = (path: string, extra: Partial<{ method: string; mode: string }> = {}) => routeOf({ method: "GET", url: `https://app.example.test${path}`, ...extra });

describe("the app-shell worker (D-33)", () => {
  it("keeps the page and the built files", () => {
    expect(at("/m/t/p", { mode: "navigate" })).toBe("page");
    expect(at("/assets/index-abc123.js")).toBe("file");
    expect(at("/fonts/naskh.woff2")).toBe("file");
    expect(at("/favicon.ico")).toBe("file");
  });

  it("NEGATIVE: never touches company data, other origins, writes, or files outside the kept kinds", () => {
    for (const path of ["/api/trpc/fieldEntry.context?input=%7B%7D", "/api/trpc/auth.me", "/healthz"]) expect(at(path)).toBe("network");
    expect(at("/api/trpc/x", { mode: "navigate" })).toBe("network");
    expect(routeOf({ method: "GET", url: "https://storage.example.test/bucket/photo.jpg" })).toBe("network");
    expect(at("/assets/index-abc123.js", { method: "POST" })).toBe("network");
    expect(at("/guide/cost-control-2.jpg")).toBe("network");
  });

  it("NEGATIVE: طبقي, its page and the app handed only to its buyer, is left to the network and never kept", () => {
    for (const path of ["/tabaqi", "/tabaqi/", "/tabaqi/app", "/tabaqi/app?paid=1"]) expect(at(path, { mode: "navigate" })).toBe("network");
    expect(at("/tabaqi/icon-192.png")).toBe("network");
    expect(at("/tabaqiyat", { mode: "navigate" })).toBe("page");
  });

  it("NEGATIVE: a ready solution's page (/tools/, drizzle/0086) is left to the network, so it never replaces the kept shell", () => {
    expect(at("/tools/menu-profit/index.html", { mode: "navigate" })).toBe("network");
    expect(at("/tools/kit/kit.js")).toBe("network");
    for (const path of ["/free/cv", "/free/cv/", "/free/cv/index.html", "/cv"]) expect(at(path, { mode: "navigate" })).toBe("network"); // the free CV page
    expect(at("/free/vat-invoice-check", { mode: "navigate" })).toBe("page");
    expect(at("/store/samples/booking-app/index.html", { mode: "navigate" })).toBe("network");
    expect(at("/products/menu-profit", { mode: "navigate" })).toBe("page");
  });
  it("listens for install, activate, fetch, and the page's list of files", () => {
    expect(Object.keys(listeners).sort()).toEqual(["activate", "fetch", "install", "message"]);
  });

  it("a brand mark is fetched past the browser's day-long copy before it is kept; a hashed file is fetched as it is", () => {
    const fresh = self.dashioFreshRequest as (input: string) => unknown;
    expect(fresh("https://app.example.test/brand/icon-primary.svg")).toMatchObject({ init: { cache: "no-cache" } });
    expect(fresh("https://app.example.test/assets/index-abc12345.js")).toBe("https://app.example.test/assets/index-abc12345.js");
  });

  it("a change to the brand marks comes with a new worker version, so a returning visitor drops the kept old logo", () => {
    // the worker serves a kept /brand/ file first and never asks again; only a new VERSION clears the kept copies (its activate step)
    const dir = fileURLToPath(new URL("../../public/brand", import.meta.url));
    const files = (sub: string): string[] => readdirSync(path.join(dir, sub)).sort().flatMap(name => statSync(path.join(dir, sub, name)).isDirectory() ? files(path.join(sub, name)) : [`./${path.join(sub, name)}`]);
    const lines = files("").sort().flatMap(file => [file, createHash("sha256").update(readFileSync(path.join(dir, file))).digest("hex")]);
    const fingerprint = createHash("sha256").update(lines.map(line => `${line}\n`).join("")).digest("hex").slice(0, 12);
    const recorded = /const BRAND_FILES = "([0-9a-f]{12})";/.exec(source)?.[1];
    expect(recorded, "client/public/brand/ changed: raise VERSION in client/public/sw.js and set BRAND_FILES to the new fingerprint").toBe(fingerprint);
  });
});

describe("the store's pages are never kept as the shell (2026-12-23: the site's root became the store)", () => {
  it("treats /, /products and an offer's page as store pages, and the workspace's pages as the shell", () => {
    const pattern = new RegExp((/const storePage = \/(.+)\/\.test\(/.exec(source) ?? [])[1] ?? "^$");
    for (const path of ["/", "/products", "/products/", "/products/menu-profit"]) expect(pattern.test(path), path).toBe(true);
    for (const path of ["/dashio", "/m/t/p", "/login", "/productsx"]) expect(pattern.test(path), path).toBe(false);
  });
});

