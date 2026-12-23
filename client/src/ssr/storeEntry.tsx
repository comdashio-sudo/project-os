// Owner's order 2026-12-23 ("the store is slow", "the site is dead"): the store's pages are drawn once at build time, so a visitor sees the store itself at
// the first byte instead of an empty navy screen while the app's scripts arrive (scripts/lib/storePages.mjs puts this markup in products.html and in one
// page per offer; scripts/build-vercel.mjs builds this file with `vite build --ssr`). The drawing is the same React page in Arabic with no session and no
// prices yet (they show their placeholder, as on a slow line); the app replaces it with the live page as soon as it has started (components/store/firstPaint.ts).
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { renderToString } from "react-dom/server";
import superjson from "superjson";
import { Route, Router, Switch } from "wouter";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { createTRPCQueryUtils } from "@trpc/react-query";
import { applyStoreSeed, type StoreSeed } from "@/lib/storeSeed";
import ProductDetail from "@/pages/ProductDetail";
import Products from "@/pages/Products";
import ForCompanies from "@/pages/ForCompanies";
import StorePolicies from "@/pages/StorePolicies";
import { PlatformLanding } from "@/pages/Home";
import { buildOffers, offerPath } from "@/components/store/offers";
// the build opens a browser-only tool's page only when the one setting does (shared/storeCatalog.ts OWN_FILE_CLOSED)
export { ownFileOpenSlug } from "@shared/storeCatalog";
import { say } from "@shared/storeMarketing";
import { StoreDrawing } from "@/components/store/StoreOffers";

/** Every offer page of the catalogue (its /products/<slug> path), so each one is drawn, not only those the list shows first (since #951 the list opens on
 *  four best sellers, and the other pages were left as an empty navy screen until the app had started). */
export const allOfferPaths = (): string[] => Array.from(new Set(buildOffers().map(offer => offerPath(offer, "ar")).filter(path => /^\/products\/[^/]+$/.test(path))));

/** The title and description an offer's page gives itself in the app (ProductDetail), for the drawn page's head, so a shared link and a search engine read
 *  them with no script running; null for a page that is not an offer's (its head comes from its drawn title, scripts/lib/storePages.mjs). */
export function drawnPageMeta(path: string, language: "ar" | "en" | "ur"): { title: string; description: string } | null {
  const offer = buildOffers().find(candidate => offerPath(candidate, "ar") === path);
  if (!offer) return null;
  const name = offer.name ? say(offer.name, language) : "";
  const title = offer.pitch.seo ? say(offer.pitch.seo.title, language) : `${name} · DASHIO`;
  const description = offer.pitch.seo ? say(offer.pitch.seo.description, language) : say(offer.pitch.outcome, language);
  return { title, description };
}

export function renderStorePage(path: string, seed: StoreSeed | null = null, language: "ar" | "en" | "ur" = "ar"): string {
  // the page in the language it is drawn for: LanguageProvider reads ?lang= (scripts/build-vercel.mjs serves each language's copy)
  (globalThis as unknown as { location: URL }).location = new URL(`https://dashio.tasleemsa.com${path}${language === "ar" ? "" : `?lang=${language}`}`);
  // nothing is fetched while drawing: a query stays pending and its component shows the placeholder it shows while loading
  const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } });
  const client = trpc.createClient({ links: [httpBatchLink({ url: "/api/trpc", transformer: superjson, fetch: () => new Promise<Response>(() => undefined) })] });
  // the prices the live server gave at build time, so the drawing shows them (scripts/build-vercel.mjs)
  applyStoreSeed(createTRPCQueryUtils({ queryClient, client }) as never, seed);
  return renderToString(
    <trpc.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <StoreDrawing.Provider value={true}>
          <Router ssrPath={path}>
            <Switch><Route path="/products" component={Products} /><Route path="/products/:code" component={ProductDetail} /><Route path="/for-companies" component={ForCompanies} /><Route path="/dashio" component={PlatformLanding} /><Route path="/policies" component={StorePolicies} /></Switch>
          </Router>
          </StoreDrawing.Provider>
        </LanguageProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
