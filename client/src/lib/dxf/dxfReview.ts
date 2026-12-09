// Review editor for DXF-to-unit links (work order 13, items 9 to 11).
//
// Every automatic match starts as "proposed". Nothing counts as linked until a person confirms it,
// assigns a unit, or the export is taken. The functions here are pure: they return new arrays and
// never touch the server. Saving confirmed links on the server is G-189, not part of this slice.
import type { BilingualMessage } from "@shared/projectErrors";
import type { DxfMatchReport, ProjectUnit } from "./dxfMatch";
import type { DxfDrawing } from "./dxfReader";

export type ReviewState = "proposed" | "confirmed" | "unlinked";

export type ReviewItem = {
  polygonId: string;
  layer: string;
  unitId: string | null;
  unitCode: string | null;
  state: ReviewState;
  // Why the polygon is not linked: a matcher reason code, or "rejected_by_reviewer". Null when linked.
  reason: string | null;
  // Units this polygon could belong to when the matcher could not decide.
  candidateUnitIds: string[];
};

export type ReviewErrorCode = "UNKNOWN_POLYGON" | "NOT_PROPOSED" | "UNIT_ALREADY_CONFIRMED";

export type ReviewError = { code: ReviewErrorCode; message: BilingualMessage };

export type ReviewResult = { ok: true; items: ReviewItem[] } | { ok: false; error: ReviewError };

const ERRORS: Record<ReviewErrorCode, BilingualMessage> = {
  UNKNOWN_POLYGON: {
    ar: "هذا الشكل غير موجود في الرسم.",
    en: "This shape is not in the drawing.",
    ur: "یہ شکل ڈرائنگ میں موجود نہیں ہے۔",
  },
  NOT_PROPOSED: {
    ar: "لا يمكن تأكيد هذا الربط لأنه ليس اقتراحًا من المطابقة.",
    en: "This link cannot be confirmed because it is not a proposal from the matcher.",
    ur: "یہ جوڑ تصدیق نہیں ہو سکتا کیونکہ یہ ملان کرنے والے نظام کی تجویز نہیں ہے۔",
  },
  UNIT_ALREADY_CONFIRMED: {
    ar: "هذه الوحدة مربوطة بشكل آخر مؤكَّد. ألغِ ذلك الربط أولًا.",
    en: "This unit is already confirmed on another shape. Clear that link first.",
    ur: "یہ یونٹ کسی اور شکل پر پہلے ہی تصدیق شدہ ہے۔ پہلے وہ جوڑ ختم کریں۔",
  },
};

export function buildReview(drawing: DxfDrawing, report: DxfMatchReport): ReviewItem[] {
  const items = new Map<string, ReviewItem>();
  for (const polygon of drawing.polygons) {
    items.set(polygon.id, { polygonId: polygon.id, layer: polygon.layer, unitId: null, unitCode: null, state: "unlinked", reason: null, candidateUnitIds: [] });
  }
  for (const link of report.linked) {
    const item = items.get(link.polygonId);
    if (!item) continue;
    Object.assign(item, { state: "proposed", unitId: link.unitId, unitCode: link.code });
  }
  // Q-86: a proposal whose plot holds another register type stays proposed, with the reason — a person decides it.
  for (const mismatch of report.modelMismatches ?? []) {
    const item = items.get(mismatch.polygonId);
    if (item && item.state === "proposed") item.reason = "model_mismatch";
  }
  for (const unmatched of report.unmatched) {
    if (unmatched.kind !== "polygon") continue;
    const item = items.get(unmatched.polygonId);
    if (item) item.reason = unmatched.reason;
  }
  for (const ambiguous of report.ambiguous) {
    if (ambiguous.reason === "several_texts_in_polygon") {
      const item = items.get(ambiguous.polygonId);
      if (item) item.reason = ambiguous.reason;
    } else if (ambiguous.reason === "duplicate_unit_code") {
      const item = items.get(ambiguous.polygonId);
      if (item) Object.assign(item, { reason: ambiguous.reason, unitCode: ambiguous.code, candidateUnitIds: [...ambiguous.unitIds] });
    } else {
      for (const polygonId of ambiguous.polygonIds) {
        const item = items.get(polygonId);
        if (item) Object.assign(item, { reason: ambiguous.reason, candidateUnitIds: [ambiguous.unitId] });
      }
    }
  }
  return Array.from(items.values());
}

