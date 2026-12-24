import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Coordinator, 2026-12-24 (360 shot of the ZDE page): inside «اطلب تواصلاً الآن» the boxes, the buttons and the line under them stuck out past the card by
// 2 to 157 px (Arabic, English and Urdu, at 360, 390 and 768): the form's grid had no column, so it took its widest child's width. Measured in a real browser
// before and after (scripts/check-lead-form-fit.mjs: 0 of 39 page × width × language cases left); this test keeps the rules that fix it.
const css = readFileSync(join(__dirname, "liveShift.css"), "utf8");
const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\{([^}]*)\\}`))?.[1] ?? "";
describe("the contact form never grows past its card", () => {
  it("the form and its fields are one column as wide as the card, not as their widest child", () => {
    expect(rule(".sl-lead-form")).toContain("grid-template-columns:minmax(0,1fr)");
    expect(rule(".sl-lead-form")).toContain("min-width:0");
    expect(rule(".sl-lead-fields")).toContain("grid-template-columns:minmax(0,1fr)");
  });
  it("every box, button and line inside takes at most the card's inner width, and a long button label wraps", () => {
    expect(rule(".sl-lead-form *")).toMatch(/min-width:0.*max-width:100%.*box-sizing:border-box/);
    expect(rule(".sl-lead-form .sl-btn,.sl-lead-form button")).toContain("white-space:normal");
  });
  it("NEGATIVE: the two-column layout on a wide screen uses no bare 1fr, which would grow to its content", () => {
    expect(css).not.toMatch(/\.sl-lead-fields\{grid-template-columns:1fr 1fr\}/);
  });
  it("a button whose label wraps (TikTok) grows with it, keeps room above and below, and is centred and full width like the one above it", () => {
    const button = rule(".sl-lead-form .sl-btn");
    for (const part of ["display:flex", "width:100%", "height:auto", "padding:12px 22px", "text-align:center"]) expect(button).toContain(part);
  });
});

// Coordinator, 2026-12-24: at 768 the try-out panel kept the trial clock's narrow first column with no clock in it, so the form sat in a third of the row
const page = readFileSync(join(__dirname, "../../pages/productPage.css"), "utf8");
const detail = readFileSync(join(__dirname, "../../pages/ProductDetail.tsx"), "utf8");
describe("a try-out panel with no clock takes the whole row", () => {
  it("the panel drops the clock's column, and from 720px its line and its form sit side by side", () => {
    expect(page).toContain(".pd-trial.pd-trial-solo{grid-template-columns:minmax(0,1fr)}");
    expect(page).toMatch(/@media \(min-width:720px\)\{\.pd-trial-solo \[data-own-file="closed"\]\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.25fr\)/);
  });
  it("the page marks the panel solo whenever no clock is drawn (a browser tool, or a tool closed to the buyer's own file)", () => {
    expect(detail).toContain('pd-trial${inBrowser || closed ? " pd-trial-solo" : ""}');
  });
});
