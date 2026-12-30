// The one reference of what we sell and in which state (owner's order 2026-12-26, «DASHIO AI Sales Agent», point 3): the store's assistant, the confirmation
// mail and the ready replies for Instagram and TikTok (scripts/sales-catalog.mts) all read this, and this reads the store's own lists. Nothing is typed here
// twice, so a reply can never quote a price, a time or a state that the store's page does not show.
import { ownFileOpen, pageGate, saleOpen, STORE_ITEMS, storeListed } from "./storeCatalog";
import { CLOSING_SCOPE } from "./storeClosingSample";
import { totalNow } from "./launchOffers";
import { AI_PAGES, OFFER_PAGES, SERVICE_PAGES } from "./storeServicePages";
import { AI_SERVICES, aiServiceById, aiServicePath, flatBefore, flatsNow, OFFER_SERVICES, SAMPLE_PATHS, SERVICE_SPEEDS, serviceById, servicePath, speedDays, speedHalalas, STORE_SERVICES, underCheck, type ServiceSpeed, type ServiceWords } from "./storeServices";

/** order: priced and ordered today. quote: we write a price first. soon: not sold, we only tell them when it opens. try: a tool free on the visitor's own data,
 *  its sale closed. example: a tool shown on its ready example only. sale: a tool that can be bought. */
export type SalesState = "order" | "quote" | "soon" | "try" | "example" | "sale";
export type SpeedPrice = { speed: ServiceSpeed; net: number; vat: number; total: number; days: number };
export type SalesLine = {
  id: string; kind: "service" | "ai" | "tool"; state: SalesState; name: ServiceWords; path: string;
  /** the page with a worked sample to open, when there is one apart from `path` */
  sample: string | null;
  /** halalas; empty for anything without an approved price or closed for sale */
  prices: readonly SpeedPrice[];
  gets: readonly ServiceWords[]; needs: readonly ServiceWords[]; outside: ServiceWords | null; condition: ServiceWords | null;
  /** a quote: what decides the price; in development: what it waits for */
  because: ServiceWords | null;
  /** its quality verdict is not in yet (UNDER_CHECK): the price stands, but we answer with a quote and take no order */
  checking: boolean;
};
type Rows = Parameters<typeof speedHalalas>[2];

/** `job`: one job sold under a priced service, in its own name and scope and on its own page. */
export function salesLine(kind: SalesLine["kind"], id: string, rows: Rows = [], job?: "BRANCH_CLOSING"): SalesLine | null {
  if (kind === "service") {
    const service = serviceById(id), page = job ? CLOSING_SCOPE : SERVICE_PAGES[id];
    if (!service || !page) return null;
    const prices = SERVICE_SPEEDS.map((speed): SpeedPrice => { const net = speedHalalas(service, speed, rows), vat = Math.round((net * 15) / 100); return { speed, net, vat, total: net + vat, days: speedDays(service, speed) }; });
    return { id, kind, state: "order", name: job ? aiServiceById(job)!.name : service.name, path: job ? SAMPLE_PATHS[job] : servicePath(service), sample: SAMPLE_PATHS[job ?? id] ?? null, prices, gets: page.gets, needs: page.needs, outside: page.outside, condition: page.condition ?? null, because: null, checking: underCheck(id) };
  }
  if (kind === "ai") {
    const service = aiServiceById(id), page = AI_PAGES[id] ?? OFFER_PAGES[id];
    const flats = flatsNow(id, rows).map(flat => ({ ...flat, totalHalalas: totalNow(flat, rows) })); // the price that stands now (launchOffers.ts)
    if (!service || !page) return null;
    // sold at one price with no speed (the video ad): each choice at its own total, the first one first
    if (flats.length) return { id, kind, state: "order", name: service.name, path: SAMPLE_PATHS[id], sample: SAMPLE_PATHS[id], prices: flats.map((flat): SpeedPrice => ({ speed: "normal", net: flatBefore(flat), vat: flat.totalHalalas - flatBefore(flat), total: flat.totalHalalas, days: flat.days })), gets: page.gets ?? [], needs: page.needs ?? [], outside: page.outside ?? null, condition: null, because: null, checking: false };
    if (service.state === "open") return null; // an open one with no price of its own is ordered as the priced services that do it
    return { id, kind, state: service.state, name: service.name, path: aiServicePath(service), sample: service.state === "quote" ? SAMPLE_PATHS[id] ?? null : null, prices: [], gets: page.gets ?? [], needs: page.needs ?? [], outside: page.outside ?? null, condition: null, because: (service.state === "quote" ? page.decides : page.waits) ?? null, checking: false };
  }
  const item = STORE_ITEMS.find(one => one.id === id && one.kind === "tool");
  if (!item || !storeListed(id)) return null;
  const gate = pageGate(id);
  return { id, kind, state: saleOpen(gate) ? "sale" : ownFileOpen(gate) ? "try" : "example", name: { ar: item.name.ar, en: item.name.en, ur: item.name.ur || item.name.en }, path: item.pagePath("ar"), sample: null, prices: [], gets: [], needs: [], outside: null, condition: null, because: null, checking: false };
}

/** Everything, in the store's own order: services, the AI services not sold through them, then the tools the store lists. */
export const salesCatalog = (rows: Rows = []): SalesLine[] => [
  ...STORE_SERVICES.map(item => salesLine("service", item.id, rows)), ...AI_SERVICES.map(item => salesLine("ai", item.id, rows)), ...OFFER_SERVICES.filter(item => item.state === "open").map(item => salesLine("ai", item.id, rows)),
  ...STORE_ITEMS.filter(item => item.kind === "tool").map(item => salesLine("tool", item.id, rows)),
].filter((line): line is SalesLine => line !== null);
