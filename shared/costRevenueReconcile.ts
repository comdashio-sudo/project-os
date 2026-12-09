// Q-87 (owner's order 09-12): reconcile the WBS list of a project with the cost-and-revenue reference file and say, BEFORE anything is loaded, what matched and what did not.
// This is the matching and the arithmetic only. It reads no file and writes nothing: the screen that parses the two files, and the cost officer's approval of the values and of the
// links (BLOCKED_BY_OWNER), come on top of it. Nothing is guessed: a reference row is «unique» only when exactly ONE WBS item answers to it by code, or else by name; two or more is
// «ambiguous» and is shown for a person to choose; none is «unmatched». Money is held in whole halalas so a total never drifts by a float error.

export type WbsRow = { code: string; name: string; amount: number };
export type ReferenceRow = { code?: string | null; name: string; cost: number; cumulativeRevenue?: number | null };
export type MatchKind = "unique" | "ambiguous" | "unmatched";
export type ReconcileLine = {
  /** the row's position in the reference file, 0-based */
  index: number;
  reference: ReferenceRow;
  kind: MatchKind;
  /** how the match was found: the code wins; the name is used only when the code finds nothing */
  by: "code" | "name" | null;
  /** the single WBS item (unique) or every candidate (ambiguous); empty when unmatched */
  candidates: WbsRow[];
  /** a unique match whose WBS item another reference row also claims: both are held back for a person to settle */
  contested: boolean;
};

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** One spelling for comparing: case, spaces, Arabic marks and letter variants, and Arabic-Indic digits do not make two names different. */
export function normalizeKey(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKC")
    .replace(/[٠-٩]/g, d => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[ً-ٰٟـ]/g, "") // diacritics and tatweel
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/[\s\-_.,;:/\\()[\]{}"'`~!@#$%^&*+=<>?|]+/g, " ")
    .trim();
}

export const toHalalas = (amount: number) => Math.round((Number.isFinite(amount) ? amount : 0) * 100);
export const fromHalalas = (halalas: number) => halalas / 100;

export function reconcile(wbs: WbsRow[], reference: ReferenceRow[]) {
  const byCode = new Map<string, WbsRow[]>();
  const byName = new Map<string, WbsRow[]>();
  for (const row of wbs) {
    const code = normalizeKey(row.code); const name = normalizeKey(row.name);
    if (code) byCode.set(code, [...(byCode.get(code) ?? []), row]);
    if (name) byName.set(name, [...(byName.get(name) ?? []), row]);
  }
  const lines: ReconcileLine[] = reference.map((row, index) => {
    const code = normalizeKey(row.code); const name = normalizeKey(row.name);
    let candidates: WbsRow[] = []; let by: "code" | "name" | null = null;
    if (code && byCode.has(code)) { candidates = byCode.get(code)!; by = "code"; }
    else if (name && byName.has(name)) { candidates = byName.get(name)!; by = "name"; }
    const kind: MatchKind = candidates.length === 0 ? "unmatched" : candidates.length === 1 ? "unique" : "ambiguous";
    return { index, reference: row, kind, by, candidates, contested: false };
  });
  // a WBS item two reference rows both claim cannot be settled by the machine: both lines are held back
  const claims = new Map<WbsRow, number>();
  for (const line of lines) if (line.kind === "unique") claims.set(line.candidates[0]!, (claims.get(line.candidates[0]!) ?? 0) + 1);
  for (const line of lines) if (line.kind === "unique" && (claims.get(line.candidates[0]!) ?? 0) > 1) line.contested = true;

  const settled = lines.filter(line => line.kind === "unique" && !line.contested);
  const held = lines.filter(line => !(line.kind === "unique" && !line.contested));
  const sum = (items: ReconcileLine[], pick: (row: ReferenceRow) => number) => items.reduce((total, line) => total + toHalalas(pick(line.reference)), 0);
  const totals = {
    referenceRows: lines.length,
    unique: lines.filter(line => line.kind === "unique").length,
    ambiguous: lines.filter(line => line.kind === "ambiguous").length,
    unmatched: lines.filter(line => line.kind === "unmatched").length,
    contested: lines.filter(line => line.contested).length,
    /** what the reference file says in all */
    referenceCost: fromHalalas(sum(lines, row => row.cost)),
    /** the part of it that has exactly one WBS item and no rival: safe to load once approved */
    settledCost: fromHalalas(sum(settled, row => row.cost)),
    /** the part still needing a person (ambiguous, unmatched, or contested) */
    heldCost: fromHalalas(sum(held, row => row.cost)),
    cumulativeRevenue: fromHalalas(sum(lines, row => row.cumulativeRevenue ?? 0)),
    wbsTotal: fromHalalas(wbs.reduce((total, row) => total + toHalalas(row.amount), 0)),
  };
  return { lines, totals, difference: compareTotals(totals.wbsTotal, totals.referenceCost) };
}

/** The platform's total against the reference's: the signed difference (reference − platform) and its share of the reference, both exact to the halala. */
export function compareTotals(platformTotal: number, referenceTotal: number) {
  const platform = toHalalas(platformTotal); const reference = toHalalas(referenceTotal);
  const delta = reference - platform;
  return { platformTotal: fromHalalas(platform), referenceTotal: fromHalalas(reference), difference: fromHalalas(delta), percentOfReference: reference === 0 ? null : Math.round((delta / reference) * 10_000) / 100 };
}
