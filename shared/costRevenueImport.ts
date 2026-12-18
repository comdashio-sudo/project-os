// Cost-and-revenue file import (owner's order 12-12): the pure part — read the rows of the cost sheet, verify the approved totals, and say what a re-upload changes.
// It reads no file and writes nothing. Money is held in whole halalas; nothing is guessed: a figure is «found» only when a cell of the sheet equals it to the halala.
// Three words are kept apart everywhere: IMPORTED (read from the file), MATCHED (exactly one WBS item answers to it) and APPROVED (the cost officer approved it).
import { normalizeKey, toHalalas } from "./costRevenueReconcile";

export type CostLineKind = "non_precast" | "precast";
/** مستورد / مطابق / معتمد */
export type CostLineState = "imported" | "matched" | "approved";
export type CostItem = {
  /** 1-based row of the sheet */ row: number; section: string; name: string; unit: string | null; quantity: number | null;
  /** the cell's value, not rounded */ amountRaw: number; amountHalalas: number; revenueRaw: number; revenueHalalas: number;
  /** same description seen before in the sheet: 1 for the first, 2 for the second… */ occurrence: number; rowKey: string;
};
export type ControlCell = { row: number; address: string; label: string; halalas: number };
export type StatedExpectation = { address: string; label: string; halalas: number };
export type ParsedCostSheet =
  | { ok: false; error: "COST_SHEET_HEADER_NOT_FOUND" | "COST_SHEET_NO_ITEMS" }
  | { ok: true; headerRow: number; items: CostItem[]; totalRow: number | null; sheetTotalHalalas: number | null; sheetRevenueTotalHalalas: number | null; controlCells: ControlCell[];
      /** a label on the sheet saying what a total «should be» (the sheet's own note), with its cell */ statedExpectation: StatedExpectation | null };

const text = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const num = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const source = text(value).replace(/,/g, "");
  return /^-?\d+(\.\d+)?$/.test(source) ? Number(source) : null;
};
const letter = (index: number) => { let n = index + 1; let out = ""; while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); } return out; };

/** `rows` is the sheet as arrays, row 1 first, column A first. */
export function parseCostSheet(rows: ReadonlyArray<ReadonlyArray<unknown>>): ParsedCostSheet {
  let headerIndex = -1; let descriptionCol = -1; let amountCol = -1;
  for (let r = 0; r < Math.min(rows.length, 60) && headerIndex < 0; r++) {
    const cells = (rows[r] ?? []).map(cell => text(cell).toLowerCase());
    const d = cells.findIndex(cell => cell === "description" || cell === "الوصف" || cell === "البند");
    const a = cells.findIndex(cell => cell === "amount" || cell === "المبلغ");
    if (d >= 0 && a >= 0) { headerIndex = r; descriptionCol = d; amountCol = a; }
  }
  if (headerIndex < 0) return { ok: false, error: "COST_SHEET_HEADER_NOT_FOUND" };
  const header = (rows[headerIndex] ?? []).map(cell => text(cell).toLowerCase());
  const col = (names: string[]) => header.findIndex(cell => names.includes(cell));
  const quantityCol = col(["qty", "الكمية"]); const unitCol = col(["unit", "الوحدة"]);
  // revenue: the LAST «revenue» column of the header is the cumulative one in the owner's layout (previous / current / cumulative); with one only, that one
  let revenueCol = -1; header.forEach((cell, index) => { if (cell === "revenue" || cell === "الإيراد") revenueCol = index; });
  const labelCol = Math.max(0, descriptionCol - 1); // the sheet writes a section or a short item in the column before the description

  const items: CostItem[] = []; const seen = new Map<string, number>(); let section = ""; let totalRow: number | null = null;
  let r = headerIndex + 1;
  for (; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const label = text(row[labelCol]); const description = text(row[descriptionCol]);
    const quantity = num(row[quantityCol]); const amount = num(row[amountCol]);
    if (!label && !description && amount !== null) { totalRow = r + 1; break; } // the sheet's total row: an amount with no words
    if (quantity === null) { if (label) section = label; continue; } // a heading row (a section), or an empty one
    const name = description || label; if (!name) continue;
    const key = normalizeKey(name); const occurrence = (seen.get(key) ?? 0) + 1; seen.set(key, occurrence);
    const revenueRaw = revenueCol >= 0 ? (num(row[revenueCol]) ?? 0) : 0;
    items.push({ row: r + 1, section: description ? (label || section) : section, name, unit: unitCol >= 0 ? (text(row[unitCol]) || null) : null, quantity, amountRaw: amount ?? 0, amountHalalas: toHalalas(amount ?? 0), revenueRaw, revenueHalalas: toHalalas(revenueRaw), occurrence, rowKey: `${key}#${occurrence}` });
  }
  if (!items.length) return { ok: false, error: "COST_SHEET_NO_ITEMS" };
  const sheetTotal = totalRow ? num((rows[totalRow - 1] ?? [])[amountCol]) : null;
  const sheetRevenue = totalRow && revenueCol >= 0 ? num((rows[totalRow - 1] ?? [])[revenueCol]) : null;
  const controlCells: ControlCell[] = []; let statedExpectation: StatedExpectation | null = null;
  if (totalRow) for (let k = totalRow; k < rows.length; k++) {
    const row = rows[k] ?? []; const value = num(row[amountCol]); if (value === null) continue;
    const label = row.map(cell => (typeof cell === "string" ? text(cell) : "")).filter(Boolean).join(" ");
    const cell = { row: k + 1, address: `${letter(amountCol)}${k + 1}`, label, halalas: toHalalas(value) };
    controlCells.push(cell);
    if (!statedExpectation && /should be/i.test(label)) statedExpectation = { address: cell.address, label, halalas: cell.halalas };
  }
  return { ok: true, headerRow: headerIndex + 1, items, totalRow, sheetTotalHalalas: sheetTotal === null ? null : toHalalas(sheetTotal), sheetRevenueTotalHalalas: sheetRevenue === null ? null : toHalalas(sheetRevenue), controlCells, statedExpectation };
}

