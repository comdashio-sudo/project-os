import { trpc } from "@/lib/trpc";
import { QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, httpLink, splitLink } from "@trpc/client";
import { createTRPCQueryUtils } from "@trpc/react-query";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { OfflineCopyNotice } from "@/components/OfflineCopyNotice";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { installCachedReads } from "@/lib/cachedReads";
import { installReleaseNotice } from "@/lib/chunkReload";
import { installWebVitals } from "@/lib/webVitals";
import { installVisitStats } from "@/lib/visitStats";
import { keepPostCode, postCodeHeaders } from "@/lib/postCode";
import { ReleaseNotice } from "@/components/ReleaseNotice";
import { createAppQueryClient } from "@/lib/queryDefaults";
import { timedFetch } from "@/lib/requestTimeout";
import { prefetchStartupReads } from "@/lib/startupReads";
import { applyStoreSeed, readStoreSeed } from "@/lib/storeSeed";
import "./index.css";
import { loadStoreUrdu } from "@shared/storeUrdu";

// Q-73 (5): the fonts are hosted with the app (@font-face in index.css, files in client/public/fonts); no stylesheet from another host.

// A refused or rejected query is final (G-160); a read is fresh for 30 s, except the session, permission and company reads (Q-73 (1), lib/queryDefaults).
const queryClient = createAppQueryClient();
// G-100: the shell's two allowlisted reads (who am I, which companies) survive an offline start; nothing financial is ever kept.
const cachedReads = installCachedReads(queryClient);
// Q-56 (7) / Q-84: a page opened before a new release says so and waits for the person; it never reloads by itself
installReleaseNotice();
// Q-73 (6): LCP, INP and CLS of each page view, sent once when the page is hidden (no personal data; the library loads after start-up)
void installWebVitals();
installVisitStats();
// which of our posts this visit came from, so a request or a payment later in the same tab can say it (lib/postCode.ts)
keepPostCode();

/** Reads that compute over the whole project (every villa × item), each on its own request; and the plan list, which the map waits for. */
const HEAVY_READS = new Set(["pmc.progressBoard", "pmc.siteMap", "pmc.completionReport", "pmc.activitySummary", "reportPeriods.monthly", "masterPlans.list", "masterPlans.siteDrawing"]);

const trpcClient = trpc.createClient({
  links: [
    // owner's order 06-12 (speed): a batch answers when its slowest read is done, so the few reads that compute over every villa × item go on their
    // own request — the light reads beside them (the plan list the map waits for, the counts) no longer wait for them
    splitLink({
      condition: op => op.type === "query" && HEAVY_READS.has(op.path),
      true: httpLink({ url: "/api/trpc", transformer: superjson, fetch: timedFetch }),
      false: httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        headers: ({ opList }) => postCodeHeaders(opList.map(op => op.path)),
        // Q-73 (7): the session cookie, and a time limit (30 s for a read, 2 min for a change) so no request waits without end
        fetch: timedFetch,
      }),
    }),
  ],
});
// the shell's reads asked together as soon as the session is known (lib/startupReads.ts), instead of one after another as the frame appears
const startupUtils = createTRPCQueryUtils({ queryClient, client: trpcClient });
// a store page carries the prices the server gave at build time: on screen at once, refreshed quietly (lib/storeSeed.ts)
applyStoreSeed(startupUtils as never, readStoreSeed());
void prefetchStartupReads(startupUtils, window.location.pathname);

// D-33 (G-100): the app shell (the page and its built files, never /api/) is kept by client/public/sw.js, so the phone screens open from a cold
// start with no network; their data comes from cachedReads above and the screens' own last copies. Production builds only.
if (import.meta.env.PROD && typeof navigator !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      // the files this first visit already loaded, so the next cold start has them; the worker keeps only its allowed kinds (never /api/)
      .then(registration => registration.active?.postMessage({ type: "keep", urls: performance.getEntriesByType("resource").map(entry => entry.name) }))
      .catch(() => undefined);
  });
}

// an Urdu reader's first screen waits for the store's Urdu words (shared/storeUrdu.ts), kept out of the first load; until then the page drawn at build time
// stays on screen, so no store text shows in English for a moment
const startApp = () => createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider><OfflineCopyNotice copiedAt={cachedReads.hydratedAt} /><ReleaseNotice /></LanguageProvider>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
const firstLanguage = (() => { try { return new URLSearchParams(window.location.search).get("lang") ?? localStorage.getItem("project-os-language"); } catch { return null; } })();
if (firstLanguage === "ur") void loadStoreUrdu().then(startApp, startApp); else startApp();
