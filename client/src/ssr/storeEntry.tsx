// Owner's order 2026-12-23 ("the store is slow", "the site is dead"): the store's pages are drawn once at build time, so a visitor sees the store itself at
// the first byte instead of an empty navy screen while the app's scripts arrive (scripts/lib/storePages.mjs puts this markup in products.html and in one
// page per offer; scripts/build-vercel.mjs builds this file with `vite build --ssr`). The drawing is the same React page in its own language with no session and no
// prices yet (they show their placeholder, as on a slow line); the app replaces it with the live page as soon as it has started (components/store/firstPaint.ts).
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { renderToString } from "react-dom/server";
import superjson from "superjson";
import { Route, Router, Switch } from "wouter";
import { LanguageProvider, type Language } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { createTRPCQueryUtils } from "@trpc/react-query";
import { applyStoreSeed, type StoreSeed } from "@/lib/storeSeed";
import ProductDetail from "@/pages/ProductDetail";
import Products from "@/pages/Products";
import ForCompanies from "@/pages/ForCompanies";
import ServiceAutomation from "@/pages/ServiceAutomation";
import ServiceBranchClosing from "@/pages/ServiceBranchClosing";
import ServiceDashboard from "@/pages/ServiceDashboard";
import ServiceDocuments from "@/pages/ServiceDocuments";
import ServiceAppRepair from "@/pages/ServiceAppRepair";
import ServiceCv from "@/pages/ServiceCv";
import ServiceMonth from "@/pages/ServiceMonth";
import ServiceMadeForYou from "@/pages/ServiceMadeForYou";
import ServiceAgent from "@/pages/ServiceAgent";
import ServiceDeck from "@/pages/ServiceDeck";
import ServiceReading from "@/pages/ServiceReading";
import ServiceMenu from "@/pages/ServiceMenu";
import ServiceSite from "@/pages/ServiceSite";
import ServiceMotion from "@/pages/ServiceMotion";
import ServicePlan from "@/pages/ServicePlan";
import ServiceInvite from "@/pages/ServiceInvite";
import ServiceStaff from "@/pages/ServiceStaff";
import ServiceSinnara from "@/pages/ServiceSinnara";
import ServiceTeam from "@/pages/ServiceTeam";
import ServiceProfile from "@/pages/ServiceProfile";
import ServiceBookingApp from "@/pages/ServiceBookingApp";
import ServiceOffer from "@/pages/ServiceOffer";
import ServiceShopAssistant from "@/pages/ServiceShopAssistant";
import ServiceProductPictures from "@/pages/ServiceProductPictures";
import ServiceVideoAd from "@/pages/ServiceVideoAd";
import ServiceSiteTest from "@/pages/ServiceSiteTest";
import Services from "@/pages/Services";
import StoreAssistant from "@/pages/StoreAssistant";
import FreeVatTemplate from "@/pages/FreeVatTemplate";
import { ASSISTANT_OPEN } from "@shared/assistantSwitch";
import StorePolicies from "@/pages/StorePolicies";
import { PlatformLanding } from "@/pages/Home";
import { buildOffers, offerPath } from "@/components/store/offers";
import { OFF_SALE_SKUS, ownFileOpen, pageGate, SALE_HELD, saleOpen, storeListed } from "@shared/storeCatalog";
import { heldTrial } from "@shared/storeHeldTrial";
import { offerSeo, STORE_PAGE_SEO, type OfferState, type SeoEntry } from "@shared/storeSeo";
import { SAMPLE_PAGE_PATHS, SERVICE_GROUPS, SERVICES_PATH, serviceById, serviceGroupPath, servicePath } from "@shared/storeServices";
import { SERVICE_PAGE_SEO } from "@shared/storeServiceSeo";
import { UR } from "@shared/storeMarketingUr";
import { setStoreUrdu } from "@shared/storeUrdu";
import { SCENE_FILES, hasScene, registerScenes } from "@/components/store/scenes/registry";
import { ALL_SCENES } from "@/components/store/scenes/allScenes";
// the drawing is made at build time, so it holds the whole Urdu dictionary (the browser's first load does not: shared/storeUrdu.ts)
setStoreUrdu(UR);
// ... and every offer's working scene, which the browser loads one at a time, each with its own page (components/store/scenes/registry.ts)
registerScenes(ALL_SCENES);
/** The Vite manifest key of the working scene on the offer page at this path (none for an offer without one), so its drawn page asks for it at once. */
export const sceneFileFor = (path: string): string | null => {
  const offer = buildOffers().find(candidate => offerPath(candidate, "ar") === path);
  return offer && hasScene(offer.id) ? SCENE_FILES[offer.id] ?? null : null;
};
// the build opens a browser-only tool's page only when the one setting does (shared/storeCatalog.ts OWN_FILE_CLOSED)
export { ownFileOpenSlug, saleOpenSlug } from "@shared/storeCatalog";
export { FLAT_OPEN } from "@shared/flatOpen";

