// Q-73 (6): how fast the platform is for the people using it — Largest Contentful Paint, Interaction to Next Paint and Cumulative Layout Shift, measured in
// their own browser by the web-vitals library and sent ONCE per page view, when the page is hidden, in one small request. What leaves the browser: the
// three numbers, how the page was opened, and the route with every id taken out (/projects/:id/:id/report). Never a name, an e-mail, a query string or
// anything typed. The library is fetched after start-up, so it adds nothing to the first load it measures.
export type VitalsReport = { route: string; lcp?: number; inp?: number; cls?: number; navigation?: "navigate" | "reload" | "back-forward" | "prerender" | "other" };

const ID = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+|[A-Za-z0-9_-]{20,})$/i;
/** A path with every id-like part replaced by «:id», and no query or fragment. */
export function routePattern(path: string): string {
  const clean = path.split(/[?#]/)[0] ?? "/";
  return (clean.split("/").map(part => (part && ID.test(part) ? ":id" : part)).join("/") || "/").slice(0, 200);
}

const NAVIGATIONS = new Set(["navigate", "reload", "back-forward", "prerender"]);
type Metric = { name: string; value: number; navigationType?: string };
type Library = { onLCP(cb: (metric: Metric) => void): void; onINP(cb: (metric: Metric) => void): void; onCLS(cb: (metric: Metric) => void): void };

/** Collects the three numbers and sends them when the page is hidden. `load` and `send` are injected by the tests. */
export function installWebVitals(options: { load?: () => Promise<Library>; send?: typeof fetch; location?: { pathname: string }; target?: Pick<Document, "addEventListener" | "visibilityState"> } = {}) {
  const target = options.target ?? document;
  const send = options.send ?? fetch;
  const report: VitalsReport = { route: routePattern((options.location ?? window.location).pathname) };
  let sent = false;
  const take = (metric: Metric) => {
    if (metric.name === "LCP") report.lcp = Math.round(metric.value);
    else if (metric.name === "INP") report.inp = Math.round(metric.value);
    else if (metric.name === "CLS") report.cls = Math.round(metric.value * 1000) / 1000;
    if (metric.navigationType) report.navigation = (NAVIGATIONS.has(metric.navigationType) ? metric.navigationType : "other") as VitalsReport["navigation"];
  };
  const flush = () => {
    if (sent || target.visibilityState !== "hidden" || (report.lcp === undefined && report.inp === undefined && report.cls === undefined)) return;
    sent = true;
    // keepalive: the request outlives the page that is closing (as a beacon does), with the session cookie and a JSON body
    void send("/api/trpc/diagnostics.webVitals", { method: "POST", credentials: "include", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ json: report }) }).catch(() => undefined);
  };
  target.addEventListener("visibilitychange", flush);
  return (options.load ?? (() => import("web-vitals") as Promise<Library>))().then(library => { library.onLCP(take); library.onINP(take); library.onCLS(take); }).catch(() => undefined);
}
