import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Owner's order 15-12: in dark mode a hard-coded white surface takes the card colour, so theme text on it stays readable; pictures and drawing areas keep white.
describe("dark mode: no white card under light text", () => {
  const css = readFileSync(new URL("./index.css", import.meta.url), "utf8") + readFileSync(new URL("./workspace.css", import.meta.url), "utf8"); // the dark mode moved to workspace.css with the product frame (2026-12-24)
  it("maps .bg-white to the card colour in dark mode, outside the utility layers", () => {
    const rule = /\.dark \.bg-white:not\(img\):not\(canvas\):not\(\[data-keep-white\]\) \{ background-color: var\(--card\); \}/;
    expect(css).toMatch(rule);
    // unlayered: the rule must not sit inside an @layer block (it would then lose to the utilities)
    const before = css.slice(0, css.search(rule));
    const opened = (before.match(/@layer[^{;]*\{/g) ?? []).length;
    const depth = Array.from(before).reduce((level, char) => (char === "{" ? level + 1 : char === "}" ? level - 1 : level), 0);
    expect(depth).toBe(0);
    expect(opened).toBeGreaterThanOrEqual(0);
  });
  it("the card colour of the dark theme is not white", () => {
    const dark = css.slice(css.indexOf(".dark {"), css.indexOf("}", css.indexOf(".dark {")));
    expect(dark).toMatch(/--card:/);
    expect(dark).not.toMatch(/--card:\s*(#fff\b|#ffffff|white)/i);
  });
});