/** Every offer page of the catalogue (its /products/<slug> path), so each one is drawn, not only those the list shows first (since #951 the list opens on
 *  four best sellers, and the other pages were left as an empty navy screen until the app had started). */
export const allOfferPaths = (): string[] => Array.from(new Set(buildOffers().map(offer => offerPath(offer, "ar")).filter(path => /^\/products\/[^/]+$/.test(path))));

/** The old pages of the six services that had one (/products/p6-medium and so on), and their place on the services pages (scripts/build-vercel.mjs). */
export const servicePageMoves = (): { from: string; to: string }[] => buildOffers().flatMap(offer => {
  const service = offer.kind === "service" ? serviceById(offer.id) : null;
  return service ? [{ from: offerPath(offer, "ar"), to: servicePath(service) }] : [];
});

export function renderStorePage(path: string, seed: StoreSeed | null = null, language: Language = "ar"): string {
  // nothing is fetched while drawing: a query stays pending and its component shows the placeholder it shows while loading
  const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } });
  const client = trpc.createClient({ links: [httpBatchLink({ url: "/api/trpc", transformer: superjson, fetch: () => new Promise<Response>(() => undefined) })] });
  // the prices the live server gave at build time, so the drawing shows them (scripts/build-vercel.mjs)
  applyStoreSeed(createTRPCQueryUtils({ queryClient, client }) as never, seed);
  return renderToString(
    <trpc.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider drawnIn={language}>
          <Router ssrPath={path}>
            <Switch><Route path="/products" component={Products} /><Route path="/products/:code" component={ProductDetail} /><Route path="/free/vat-invoice-check" component={FreeVatTemplate} /><Route path="/for-companies" component={ForCompanies} /><Route path="/dashio" component={PlatformLanding} /><Route path="/policies" component={StorePolicies} /><Route path="/assistant" component={StoreAssistant} /><Route path="/services" component={Services} /><Route path="/services/documents-to-excel" component={ServiceDocuments} /><Route path="/services/sales-dashboard" component={ServiceDashboard} /><Route path="/services/invoice-reminders" component={ServiceAutomation} /><Route path="/services/branch-closing" component={ServiceBranchClosing} /><Route path="/services/website-test" component={ServiceSiteTest} /><Route path="/services/app-repair" component={ServiceAppRepair} /><Route path="/services/cv" component={ServiceCv} /><Route path="/services/month-content" component={ServiceMonth} /><Route path="/services/made-for-you" component={ServiceMadeForYou} /><Route path="/services/shop-website" component={ServiceSite} /><Route path="/services/month-plan" component={ServicePlan} /><Route path="/services/marketing-employee" component={ServiceStaff} /><Route path="/services/sinnara" component={ServiceSinnara} /><Route path="/services/invitations" component={ServiceInvite} /><Route path="/services/motion-video" component={ServiceMotion} /><Route path="/services/menu" component={ServiceMenu} /><Route path="/services/presentations" component={ServiceDeck} /><Route path="/services/ai-reading" component={ServiceReading} /><Route path="/services/ai-agent" component={ServiceAgent} /><Route path="/services/video-ad" component={ServiceVideoAd} /><Route path="/services/product-pictures" component={ServiceProductPictures} /><Route path="/services/shop-assistant" component={ServiceShopAssistant} /><Route path="/services/booking-app" component={ServiceBookingApp} /><Route path="/services/invoices-to-table" component={ServiceOffer} /><Route path="/services/sales-analysis" component={ServiceOffer} /><Route path="/services/contractor-bill" component={ServiceOffer} /><Route path="/services/company-profile" component={ServiceProfile} /><Route path="/services/digital-team" component={ServiceTeam} /><Route path="/services/:group" component={Services} /></Switch>
          </Router>
        </LanguageProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}

