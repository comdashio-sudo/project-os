import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// live trace 2026-12-25 at 360 px on a slow phone, after #992: two moves left under the 0.1 limit but close, and the documents page's paper late
const read = (path: string) => readFileSync(`${process.cwd()}/client/src/components/store/${path}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("the phone's first screen stays still whatever font has arrived", () => {
  it("the documents page's three problems sit side by side at one fixed height (they wrapped, then fitted: 0.080)", () => {
    expect(read("docsSample.css")).toContain("@media (max-width:560px){.dx-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.dx-tabs button{height:60px;");
  });
  it("a scene's count sits under the scene's name on a phone (it moved up beside it when the font came, and the scene rose 39 px: 0.091)", () => {
    expect(read("scenes/scenes.css")).toContain("@media (max-width:560px){.sc-head>div{flex-basis:100%}}");
  });
  it("the sample paper is asked for first (React draws its preload into the page from this; it arrived at 3.4 s)", () => {
    expect(read("DocsSample.tsx")).toMatch(/<img src=\{src\} alt=\{t\.scan\(page\.page\)\} width=\{900\} height=\{994\} decoding="async" fetchPriority="high" \/>/);
  });
});
