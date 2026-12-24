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
import Services from "@/pages/Services";
import StorePolicies from "@/pages/StorePolicies";
import { PlatformLanding } from "@/pages/Home";
import { buildOffers, offerPath } from "@/components/store/offers";
import { serviceById, servicePath } from "@shared/storeServices";
import { UR } from "@shared/storeMarketingUr";
import { setStoreUrdu } from "@shared/storeUrdu";
// the drawing is made at build time, so it holds the whole Urdu dictionary (the browser's first load does not: shared/storeUrdu.ts)
setStoreUrdu(UR);
// the build opens a browser-only tool's page only when the one setting does (shared/storeCatalog.ts OWN_FILE_CLOSED)
export { ownFileOpenSlug } from "@shared/storeCatalog";

/** Every offer page of the catalogue (its /products/<slug> path), so each one is drawn, not only those the list shows first (since #951 the list opens on
 *  four best sellers, and the other pages were left as an empty navy screen until the app had started). */
export const allOfferPaths = (): string[] => Array.from(new Set(buildOffers().map(offer => offerPath(offer, "ar")).filter(path => /^\/products\/[^/]+$/.test(path))));

/** The old pages of the six services that had one (/products/p6-medium and so on), and their place on the services pages (scripts/build-vercel.mjs). */
export const servicePageMoves = (): { from: string; to: string }[] => buildOffers().flatMap(offer => {
  const service = offer.kind === "service" ? serviceById(offer.id) : null;
  return service ? [{ from: offerPath(offer, "ar"), to: servicePath(service) }] : [];
});

export function renderStorePage(path: string, seed: StoreSeed | null = null): string {
  // nothing is fetched while drawing: a query stays pending and its component shows the placeholder it shows while loading
  const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } });
  const client = trpc.createClient({ links: [httpBatchLink({ url: "/api/trpc", transformer: superjson, fetch: () => new Promise<Response>(() => undefined) })] });
  // the prices the live server gave at build time, so the drawing shows them (scripts/build-vercel.mjs)
  applyStoreSeed(createTRPCQueryUtils({ queryClient, client }) as never, seed);
  return renderToString(
    <trpc.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <Router ssrPath={path}>
            <Switch><Route path="/products" component={Products} /><Route path="/products/:code" component={ProductDetail} /><Route path="/for-companies" component={ForCompanies} /><Route path="/dashio" component={PlatformLanding} /><Route path="/policies" component={StorePolicies} /><Route path="/services" component={Services} /><Route path="/services/:group" component={Services} /></Switch>
          </Router>
        </LanguageProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