export type ApprovedFigures = { precastHalalas: number; nonPrecastHalalas: number; totalHalalas: number };
export type TotalsCheck = {
  /** every check passed: the file may be saved */ ok: boolean;
  /** precast + non-precast = total, exact */ sumsToTotal: boolean;
  /** Σ of the items' cells (unrounded) rounded once, against the approved non-precast */ itemsHalalas: number; itemsDifferenceHalalas: number; itemsMatch: boolean;
  /** Σ of each item rounded to the halala, and how far that is from the approved figure: shown, never hidden */ roundedItemsHalalas: number; roundingResidualHalalas: number;
  precastCell: ControlCell | null; totalCell: ControlCell | null;
  /** the sheet's own total row against the sum of its items, and the sheet's note of what the total «should be» */
  sheetTotalDifferenceHalalas: number | null;
  statedExpectationDifferenceHalalas: number | null;
  /** Q-97: the rate is ENTERED, never assumed: with no rate the VAT is null («not available — enter the rate»). Shown apart: never added to the figures above. */
  vatRateBp: number | null; vatHalalas: number | null; totalWithVatHalalas: number | null;
  problems: Array<"SUM_NOT_TOTAL" | "ITEMS_DIFFER" | "PRECAST_NOT_FOUND" | "TOTAL_NOT_FOUND">;
};

/** The approved figures against the file. `toleranceHalalas` is how far the items' sum may be from the approved non-precast (default 0: strict). */
export function verifyTotals(parsed: Extract<ParsedCostSheet, { ok: true }>, approved: ApprovedFigures, options: { toleranceHalalas?: number; vatRateBp?: number } = {}): TotalsCheck {
  const tolerance = Math.max(0, Math.trunc(options.toleranceHalalas ?? 0)); const vatRateBp = typeof options.vatRateBp === "number" && Number.isFinite(options.vatRateBp) ? options.vatRateBp : null;
  const itemsHalalas = toHalalas(parsed.items.reduce((total, item) => total + item.amountRaw, 0));
  const roundedItemsHalalas = parsed.items.reduce((total, item) => total + item.amountHalalas, 0);
  const itemsDifferenceHalalas = itemsHalalas - approved.nonPrecastHalalas;
  const precastCell = parsed.controlCells.find(cell => cell.halalas === approved.precastHalalas) ?? null;
  const totalCell = parsed.controlCells.find(cell => cell.halalas === approved.totalHalalas) ?? null;
  const sumsToTotal = approved.precastHalalas + approved.nonPrecastHalalas === approved.totalHalalas;
  const itemsMatch = Math.abs(itemsDifferenceHalalas) <= tolerance;
  const problems: TotalsCheck["problems"] = [];
  if (!sumsToTotal) problems.push("SUM_NOT_TOTAL");
  if (!itemsMatch) problems.push("ITEMS_DIFFER");
  if (!precastCell) problems.push("PRECAST_NOT_FOUND");
  if (!totalCell) problems.push("TOTAL_NOT_FOUND");
  const vatHalalas = vatRateBp === null ? null : Math.round((approved.totalHalalas * vatRateBp) / 10_000);
  return {
    ok: problems.length === 0, sumsToTotal, itemsHalalas, itemsDifferenceHalalas, itemsMatch, roundedItemsHalalas, roundingResidualHalalas: approved.nonPrecastHalalas - roundedItemsHalalas,
    precastCell, totalCell,
    sheetTotalDifferenceHalalas: parsed.sheetTotalHalalas === null ? null : parsed.sheetTotalHalalas - itemsHalalas,
    statedExpectationDifferenceHalalas: parsed.statedExpectation ? parsed.statedExpectation.halalas - itemsHalalas : null,
    vatRateBp, vatHalalas, totalWithVatHalalas: vatHalalas === null ? null : approved.totalHalalas + vatHalalas, problems,
  };
}

