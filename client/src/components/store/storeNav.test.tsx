// @vitest-environment jsdom
// Owner 2026-12-23: «لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج… لماذا كل المنتجات نفس اللون… لا مانع من التغير حسب الخدمة».
import { readFileSync } from "node:fs";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_PITCHES } from "@shared/storeMarketing";
import { STORE_CATEGORIES } from "@shared/storeCategories";
import { SectionWalk, StoreNav, TryBar } from "./StoreNav";
import { buildOffers, shownInStore } from "./offers";
import { RESTORE_FLAG, backHref, familyOf, rememberPlace } from "./storeNav";
import { NeedSections, frontItems } from "./StoreFront";
import { sectionOf, shownSections } from "./storeSections";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true, setLanguage: vi.fn() }) }));
vi.mock("@/contexts/accountLanguage", () => ({ useAccountLanguage: () => ({ signedIn: false, save: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { lead: { useMutation: () => ({ mutate: vi.fn() }) }, storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) } } } }));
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
    // each one's colour is written for the pages (the way-back bar takes the front's section colours, tested below)
    const css = (file: string) => readFileSync(`client/src/components/store/${file}`, "utf8");
    const seen = new Set<string>();
    for (const family of ["automation", "business", "agents", "careers", "education"]) {
      const accent = css("liveShift.css").match(new RegExp(`\\[data-family=${family}\\]\\{--dashio-aqua:(#[0-9A-F]{6})`))?.[1];
      expect(accent, family).toBeTruthy();
      seen.add(accent as string);
    }
    expect(seen.size).toBe(5);
  });
});

describe("the way back from an offer page", () => {
  it("names the front's sections, with the front's names, in its order and colours, so the two cannot differ again", () => {
    const front = render(<NeedSections items={frontItems()} rows={[]} path="all" setPath={() => {}} />).container;
    const tiles = Array.from(front.querySelectorAll(".sf-tile")).map(tile => ({ id: tile.getAttribute("data-category"), name: tile.querySelector(".sf-tile-head b")?.textContent }));
    cleanup();
    const { container } = render(<StoreNav section="engineering" />);
    const bar = Array.from(container.querySelectorAll(".sl-nav-sections a")).map(link => ({ id: link.getAttribute("data-section"), name: link.textContent }));
    expect(tiles.length).toBeGreaterThan(5);
    expect(bar).toEqual(tiles);
    expect(Array.from(container.querySelectorAll(".sl-nav-pick a")).map(link => link.getAttribute("data-section"))).toEqual(tiles.map(tile => tile.id));
    // a section's dot on the bar is its tile's colour on the front
    const css = (file: string) => readFileSync(`client/src/components/store/${file}`, "utf8");
    for (const { id } of tiles) {
      const colour = css("storeFront.css").match(new RegExp(`\\.sf-tile\\[data-category=${id}\\]\\{--cat:(#[0-9A-F]{6})\\}`))?.[1];
      expect(colour, id!).toBeTruthy();
      expect(css("storeNav.css"), id!).toContain(`.sl-nav [data-section=${id}],.sl-walk[data-section=${id}]{--dot:${colour}}`);
    }
    // the old six are gone from the bar
    expect(container.querySelector("[data-need]")).toBeNull();
    for (const old of ["الأعمال", "التشغيل", "المنصات"]) expect(container.textContent).not.toContain(old);
  });

  it("goes back to this offer's own section, marked on the bar, when he did not come from the list", () => {
    const { container, getByText } = render(<StoreNav section="engineering" />);
    expect(getByText("رجوع").closest("a")?.getAttribute("href")).toBe("/products?section=engineering");
    expect(container.querySelector(".sl-nav-sections a[aria-current]")?.getAttribute("href")).toBe("/products?section=engineering");
    expect(container.querySelector(".sl-back small")?.textContent).toBe("الهندسة والمشاريع");
  });

  it("returns to the page the buyer left when he came from the list, and asks the list to restore the scroll", () => {
    window.history.replaceState(null, "", "/products/shop-stock");
    rememberPlace({ path: "/products", need: "ALL", y: 1800, next: "/products/shop-stock" });
    expect(backHref("/products/shop-stock", "commerce")).toBe("/products");
    const { getByText } = render(<StoreNav section="commerce" />);
    const back = getByText("رجوع").closest("a")!;
    expect(back.getAttribute("href")).toBe("/products");
    back.click();
    expect(sessionStorage.getItem(RESTORE_FLAG)).toBe("1");
  });

  it("ignores a place left by an earlier visit: the way back names this offer's own section", () => {
    window.history.replaceState(null, "", "/products/shop-stock");
    rememberPlace({ path: "/products", need: "ALL", y: 900, next: "/products/instant-dashboard" });
    const { getByText, container } = render(<StoreNav section="commerce" />);
    expect(getByText("رجوع").closest("a")?.getAttribute("href")).toBe("/products?section=commerce");
    expect(container.querySelector(".sl-back small")?.textContent).toBe("التجارة والأرباح");
    getByText("رجوع").closest("a")!.click();
    expect(sessionStorage.getItem(RESTORE_FLAG)).toBeNull();
  });

  it("an offer's section is the first shown section that holds it, and every listed tool has one", () => {
    expect(sectionOf("ZERO_DATA_ENTRY")).toBe("files");
    expect(sectionOf("SHOP_STOCK")).toBe("commerce");
    for (const offer of buildOffers().filter(shownInStore)) expect(sectionOf(offer.id), offer.id).not.toBeNull();
  });
});

describe("a phone gets every section behind one button", () => {
  it("puts the sections in a panel that works before the app starts, the current one marked", () => {
    const { container } = render(<StoreNav section="files" />);
    const pick = container.querySelector("details.sl-nav-pick")!;
    expect(pick.querySelectorAll("a[data-section]").length).toBe(shownSections().length);
    expect(pick.querySelector("summary")!.textContent).toBe("الأقسام");
    expect(pick.querySelector("a[aria-current]")?.getAttribute("data-section")).toBe("files");
  });
});

describe("the try pages carry the same way back", () => {
  it("offers «رجوع» to the product's page and «الرئيسية» on a sticky bar", () => {
    const { container, getByText } = render(<TryBar productId="ZERO_DATA_ENTRY" />);
    expect(container.querySelector(".sl-trybar .sl-back")).toBeTruthy();
    expect(getByText("رجوع").closest("a")?.getAttribute("href")).toBe("/products/zero-data-entry");
    expect(container.querySelector(".sl-back small")?.textContent).toBe("صفحة المنتج");
    expect(getByText("الرئيسية").closest("a")?.getAttribute("href")).toBe("/");
  });
});

describe("walking on through a section", () => {
  it("links the previous and the next offer of the same section, and says where this one stands", () => {
    const offers = buildOffers();
    const offer = offers.find(one => one.id === "SHOP_STOCK")!;
    const holds = STORE_CATEGORIES.find(category => category.id === "commerce")!.items;
    const line = offers.filter(one => holds.includes(one.id) && shownInStore(one)); // never a product kept off the store's list
    const { container } = render(<SectionWalk offer={offer} offers={offers} />);
    const cards = container.querySelectorAll(".sl-walk-card");
    expect(cards.length).toBe(2);
    expect(container.querySelector(".sl-walk")!.getAttribute("data-section")).toBe("commerce");
    expect(container.querySelector(".sl-walk p")!.textContent).toContain(`من ${line.length}`);
    for (const card of Array.from(cards)) expect(card.getAttribute("href")).not.toContain("shop-stock");
  });
});

