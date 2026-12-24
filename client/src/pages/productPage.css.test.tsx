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
