import { useEffect } from "react";

/** The id of the store page drawn at build time (client/src/ssr/storeEntry.tsx, scripts/lib/storePages.mjs). */
export const FIRST_PAINT_ID = "store-first-paint";

/** Once the live store page has drawn itself, the copy drawn at build time that covered it is taken away. */
export function useDropFirstPaint() {
  useEffect(() => {
    const drawn = typeof document === "undefined" ? null : document.getElementById(FIRST_PAINT_ID);
    if (!drawn) return;
    const scroll = window.scrollY;
    drawn.remove();
    if (scroll) window.scrollTo(0, scroll); // the live page has the same shape, so the visitor stays where they were
  }, []);
}
