// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MENU_PROFIT_SCENE } from "@shared/storeScenes/menuProfit";
import { MenuProfitScene } from "./MenuProfitScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
afterEach(cleanup);

describe("Menu Profit at work on its offer page", () => {
  it("opens still at the dine-in price, in loss on the app, and says it is a sample", () => {
    const { container } = render(<MenuProfitScene />);
    const scene = container.querySelector("[data-scene=menu-profit]")!;
    expect(scene.getAttribute("data-state")).toBe("loss");
    expect(container.querySelector(".sc-over")).toBeTruthy();
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("تخسر 1.82 ريال في كل طبق");
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("557 ريال خسارة في الشهر");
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
});
