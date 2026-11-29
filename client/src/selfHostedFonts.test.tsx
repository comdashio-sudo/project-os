/** @vitest-environment node */
// Q-73 (5): the interface fonts come from this origin. Fails on the old code: the fonts came from Google's two hosts (a stylesheet added by main.tsx,
// preconnects in index.html, both hosts in the CSP), so the first text waited on a second host and the offline shell never kept them.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTENT_SECURITY_POLICY } from "../../server/_core/securityHeaders";

const client = join(__dirname, "..");
const read = (...parts: string[]) => readFileSync(join(client, ...parts), "utf8");
const faces = (css: string) => Array.from(css.matchAll(/@font-face\s*\{([^}]*)\}/g), match => match[1]!);

describe("self-hosted fonts (Q-73 (5))", () => {
  const css = read("src", "index.css");
  it("each weight the interface uses (400/500/600/700) of IBM Plex Sans Arabic and Inter is declared from /fonts/, with swap and a unicode-range, and the file exists", () => {
    for (const [family, file] of [["IBM Plex Sans Arabic", "ibm-plex-sans-arabic-arabic"], ["Inter", "inter-latin"]] as const) for (const weight of [400, 500, 600, 700]) {
      const face = faces(css).find(body => body.includes(`'${family}'`) && body.includes(`font-weight: ${weight};`));
      expect(face, `${family} ${weight}`).toBeTruthy();
      expect(face).toContain(`url('/fonts/${file}-${weight}-normal.woff2') format('woff2')`);
      expect(face).toContain("font-display: swap");
      expect(face).toMatch(/unicode-range:/);
      expect(existsSync(join(client, "public", "fonts", `${file}-${weight}-normal.woff2`))).toBe(true);
    }
  });
  it("the base Arabic weight is preloaded, and the system font stays as the fallback in the first paint", () => {
    const html = read("index.html");
    expect(html).toMatch(/<link rel="preload" href="\/fonts\/ibm-plex-sans-arabic-arabic-400-normal\.woff2" as="font" type="font\/woff2" crossorigin \/>/);
    expect(html).toMatch(/html \{ font-family: "IBM Plex Sans Arabic", system-ui/);
  });
  it("NEGATIVE: the inline first-paint rule does not set body's face (unlayered, it would override index.css's body faces: Inter and Urdu never applied)", () => {
    const style = /<style>([\s\S]*?)<\/style>/.exec(read("index.html"))![1]!.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const rule of Array.from(style.matchAll(/([^{}]+)\{([^}]*)\}/g))) if (/\bbody\b/.test(rule[1]!)) expect(rule[2], rule[1]).not.toMatch(/font-family/);
  });
  it("NEGATIVE: no page, script or policy names another font host", () => {
    for (const source of [read("index.html"), read("src", "main.tsx"), CONTENT_SECURITY_POLICY]) expect(source).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    expect(CONTENT_SECURITY_POLICY).toMatch(/font-src 'self' data:/);
  });
});