function replaceItem(items: ReviewItem[], polygonId: string, change: (item: ReviewItem) => ReviewItem): ReviewResult {
  const index = items.findIndex(item => item.polygonId === polygonId);
  if (index < 0) return { ok: false, error: { code: "UNKNOWN_POLYGON", message: ERRORS.UNKNOWN_POLYGON } };
  const next = [...items];
  next[index] = change(items[index]);
  return { ok: true, items: next };
}

function confirmedOnOtherShape(items: ReviewItem[], unitId: string, polygonId: string): boolean {
  return items.some(item => item.state === "confirmed" && item.unitId === unitId && item.polygonId !== polygonId);
}

export function confirmLink(items: ReviewItem[], polygonId: string): ReviewResult {
  const current = items.find(item => item.polygonId === polygonId);
  if (!current) return { ok: false, error: { code: "UNKNOWN_POLYGON", message: ERRORS.UNKNOWN_POLYGON } };
  if (current.state !== "proposed" || !current.unitId) return { ok: false, error: { code: "NOT_PROPOSED", message: ERRORS.NOT_PROPOSED } };
  if (confirmedOnOtherShape(items, current.unitId, polygonId)) return { ok: false, error: { code: "UNIT_ALREADY_CONFIRMED", message: ERRORS.UNIT_ALREADY_CONFIRMED } };
  return replaceItem(items, polygonId, item => ({ ...item, state: "confirmed", reason: null, candidateUnitIds: [] }));
}

/**
 * Q-62 batch 3: confirm every proposal at once — a vector plan of 1,230 villas proposes 1,230 links, one by one is not a way to work. A proposal whose villa is
 * already confirmed on another shape, or proposed on two shapes, is left for a person (never a guess); everything else is confirmed exactly as proposed.
 */
export function confirmAllProposals(items: ReviewItem[]): { items: ReviewItem[]; confirmed: number; leftForPerson: number } {
  const confirmedUnits = new Set(items.filter(item => item.state === "confirmed" && item.unitId).map(item => item.unitId!));
  const proposedCount = new Map<string, number>();
  for (const item of items) if (item.state === "proposed" && item.unitId) proposedCount.set(item.unitId, (proposedCount.get(item.unitId) ?? 0) + 1);
  let confirmed = 0; let leftForPerson = 0;
  const next = items.map(item => {
    if (item.state !== "proposed" || !item.unitId) return item;
    if (item.reason === "model_mismatch" || confirmedUnits.has(item.unitId) || (proposedCount.get(item.unitId) ?? 0) > 1) { leftForPerson += 1; return item; }
    confirmed += 1;
    return { ...item, state: "confirmed" as const, reason: null, candidateUnitIds: [] };
  });
  return { items: next, confirmed, leftForPerson };
}

/**
 * Asala order (04-12 17:38, C item 3): after the preview, the shapes a person must decide — listed with why, so «confirm all» never hides a doubtful match.
 * - the matcher could not decide (two texts in one shape, a code shared by two villas, a villa claimed by two shapes);
 * - a proposal «confirm all» leaves (its villa is confirmed on another shape, or proposed on two shapes, or — Q-86 — the plot holds
 *   a block named after another register type than the villa's).
 * Confirmed and rejected shapes, and shapes with no text at all, are not doubtful — they are not listed.
 */
