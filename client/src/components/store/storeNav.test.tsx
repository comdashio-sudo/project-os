// @vitest-environment jsdom
// Owner 2026-12-23: «لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج… لماذا كل المنتجات نفس اللون… لا مانع من التغير حسب الخدمة».
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_NEEDS, STORE_PITCHES } from "@shared/storeMarketing";
import { SectionWalk, StoreNav, TryBar } from "./StoreNav";
import { buildOffers } from "./offers";
import { RESTORE_FLAG, backHref, familyOf, needOf, rememberPlace } from "./storeNav";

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
  it("shows «كل الحلول» and the sections that have something to buy, those first, this offer's section marked", () => {
    const { container, getByText } = render(<StoreNav need="engineering" />);
    expect(getByText("كل الحلول").closest("a")?.getAttribute("href")).toBe("/products");
    const sections = Array.from(container.querySelectorAll(".sl-nav-sections a"));
    expect(sections.map(a => a.getAttribute("data-need"))).toEqual(["business", "automation", "engineering"]);
    expect(STORE_NEEDS.filter(section => !section.soon).length).toBe(3);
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

describe("a phone gets every section behind one button, and the bar names where it returns", () => {
  it("puts the sections in a panel that works before the app starts, the current one named on the button, «قريباً» not tappable", () => {
    const { container } = render(<StoreNav need="automation" />);
    const pick = container.querySelector("details.sl-nav-pick")!;
    expect(pick.querySelectorAll("a[data-need]").length).toBe(STORE_NEEDS.filter(section => !section.soon).length);
    expect(pick.querySelector("summary")!.textContent).toContain("الأتمتة");
    const soon = pick.querySelectorAll(".sl-nav-soon");
    expect(soon.length).toBe(STORE_NEEDS.filter(section => section.soon).length);
    for (const one of Array.from(soon)) { expect(one.tagName).toBe("SPAN"); expect(one.textContent).toContain("قريباً"); }
  });

  it("names the section the buyer came from on «كل الحلول»", () => {
    rememberPlace({ path: "/products", need: "business", y: 400 });
    const { container } = render(<StoreNav need="business" />);
    expect(container.querySelector(".sl-back small")?.textContent).toBe("الأعمال");
  });
});

describe("the try pages carry the same way back", () => {
  it("offers «كل الحلول» and «صفحة المنتج» on a sticky bar", () => {
    const { container, getByText } = render(<TryBar productId="ZERO_DATA_ENTRY" />);
    expect(container.querySelector(".sl-trybar .sl-back")).toBeTruthy();
    expect(getByText("صفحة المنتج").closest("a")?.getAttribute("href")).toMatch(/^\/products\//);
  });
});

describe("walking on through a section", () => {
  it("links the previous and the next offer of the same section, and says where this one stands", () => {
    const offers = buildOffers();
    const offer = offers.find(one => one.id === "SHOP_STOCK")!;
    const line = offers.filter(one => needOf(one.id) === "business" && one.kind !== "soon");
    const { container } = render(<SectionWalk offer={offer} offers={offers} />);
    const cards = container.querySelectorAll(".sl-walk-card");
    expect(cards.length).toBe(2);
    expect(container.querySelector(".sl-walk")!.getAttribute("data-need")).toBe("business");
    expect(container.querySelector(".sl-walk p")!.textContent).toContain(`من ${line.length}`);
    for (const card of Array.from(cards)) expect(card.getAttribute("href")).not.toContain("shop-stock");
  });
});

