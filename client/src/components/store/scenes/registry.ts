import { lazy, type ComponentType } from "react";

// The working scene on an offer's page (one tool at work on its own example), each in its own file so an offer page loads only its own scene and not the
// other six (measured live 2026-12-25 after #986: all seven in the offer page's code made it 54 KB instead of 20, and the first visit on a phone 649 KB
// instead of 546). The page drawn at build time holds the scene already (client/src/ssr/storeEntry.tsx registers them all), and that drawn page asks for
// the scene's file next to the page's own (scripts/build-vercel.mjs, SCENE_FILES), so the live page waits for nothing it did not already have.

type SceneModule = { default: ComponentType };
const LOADERS: Record<string, () => Promise<SceneModule>> = {
  // Zero Data Entry's page offers its e-invoice month checker (coordinator, 2026-12-25); the reader's scene stays for when the reader passes
  ZERO_DATA_ENTRY: () => import("./ZeroDataEntryXmlScene").then(module => ({ default: module.ZeroDataEntryXmlScene })),
  COLLECTIONS: () => import("./CollectionsScene").then(module => ({ default: module.CollectionsScene })),
  MENU_PROFIT: () => import("./MenuProfitScene").then(module => ({ default: module.MenuProfitScene })),
  SHOP_STOCK: () => import("./ShopStockScene").then(module => ({ default: module.ShopStockScene })),
  QUOTE_BUILDER: () => import("./QuoteBuilderScene").then(module => ({ default: module.QuoteBuilderScene })),
  INSTANT_DASHBOARD: () => import("./InstantDashboardScene").then(module => ({ default: module.InstantDashboardScene })),
  CASHFLOW_SIMULATOR: () => import("./CashflowSimulatorScene").then(module => ({ default: module.CashflowSimulatorScene })),
};

/** The Vite manifest key of each scene's file, so the build can name it in the drawn page of its offer. */
export const SCENE_FILES: Record<string, string> = {
  ZERO_DATA_ENTRY: "src/components/store/scenes/ZeroDataEntryXmlScene.tsx",
  COLLECTIONS: "src/components/store/scenes/CollectionsScene.tsx",
  MENU_PROFIT: "src/components/store/scenes/MenuProfitScene.tsx",
  SHOP_STOCK: "src/components/store/scenes/ShopStockScene.tsx",
  QUOTE_BUILDER: "src/components/store/scenes/QuoteBuilderScene.tsx",
  INSTANT_DASHBOARD: "src/components/store/scenes/InstantDashboardScene.tsx",
  CASHFLOW_SIMULATOR: "src/components/store/scenes/CashflowSimulatorScene.tsx",
};

const ready = new Map<string, ComponentType>();
const loading = new Map<string, Promise<ComponentType | null>>();

/** The offers that have a working scene. */
export const SCENE_IDS: readonly string[] = Object.keys(LOADERS);

/** Whether this offer's page has a working scene. */
export const hasScene = (id: string | undefined): boolean => !!id && id in LOADERS;

/** The drawing at build time has every scene at hand, so it draws them without waiting. */
export function registerScenes(scenes: Record<string, ComponentType>) {
  for (const [id, scene] of Object.entries(scenes)) ready.set(id, scene);
}

/** Starts loading an offer's scene (nothing for an offer without one); resolves to it, or null if its file could not be had. */
export function loadScene(id: string | undefined): Promise<ComponentType | null> {
  if (!id || !(id in LOADERS)) return Promise.resolve(null);
  // the same promise for as long as the file is on its way, so the file is asked for once
  let pending = loading.get(id);
  if (!pending) {
    pending = ready.has(id) ? Promise.resolve(ready.get(id) ?? null) : LOADERS[id]().then(module => { ready.set(id, module.default); return module.default; }, () => null);
    loading.set(id, pending);
  }
  return pending;
}

// each scene as a lazy component: rendering one that is not here yet suspends the page (React.lazy), so the route shows its skeleton, or on a drawn page
// the drawing stays, and the page appears once, whole; a file that cannot be had draws nothing in the scene's place
const LAZY: Record<string, ComponentType> = Object.fromEntries(Object.keys(LOADERS).map(id => [id, lazy(() => loadScene(id).then(scene => ({ default: scene ?? Nothing })))]));
function Nothing() { return null; }

/** The offer's scene (drawn at once when its file is here, otherwise it suspends the page until it is), or null for an offer without one. */
export function useScene(id: string | undefined): ComponentType | null {
  if (!id || !(id in LOADERS)) return null;
  return ready.get(id) ?? LAZY[id];
}
