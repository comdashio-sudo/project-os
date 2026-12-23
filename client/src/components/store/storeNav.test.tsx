// @vitest-environment jsdom
// Owner 2026-12-23: «لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج… لماذا كل المنتجات نفس اللون… لا مانع من التغير حسب الخدمة».
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_NEEDS, STORE_PITCHES } from "@shared/storeMarketing";
import { StoreNav } from "./StoreNav";
import { RESTORE_FLAG, backHref, familyOf, rememberPlace } from "./storeNav";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
afterEach(() => { cleanup(); sessionStorage.clear(); });

describe("each family of services has its own accent", () => {
  it("every offer falls in one of three families, and the three are all used", () => {
    const families = new Set(STORE_PITCHES.map(pitch => familyOf(pitch.id)));
    expect(Array.from(families).sort()).toEqual(["automation", "business", "engineering"]);
    expect(familyOf("TSL-VALUATIONS")).toBe("engineering");
    expect(familyOf("SHOP_STOCK")).toBe("business");
    expect(familyOf("INSTANT_DASHBOARD")).toBe("automation");
  });
});

describe("the way back from an offer page", () => {
  it("shows «كل الحلول» and every store section, this offer's section marked", () => {
    const { container, getByText } = render(<StoreNav need="engineering" />);
    expect(getByText("كل الحلول").closest("a")?.getAttribute("href")).toBe("/products");
    const sections = container.querySelectorAll(".sl-nav-sections a");
    expect(sections.length).toBe(STORE_NEEDS.length);
    expect(container.querySelector(".sl-nav-sections a[aria-current]")?.getAttribute("href")).toBe("/products?need=engineering");
  });

  it("returns to the page and section the buyer left, and asks the list to restore the scroll", () => {
    rememberPlace({ path: "/", need: "business", y: 1800 });
    expect(backHref()).toBe("/?need=business");
    const { getByText } = render(<StoreNav need="business" />);
    const back = getByText("كل الحلول").closest("a")!;
    expect(back.getAttribute("href")).toBe("/?need=business");
    back.click();
    expect(sessionStorage.getItem(RESTORE_FLAG)).toBe("1");
  });
});