export const AMBIGUOUS_REASONS = ["several_texts_in_polygon", "duplicate_unit_code", "several_polygons_for_unit"] as const;
export type ReviewQueueReason = (typeof AMBIGUOUS_REASONS)[number] | "unit_confirmed_elsewhere" | "unit_proposed_twice" | "model_mismatch";
export function reviewQueue(items: ReviewItem[]): { polygonId: string; index: number; reason: ReviewQueueReason; unitCode: string | null }[] {
  const confirmedUnits = new Set(items.filter(item => item.state === "confirmed" && item.unitId).map(item => item.unitId!));
  const proposedCount = new Map<string, number>();
  for (const item of items) if (item.state === "proposed" && item.unitId) proposedCount.set(item.unitId, (proposedCount.get(item.unitId) ?? 0) + 1);
  const queue: { polygonId: string; index: number; reason: ReviewQueueReason; unitCode: string | null }[] = [];
  items.forEach((item, index) => {
    if (item.state === "confirmed") return;
    if (item.state === "proposed" && item.unitId) {
      if (confirmedUnits.has(item.unitId)) queue.push({ polygonId: item.polygonId, index, reason: "unit_confirmed_elsewhere", unitCode: item.unitCode });
      else if ((proposedCount.get(item.unitId) ?? 0) > 1) queue.push({ polygonId: item.polygonId, index, reason: "unit_proposed_twice", unitCode: item.unitCode });
      else if (item.reason === "model_mismatch") queue.push({ polygonId: item.polygonId, index, reason: "model_mismatch", unitCode: item.unitCode });
      return;
    }
    if (item.state === "unlinked" && (AMBIGUOUS_REASONS as readonly string[]).includes(item.reason ?? "")) queue.push({ polygonId: item.polygonId, index, reason: item.reason as ReviewQueueReason, unitCode: item.unitCode });
  });
  return queue;
}

export function assignUnit(items: ReviewItem[], polygonId: string, unit: ProjectUnit): ReviewResult {
  if (confirmedOnOtherShape(items, unit.id, polygonId)) return { ok: false, error: { code: "UNIT_ALREADY_CONFIRMED", message: ERRORS.UNIT_ALREADY_CONFIRMED } };
  return replaceItem(items, polygonId, item => ({ ...item, state: "confirmed", unitId: unit.id, unitCode: unit.code, reason: null, candidateUnitIds: [] }));
}

export function rejectLink(items: ReviewItem[], polygonId: string): ReviewResult {
  return replaceItem(items, polygonId, item => ({ ...item, state: "unlinked", unitId: null, unitCode: null, reason: "rejected_by_reviewer", candidateUnitIds: [] }));
}

export function clearLink(items: ReviewItem[], polygonId: string): ReviewResult {
  return replaceItem(items, polygonId, item => ({ ...item, state: "unlinked", unitId: null, unitCode: null, reason: null, candidateUnitIds: [] }));
}

export type ReviewSummary = {
  polygons: number;
  confirmed: number;
  proposed: number;
  unlinked: number;
  unitsTotal: number;
  unitsConfirmed: number;
  unitsRemaining: number;
};

export function summarizeReview(items: ReviewItem[], units: ProjectUnit[]): ReviewSummary {
  const confirmed = items.filter(item => item.state === "confirmed");
  const confirmedUnitIds = new Set(confirmed.map(item => item.unitId));
  const unitsConfirmed = units.filter(unit => confirmedUnitIds.has(unit.id)).length;
  return {
    polygons: items.length,
    confirmed: confirmed.length,
    proposed: items.filter(item => item.state === "proposed").length,
    unlinked: items.filter(item => item.state === "unlinked").length,
    unitsTotal: units.length,
    unitsConfirmed,
    unitsRemaining: units.length - unitsConfirmed,
  };
}

// Only confirmed links leave the editor. Proposals and unlinked shapes are not exported.
export function confirmedLinks(items: ReviewItem[]): { polygonId: string; unitId: string; unitCode: string }[] {
  return items
    .filter(item => item.state === "confirmed" && item.unitId && item.unitCode)
    .map(item => ({ polygonId: item.polygonId, unitId: item.unitId as string, unitCode: item.unitCode as string }))
    .sort((a, b) => a.unitCode.localeCompare(b.unitCode));
}

