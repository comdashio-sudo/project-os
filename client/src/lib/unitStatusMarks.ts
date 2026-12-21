// Owner's request 2026-12-20 («في التحديثات… الوحدات المحدثة تظهر بلون مختلف… كلون أخضر»): once an item is chosen on the progress update screen, every unit
// whose status for THAT item is already recorded is marked on the map and on the blocks grid, so the engineer sees what was updated before. One source of the
// marks for both pickers: green = complete for this item, under review = its own review colour, amber = in progress, neutral = not updated yet. Never colour
// alone: each mark has an icon (✓ ◷ ◐) and the unit's label names the state, and the legend lists them. Colours are design tokens (light and dark themes).
export type UnitMark = "COMPLETE" | "UNDER_REVIEW" | "IN_PROGRESS" | "NOT_UPDATED";
export const UNIT_MARKS: readonly UnitMark[] = ["COMPLETE", "UNDER_REVIEW", "IN_PROGRESS", "NOT_UPDATED"];

/** The mark of a unit's status for the chosen item; null when no item is chosen (the status is not known, nothing is marked). */
export function unitMarkOf(status: string | null | undefined): UnitMark | null {
  if (status === null || status === undefined) return null;
  return status === "COMPLETE" || status === "UNDER_REVIEW" || status === "IN_PROGRESS" ? status : "NOT_UPDATED";
}

/** A unit already updated for the chosen item (any recorded state above «not started»). */
export const isUpdatedMark = (mark: UnitMark | null) => mark !== null && mark !== "NOT_UPDATED";

export const UNIT_MARK_ICON: Record<UnitMark, string> = { COMPLETE: "✓", UNDER_REVIEW: "◷", IN_PROGRESS: "◐", NOT_UPDATED: "" };

/** The fill of a unit's shape on the map. */
export const UNIT_MARK_FILL: Record<UnitMark, string> = { COMPLETE: "fill-success", UNDER_REVIEW: "fill-status-review", IN_PROGRESS: "fill-warning", NOT_UPDATED: "fill-muted-foreground/35" };

/** The look of a unit's button in the blocks grid (the choice itself is the ring and the ✓ before the number). */
export const UNIT_MARK_TILE: Record<UnitMark, string> = {
  COMPLETE: "border-success bg-success-soft text-success-soft-foreground",
  UNDER_REVIEW: "border-status-review bg-status-review/15 text-foreground",
  IN_PROGRESS: "border-warning bg-warning-soft text-warning-soft-foreground",
  NOT_UPDATED: "border-border bg-card text-foreground",
};

/** The small swatch of the legend. */
export const UNIT_MARK_SWATCH: Record<UnitMark, string> = { COMPLETE: "bg-success", UNDER_REVIEW: "bg-status-review", IN_PROGRESS: "bg-warning", NOT_UPDATED: "bg-muted-foreground/35" };

export const unitMarkText = {
  ar: { legend: "حالة الوحدات لهذا البند", marks: { COMPLETE: "مكتمل (محدَّث)", UNDER_REVIEW: "مكتمل · بانتظار المراجعة", IN_PROGRESS: "قيد التنفيذ (محدَّث)", NOT_UPDATED: "لم يُحدَّث بعد" } as Record<UnitMark, string>, updated: (n: string, total: string) => `${n} من ${total} محدَّثة لهذا البند` },
  en: { legend: "Unit status for this item", marks: { COMPLETE: "Complete (updated)", UNDER_REVIEW: "Done · awaiting review", IN_PROGRESS: "In progress (updated)", NOT_UPDATED: "Not updated yet" } as Record<UnitMark, string>, updated: (n: string, total: string) => `${n} of ${total} updated for this item` },
  ur: { legend: "اس آئٹم کے لیے یونٹس کی حالت", marks: { COMPLETE: "مکمل (اپ ڈیٹ شدہ)", UNDER_REVIEW: "مکمل · جائزے کا انتظار", IN_PROGRESS: "جاری (اپ ڈیٹ شدہ)", NOT_UPDATED: "ابھی اپ ڈیٹ نہیں ہوا" } as Record<UnitMark, string>, updated: (n: string, total: string) => `${total} میں سے ${n} اس آئٹم کے لیے اپ ڈیٹ شدہ` },
};
