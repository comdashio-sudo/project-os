// Owner, 2026-12-22: «اللون النيلي يزعجني» — DASHIO is navy + teal now (client/src/index.css, design/directions.css). No screen, mail, PDF, icon or
// first-paint style of the platform may still carry the old indigo family. Tests may name those colours (to say they are gone); nothing else may.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repo = path.resolve(import.meta.dirname, "..", "..", "..");
// the indigo theme's colours (brand, deep, soft, the night planes, the dark-theme primary, Tailwind's indigo the identity once borrowed)
const INDIGO = ["4338CA", "3730A3", "7C76EE", "4A46E8", "9A97F7", "312E81", "4F46E5", "6366F1", "1E1B4B", "15133D", "1D1A55", "26227A", "3B37A0", "2C27A0", "6B66D6", "C4C1F8",
  // the board's old purple dark mode and the menu's indigo-tinted surfaces, found by a hue scan after the first pass (2026-12-22)
  "8B85FF", "0D1430", "060A18", "121B3F", "1C2656", "222E63", "7381C4", "3A4470", "A3ADD6", "DCDAFF", "E8E7FD", "2B2594", "151B3A", "1C2350", "E6E8F2", "C7D2FE", "F3F4F9"];
// the same colours as the rgb() a browser reports, which the screenshot checks compare against
const INDIGO_RGB = ["67, 56, 202", "55, 48, 163", "124, 118, 238", "21, 19, 61", "29, 26, 85", "38, 34, 122"];
const pattern = new RegExp(`#(?:${INDIGO.join("|")})\\b|FF4338CA|rgb\\((?:${INDIGO_RGB.join("|")})\\)`, "i");
const SCANNED = /\.(tsx?|css|svg|html|webmanifest|mjs)$/;
const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const full = path.join(dir, name);
  if (name === "node_modules" || name.startsWith(".")) return [];
  return statSync(full).isDirectory() ? walk(full) : SCANNED.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
});

describe("DASHIO has no indigo left (owner's navy + teal, 2026-12-22)", () => {
  it("no screen, stylesheet, icon, mail, PDF or first-paint file of the platform carries an indigo colour", () => {
    // tests/ui and scripts hold the screenshot checks and the preview tools: a check that expects indigo would fail the navy screens on main
    const files = ["client/src", "client/public", "server", "shared", "tests/ui", "scripts"].flatMap(dir => walk(path.join(repo, dir))).concat(path.join(repo, "client", "index.html"));
    expect(files.length).toBeGreaterThan(200);
    const found = files.flatMap(file => { const text = readFileSync(file, "utf8"); const match = pattern.exec(text); return match ? [`${path.relative(repo, file)}: ${match[0]}`] : []; });
    expect(found).toEqual([]);
  });

  it("NEGATIVE: the rule names the old brand indigo", () => {
    expect(pattern.test("--dashio-indigo: #4338CA;")).toBe(true);
    expect(pattern.test("fill=\"#4338ca\"")).toBe(true);
    expect(pattern.test("--dashio-indigo: #123A63;")).toBe(false);
    expect(pattern.test('facts.ground !== "rgb(21, 19, 61)"')).toBe(true);
    expect(pattern.test('facts.ground !== "rgb(11, 26, 46)"')).toBe(false);
  });
});