export type SavedLine = { rowKey: string; amountHalalas: number; revenueHalalas: number; state: CostLineState };
export type RowChange = "new" | "modified" | "duplicate";
/** What a re-upload does, line by line against what is saved now. «duplicate» = the same line is already saved with the same figures (nothing to write). */
export function diffAgainstSaved(items: readonly CostItem[], saved: readonly SavedLine[]) {
  const byKey = new Map(saved.map(line => [line.rowKey, line] as const));
  const changes = new Map<string, RowChange>(); const was = new Map<string, SavedLine>();
  for (const item of items) {
    const old = byKey.get(item.rowKey);
    if (!old) changes.set(item.rowKey, "new");
    else { was.set(item.rowKey, old); changes.set(item.rowKey, old.amountHalalas === item.amountHalalas && old.revenueHalalas === item.revenueHalalas ? "duplicate" : "modified"); }
  }
  const present = new Set(items.map(item => item.rowKey));
  const missing = saved.filter(line => !present.has(line.rowKey));
  return { changes, was, missing };
}

// Q-97: the line-by-line review of the preview. Every line gets ONE status and the reason for it, so nothing is a silent «matched»:
//   ready              one WBS item answers to it by its exact name, nothing else claims it, and it has an amount
//   needs_confirmation one WBS item answers, but only after spelling was folded (case, marks, digits) or the same item appears twice in the file
//   needs_allocation   a person must decide where it goes: no WBS item, more than one, contested, or its WBS item is the parent or a child of another line's
//   zero_amount        its amount is 0 (shown, never hidden)
//   pending            the Precast single total: its WBS mapping is an open item of its own, never closed by the cost figures
// A line whose WBS item is the parent or a child of another line's WBS item would count the same money twice in the WBS tree: BOTH lines are held back
// (no WBS item is applied) and each names the other; the proposed WBS item stays visible.
export type ReviewStatus = "ready" | "needs_confirmation" | "needs_allocation" | "zero_amount" | "pending";
export type ReviewReason = "EXACT_NAME" | "NAME_FOLDED" | "REPEATED_IN_FILE" | "NO_WBS_ITEM" | "MORE_THAN_ONE_WBS_ITEM" | "SECTION_TIE_BREAK" | "CONTESTED" | "PARENT_CHILD" | "ZERO_AMOUNT" | "PRECAST_MAPPING_OPEN";
export type ReviewInput = { rowKey: string; kind: CostLineKind; originalItem: string; amountHalalas: number; matchStatus: string; repeatedInFile: boolean; proposedWbs: { id: string; name: string } | null; /** the name matched several WBS items and the section chose one (costRevenueReconcile.sectionNamesParent) */ tieBrokenBy?: "section" | null };
export type ReviewedLine = { rowKey: string; status: ReviewStatus; reason: ReviewReason; overlapsWith: string[] };

export function reviewLines(lines: readonly ReviewInput[], wbs: ReadonlyArray<{ id: string; parentId: string | null }>): Map<string, ReviewedLine> {
  const parent = new Map(wbs.map(item => [item.id, item.parentId] as const));
  const ancestors = (id: string) => { const out = new Set<string>(); let at = parent.get(id) ?? null; while (at && !out.has(at)) { out.add(at); at = parent.get(at) ?? null; } return out; };
  const proposed = lines.filter(line => line.kind !== "precast" && line.matchStatus === "unique" && line.proposedWbs);
  const overlaps = new Map<string, string[]>();
  for (const line of proposed) {
    const up = ancestors(line.proposedWbs!.id);
    for (const other of proposed) {
      if (other === line || other.proposedWbs!.id === line.proposedWbs!.id) continue;
      if (up.has(other.proposedWbs!.id) || ancestors(other.proposedWbs!.id).has(line.proposedWbs!.id)) overlaps.set(line.rowKey, [...(overlaps.get(line.rowKey) ?? []), other.rowKey]);
    }
  }
  const out = new Map<string, ReviewedLine>();
  for (const line of lines) {
    const overlapsWith = overlaps.get(line.rowKey) ?? [];
    const set = (status: ReviewStatus, reason: ReviewReason) => out.set(line.rowKey, { rowKey: line.rowKey, status, reason, overlapsWith });
    if (line.kind === "precast") set("pending", "PRECAST_MAPPING_OPEN");
    else if (line.amountHalalas === 0) set("zero_amount", "ZERO_AMOUNT");
    else if (line.matchStatus === "unmatched" || line.matchStatus === "none") set("needs_allocation", "NO_WBS_ITEM");
    else if (line.matchStatus === "ambiguous") set("needs_allocation", "MORE_THAN_ONE_WBS_ITEM");
    else if (line.matchStatus === "contested") set("needs_allocation", "CONTESTED");
    else if (overlapsWith.length) set("needs_allocation", "PARENT_CHILD");
    else if (line.tieBrokenBy === "section") set("needs_confirmation", "SECTION_TIE_BREAK"); // chosen by the section, never «ready» without a person
    else if (line.repeatedInFile) set("needs_confirmation", "REPEATED_IN_FILE");
    else if (line.proposedWbs && line.proposedWbs.name.replace(/\s+/g, " ").trim() !== line.originalItem.replace(/\s+/g, " ").trim()) set("needs_confirmation", "NAME_FOLDED");
    else set("ready", "EXACT_NAME");
  }
  return out;
}
