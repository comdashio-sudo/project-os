// The store page's search words as the build wrote them into its HTML (#store-seo, scripts/lib/storePages.mjs seoHead; shared/storeSeo.ts), so the app
// keeps the tab's title and the description in the visitor's language without carrying the words in its own scripts (coordinator, 2026-12-24).
import { useEffect } from "react";

type Words = Record<string, string>;
type PageSeo = { path: string; title: Words; description: Words; site?: { title: Words; description: Words } };
const trim = (path: string) => path.replace(/\/$/, "") || "/";

function read(): PageSeo | null {
  try { return JSON.parse(document.getElementById("store-seo")?.textContent ?? "null") as PageSeo | null; } catch { return null; }
}

/** This page's words in one language when the HTML is this page's (after moving inside the app, it still holds the first page's). The store's list
 *  (/ and /products) also finds its own words in every page's copy (`site`). */
export function pageSeo(language: string, path = window.location.pathname): { title: string; description: string } | null {
  const own = read();
  if (!own) return null;
  const here = trim(path);
  const words = trim(own.path) === here || (own.path === "/" && here === "/products") ? own : (here === "/" || here === "/products") && own.site ? own.site : null;
  return words?.title[language] && words.description[language] ? { title: words.title[language], description: words.description[language] } : null;
}

/** Sets the tab's title and the description from pageSeo while the page is open, and puts back what was there when it closes. */
export function usePageSeo(language: string, path?: string) {
  useEffect(() => {
    const words = pageSeo(language, path);
    if (!words) return;
    const previous = document.title;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = meta?.content;
    document.title = words.title;
    if (meta) meta.content = words.description;
    return () => { document.title = previous; if (meta && previousDescription !== undefined) meta.content = previousDescription; };
  }, [language, path]);
}
