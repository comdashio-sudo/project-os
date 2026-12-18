// The WBS tree of the general WBS import (a spreadsheet of code, name, planned value). A spreadsheet carries no tree, so before this every row landed as a root
// (parent_id empty), and the cost preview's parent/child check (shared/costRevenueImport.reviewLines, which walks parent_id) found nothing to hold back.
//
// The rule, for a row of the file with code C:
//   1. an explicit parent (the optional «Parent Code» column) is used as written: it must be a code of the file or of the project, and not C itself;
//   2. otherwise, a WBS item already stored with a parent keeps it (an XER or a person set it: never overwritten by a guess);
//   3. otherwise the parent is derived from C: the LONGEST proper prefix of C that ends just before a «.» and is a code of the file or of the project.
//      «PT.24014-9.003.01» → «PT.24014-9.003», else «PT.24014-9», else «PT»; none of them known → a root. Only «.» separates levels: «-», «_», «/» and spaces
//      are part of a level («24014-9» is one level), so «A-1» is never the parent of «A-1-2» by this rule — give it in «Parent Code».
// A parent set this way never points outside the project (the codes come from the project's own rows), and the whole tree is refused when it would hold a cycle.
// Pure: the caller loads the project's stored rows and writes the result in the import's transaction.

export const WBS_LEVEL_SEPARATOR = ".";

/** C's proper prefixes that end before a «.», longest first («A.B.C» → «A.B», «A»). */
export function wbsCodePrefixes(code: string): string[] {
  const out: string[] = [];
  for (let at = code.lastIndexOf(WBS_LEVEL_SEPARATOR); at > 0; at = code.lastIndexOf(WBS_LEVEL_SEPARATOR, at - 1)) out.push(code.slice(0, at));
  return out;
}

/** The parent code derived from C (rule 3), or null. */
export function derivedWbsParentCode(code: string, known: (code: string) => boolean): string | null {
  return wbsCodePrefixes(code).find(prefix => prefix !== code && known(prefix)) ?? null;
}

export type WbsFileRow = { code: string; parentCode?: string };
export type StoredWbsRow = { id: string; code: string; parentId: string | null };
export type WbsParentPlan =
  | { ok: true; /** code → the parent id to write; codes absent from the map are left as they are */ parentIdByCode: Map<string, string | null>; derived: number; explicit: number }
  | { ok: false; error: "WBS_PARENT_UNRESOLVED" | "WBS_PARENT_CYCLE"; codes: string[] };

/**
 * The parent of each file row. `idOf` gives the id a code has (stored, or about to be created); a row of the file the import will not write (skipped) is still
 * passed, so the others can hang under it, but it is the caller's choice to write only the rows it writes.
 */
export function planWbsParents(input: { rows: readonly WbsFileRow[]; stored: readonly StoredWbsRow[]; idOf: (code: string) => string | undefined }): WbsParentPlan {
  const storedByCode = new Map(input.stored.map(row => [row.code, row]));
  const known = (code: string) => input.idOf(code) !== undefined;
  const parentIdByCode = new Map<string, string | null>();
  const unresolved: string[] = [];
  let derived = 0; let explicit = 0;
  for (const row of input.rows) {
    const parentCode = row.parentCode?.trim();
    if (parentCode) {
      const id = parentCode === row.code ? undefined : input.idOf(parentCode);
      if (!id) { unresolved.push(row.code); continue; }
      parentIdByCode.set(row.code, id); explicit += 1; continue;
    }
    if (storedByCode.get(row.code)?.parentId) continue; // rule 2
    const code = derivedWbsParentCode(row.code, known);
    if (code) { parentIdByCode.set(row.code, input.idOf(code)!); derived += 1; }
  }
  if (unresolved.length) return { ok: false, error: "WBS_PARENT_UNRESOLVED", codes: unresolved };

  // the tree after the import: the stored parents, with the file's replacing them; a walk that comes back to where it started is a cycle
  const parentOf = new Map<string, string | null>(input.stored.map(row => [row.id, row.parentId]));
  parentIdByCode.forEach((parentId, code) => { const id = input.idOf(code); if (id) parentOf.set(id, parentId); });
  const codeOfId = new Map<string, string>();
  for (const row of input.stored) codeOfId.set(row.id, row.code);
  for (const row of input.rows) { const id = input.idOf(row.code); if (id) codeOfId.set(id, row.code); }
  const cyclic = new Set<string>();
  for (const start of Array.from(parentOf.keys())) {
    const seen = new Set<string>([start]);
    for (let at = parentOf.get(start) ?? null; at; at = parentOf.get(at) ?? null) {
      if (seen.has(at)) { if (at === start) cyclic.add(codeOfId.get(start) ?? start); break; }
      seen.add(at);
    }
  }
  if (cyclic.size) return { ok: false, error: "WBS_PARENT_CYCLE", codes: Array.from(cyclic).sort() };
  return { ok: true, parentIdByCode, derived, explicit };
}
