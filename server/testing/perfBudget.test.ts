import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error — a plain .mjs script module without types
import { budgetBreaches, measureBuild } from "../../scripts/lib/perfBudget.mjs";

// Q-73 (6): the performance budget reads what index.html makes the browser fetch first (entry script, stylesheet, preloads) and fails when it grows.
const dir = mkdtempSync(path.join(tmpdir(), "perf-budget-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
mkdirSync(path.join(dir, "assets"));
writeFileSync(path.join(dir, "assets", "index-a.js"), "x".repeat(50_000) + Math.random().toString(36).repeat(2_000));
writeFileSync(path.join(dir, "assets", "index-b.css"), "body{color:red}".repeat(1_000));
writeFileSync(path.join(dir, "index.html"), '<html><head><link rel="preload" href="/fonts/a.woff2" as="font"><script type="module" crossorigin src="/assets/index-a.js"></script><link rel="stylesheet" crossorigin href="/assets/index-b.css"></head></html>');

describe("performance budget (Q-73 (6))", () => {
  it("measures the entry script and stylesheet as they travel (gzip) and counts the start-up requests", () => {
    const measured = measureBuild(dir);
    expect(measured.initialRequests).toBe(3);
    expect(measured.files).toEqual({ scripts: ["/assets/index-a.js"], styles: ["/assets/index-b.css"], preloads: ["/fonts/a.woff2"] });
    expect(measured.mainJsGzip).toBeGreaterThan(0);
    expect(measured.mainJsGzip).toBeLessThan(80_000);
  });
  it("NEGATIVE: a build over any limit is named with both numbers; within all limits it is quiet", () => {
    const measured = measureBuild(dir);
    expect(budgetBreaches(measured, { mainJsGzipBytes: 1_000_000, cssGzipBytes: 1_000_000, initialRequests: 10 })).toEqual([]);
    const breaches = budgetBreaches(measured, { mainJsGzipBytes: 10, cssGzipBytes: 10, initialRequests: 2 });
    expect(breaches).toHaveLength(3);
    expect(breaches[2]).toBe("3 start-up requests > budget 2");
  });
});
