// Owner's order 06-12 (speed of the first open on a phone): the shell's reads used to go one after another — who am I, then two-step status, then
// the company's permissions, then the menu, the companies and the projects — because each is asked by a component that only appears once the one
// before has answered. On a slow phone that chain alone was ~2 s before the page asked for its own data. They are asked here together, as soon as
// the session is known; the components then find them in the cache (or in flight) under the same keys. Nothing new is read and nothing is kept.
import type { createTRPCQueryUtils } from "@trpc/react-query";
import type { AppRouter } from "../../../server/routers";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const BOARD = /^\/projects\/[^/]+\/[^/]+\/controls\/?$/;
const SCOPED = new RegExp(`^/(?:projects|m)/(${UUID})(?:/(${UUID}))?(?:/|$)`, "i");

/** The company and project an address names (/projects/:t/:p/…, /m/:t/:p/…), or null. */
export function routeScope(pathname: string): { tenantId: string; projectId?: string } | null {
  const match = SCOPED.exec(pathname);
  if (!match) return null;
  return match[2] ? { tenantId: match[1]!, projectId: match[2] } : { tenantId: match[1]! };
}

type Utils = ReturnType<typeof createTRPCQueryUtils<AppRouter>>;

/** Who am I first (anonymous: nothing else is asked), then the rest at once. Never throws: a failure is left to the component that reads it. */
export async function prefetchStartupReads(utils: Utils, pathname: string): Promise<void> {
  const me = await utils.auth.me.fetch(undefined, { retry: false }).catch(() => null);
  if (!me) return;
  const scope = routeScope(pathname);
  const quiet = { retry: false } as const;
  await Promise.all([
    utils.mfa.status.prefetch(undefined, quiet),
    utils.tenant.mine.prefetch(undefined, quiet),
    ...(scope
      ? [
          utils.accessSummary.mine.prefetch({ tenantId: scope.tenantId }, quiet),
          utils.navigation.get.prefetch(scope.projectId ? { tenantId: scope.tenantId, projectId: scope.projectId } : { tenantId: scope.tenantId }, quiet),
          utils.projects.list.prefetch({ tenantId: scope.tenantId }, quiet),
          // the project board's command centre (owner's order 07-12 13:02): the map's drawing, the villas' progress and the weighted figure start with the
          // frame, not after the page's own data (the same reads, the same permissions: a refused one is left to the part that shows it)
          ...(scope.projectId && BOARD.test(pathname) ? [utils.masterPlans.siteDrawing.prefetch({ tenantId: scope.tenantId, projectId: scope.projectId }, quiet), utils.pmc.siteMap.prefetch({ tenantId: scope.tenantId, projectId: scope.projectId }, quiet), utils.pmc.progressBoard.prefetch({ tenantId: scope.tenantId, projectId: scope.projectId }, quiet)] : []),
        ]
      : []),
  ]);
}