// ---- search and link previews (coordinator's order 2026-12-24): what each store page's <head> says, in the three languages (shared/storeSeo.ts) ----

type SeedPrice = { sku: string; amountHalalas: number; vatHalalas: number; unit: string; tools?: readonly string[] };
export type SeoPage = { path: string; slug: string | null; seo: SeoEntry; kind: "website" | "product"; state: OfferState; prices: SeedPrice[]; image: string | null; /** drawn, but left out of the sitemap */ unlisted?: true };

const offerState = (offer: ReturnType<typeof buildOffers>[number]): OfferState => {
  if (offer.kind === "soon" || offer.pitch.readiness === "soon") return "soon";
  if (offer.pitch.readiness === "preview") return "preview";
  if (!storeListed(offer.id) || (offer.item?.platform === "TASLEEM" && offer.item.status !== "ready")) return "testing";
  // what the page offers, by the gate it runs under (pageGate): a search result or a shared link never says less or more than the page
  const gate = pageGate(offer.id);
  if (offer.item?.kind === "tool" && !ownFileOpen(gate)) return "sample_only";
  if (offer.item?.kind === "tool" && heldTrial(gate)) return "trial_only"; // tried for a week, not sold yet: no price is announced to a search engine
  if (offer.item?.kind === "tool" && SALE_HELD.includes(gate)) return "free_try"; // free on the buyer's own figures or files, not sold yet
  return "open";
};

/** Every store page the build writes, with its words and, for an open product, the prices the live server gave at build time (none otherwise). */
export function storeSeoPages(storefront: { items?: readonly SeedPrice[] } | null | undefined): SeoPage[] {
  const priced = new Map((storefront?.items ?? []).filter(row => !OFF_SALE_SKUS.includes(row.sku)).map(row => [row.sku, row] as const));
  const pages: SeoPage[] = [
    { path: "/", slug: null, seo: STORE_PAGE_SEO["/"], kind: "website", state: "open", prices: [], image: null },
    { path: "/policies", slug: null, seo: STORE_PAGE_SEO["/policies"], kind: "website", state: "open", prices: [], image: null },
    { path: "/free/vat-invoice-check", slug: null, seo: STORE_PAGE_SEO["/free/vat-invoice-check"], kind: "website", state: "open", prices: [], image: null },
    { path: "/assistant", slug: null, seo: ASSISTANT_OPEN ? STORE_PAGE_SEO["/assistant"] : SERVICE_PAGE_SEO[SERVICES_PATH], kind: "website", state: "open", prices: [], image: null, ...(ASSISTANT_OPEN ? {} : { unlisted: true as const }) },
    // the done-for-you services (owner, 2026-12-24): the six groups and a page for each
    ...[SERVICES_PATH, ...SERVICE_GROUPS.map(group => serviceGroupPath(group.id)), ...SAMPLE_PAGE_PATHS].map((path): SeoPage => ({ path, slug: null, seo: SERVICE_PAGE_SEO[path], kind: "website", state: "open", prices: [], image: null })),
  ];
  const seen = new Set<string>();
  for (const offer of buildOffers()) {
    const path = offerPath(offer, "ar");
    if (!/^\/products\/[^/]+$/.test(path) || seen.has(path) || (offer.kind === "service" && serviceById(offer.id))) continue; // a service's old page leads to its place on the services pages
    seen.add(path);
    const state = offerState(offer);
    const name = offer.name ?? offer.item?.name ?? offer.pitch.outcome;
    const prices = state === "open" ? offer.pitch.priceSkus.map(sku => priced.get(sku)).filter((row): row is SeedPrice => !!row && (row.tools ?? []).every(saleOpen)) : [];
    pages.push({ path, slug: path.slice("/products/".length), seo: offerSeo({ id: offer.item?.kind === "tool" ? pageGate(offer.id) : offer.id, name, outcome: offer.pitch.outcome, state }), kind: "product", state, prices, image: null });
  }
  return pages;
}
