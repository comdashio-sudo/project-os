import { trpc } from "@/lib/trpc";
import { QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { OfflineCopyNotice } from "@/components/OfflineCopyNotice";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { installCachedReads } from "@/lib/cachedReads";
import { installReleaseNotice } from "@/lib/chunkReload";
import { installWebVitals } from "@/lib/webVitals";
import { ReleaseNotice } from "@/components/ReleaseNotice";
import { createAppQueryClient } from "@/lib/queryDefaults";
import { timedFetch } from "@/lib/requestTimeout";
import "./index.css";

// Q-73 (5): the fonts are hosted with the app (@font-face in index.css, files in client/public/fonts); no stylesheet from another host.

// A refused or rejected query is final (G-160); a read is fresh for 30 s, except the session, permission and company reads (Q-73 (1), lib/queryDefaults).
const queryClient = createAppQueryClient();
// G-100: the shell's two allowlisted reads (who am I, which companies) survive an offline start; nothing financial is ever kept.
const cachedReads = installCachedReads(queryClient);
// Q-56 (7) / Q-84: a page opened before a new release says so and waits for the person; it never reloads by itself
installReleaseNotice();
// Q-73 (6): LCP, INP and CLS of each page view, sent once when the page is hidden (no personal data; the library loads after start-up)
void installWebVitals();

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      // Q-73 (7): the session cookie, and a time limit (30 s for a read, 2 min for a change) so no request waits without end
      fetch: timedFetch,
    }),
  ],
});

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

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider><OfflineCopyNotice copiedAt={cachedReads.hydratedAt} /><ReleaseNotice /></LanguageProvider>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
