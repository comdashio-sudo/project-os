// The Menu Profit scene on its offer page shows the tool's own answer, not a picture (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { menuProfitScene, render } from "../../scripts/store-scenes/menu-profit.mjs";
import { MENU_PROFIT_SCENE } from "./menuProfit";

describe("the Menu Profit scene's figures", () => {
  it("are what the Menu Profit engine gives on its own sample menu, today", () => {
    expect(readFileSync("shared/storeScenes/menuProfit.ts", "utf8")).toBe(render(menuProfitScene()));
  });

  it("tell the story the scene shows: a loss on the app at the dine-in price, a profit past the engine's break-even price", () => {
    const steps = MENU_PROFIT_SCENE.steps;
    expect(steps[0].price).toBe(MENU_PROFIT_SCENE.menuPrice);
    expect(steps[0].profit).toBeLessThan(0);
    expect(MENU_PROFIT_SCENE.dine.profit).toBeGreaterThan(0);
    expect(steps[steps.length - 1].profit).toBeGreaterThan(0);
    const firstUp = steps.find(step => step.profit >= 0)!;
    expect(firstUp.price).toBe(Math.ceil(MENU_PROFIT_SCENE.breakEven));
    // every riyal of the price is accounted for: its parts and what is left add up to the price
    for (const step of steps) {
      const halalas = Object.values(step.parts).reduce((sum, value) => sum + Math.round(value * 100), 0) + Math.round(step.profit * 100);
      expect(halalas, `price ${step.price}`).toBe(Math.round(step.price * 100));
    }
  });
});
