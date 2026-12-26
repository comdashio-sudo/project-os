// The held form of a tool not on sale yet says the price the buyer pays first, then the price before VAT (owner's review, 2026-12-25).
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { offerFromSlug } from "./offers";
import { OfferPrice } from "./StoreOffers";

const rows = [{ sku: "PROFIT_LENS", amountHalalas: 3900, unit: "once" as const, offer: null }, { sku: "MENU_PROFIT", amountHalalas: 5900, unit: "once" as const, offer: null }];
const text = (slug: string, language: "ar" | "en" | "ur", vatFirst: boolean) =>
  renderToStaticMarkup(<OfferPrice offer={offerFromSlug(slug)!} rows={rows} language={language} vatFirst={vatFirst} />).replace(/<[^>]+>/g, "");

describe("the opening price with VAT first", () => {
  it("puts 44.85 before 39 for Profit Lens and 67.85 before 59 for Menu Profit, in Arabic, English and Urdu", () => {
    for (const [slug, gross, net] of [["profit-lens", "44.85", "39"], ["menu-profit", "67.85", "59"]] as const) {
      for (const language of ["ar", "en", "ur"] as const) {
        const t = text(slug, language, true);
        expect(t.indexOf(gross)).toBeGreaterThanOrEqual(0);
        expect(t.indexOf(gross)).toBeLessThan(t.indexOf(net));
      }
      expect(text(slug, "ar", true)).toMatch(/شامل الضريبة \(/);
    }
  });
  it("leaves every other price line as it was: before VAT first", () => {
    const t = text("profit-lens", "ar", false);
    expect(t.indexOf("39")).toBeLessThan(t.indexOf("44.85"));
  });
});
