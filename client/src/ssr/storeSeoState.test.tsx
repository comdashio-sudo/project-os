// @vitest-environment jsdom
// Coordinator, 2026-12-25: the live Zero Data Entry page invited the visitor to try their own XML files, while its description in search and in shared
// links still said «the trial on your own file opens soon». What a product page's <head> says (shared/storeSeo.ts) is tied here to what the page itself
// draws, so the two cannot drift again: the drawn page is the truth, read from its own markers.
import React from "react";
import { describe, expect, it } from "vitest";
import { renderStorePage, storeSeoPages } from "./storeEntry";
import { OFFER_STATE } from "@shared/storeSeo";
(globalThis as { React?: unknown }).React = React; // the drawn page is built without its own React import, as in storeEntry.seed.test.tsx

const pages = storeSeoPages(null).filter(page => page.kind === "product");
const drawn = (path: string) => {
  const html = renderStorePage(path);
  // held: open to the buyer and not sold (the panel above the form, or a week trial's «sale not open» section)
  return { closed: /data-own-file="closed"/.test(html), held: /data-own-file="held"|data-sale="not-open"/.test(html), readiness: /data-readiness="(\w+)"/.exec(html)?.[1] ?? "", html };
};

describe("a product page's search words say what the page offers, no less and no more", () => {
  it("covers the store's product pages", () => expect(pages.length).toBeGreaterThan(10));
  for (const page of pages) {
    it(`${page.path}: ${page.state}`, () => {
      const { closed, held, readiness } = drawn(page.path);
      // the badge beside the name follows what the page opens too (coordinator, 2026-12-25: Zero Data Entry read «تجريبي», «a ready example», beside a
      // button for the visitor's own month): open to try means «مفتوح للتجربة», closed means «تجريبي» or less
      if (held) expect(["open", "choices"]).toContain(readiness);
      if (closed && !held) expect(["trial", "testing", "preview", "choices"]).toContain(readiness);
      const all = [page.seo.title.ar, page.seo.title.en, page.seo.title.ur, page.seo.description.ar, page.seo.description.en, page.seo.description.ur].join(" ");
      // a page that shows its sample with the contact form says the own file is not open, and nothing else does
      if (closed && !held) expect(["sample_only", "testing", "preview"]).toContain(page.state); // testing and preview promise even less
      if (page.state === "sample_only") expect(closed).toBe(true);
      // a page that is open to the buyer and held from sale (its panel above the form) says free try or week trial, never «soon» and never a sale
      if (held) expect(["free_try", "trial_only"]).toContain(page.state);
      if (page.state === "free_try" || page.state === "trial_only") {
        expect(held).toBe(true);
        expect(all).not.toContain(OFFER_STATE.sample_only.line.ar);
        expect(all).not.toMatch(/قريباً|opens soon|جلد کھلے/);
      }
      for (const language of ["ar", "en", "ur"] as const) {
        if (page.state !== "open") expect(page.seo.description[language]).toContain(OFFER_STATE[page.state].line[language]);
      }
    });
  }
  it("Zero Data Entry's page offers the e-invoice checker, so its words speak of XML files, free now, sale not open, and not of PDF and Word", () => {
    const zde = pages.find(page => page.path === "/products/zero-data-entry")!;
    expect(zde.state).toBe("free_try");
    expect(zde.seo.title.ar).toContain("XML");
    expect(zde.seo.description.ar).toMatch(/XML/);
    expect(zde.seo.description.ar).toContain("البيع لم يُفتح بعد");
    expect(JSON.stringify(zde.seo)).not.toMatch(/PDF وWord|PDF and Word|PDF اور Word|تجربة على مثال|try a sample/);
    expect(drawn("/products/zero-data-entry").html).toContain("جرّبه مجاناً على ملفات شهرك");
  });
});
