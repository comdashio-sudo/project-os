import type { ComponentType } from "react";
import { CashflowSimulatorScene } from "./CashflowSimulatorScene";
import { CollectionsScene } from "./CollectionsScene";
import { InstantDashboardScene } from "./InstantDashboardScene";
import { MenuProfitScene } from "./MenuProfitScene";
import { ZeroDataEntryXmlScene } from "./ZeroDataEntryXmlScene";
import { QuoteBuilderScene } from "./QuoteBuilderScene";
import { ShopStockScene } from "./ShopStockScene";

/** Every offer's working scene at once, for the drawing at build time (client/src/ssr/storeEntry.tsx) and the tests; the browser loads them one at a
 *  time instead (registry.ts). */
export const ALL_SCENES: Record<string, ComponentType> = {
  ZERO_DATA_ENTRY: ZeroDataEntryXmlScene,
  COLLECTIONS: CollectionsScene,
  MENU_PROFIT: MenuProfitScene,
  SHOP_STOCK: ShopStockScene,
  QUOTE_BUILDER: QuoteBuilderScene,
  INSTANT_DASHBOARD: InstantDashboardScene,
  CASHFLOW_SIMULATOR: CashflowSimulatorScene,
};