// Spreadsheet programs run a cell that starts with = + - @ or a tab/CR as a formula. Prefix those cells with an apostrophe.
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function exportLinksCsv(items: ReviewItem[]): string {
  const rows = confirmedLinks(items).map(link => [link.polygonId, link.unitCode, link.unitId].map(csvCell).join(","));
  return ["polygon_id,unit_code,unit_id", ...rows].join("\n") + "\n";
}

export function exportLinksJson(items: ReviewItem[]): string {
  return JSON.stringify({ links: confirmedLinks(items) }, null, 2) + "\n";
}

// Colour by unit status, from masterPlanSpatialEntities.status. Proposed and unlinked shapes get fixed neutral
// colours so a reviewer can tell them apart from confirmed status colours. Status is also written as text beside the map.
// D-75: the colours are the status tokens of client/src/index.css (they follow the light and dark themes); the drawing is SVG, so var() resolves.
export const UNIT_STATUS_COLOUR: Record<string, string> = {
  not_started: "var(--status-todo)",
  in_progress: "var(--status-progress)",
  completed: "var(--status-done)",
  blocked: "var(--status-blocked)",
};
export const PROPOSED_COLOUR = "var(--info-soft)";
export const UNLINKED_COLOUR = "var(--muted)";
const FALLBACK_STATUS_COLOUR = "var(--status-todo)";

export function polygonFill(item: ReviewItem, unitStatus: string | null): string {
  if (item.state === "proposed") return PROPOSED_COLOUR;
  if (item.state === "unlinked") return UNLINKED_COLOUR;
  return (unitStatus && UNIT_STATUS_COLOUR[unitStatus]) || FALLBACK_STATUS_COLOUR;
}

/**
 * Q-74 (1): the one sentence over the drawing. «Linked N of M villas»; the shapes still unlinked that are not villas (a border, a title box) are named
 * apart and are not a shortage: of the unlinked shapes, as many as there are villas still without a shape (less the proposals) could be villas.
 */
export type LinkStatus = { total: number; linked: number; remaining: number; noNumber: number; complete: boolean };
export function linkStatus(items: ReviewItem[], units: ProjectUnit[]): LinkStatus {
  const summary = summarizeReview(items, units);
  const couldBeVillas = Math.max(0, summary.unitsRemaining - summary.proposed);
  return { total: summary.unitsTotal, linked: summary.unitsConfirmed, remaining: summary.unitsRemaining, noNumber: Math.max(0, summary.unlinked - couldBeVillas), complete: summary.unitsTotal > 0 && summary.unitsRemaining === 0 };
}

/** Q-74 (4): linked villas exist and none has started — said in words, so a grey plan is not read as a failed link. */
export function nothingStartedYet(items: ReviewItem[], statusOf: (unitId: string) => string | null): boolean {
  const linked = items.filter(item => item.state === "confirmed" && item.unitId);
  return linked.length > 0 && linked.every(item => { const status = statusOf(item.unitId!); return !status || status === "not_started"; });
}

export type ShapeLook = { fill: string; fillOpacity: number; stroke: string; strokeWidth: number; dash: string | undefined };

/**
 * Q-74 (2): «not started» and «not linked» must differ at a glance, in both themes. A not-started villa is a solid fill with a solid border; a shape with no
 * link has NO fill and a red dashed border. Widths are screen pixels (the shapes draw with a non-scaling stroke), so a thin line never vanishes when the
 * plan is fitted to a phone.
 */
export function shapeLook(item: ReviewItem, unitStatus: string | null, o: { colourFill?: string; dimmed: boolean; background: boolean; picked: boolean; selected: boolean }): ShapeLook {
  const unlinked = item.state === "unlinked";
  return {
    fill: unlinked ? "none" : o.colourFill ?? polygonFill(item, unitStatus),
    fillOpacity: o.dimmed ? 0.08 : o.background ? 0.55 : 0.92,
    stroke: o.picked ? "var(--primary)" : o.selected ? "var(--foreground)" : unlinked ? "var(--status-blocked)" : "var(--muted-foreground)",
    strokeWidth: o.picked ? 3 : o.selected ? 2 : unlinked ? 1.25 : 1,
    dash: unlinked ? "5 3" : undefined,
  };
}
