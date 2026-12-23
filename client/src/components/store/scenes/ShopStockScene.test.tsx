// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import React from "react";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SHOP_STOCK_SCENE } from "@shared/storeScenes/shopStock";
import { ShopStockScene } from "./ShopStockScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
afterEach(cleanup);

const lit = (container: HTMLElement, state: string) => Array.from(container.querySelectorAll(`.ss-slot[data-state=${state}]`)).map(node => node.getAttribute("data-sku"));

describe("Shop Stock at work on its offer page", () => {
  it("opens still at the tool's 90 days: six dead boxes in red with their money, the order glowing, and says it is a sample", () => {
    const { container } = render(<ShopStockScene />);
    const usual = SHOP_STOCK_SCENE.runs.find(run => run.deadDays === 90)!;
    expect(container.querySelector("[data-scene=shop-stock]")!.hasAttribute("data-play")).toBe(false);
    expect(lit(container, "dead").sort()).toEqual(usual.dead.map(item => item.sku).sort());
    expect(lit(container, "order").sort()).toEqual(usual.reorder.map(item => item.sku).sort());
    expect(container.querySelectorAll(".ss-slot").length).toBe(SHOP_STOCK_SCENE.shelves.flat().length);
    const result = plain(container.querySelector(".sc-result")!.textContent);
    expect(result).toContain("7,068 ريال محبوسة في 6 أصناف راكدة");
    expect(result).toContain("10,174 ريال");
    expect(result).toContain("يكفي طلبية هذا الأسبوع كاملة: 8 أصناف بـ7,313 ريال");
    expect(plain(container.querySelector(".ss-slot[data-sku=P03] .ss-tag")!.textContent)).toContain("2,280 ريال");
    expect(plain(container.querySelector(".ss-slot[data-sku=D01] .ss-tag")!.textContent)).toContain("اطلب 76");
    expect(container.querySelector("button[aria-pressed=true]")!.textContent).toBe("90 يوماً");
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَق");
  });

  it("lights fewer boxes and less money when the buyer waits longer before calling an item dead, and more at 30 days", () => {
    const { container, getByLabelText } = render(<ShopStockScene />);
    fireEvent.click(getByLabelText("راكد بعد 180 يوماً بلا بيع"));
    expect(lit(container, "dead").sort()).toEqual(["A07", "P06"]);
    let result = plain(container.querySelector(".sc-result")!.textContent);
    expect(result).toContain("1,836 ريال محبوسة في صنفين راكدين");
    expect(result).toContain("أي 31% من طلبية هذا الأسبوع");
    fireEvent.click(getByLabelText("راكد بعد 30 يوماً بلا بيع"));
    expect(lit(container, "dead")).toContain("A06");
    result = plain(container.querySelector(".sc-result")!.textContent);
    expect(result).toContain("10,218 ريال محبوسة في 7 أصناف راكدة");
    expect(container.querySelector("button[aria-pressed=true]")!.textContent).toBe("30 يوماً");
  });

  it("draws at build time without the browser, with no minus sign and every chip a full touch target", () => {
    const html = renderToString(<ShopStockScene />);
    expect(html).toContain('data-scene="shop-stock"');
    expect(plain(html)).not.toMatch(/-\d/);
    const { container } = render(<ShopStockScene />);
    const chips = container.querySelectorAll(".ss-chips button");
    expect(chips.length).toBe(SHOP_STOCK_SCENE.runs.length);
    for (const chip of Array.from(chips)) expect(chip.getAttribute("aria-label")).toBeTruthy();
    const css = readFileSync("client/src/components/store/scenes/shop-stock.css", "utf8");
    expect(css).toMatch(/\.ss-chips button\{[^}]*min-width:44px;min-height:44px/);
    expect(css).not.toMatch(/backdrop-filter|infinite/);
  });
});
