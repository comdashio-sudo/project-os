import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Coordinator, 2026-12-23 (phone shot of the ZDE page): from «المشكلة» down every panel was 398px wide on a 360/390 phone, cut at the left. The page's
// grid had no column, so its one column took the widest child's minimum (a 260px FAQ track plus padding). Checked in a browser at 360 and 390 too.
const css = readFileSync(join(__dirname, "productPage.css"), "utf8");
describe("a product page never scrolls sideways on a phone", () => {
  it("the page's column is the screen's width, not its widest child's", () => {
    expect(css).toMatch(/\.pd-body\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  });
  it("NEGATIVE: no grid track asks for a fixed minimum the screen may not have", () => {
    expect(css.match(/minmax\(\d+px,/g) ?? []).toEqual([]);
    // a bare 1fr column is minmax(auto,1fr): it grows to its widest child (the contact form did, at 360)
    expect(css.match(/grid-template-columns:1fr/g) ?? []).toEqual([]);
  });
});

// Live check, 2026-12-25: at 1440x900 the collections page's start button began at 910 px, because the words were centred on a scene 1,185 px tall.
describe("the one action stands on a laptop's first screen", () => {
  it("beside a scene the words start at its top, so the scene's height while it loads never moves them, on a wide screen alone", () => {
    expect(css).toContain("@media (min-width:1101px){.pd-page .pd-hero[data-stage] .pd-hero-text{align-self:start}}");
    expect(css).not.toContain("min(100%,640px)");
  });
});

// Live, 2026-12-25 (db9097c3): the phone's ZDE page had its largest paint at 3,500 ms, on the hero's line drawing painted as a background picture once
// the app replaced the drawn page. A mask is never a page's largest paint, so the drawing is shown through one.
describe("the hero's drawing never becomes the page's largest paint", () => {
  it("each family's drawing is a mask over its colour, faded the same way", () => {
    expect(css.match(/::after\{--pd-art:url\("data:image\/svg\+xml,/g)?.length).toBe(3);
    expect(css.match(/--pd-ink:#[0-9A-F]{6}/gi)?.length).toBe(3);
    expect(css).toContain("mask:var(--pd-art) center/contain no-repeat intersect,var(--pd-fade)");
    expect(css).toContain("--pd-fade:linear-gradient(to bottom,#000 25%,transparent 72%)");
  });
  it("NEGATIVE: no drawing behind a hero is a background picture", () => {
    expect(css).not.toMatch(/pd-hero[^{]*::after\{[^}]*background-image:url\(/);
  });
});
