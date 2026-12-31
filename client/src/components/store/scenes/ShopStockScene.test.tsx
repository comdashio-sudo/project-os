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
    expect(result).toContain("10,226 ريال");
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
    expect(result).toContain("أي 32% من طلبية هذا الأسبوع");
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

  it("shows the source of a number from the start: the largest dead item's own row and the engine's rule, each sum with its own figures", () => {
    const { container } = render(<ShopStockScene />);
    const card = container.querySelector(".ss-card")!;
    expect(card.hasAttribute("hidden")).toBe(false);
    const button = container.querySelector(".ss-slot[data-sku=P03] button")!;
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(card.id);
    expect(container.querySelectorAll("button.ss-pick[aria-expanded=true]").length).toBe(1);
    const text = plain(card.textContent);
    // P03 of the sample: 24 units at a cost of 95 and a price of 160, no sale for 128 days
    expect(text).toContain("سطر P03 في ملف الجرد");
    expect(text).toContain("128 ≥ 90 يوماً ← راكد");
    expect(text).toContain("24 × 95 = 2,280 ريال محبوسة");
    expect(text).toContain("سعر التصفية المقترح 112 بدل 160 (خصم 30%)");
    expect(text).toContain("24 × 112 = 2,688 ريال نقداً");
    // the same 2,280 riyals the carton's tag shows
    expect(plain(container.querySelector(".ss-slot[data-sku=P03] .ss-tag")!.textContent)).toContain("2,280 ريال");
  });

  it("opens an order carton's card with the engine's reorder rule and quantity, and closes it on a second tap", () => {
    const { container } = render(<ShopStockScene />);
    const button = container.querySelector(".ss-slot[data-sku=D01] button")!;
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector(".ss-slot[data-sku=P03] button")!.getAttribute("aria-expanded")).toBe("false");
    const text = plain(container.querySelector(".ss-card")!.textContent);
    // D01: 12 on the shelf, 192 sold in 30 days and 540 in 90, two days to deliver, cost 11
    expect(text).toContain("يبيع نحو 6.24 في اليوم (192 في 30 يوماً، 540 في 90 يوماً)");
    expect(text).toContain("12 ≤ 43 = بيع 7 أيام (توريد 2 + أمان 5)");
    expect(text).toContain("يكفي 14 يوماً (توريد 2 + دورة 7 + أمان 5) ≈ 88 حبة");
    expect(text).toContain("88 ناقص 12 على الرف ← اطلب 76 × 11 = 836 ريال");
    expect(plain(container.querySelector(".ss-slot[data-sku=D01] .ss-tag")!.textContent)).toContain("اطلب 76");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector(".ss-card")!.hasAttribute("hidden")).toBe(true);
  });

  it("keeps the card on a lit carton when the threshold changes, and writes every lit carton's sums from its own figures", () => {
    const { container, getByLabelText } = render(<ShopStockScene />);
    fireEvent.click(getByLabelText("راكد بعد 180 يوماً بلا بيع"));
    // P03 is no longer dead at 180 days: the card moves to the largest dead item there, P06, offered at its cost after 210 days and not under it
    expect(container.querySelector(".ss-slot[data-sku=P06] button")!.getAttribute("aria-expanded")).toBe("true");
    let text = plain(container.querySelector(".ss-card")!.textContent);
    expect(text).toContain("210 ≥ 180 يوماً");
    expect(text).toContain("سعر التصفية المقترح 18 بدل 29 (خصم 38%)");
    expect(text).not.toContain("تحت تكلفته");
    // every lit carton, at every threshold: the card's sums are the item's own figures from the scene's data
    SHOP_STOCK_SCENE.runs.forEach((run, at) => {
      fireEvent.click(container.querySelectorAll(".ss-chips button")[at]);
      for (const lit of [...run.dead, ...run.reorder]) {
        const item = SHOP_STOCK_SCENE.shelves.flat().find(one => one.sku === lit.sku)!;
        const button = container.querySelector(`.ss-slot[data-sku=${lit.sku}] button`)!;
        if (button.getAttribute("aria-expanded") !== "true") fireEvent.click(button);
        text = plain(container.querySelector(".ss-card")!.textContent);
        if (item.clear && run.dead.some((one: { sku: string }) => one.sku === lit.sku)) {
          expect(text, `${lit.sku} at ${run.deadDays}`).toContain(`× ${item.row.cost} = `);
          expect(text).toContain(`${item.daysSince} ≥ ${run.deadDays}`);
        } else {
          expect(text, `${lit.sku} at ${run.deadDays}`).toContain(`${item.row.qty} ≤ ${item.order!.rop}`);
          expect(text).toContain(`اطلب ${item.order!.qty} × ${item.row.cost} = `);
        }
      }
    });
    // the cartons stay a full touch target
    const css = readFileSync("client/src/components/store/scenes/shop-stock.css", "utf8");
    expect(css).toMatch(/\.ss-unit\{--box:clamp\(52px/);
  });
});
