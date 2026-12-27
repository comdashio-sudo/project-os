// Owner, 2026-12-27: «لا اريد للي داخل المنصة ان يروا المتجر ابداً» — people inside the DASHIO platform (members of a company workspace) never see the store.
// The site's root (/) is the store; the platform's home is /workspace for a signed-in person and /dashio (the platform's own page) for a signed-out one.
// Every «home» or «back» way out of a platform page goes there, never to /.

/** The platform's home: the workspace when signed in, the platform's own page when not. Never the store. */
export const platformHome = (signedIn: boolean) => (signedIn ? "/workspace" : "/dashio");

/** The store's own signed-in pages: a tool's try-out (/try/…, /zero-data-entry/try, /zero-data-entry/xml, /collections/try), the free-code page (/redeem) and the card payment page (/pay/…). */
export const isStoreRoute = (path: string) => /^\/(?:try\/|redeem\/?$|pay\/|zero-data-entry\/(?:try|xml)|collections\/try)/.test(path);

/** An address under the platform (its pages, its landing, an invitation), as opposed to the store's. Used where a wrong address has to choose a way home. */
export const isPlatformPath = (path: string) =>
  /^\/(?:workspace|dashio|projects|levels|m|my-work|operations|strategy|executive|pmo|platform|licensing|billing|support|people|payroll|tenants|planner|integrations|setup|companies|profile|evm|invite)(?:\/|$)/.test(path);

/** A member of a company workspace: signed in, not the platform owner (role admin, who keeps the store), and active in at least one company. A store buyer
 *  with an account and no membership is not one. */
export function isWorkspaceMember(user: { role?: string | null } | null | undefined, memberships: readonly { status?: string | null }[] | null | undefined): boolean {
  if (!user || user.role === "admin") return false;
  return (memberships ?? []).some(membership => membership.status === "active");
}
