// owner's order 09-12 19:59: the board's dark mode (navy since 2026-12-22, was purple) reads clearly — measured from the tokens in index.css, not from a screenshot.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(import.meta.dirname, "../index.css"), "utf8") + readFileSync(path.resolve(import.meta.dirname, "../workspace.css"), "utf8"); // the board theme moved to workspace.css with the product frame (2026-12-24)
const block = css.match(/\[data-board-theme="dark"\][^{]*\{([^}]*)\}/)?.[1] ?? "";
const hex = (value: string) => { const h = value.replace("#", ""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (rgb: number[]) => { const [r, g, b] = rgb.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [luminance(hex(a)), luminance(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = (source: string, name: string) => { const value = source.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]; if (!value) throw new Error(`no ${name}`); return value; };
const dark = (name: string) => token(block, name);

describe("the board's navy dark mode", () => {
  it("has its own block of tokens, from the approved concept (page #07111F, card #0B1A2E, accent #7FB0E6: the concept's layout in the owner's navy)", () => {
    expect(block).not.toBe("");
    expect(dark("background")).toBe("#07111F");
    expect(dark("card")).toBe("#0B1A2E");
    expect(dark("primary")).toBe("#7FB0E6");
  });

  it("text, muted text, the accent, the warning and the late mark are at least 4.5:1 on the page, the cards and the muted fills", () => {
    const surfaces = ["background", "card", "muted"].map(dark);
    for (const name of ["foreground", "muted-foreground", "primary", "warning", "success", "state-stopped", "status-late"]) {
      for (const surface of surfaces) expect(contrast(dark(name), surface), `${name} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("every fill keeps its text at 4.5:1 or more (primary, warning, the stopped state, the map badge, no data)", () => {
    for (const [fill, text] of [["primary", "primary-foreground"], ["warning", "warning-foreground"], ["state-stopped", "state-stopped-foreground"], ["map-badge", "map-badge-ink"], ["map-no-data", "map-no-data-ink"], ["map-frame", "map-frame-ink"]]) {
      expect(contrast(dark(fill), dark(text)), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("the block frames' line is at least 3:1 on the card and on the frame (WCAG 1.4.11)", () => {
    expect(contrast(dark("map-frame-line"), dark("card"))).toBeGreaterThanOrEqual(3);
    expect(contrast(dark("map-frame-line"), dark("map-frame"))).toBeGreaterThanOrEqual(3);
  });

  it("the villas keep the map's greens and their number colours: the dark block sets none of them, and each pair is 4.5:1 or more", () => {
    expect(block).not.toMatch(/--map-progress/);
    expect(block).not.toMatch(/--map-variance/);
    for (let step = 0; step <= 8; step += 1) expect(contrast(token(css, `map-progress-${step}`), token(css, `map-progress-ink-${step}`)), `step ${step}`).toBeGreaterThanOrEqual(4.5);
  });

  it("NEGATIVE: the light theme's warning and stopped colours would fail on the dark card — which is why the block sets its own", () => {
    expect(contrast(token(css, "status-late"), dark("card"))).toBeLessThan(4.5);
    expect(contrast(token(css, "state-stopped"), dark("card"))).toBeLessThan(4.5);
  });
});
