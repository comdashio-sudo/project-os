import { combinedExecutionStatus, executionStatusOfStored, type ExecutionStatus } from "@shared/executionStatus";
// The progress map's filters, as plain rules (no screen): every filter narrows the villas on its own, so changing one never changes another.
// The item filter holds several items; a villa matches when its model carries every chosen item. A villa's status class comes from the
// server's exact (unrounded) progress, and a villa nobody has updated is «no data», never «not started».
import { classOf, progressClass, type ProgressClass, type SiteVilla } from "@/lib/masterPlanSiteMap";

export type SiteFilters = {
  items: string[]; model: string; block: string; phase: string; workPackage: string; approval: string; ncr: string; schedule: string; status: string; completion: string;
  /** the villa-status bar above the map: "" = all */
  villaStatus: "" | ProgressClass;
};
export const EMPTY_FILTERS: SiteFilters = { items: [], model: "", block: "", phase: "", workPackage: "", approval: "", ncr: "", schedule: "", status: "", completion: "", villaStatus: "" };

/** Filters read back from storage: unknown or malformed parts fall back to empty, and the old single `activity` becomes one item. */
export function readFilters(raw: unknown): SiteFilters {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (key: string) => typeof source[key] === "string" ? source[key] as string : "";
  const items = Array.isArray(source.items) ? (source.items as unknown[]).filter((value): value is string => typeof value === "string") : text("activity") ? [text("activity")] : [];
  const villaStatus = (["notStarted", "inProgress", "complete", "noData"] as const).find(value => value === source.villaStatus) ?? "";
  return { items, model: text("model"), block: text("block"), phase: text("phase"), workPackage: text("workPackage"), approval: text("approval"), ncr: text("ncr"), schedule: text("schedule"), status: "", completion: "", villaStatus };
}

export const filtersKey = (tenantId: string, projectId: string) => `site-map-filters:${tenantId}:${projectId}`;
export function saveFilters(tenantId: string, projectId: string, filters: SiteFilters) { try { sessionStorage.setItem(filtersKey(tenantId, projectId), JSON.stringify(filters)); } catch { /* no storage: the filters last as long as the page */ } }
export function loadFilters(tenantId: string, projectId: string): SiteFilters | null {
  try { const raw = sessionStorage.getItem(filtersKey(tenantId, projectId)); return raw ? readFilters(JSON.parse(raw)) : null; } catch { return null; }
}

/** How many filters are on (each chosen item counts one). */
export const activeCount = (filters: SiteFilters) => (Object.entries(filters) as Array<[keyof SiteFilters, unknown]>).reduce((sum, [, value]) => sum + (Array.isArray(value) ? value.length : value ? 1 : 0), 0);

/** Whether a villa carries every chosen item (its model lists them); with none chosen, every villa does. */
export function carriesItems(model: string | null, items: readonly string[], modelItems: Readonly<Record<string, readonly string[]>> | undefined): boolean {
  if (!items.length || !modelItems) return true; // no list of items per model (an older answer): the item filter colours, it does not hide
  const own = model ? modelItems[model] : undefined;
  return Boolean(own) && items.every(code => own!.includes(code));
}

/** The villa-completion bands of the older «villa completion» list, on the exact class: zero/done/unknown never read the rounded percent. */
export function matchesCompletion(villa: SiteVilla, completion: string): boolean {
  if (!completion) return true;
  const klass = classOf(villa);
  if (completion === "unknown") return klass === "noData";
  if (completion === "zero") return klass === "notStarted";
  if (completion === "done") return klass === "complete";
  if (klass !== "inProgress" || villa.percent === null) return false;
  if (completion === "ongoing") return true;
  return completion === "early" ? villa.percent < 50 : villa.percent >= 50;
}

/** Why no villa can match, said in codes (never by clearing a choice): an item the chosen model does not carry, or items no single model carries together. */
export type FilterReason = { code: "item_not_in_model"; items: string[]; model: string } | { code: "items_not_together"; items: string[] } | { code: "status_needs_one_item" };
export function unavailableReasons(filters: SiteFilters, modelItems: Readonly<Record<string, readonly string[]>> | undefined): FilterReason[] {
  const reasons: FilterReason[] = [];
  if (!modelItems) return reasons;
  if (filters.items.length && filters.model) {
    const missing = filters.items.filter(code => !(modelItems[filters.model] ?? []).includes(code));
    if (missing.length) reasons.push({ code: "item_not_in_model", items: missing, model: filters.model });
  }
  if (filters.items.length > 1 && !Object.values(modelItems).some(list => filters.items.every(code => list.includes(code)))) reasons.push({ code: "items_not_together", items: filters.items });
  if (filters.status && filters.items.length !== 1) reasons.push({ code: "status_needs_one_item" });
  return reasons;
}

const SERVER_STATE: Record<string, ProgressClass> = { no_data: "noData", not_started: "notStarted", in_progress: "inProgress", complete: "complete" };
/** A plan villa (the site-map row of the drawing) against every filter at once. With no filter on, every villa passes; a villa the map has no row for passes only then. */
export function villaMatches(villa: { blockCode: string; modelCode: string; phase?: string | null; progressState?: string | null; overallPercent?: number | null } | null, filters: SiteFilters, modelItems: Readonly<Record<string, readonly string[]>> | undefined): boolean {
  if (!filters.block && !filters.model && !filters.phase && !filters.villaStatus && !filters.items.length) return true;
  if (!villa) return false;
  if (filters.block && villa.blockCode !== filters.block) return false;
  if (filters.model && villa.modelCode !== filters.model) return false;
  if (filters.phase && (villa.phase ?? "") !== filters.phase) return false;
  if (!carriesItems(villa.modelCode, filters.items, modelItems)) return false;
  if (filters.villaStatus) {
    const klass = (villa.progressState ? SERVER_STATE[villa.progressState] : undefined) ?? progressClass(villa.overallPercent ?? null);
    if (klass !== filters.villaStatus) return false;
  }
  return true;
}

/**
 * The status filter's own rule: when items are chosen it speaks about THOSE items, otherwise about the villa as a whole. A villa is «complete» when every
 * chosen item is complete, «not started» when none has started, «in progress» in between (a complete item beside an open one is a villa still under way).
 * An item the villa's model does not carry has no status (null): such a villa is not in the answer at all (carriesItems already left it out).
 */
export function itemsClass(statuses: ReadonlyArray<string | null | undefined>): ProgressClass {
  // the one vocabulary (shared/executionStatus.ts): an item done and waiting for its review is DONE in execution
  return CLASS_OF_EXECUTION[combinedExecutionStatus(statuses.filter((value): value is string => typeof value === "string").map(executionStatusOfStored))];
}
export const CLASS_OF_EXECUTION: Record<ExecutionStatus, ProgressClass> = { DONE: "complete", ON_PROGRESS: "inProgress", NOT_STARTED: "notStarted", NO_DATA: "noData" };
