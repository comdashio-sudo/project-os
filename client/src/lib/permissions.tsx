import { PAGE_ACCESS, pageAllowed, type PageKey } from "@shared/pageAccess";
import type { CardAccess } from "@shared/projectStructure";
// Presentation of what the signed-in person may do: write controls they cannot use are hidden (or the whole form is replaced by a
// one-line reason), so nobody fills in a form the server is going to refuse. The server is still the only judge: every write is
// checked there with the same snapshot (server/domain/authorization.ts), and this file only mirrors that rule to decide what to draw.
//
// Three states, deliberately different:
//   no provider      -> allowed. A component used outside a company route (and every unit test that renders one on its own) has no
//                       company to ask about; the server refuses what it must.
//   provider, loading -> NOT allowed. The controls appear only once we know, instead of flashing and being pulled away.
//   provider, failed  -> allowed. "We could not ask" is not "you may not": hiding every button because one lookup failed would
//                       turn a network blip into a locked screen. The server still refuses what it must.
import React, { createContext, useContext, useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { NoPermission } from "@/components/ScreenStates";
import { trpc } from "@/lib/trpc";
import { pickLanguage } from "@/lib/language";

type Scope = { scopeType: string; scopeId: string | null };
type Summary = { member: boolean; products: readonly string[]; permissions: readonly string[]; scopes: readonly Scope[]; /** Q-80 (2): codes taken away from this member on one project */ denied?: readonly { code: string; projectId: string }[] };
type State = { status: "loading" | "ready" | "failed"; summary?: Summary };

const PermissionContext = createContext<State | null>(null);

const PRODUCT_OF_PREFIX: Record<string, string> = { project: "PROJECT", pmo: "PMO", executive: "EXECUTIVE", tenant: "EXECUTIVE" };

/** The server's rule (hasScopeAccess + assertTenantAccess), restated for one request. Exported for the unit test. */
export function summaryAllows(summary: Summary, permission: string | readonly string[], projectId?: string): boolean {
  if (!summary.member) return false;
  const accepted = typeof permission === "string" ? [permission] : permission;
  // Q-80 (2): a code a manager took away on this project counts for nothing here (the server refuses it the same way)
  const deniedHere = (code: string) => Boolean(projectId) && (summary.denied ?? []).some(denial => denial.code === code && denial.projectId === projectId);
  const granted = accepted.some(code => summary.permissions.includes(code) && !deniedHere(code) && summary.products.includes(PRODUCT_OF_PREFIX[code.split(".")[0]] ?? "PROJECT"));
  if (!granted) return false;
  if (!projectId) return true;
  return summary.scopes.some(scope => scope.scopeType === "company" || (scope.scopeType === "project" && scope.scopeId === projectId));
}

export function PermissionProvider({ tenantId, children }: { tenantId?: string; children: React.ReactNode }) {
  const query = trpc.accessSummary.mine.useQuery({ tenantId: tenantId ?? "" }, { enabled: Boolean(tenantId), staleTime: 30_000, retry: 1 });
  const state = useMemo<State>(() => query.data ? { status: "ready", summary: query.data } : query.error ? { status: "failed" } : { status: "loading" }, [query.data, query.error]);
  if (!tenantId) return <>{children}</>;
  return <PermissionContext.Provider value={state}>{children}</PermissionContext.Provider>;
}

/** True when the person holds ANY of the listed permissions (for this project, when one is given). */
export function useCan(permission: string | readonly string[], projectId?: string): boolean {
  const state = useContext(PermissionContext);
  if (!state) return true;
  if (state.status === "failed") return true;
  if (state.status === "loading" || !state.summary) return false;
  return summaryAllows(state.summary, permission, projectId);
}

/** Q-33: a page from the shared table (shared/pageAccess.ts) — every group of reads the page needs on first render must hold, for this project. */
export function useCanPage(page: PageKey, projectId?: string): boolean {
  const state = useContext(PermissionContext);
  if (!state) return true;
  if (state.status === "failed") return true;
  if (state.status === "loading" || !state.summary) return false;
  const summary = state.summary;
  return pageAllowed(page, group => summaryAllows(summary, group, projectId));
}

/** True while the answer is still unknown, so a screen can hold its place instead of showing a "no permission" line for a moment. */
/** Owner's note 2026-12-21: the cards of a hub page (shared/projectStructure.ts) this person may open — each by its page's own gate, or by the codes its
 *  server read accepts — read from the one permission answer, as useCanPage does (no answer yet: none; a failed answer: all, and the server still refuses). */
export function useAllowedCards<C extends { access: CardAccess }>(cards: readonly C[], projectId?: string): C[] {
  const state = useContext(PermissionContext);
  if (!state || state.status === "failed") return [...cards];
  if (state.status === "loading" || !state.summary) return [];
  const summary = state.summary;
  return cards.filter(card => "page" in card.access ? pageAllowed(card.access.page, group => summaryAllows(summary, group, projectId)) : summaryAllows(summary, card.access.any, projectId));
}

export function usePermissionsLoading(): boolean {
  const state = useContext(PermissionContext);
  return state?.status === "loading";
}

/**
 * Hides what the person cannot use. With `reason` the place is not left silent: a form is replaced by one line saying which
 * kind of permission is missing, so "where did the button go" has an answer. Row actions pass nothing and simply do not appear.
 */
export function WriteGate({ permission, projectId, reason, children }: { permission: string | readonly string[]; projectId?: string; reason?: { ar: string; en: string; ur: string }; children: React.ReactNode }) {
  const allowed = useCan(permission, projectId);
  const loading = usePermissionsLoading();
  const { isArabic, language } = useLanguage();
  if (allowed) return <>{children}</>;
  if (!reason || loading) return null;
  return <p role="note" data-write-gate="denied" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground ring-1 ring-border">{pickLanguage(language, reason)}</p>;
}

/**
 * D-20 (G-160/G-161): a whole project page opened by its address without the permission its server read needs. Instead of an empty page or a pile of failed sections,
 * the translated «you do not have permission» page. Loading: nothing yet (no flash). No provider or a failed lookup: the page, as WriteGate does — the server still refuses.
 */
/** A page by its row in shared/pageAccess.ts (`page`), or a page outside that table by the permission its server read checks (`permission`, e.g. the planner). */
export function PageGate(props: ({ page: PageKey } | { permission: string | readonly string[] }) & { projectId?: string; children: React.ReactNode }) {
  const { projectId, children } = props;
  const byPage = useCanPage("page" in props ? props.page : "registry", projectId);
  const byPermission = useCan("permission" in props ? props.permission : [], projectId);
  const allowed = "page" in props ? byPage : byPermission;
  const loading = usePermissionsLoading();
  const { isArabic } = useLanguage();
  if (allowed) return <>{children}</>;
  if (loading) return null;
  return <main className="mx-auto max-w-3xl px-4 py-6" data-page-gate="denied"><NoPermission isArabic={isArabic} /></main>;
}

/** D-20 (G-144/G-163), Q-33: what each project page needs is in shared/pageAccess.ts, one table for the gate, the links and the server test. */
export { PAGE_ACCESS };
