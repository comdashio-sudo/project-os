// @vitest-environment jsdom
import React from "react";
import { describe, expect, it } from "vitest";
import { renderStorePage } from "./storeEntry";

(globalThis as { React?: unknown }).React = React;

// Coordinator, 2026-12-23: the 169 SAR bundle (it sells Autopilot, a preview) showed in the price list of the Zero Data Entry page. The build draws the
// store with the prices the LIVE server answers at build time, and while this release is built that is still the release before it, which sells the bundle.
// So the drawing itself must hide what is off sale now, or the first paint shows 169 SAR and it disappears under the buyer.
const row = (sku: string, tools: string[], amount: number) => ({ sku, name: { ar: `اسم ${sku}`, en: sku }, unit: "month", amountHalalas: amount, tools, vatHalalas: Math.round(amount * 0.15), offer: null });
const oldServer = { storefront: { vatPercent: 15, items: [row("DOCS_EMPLOYEE", ["ZERO_DATA_ENTRY", "AUTOPILOT"], 9900), row("DASHIO_THREE", ["ZERO_DATA_ENTRY", "COLLECTIONS", "AUTOPILOT"], 16900), row("COLLECTIONS", ["COLLECTIONS"], 4900)] }, paymentMode: { mode: "bank_transfer", bank: null } };

describe("the store drawn at build time from the live server's prices", () => {
  for (const path of ["/products", "/products/zero-data-entry", "/products/collections"]) {
    it(`NEGATIVE ${path}: an answer from the release before still shows no 169 SAR bundle and no price for Autopilot`, () => {
      const html = renderStorePage(path, oldServer);
      expect(html).not.toContain('data-price="DASHIO_THREE"');
      expect(html).not.toMatch(/169|١٦٩|DASHIO_THREE/);
      expect(html).not.toMatch(/data-price="[A-Z_]+"[^>]*>[^<]*Autopilot/);
    });
  }
  it("POSITIVE: the documents employee's own price is still drawn on its page", () => {
    const html = renderStorePage("/products/zero-data-entry", oldServer);
    expect(html).toContain('data-price="DOCS_EMPLOYEE"');
    expect(html).toContain("99");
  });
});
