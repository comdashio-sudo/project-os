// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MENU_PROFIT_SCENE } from "@shared/storeScenes/menuProfit";
import { MenuProfitScene } from "./MenuProfitScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
const lang = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: lang.language, isArabic: lang.language === "ar" }) }));
afterEach(cleanup);

describe("Menu Profit at work on its offer page", () => {
  it("opens still at the dine-in price, in loss on the app, and says it is a sample", () => {
    const { container } = render(<MenuProfitScene />);
    const scene = container.querySelector("[data-scene=menu-profit]")!;
    expect(scene.getAttribute("data-state")).toBe("loss");
    expect(container.querySelector(".sc-over")).toBeTruthy();
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("تخسر 1.82 ريال في كل طبق");
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("556 ريال خسارة في الشهر");
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَق");
    expect(container.textContent).toContain(MENU_PROFIT_SCENE.dish.ar);
  });

  it("turns to profit when the buyer raises the app price past break-even, with one touch at a time", () => {
    const { container, getByLabelText } = render(<MenuProfitScene />);
    const more = getByLabelText("زد السعر ريالاً");
    for (let i = 0; i < Math.ceil(MENU_PROFIT_SCENE.breakEven) - MENU_PROFIT_SCENE.menuPrice; i += 1) fireEvent.click(more);
    expect(container.querySelector("[data-scene=menu-profit]")!.getAttribute("data-state")).toBe("profit");
    expect(container.querySelector(".sc-burger [data-part=profit]")).toBeTruthy();
    expect(plain(container.querySelector(".sc-result")!.textContent)).toMatch(/تربح [\d.]+ ريال في كل طبق/);
    expect(container.querySelector(".sc-over")).toBeNull();
    fireEvent.change(container.querySelector("input[type=range]")!, { target: { value: "0" } });
    expect(container.querySelector("[data-scene=menu-profit]")!.getAttribute("data-state")).toBe("loss");
  });

  it("draws every price exactly as its figures say: the costs and what is left meet the price line, the month is the tool's own", () => {
    const { container } = render(<MenuProfitScene />);
    const range = container.querySelector("input[type=range]")!;
    const num = (value: string) => Number.parseFloat(value || "0");
    MENU_PROFIT_SCENE.steps.forEach((step, k) => {
      fireEvent.change(range, { target: { value: String(k) } });
      const layers = Array.from(container.querySelectorAll<HTMLElement>(".sc-burger i"));
      const topOf = Math.max(...layers.map(layer => num(layer.style.bottom) + num(layer.style.height)));
      const line = num(container.querySelector<HTMLElement>(".sc-line")!.style.bottom);
      layers.slice(1).forEach((layer, i) => expect(num(layer.style.bottom)).toBeCloseTo(num(layers[i].style.bottom) + num(layers[i].style.height), 6));
      if (step.profit >= 0) expect(topOf).toBeCloseTo(line, 1);
      else expect(topOf).toBeGreaterThan(line);
      expect(Math.abs(step.month - step.profit * MENU_PROFIT_SCENE.monthlyOnApp)).toBeLessThan(2);
    });
  });

  it("shows the month from two dated periods and the first five moves, each in riyals a month, costs marked as costs", () => {
    const { container } = render(<MenuProfitScene />);
    const month = container.querySelector(".sc-mp-month")!, moves = container.querySelectorAll(".sc-mp-moves li");
    expect(plain(month.textContent)).toContain("31 يوماً من 31");
    expect(month.querySelectorAll("li")).toHaveLength(2);
    expect(moves).toHaveLength(5);
    MENU_PROFIT_SCENE.moves.forEach((m, k) => expect(moves[k].hasAttribute("data-cost")).toBe(["promo", "pack", "rise"].includes(m.kind)));
    expect(plain(container.querySelector(".sc-mp-moves")!.textContent)).toContain("لا تُجمع");
  });

  // daily round 2026-12-26: the same dish in the hall and on the app, on one scale, and the break-even price marked on the slider
  it("sets the dish in the hall against the app at the chosen price, and marks break-even on the slider", () => {
    lang.language = "ar";
    const { container } = render(<MenuProfitScene />);
    const hall = container.querySelector('.sc-vs-row[data-row="hall"]') as HTMLElement;
    const app = container.querySelector('.sc-vs-row[data-row="app"]') as HTMLElement;
    expect(hall.textContent).toContain("11.87");
    expect(app.textContent).toContain("1.82");
    expect(app.hasAttribute("data-loss")).toBe(true);
    expect(hall.hasAttribute("data-loss")).toBe(false);
    expect(container.querySelector(".sc-even-mark")?.textContent).toContain("32.41");
    const range = container.querySelector("#sc-menu-price") as HTMLInputElement;
    fireEvent.change(range, { target: { value: String(MENU_PROFIT_SCENE.steps.length - 1) } });
    const last = MENU_PROFIT_SCENE.steps[MENU_PROFIT_SCENE.steps.length - 1];
    expect(container.querySelector('.sc-vs-row[data-row="app"]')?.textContent).toContain(last.profit.toFixed(2));
    expect(container.querySelector('.sc-vs-row[data-row="app"]')?.hasAttribute("data-loss")).toBe(false);
  });
  it("gives an Urdu reader the sample's names in Urdu, never in Arabic", () => {
    lang.language = "ur";
    const { container } = render(<MenuProfitScene />);
    const text = container.textContent ?? "";
    for (const words of [MENU_PROFIT_SCENE.dish, MENU_PROFIT_SCENE.place, MENU_PROFIT_SCENE.channel, MENU_PROFIT_SCENE.dineName]) expect(text).not.toContain(words.ar);
    expect(text).toContain("ڈیلیوری ایپ (A)");
    lang.language = "ar";
  });
});
