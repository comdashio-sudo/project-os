// Each small picture in the store's list says what its product's own scene says (shared/storeThumbs.ts copies a few figures from it).
import { describe, expect, it } from "vitest";
import { INSTANT_DASHBOARD_SCENE } from "./storeScenes/instantDashboard";
import { MENU_PROFIT_SCENE } from "./storeScenes/menuProfit";
import { ZERO_DATA_ENTRY_SCENE } from "./storeScenes/zeroDataEntry";
import { STORE_THUMBS } from "./storeThumbs";

describe("store thumbnails copy their scenes", () => {
  it("Zero Data Entry: the invoice whose total the scene finds wrong", () => {
    const wrong = ZERO_DATA_ENTRY_SCENE.invoices.find(invoice => !invoice.checks.total.ok)!;
    expect(STORE_THUMBS.ZERO_DATA_ENTRY).toEqual({ kind: "invoice", subtotal: wrong.subtotal, vat: wrong.vat, stated: wrong.checks.total.stated, computed: wrong.checks.total.computed });
  });
  it("Instant Dashboard: every month, the best one, the running month and the growth", () => {
    const scene = INSTANT_DASHBOARD_SCENE.ar;
    expect(STORE_THUMBS.INSTANT_DASHBOARD).toEqual({
      kind: "months",
      values: scene.months.map(month => month.value),
      best: scene.months.findIndex(month => month.ym === scene.best.ym),
      partialLast: Boolean(scene.months.at(-1)?.partial),
      growthPct: scene.growth.pct,
    });
  });
  it("Menu Profit: the dish at its menu price in the shop and on the app", () => {
    const atMenu = MENU_PROFIT_SCENE.steps.find(step => step.price === MENU_PROFIT_SCENE.menuPrice)!;
    expect(STORE_THUMBS.MENU_PROFIT).toEqual({ kind: "channels", price: MENU_PROFIT_SCENE.menuPrice, dine: MENU_PROFIT_SCENE.dine.profit, app: atMenu.profit });
  });
});
