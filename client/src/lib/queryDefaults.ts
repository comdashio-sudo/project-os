// Q-73 (1): the app's query client. Before it, every read had no freshness time, so every screen asked again for what it had just been given —
// on each mount, each return to a screen and each return to the window (measured: the planning page asked its 27 reads again on a return within
// seconds). Now:
//   - a read is fresh for 30 seconds: a screen opened again within that time shows what it has and asks nothing; returning to the window asks nothing;
//   - the reads that decide who the person is and what they may do (the session, the permissions, the company, its policy, the language) are never
//     kept: staleTime 0, as before, so a changed permission or company is seen at once;
//   - every successful change marks every kept read stale (not refetched here), so the next screen that shows one asks again: nothing the person just
//     changed is ever shown from before the change. The screens' own invalidations still refresh what is on screen at once, as before.
// The rest is unchanged: a refused or rejected read is final (G-160).
import { MutationCache, QueryClient } from "@tanstack/react-query";
import { shouldRetryQuery } from "@/components/ScreenStates";

export const FRESH_FOR_MS = 30_000;
/** The routers whose reads are always asked again: who the person is, what they may do, which company, its licence and policy, the language. */
export const LIVE_ROUTERS = ["auth", "mfa", "accessSummary", "navigation", "tenant", "policy", "languagePreference", "licensing"] as const;

export function createAppQueryClient() {
  let client: QueryClient;
  // a report that changes nothing the person sees (meta.changesNothing: a dashboard section's own health report) marks nothing stale — on the board it
  // was sent while the page loaded, and every part drawn after it asked its reads a second time (owner's order 06-12, speed)
  const mutationCache = new MutationCache({ onSuccess: (_data, _variables, _context, mutation) => { if (mutation.meta?.changesNothing) return; void client.invalidateQueries({ refetchType: "none" }); } });
  client = new QueryClient({ mutationCache, defaultOptions: { queries: { retry: shouldRetryQuery, staleTime: FRESH_FOR_MS, refetchOnWindowFocus: false } } });
  // a tRPC read's key starts with its path (["auth", "me"]); a prefix of one router name covers all its reads
  for (const router of LIVE_ROUTERS) client.setQueryDefaults([[router]], { staleTime: 0, refetchOnWindowFocus: true });
  return client;
}
