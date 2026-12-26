// @vitest-environment node
import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
import { StoreWindow } from "./StoreWindow";

describe("the store window drawn at build time", () => {
  it("has its own tab group, apart from the app's copy that sits under it until the drawing is taken away (cold visit 2026-12-24: one shared group made the page jump 0.43)", () => {
    const html = renderToString(<StoreWindow />);
    expect(html).toContain('name="swd-tab"');
    expect(html).toContain('id="swd-zde"');
    expect(html).toContain('for="swd-zde"');
    // NEGATIVE: never the app's group name in the drawing
    expect(html).not.toContain('name="sw-tab"');
    // the first tab is chosen in the drawing too, and the caught mistake is drawn as text
    expect(html).toMatch(/id="swd-zde"[^>]*checked|checked[^>]*id="swd-zde"/);
    expect(html).toContain("1,469.23"); // the e-invoice checker's try-out month, drawn as text
    // the profit tab shows its example's figure, not an empty space (site check, 2026-12-25)
    expect(html).toContain("9.15");
  });
});
