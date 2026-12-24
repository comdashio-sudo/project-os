/** @vitest-environment node */
// Q-73 (5): the interface fonts come from this origin. Fails on the old code: the fonts came from Google's two hosts (a stylesheet added by main.tsx,
// preconnects in index.html, both hosts in the CSP), so the first text waited on a second host and the offline shell never kept them.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTENT_SECURITY_POLICY } from "../../server/_core/securityHeaders";

const client = join(__dirname, "..");
const read = (...parts: string[]) => readFileSync(join(client, ...parts), "utf8");
const faces = (css: string) => Array.from(css.matchAll(/@font-face\s*\{([^}]*)\}/g), match => match[1]!);

describe("self-hosted fonts (Q-73 (5))", () => {
  const css = read("src", "index.css");
  it("three files per face (store-speed, 2026-12-24): the 400 file draws 400-500, then 600 and 700, from /fonts/, with swap and a unicode-range, and the file exists", () => {
    for (const [family, file] of [["IBM Plex Sans Arabic", "ibm-plex-sans-arabic-arabic"], ["Inter", "inter-latin"]] as const) {
      const declared = faces(css).filter(body => body.includes(`'${family}'`));
      expect(declared.map(body => /font-weight: ([\d ]+);/.exec(body)![1]), family).toEqual(["400 500", "600", "700"]);
      for (const [range, weight] of [["400 500", 400], ["600", 600], ["700", 700]] as const) {
        const face = declared.find(body => body.includes(`font-weight: ${range};`))!;
        expect(face).toContain(`url('/fonts/${file}-${weight}-normal.woff2') format('woff2')`);
        expect(face).toContain("font-display: swap");
        expect(face).toMatch(/unicode-range:/);
        expect(existsSync(join(client, "public", "fonts", `${file}-${weight}-normal.woff2`))).toBe(true);
      }
    }
  });
  it("NEGATIVE: no stylesheet names a font file that is not shipped (the 500 files were removed)", () => {
    for (const sheet of [css, read("src", "components", "store", "liveShift.css"), read("src", "pages", "zeroDataEntryLive.css"), read("index.html")]) {
      for (const [, file] of Array.from(sheet.matchAll(/\/fonts\/([\w.-]+\.woff2)/g))) expect(existsSync(join(client, "public", "fonts", file!)), file).toBe(true);
    }
  });
  it("each font file is cut to the letters its range names: the Arabic files hold the Arabic block only, the Latin ones Latin and punctuation (scripts/fonts/subset.sh)", () => {
    const arabic = faces(css).find(body => body.includes("'IBM Plex Sans Arabic'"))!;
    expect(arabic).toContain("unicode-range: U+0600-06FF, U+200C-200F, U+2010-2011, U+25CC;");
    expect(faces(css).find(body => body.includes("'Inter'"))).toContain("unicode-range: U+0020-007E, U+00A0-00FF,");
    for (const name of ["ibm-plex-sans-arabic-arabic-400-normal", "ibm-plex-sans-arabic-arabic-600-normal", "ibm-plex-sans-arabic-arabic-700-normal", "inter-latin-400-normal", "inter-latin-600-normal", "inter-latin-700-normal", "alexandria-arabic-variable", "alexandria-latin-variable"]) {
      expect(statSync(join(client, "public", "fonts", `${name}.woff2`)).size, name).toBeLessThan(32_000);
    }
  });
  it("the text waits in width-matched fallbacks (size-adjust, ascent and descent), listed after the web faces, so the swap moves nothing", () => {
    const store = read("src", "components", "store", "liveShift.css");
    for (const family of ["DASHIO Latin Fallback", "DASHIO Arabic Fallback"]) expect(faces(store).some(body => body.includes(`'${family}'`) && /ascent-override: [\d.]+%/.test(body) && /descent-override: [\d.]+%/.test(body)), family).toBe(true);
    for (const body of faces(store).filter(face => face.includes("'DASHIO Latin Fallback'"))) expect(body).toMatch(/size-adjust: 10\d\.\d+%/);
    expect(css).toMatch(/--font-arabic: 'Inter', 'IBM Plex Sans Arabic', 'DASHIO Latin Fallback', 'DASHIO Arabic Fallback', system-ui/);
    expect(read("src", "components", "store", "liveShift.css")).toMatch(/--sl-display:'Alexandria','IBM Plex Sans Arabic','DASHIO Display Fallback','DASHIO Arabic Fallback',system-ui/);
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
