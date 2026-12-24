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
});
