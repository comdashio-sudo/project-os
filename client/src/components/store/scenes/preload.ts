import { hasScene, loadScene, SCENE_IDS } from "./registry";

/** The scene of the offer a store link opens (/products/<slug>, a tool's slug: zero-data-entry → ZERO_DATA_ENTRY), loaded before the tap lands. */
export function preloadScene(href: string | null): Promise<unknown> {
  const slug = /^\/products\/([a-z0-9-]+)\/?(?:[?#].*)?$/.exec(href ?? "")?.[1];
  const id = slug ? slug.toUpperCase().replace(/-/g, "_") : undefined;
  return hasScene(id) ? loadScene(id) : Promise.resolve(null);
}

/** Every scene, for a computer on the store list once it is idle: seven small files, so any offer opened next draws at once. */
export const preloadAllScenes = () => Promise.all(SCENE_IDS.map(id => loadScene(id)));
