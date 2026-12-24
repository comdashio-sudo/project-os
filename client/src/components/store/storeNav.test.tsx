// @vitest-environment jsdom
// Owner 2026-12-23: «لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج… لماذا كل المنتجات نفس اللون… لا مانع من التغير حسب الخدمة».
import { readFileSync } from "node:fs";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_NEEDS, STORE_PITCHES } from "@shared/storeMarketing";
import { SectionWalk, StoreNav, TryBar } from "./StoreNav";
import { buildOffers, shownInStore } from "./offers";
import { RESTORE_FLAG, backHref, familyOf, needOf, rememberPlace } from "./storeNav";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
afterEach(() => { cleanup(); sessionStorage.clear(); window.history.replaceState(null, "", "/"); });

describe("each section of the store has its own accent", () => {
  it("every offer falls in one of the six sections, and the six are all used", () => {
    const families = new Set(STORE_PITCHES.map(pitch => familyOf(pitch.id)));
    expect(Array.from(families).sort()).toEqual(["agents", "automation", "business", "careers", "education", "engineering"]);
    expect(familyOf("TSL-VALUATIONS")).toBe("engineering");
    expect(familyOf("SHOP_STOCK")).toBe("business");
    expect(familyOf("INSTANT_DASHBOARD")).toBe("automation");
    // the owner's newer sections have colours of their own (coordinator's review, 2026-12-24)
    expect([familyOf("SHIFT_PLANNER"), familyOf("LIFE_BUDGET"), familyOf("INVEST"), familyOf("TSL-DOCS")]).toEqual(["agents", "careers", "education", "engineering"]);
    // each one's colour is written once for the pages and once for the way-back bar, and they are the same
    const css = (file: string) => readFileSync(`client/src/components/store/${file}`, "utf8");
    const seen = new Set<string>();
    for (const family of ["automation", "business", "agents", "careers", "education"]) {
      const accent = css("liveShift.css").match(new RegExp(`\\[data-family=${family}\\]\\{--dashio-aqua:(#[0-9A-F]{6})`))?.[1];
      expect(accent, family).toBeTruthy();
      expect(css("storeNav.css"), family).toContain(`.sl-nav [data-need=${family}],.sl-walk[data-need=${family}]{--dot:${accent}}`);
      seen.add(accent as string);
    }
    expect(seen.size).toBe(5);
  });
});

describe("the way back from an offer page", () => {
  it("shows «كل الحلول» and the six sections in the store's order, this offer's section marked", () => {
    const { container, getByText } = render(<StoreNav need="engineering" />);
    // arrived without coming from the list: back to this offer's own section
    expect(getByText("كل الحلول").closest("a")?.getAttribute("href")).toBe("/products?need=engineering");
    const sections = Array.from(container.querySelectorAll(".sl-nav-sections a"));
    expect(sections.map(a => a.getAttribute("data-need"))).toEqual(["automation", "business", "agents", "careers", "education", "engineering"]);
    expect(container.querySelector(".sl-nav-sections a[aria-current]")?.getAttribute("href")).toBe("/products?need=engineering");
  });

  it("returns to the page and section the buyer left when he came from the list, and asks the list to restore the scroll", () => {
    window.history.replaceState(null, "", "/products/shop-stock");
    rememberPlace({ path: "/", need: "automation", y: 1800, next: "/products/shop-stock" });
    expect(backHref("/products/shop-stock", "business")).toBe("/?need=automation");
    const { getByText, container } = render(<StoreNav need="business" />);
    const back = getByText("كل الحلول").closest("a")!;
    expect(back.getAttribute("href")).toBe("/?need=automation");
    expect(container.querySelector(".sl-back small")?.textContent).toBe("الأعمال");
    back.click();
    expect(sessionStorage.getItem(RESTORE_FLAG)).toBe("1");
  });

  it("ignores a place left by an earlier visit: the way back names this offer's own section", () => {
    window.history.replaceState(null, "", "/products/shop-stock");
    rememberPlace({ path: "/products", need: "automation", y: 900, next: "/products/instant-dashboard" });
    const { getByText, container } = render(<StoreNav need="business" />);
    expect(getByText("كل الحلول").closest("a")?.getAttribute("href")).toBe("/products?need=business");
    expect(container.querySelector(".sl-back small")?.textContent).toBe("التجارة");
    getByText("كل الحلول").closest("a")!.click();
    expect(sessionStorage.getItem(RESTORE_FLAG)).toBeNull();
  });
});

describe("a phone gets every section behind one button, and the bar names where it returns", () => {
  it("puts the sections in a panel that works before the app starts, the current one marked, «قريباً» not tappable", () => {
    const { container } = render(<StoreNav need="automation" />);
    const pick = container.querySelector("details.sl-nav-pick")!;
    expect(pick.querySelectorAll("a[data-need]").length).toBe(STORE_NEEDS.filter(section => !section.soon).length);
    // the back button already names this offer's section, so the button reads «الأقسام» and the panel marks the section
    expect(pick.querySelector("summary")!.textContent).toBe("الأقسام");
    expect(pick.querySelector("a[aria-current]")?.getAttribute("data-need")).toBe("automation");
    const soon = pick.querySelectorAll(".sl-nav-soon");
    expect(soon.length).toBe(STORE_NEEDS.filter(section => section.soon).length);
    for (const one of Array.from(soon)) { expect(one.tagName).toBe("SPAN"); expect(one.textContent).toContain("قريباً"); }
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
    const line = offers.filter(one => needOf(one.id) === "business" && shownInStore(one)); // never a product kept off the store's list
    const { container } = render(<SectionWalk offer={offer} offers={offers} />);
    const cards = container.querySelectorAll(".sl-walk-card");
    expect(cards.length).toBe(2);
    expect(container.querySelector(".sl-walk")!.getAttribute("data-need")).toBe("business");
    expect(container.querySelector(".sl-walk p")!.textContent).toContain(`من ${line.length}`);
    for (const card of Array.from(cards)) expect(card.getAttribute("href")).not.toContain("shop-stock");
  });
});

