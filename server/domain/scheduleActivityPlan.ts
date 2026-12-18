// Q-88: each activity of the live P6 schedule linked by a person to the weights file — its weight items (whose groups are the project's sections) and the
// villas it covers (all, some zones, some blocks, or named villas) — so a schedule whose activities are not one villa each (a summary schedule of a hundred
// or so activities by zone and trade) can still be set planned against actual. For each linked activity at the data date:
//   planned  = the share of its baseline span elapsed (the current plan when the activity is not in the baseline), 0 before the start, 100 at the finish;
//   actual   = Σ(weight × the project's status factor of the villa's cell) ÷ Σ weight, over the activity's villas × its items present in each villa's model;
//   variance = actual − planned (negative = behind).
// The section (weight group) and villa rows add the same weights up: planned = Σ(w × planned) ÷ Σ w, actual = Σ earned ÷ Σ w, from each activity's part.
// What cannot be computed is named, never shown as zero: NOT_LINKED, NO_DATES, NO_UNITS (the scope matches no villa), NO_WEIGHT (none of its items in the
// models of its villas). A villa × item counted by two activities is reported (`overlaps`, `coverage.overlapPairs`) and carries its weight ONCE in the section,
// villa and linked-scope totals (each activity's share = weight ÷ n). `coverage` says how much of the project's weight the links reach. Pure: the caller loads rows.
import { toLatinDigits } from "./blockMatch";
import { nameScore } from "./pmcActivityMatch";
import { plannedShareAt } from "./plannedValue";
import type { WorkingCalendar } from "./workingCalendar";

export type LinkScope = "all" | "zones" | "blocks" | "units";
export const LINK_SCOPES: readonly LinkScope[] = ["all", "zones", "blocks", "units"];
export type ActivityLink = { activityId: string; itemCodes: string[]; scope: LinkScope; scopeValues: string[]; suggestedScore: number | null };
export type PlanActivity = {
  id: string; code: string; name: string; wbsPath: string;
  baselineStart: Date | null; baselineFinish: Date | null; plannedStart: Date | null; plannedFinish: Date | null;
  /** Its P6 calendar: the planned share follows its working time (server/domain/plannedValue.ts); absent or null = calendar time. */
  calendar?: WorkingCalendar | null;
};
export type PlanDefinition = { id: string; code: string; name: string; nameEn: string | null; groupId: string; modelCode: string; weightPercent: number };
export type PlanUnit = { id: string; unitNumber: number; modelCode: string; blockCode: string; zoneCode: string };
export type PlanGroup = { id: string; code: string; name: string };
export type PlanReason = "NOT_LINKED" | "NO_DATES" | "NO_UNITS" | "NO_WEIGHT";
export type ActivityPlanRow = {
  activityId: string; planned: number | null; actual: number | null; variance: number | null; reason: PlanReason | null;
  dateSource: "baseline" | "current" | null; units: number; weight: number; groupIds: string[];
};
export type RollupRow = { key: string; planned: number | null; actual: number | null; variance: number | null; weight: number; activities: number };

const round = (value: number, digits = 4) => { const f = 10 ** digits; return Math.round(value * f) / f; };
const norm = (value: string) => value.normalize("NFKC").toUpperCase().replace(/[\s\-_.]+/g, "");

/** The share of [start, finish] planned at `at`, in percent: 0 before the start, 100 from the finish on (a zero-length activity is 0 or 100) — the platform's one
 *  planned-value rule (server/domain/plannedValue.ts): over the working time of `calendar` when given, else over calendar time. */
export function plannedPercentAt(start: Date | null, finish: Date | null, at: Date, calendar: WorkingCalendar | null = null): number | null {
  if (!start || !finish) return null;
  return round(plannedShareAt({ start: start.getTime(), finish: finish.getTime(), calendar }, at.getTime()) * 100);
}

/** The villas an activity covers under its scope. Zone and block codes compare without case, spaces or punctuation («BLK 03» = «blk-03»). */
export function unitsInScope(link: Pick<ActivityLink, "scope" | "scopeValues">, units: PlanUnit[]): PlanUnit[] {
  if (link.scope === "all") return units;
  const wanted = new Set(link.scopeValues.map(norm));
  if (link.scope === "zones") return units.filter(unit => wanted.has(norm(unit.zoneCode)));
  if (link.scope === "blocks") return units.filter(unit => wanted.has(norm(unit.blockCode)));
  return units.filter(unit => wanted.has(norm(String(unit.unitNumber))));
}

export function computeActivityPlan(input: {
  activities: PlanActivity[]; links: ActivityLink[]; definitions: PlanDefinition[]; units: PlanUnit[];
  statusOf: ReadonlyMap<string, string>; factors: Readonly<Record<string, number>>; at: Date;
}) {
  const linkOf = new Map(input.links.map(link => [link.activityId, link]));
  // definition by item code and model: the weights file has one row per item per model
  const defOf = new Map<string, PlanDefinition>();
  for (const definition of input.definitions) defOf.set(`${norm(definition.code)}\u0000${definition.modelCode}`, definition);
  const factorOf = (unitId: string, definitionId: string) => {
    const status = input.statusOf.get(`${unitId}:${definitionId}`) ?? "NOT_STARTED";
    const factor = input.factors[status];
    return Number.isFinite(factor) ? factor : 0;
  };
  const sections = new Map<string, { w: number; wp: number; earned: number; activities: Set<string> }>();
  const villas = new Map<number, { w: number; wp: number; earned: number; activities: Set<string> }>();
  const covered = new Map<string, number>();
  // owner's order 14-12: a villa × item counted by two activities carries its weight ONCE in every total — each activity's part of it is weight ÷ n
  const pending: Array<{ activityId: string; planned: number; parts: Array<{ groupId: string; unitNumber: number; w: number; e: number; key: string }> }> = [];
  const coveredBy = new Map<string, Set<string>>();
  const rows: ActivityPlanRow[] = input.activities.map(activity => {
    const link = linkOf.get(activity.id);
    const empty = (reason: PlanReason, dateSource: ActivityPlanRow["dateSource"] = null, units = 0): ActivityPlanRow =>
      ({ activityId: activity.id, planned: null, actual: null, variance: null, reason, dateSource, units, weight: 0, groupIds: [] });
    if (!link || !link.itemCodes.length) return empty("NOT_LINKED");
    const inBaseline = Boolean(activity.baselineStart && activity.baselineFinish);
    const planned = inBaseline ? plannedPercentAt(activity.baselineStart, activity.baselineFinish, input.at, activity.calendar ?? null) : plannedPercentAt(activity.plannedStart, activity.plannedFinish, input.at, activity.calendar ?? null);
    const dateSource = planned === null ? null : inBaseline ? "baseline" : "current";
    const scoped = unitsInScope(link, input.units);
    if (!scoped.length) return empty("NO_UNITS", dateSource);
    let weight = 0; let earned = 0;
    const parts: Array<{ groupId: string; unitNumber: number; w: number; e: number; key: string }> = [];
    for (const unit of scoped) for (const code of link.itemCodes) {
      const definition = defOf.get(`${norm(code)}\u0000${unit.modelCode}`);
      if (!definition || !(definition.weightPercent > 0)) continue;
      const e = definition.weightPercent * factorOf(unit.id, definition.id);
      weight += definition.weightPercent; earned += e;
      const key = `${unit.id}:${definition.id}`;
      parts.push({ groupId: definition.groupId, unitNumber: unit.unitNumber, w: definition.weightPercent, e, key });
    }
    if (!(weight > 0)) return empty("NO_WEIGHT", dateSource, scoped.length);
    if (planned === null) return { ...empty("NO_DATES", null, scoped.length), weight: round(weight), groupIds: Array.from(new Set(parts.map(part => part.groupId))) };
    for (const part of parts) { covered.set(part.key, (covered.get(part.key) ?? 0) + 1); (coveredBy.get(part.key) ?? coveredBy.set(part.key, new Set()).get(part.key)!).add(activity.id); }
    pending.push({ activityId: activity.id, planned, parts });
    const actual = round((earned / weight) * 100);
    return { activityId: activity.id, planned, actual, variance: round(actual - planned), reason: null, dateSource, units: scoped.length, weight: round(weight), groupIds: Array.from(new Set(parts.map(part => part.groupId))) };
  });
  // the totals: every cell once, its weight shared between the activities that count it
  const project = { w: 0, wp: 0, earned: 0 };
  for (const item of pending) for (const part of item.parts) {
    const share = 1 / (covered.get(part.key) ?? 1); const w = part.w * share; const e = part.e * share;
    project.w += w; project.wp += w * item.planned; project.earned += e;
    for (const [map, key] of [[sections, part.groupId], [villas, part.unitNumber]] as const) {
      const entry = (map as Map<string | number, { w: number; wp: number; earned: number; activities: Set<string> }>).get(key)
        ?? (map as Map<string | number, { w: number; wp: number; earned: number; activities: Set<string> }>).set(key, { w: 0, wp: 0, earned: 0, activities: new Set() }).get(key)!;
      entry.w += w; entry.wp += w * item.planned; entry.earned += e; entry.activities.add(item.activityId);
    }
  }
  // coverage: the share of the project's whole weight (every villa × every item of its model) that the computed links reach — so a partial figure is never
  // read as the project's; and the items no computed link reaches (excluded from the planned-against-actual figures)
  const unitIds = new Map(input.units.map(unit => [unit.id, unit]));
  let totalWeight = 0; let coveredWeight = 0; const reached = new Set<string>();
  for (const key of Array.from(covered.keys())) reached.add(key.split(":")[1]);
  const excluded = new Map<string, number>();
  for (const unit of Array.from(unitIds.values())) for (const definition of input.definitions) {
    if (definition.modelCode !== unit.modelCode || !(definition.weightPercent > 0)) continue;
    totalWeight += definition.weightPercent;
    if (covered.has(`${unit.id}:${definition.id}`)) coveredWeight += definition.weightPercent; else excluded.set(definition.code, (excluded.get(definition.code) ?? 0) + definition.weightPercent);
  }
  // the overlaps by pair of activities, for review (the 50 largest)
  const pairs = new Map<string, number>();
  for (const ids of Array.from(coveredBy.values())) if (ids.size > 1) { const list = Array.from(ids).sort(); for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) { const key = `${list[i]}|${list[j]}`; pairs.set(key, (pairs.get(key) ?? 0) + 1); } }
  const coverage = {
    totalWeight: round(totalWeight), coveredWeight: round(coveredWeight), percent: totalWeight > 0 ? round((coveredWeight / totalWeight) * 100) : null,
    excludedItems: Array.from(excluded.entries()).map(([code, weight]) => ({ code, weight: round(weight) })).sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
    overlapPairs: Array.from(pairs.entries()).map(([key, cells]) => ({ activityIds: key.split("|"), cells })).sort((a, b) => b.cells - a.cells).slice(0, 50),
  };
  const linkedScope = project.w > 0 ? { planned: round(project.wp / project.w), actual: round((project.earned / project.w) * 100), variance: round((project.earned / project.w) * 100 - project.wp / project.w), weight: round(project.w) } : null;
  const rollup = <K extends string | number>(map: Map<K, { w: number; wp: number; earned: number; activities: Set<string> }>): RollupRow[] =>
    Array.from(map.entries()).map(([key, entry]) => {
      const planned = round(entry.wp / entry.w); const actual = round((entry.earned / entry.w) * 100);
      return { key: String(key), planned, actual, variance: round(actual - planned), weight: round(entry.w), activities: entry.activities.size };
    });
  const byReason: Record<PlanReason, number> = { NOT_LINKED: 0, NO_DATES: 0, NO_UNITS: 0, NO_WEIGHT: 0 };
  for (const row of rows) if (row.reason) byReason[row.reason] += 1;
  return {
    rows,
    sections: rollup(sections),
    villas: rollup(villas).sort((a, b) => Number(a.key) - Number(b.key)),
    overlaps: Array.from(covered.values()).filter(count => count > 1).length,
    coverage, linkedScope,
    readiness: { activities: rows.length, linked: rows.length - byReason.NOT_LINKED, computed: rows.filter(row => row.reason === null).length, byReason },
  };
}

/** Why a suggestion must be reviewed before it is saved — never part of «accept every suggestion» (server/scheduleActivityPlan.ts acceptActivitySuggestions). */
export type SuggestionReview = { reason: "BLOCK_NOT_IN_REGISTER" | "BLOCK_SCOPE_AMBIGUOUS"; values: string[] };
export type LinkSuggestion = { activityId: string; itemCodes: string[]; scope: LinkScope; scopeValues: string[]; score: number; by: "code" | "name"; review: SuggestionReview | null };
export const ACTIVITY_SUGGEST_THRESHOLD = 0.5;

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** a code is found when it stands alone in the text: «BLK 3» does not find «BLK 33», «Z1» does not find «Z12» */
function codesIn(codes: string[], text: string) {
  return codes.filter(code => {
    const pattern = code.trim().split(/[\s\-_.]+/).filter(Boolean).map(escapeRe).join("[\\s\\-_.]*");
    return pattern !== "" && new RegExp(`(?:^|[^A-Za-z0-9])${pattern}(?![0-9A-Za-z])`, "i").test(text);
  });
}

/**
 * The blocks a WBS text names, read against the project's own block register (the owner's order 18-12: «B10,B11& 12» is B10, B11 and B12).
 * - A register code ending in a number («B10», «BLK 03», «ب 7») is a prefix and a number; the text's tokens are compared by prefix (case, spaces and
 *   punctuation folded) and by number (Arabic-Indic digits as Latin, «03» = «3»).
 * - After a token, a list goes on with «,» «،» «&» «+» «and» «و»; a bare number there takes the prefix of the token before it («B11& 12» → B12).
 * - «B10-B12» / «B10-12» is a range, taken only when every block in it is in the register.
 * - A code with no number is found as it stands (the earlier rule).
 * What cannot be verified is named, never guessed: BLOCK_NOT_IN_REGISTER (a token with a register prefix whose number is not a block, or a range with
 * a gap), BLOCK_SCOPE_AMBIGUOUS (a token matching two blocks, a token that is also a zone code, or a block outside the zones the same text names).
 */
export function resolveBlockScope(text: string, units: Array<Pick<PlanUnit, "blockCode" | "zoneCode">>): { blocks: string[]; zones: string[]; review: SuggestionReview | null } {
  const source = toLatinDigits(text.normalize("NFKC"));
  const blockCodes = Array.from(new Set(units.map(unit => unit.blockCode))); const zoneCodes = Array.from(new Set(units.map(unit => unit.zoneCode)));
  const zonesOfBlock = new Map<string, Set<string>>();
  for (const unit of units) (zonesOfBlock.get(unit.blockCode) ?? zonesOfBlock.set(unit.blockCode, new Set()).get(unit.blockCode)!).add(unit.zoneCode);
  const fold = (value: string) => toLatinDigits(value.normalize("NFKC")).toUpperCase().replace(/[\s\-_.]+/g, "");
  // the register by prefix and number
  const numbered = new Map<string, string[]>(); const prefixes = new Set<string>(); const plain: string[] = [];
  for (const code of blockCodes) {
    const parts = toLatinDigits(code.normalize("NFKC")).trim().match(/^(.*?)[\s\-_.]*(\d+)$/);
    if (!parts || !fold(parts[1])) { plain.push(code); continue; }
    const key = `${fold(parts[1])}#${Number(parts[2])}`; prefixes.add(fold(parts[1]));
    (numbered.get(key) ?? numbered.set(key, []).get(key)!).push(code);
  }
  const zoneKeys = new Set(zoneCodes.map(fold));
  const found = new Set<string>(); const unknown: string[] = []; const ambiguous: string[] = [];
  const take = (prefix: string, number: number, raw: string) => {
    const codes = numbered.get(`${prefix}#${number}`) ?? [];
    if (codes.length === 1 && !zoneKeys.has(fold(codes[0]))) found.add(codes[0]);
    else if (codes.length > 1 || codes.length === 1) ambiguous.push(raw.trim());
    else unknown.push(raw.trim());
  };
  if (prefixes.size) {
    // a prefix is written letters with optional separators between them («BLK», «B L K» is not expected; «BLK-», «BLK » are)
    const alternatives = Array.from(prefixes).sort((a, b) => b.length - a.length).map(prefix => Array.from(prefix).map(escapeRe).join("[\\s\\-_.]?")).join("|");
    const END = "(?![\\p{N}]|(?!و)\\p{L})";
    const head = new RegExp(`(?<![\\p{L}\\p{N}])(${alternatives})[\\s\\-_.]*(\\d+)${END}`, "giu");
    const range = new RegExp(`^\\s*[-–]\\s*(?:(${alternatives})[\\s\\-_.]*)?(\\d+)${END}`, "iu");
    const list = new RegExp(`^(?:\\s*(?:,|،|&|\\+|\\band\\b|و)\\s*)+(?:(${alternatives})[\\s\\-_.]*)?(\\d+)${END}`, "iu");
    let consumed = 0;
    for (const match of Array.from(source.matchAll(head))) {
      if (match.index! < consumed) continue;
      let prefix = fold(match[1]); let last = Number(match[2]);
      take(prefix, last, match[0]);
      let at = match.index! + match[0].length;
      for (let guard = 0; guard < 200; guard += 1) {
        const rest = source.slice(at);
        const r = rest.match(range);
        if (r && (!r[1] || fold(r[1]) === prefix)) {
          const to = Number(r[2]);
          if (to > last && to - last <= 200) { const missing = []; for (let n = last + 1; n <= to; n += 1) if ((numbered.get(`${prefix}#${n}`) ?? []).length !== 1) missing.push(n);
            if (missing.length) unknown.push(`${match[1]}${last}-${to}`); else for (let n = last + 1; n <= to; n += 1) take(prefix, n, `${prefix}${n}`); }
          else unknown.push(`${match[1]}${last}${r[0].trim()}`);
          last = to; at += r[0].length; continue;
        }
        const l = rest.match(list);
        if (l) { if (l[1]) prefix = fold(l[1]); last = Number(l[2]); take(prefix, last, l[0].replace(/^[\s,،&+و]*(?:and\s*)?/i, "") || l[2]); at += l[0].length; continue; }
        break;
      }
      consumed = at;
    }
  }
  for (const code of codesIn(plain, source)) found.add(code);
  // in natural order, whatever order the villas were read in («B2» before «B10»)
  const natural = (x: string, y: string) => x.localeCompare(y, "en", { numeric: true });
  const blocks = blockCodes.filter(code => found.has(code)).sort(natural);
  const zones = codesIn(zoneCodes, source).sort(natural);
  // a block outside the zones the same text names: the text says two different things
  if (zones.length && blocks.length) for (const block of blocks) if (Array.from(zonesOfBlock.get(block) ?? []).some(zone => !zones.includes(zone))) ambiguous.push(block);
  const review: SuggestionReview | null = ambiguous.length ? { reason: "BLOCK_SCOPE_AMBIGUOUS", values: Array.from(new Set(ambiguous)) }
    : unknown.length ? { reason: "BLOCK_NOT_IN_REGISTER", values: Array.from(new Set(unknown)) } : null;
  return { blocks, zones, review };
}

/**
 * The platform's proposal for an activity not linked yet, for a person to review: the weight item whose name (Arabic or English) fits the activity's name
 * best, when the fit reaches the threshold; and the blocks the activity's code, name or WBS path names (read against the block register:
 * resolveBlockScope), else the zones it names, else all villas. A block reading that cannot be verified carries `review` (and is left out of «accept every
 * suggestion»). Never saved by itself.
 */
export function suggestActivityLinks(activities: PlanActivity[], definitions: PlanDefinition[], units: PlanUnit[], threshold = ACTIVITY_SUGGEST_THRESHOLD): LinkSuggestion[] {
  const items = new Map<string, { code: string; names: string[] }>();
  for (const definition of definitions) {
    const key = norm(definition.code);
    const entry = items.get(key) ?? items.set(key, { code: definition.code, names: [] }).get(key)!;
    for (const name of [definition.name, definition.nameEn]) if (name && !entry.names.includes(name)) entry.names.push(name);
  }
  const scopeOf = (activity: PlanActivity) => {
    const { blocks, zones, review } = resolveBlockScope(`${activity.code} ${activity.name} ${activity.wbsPath}`, units);
    return { scope: (blocks.length ? "blocks" : zones.length ? "zones" : "all") as LinkScope, scopeValues: blocks.length ? blocks : zones, review };
  };
  const out: LinkSuggestion[] = [];
  for (const activity of activities) {
    // by code first: an item code written alone in the activity's code or name («A031», «IP-012») is the link, score 1
    const byCode = Array.from(items.values()).filter(item => codesIn([item.code], `${activity.code} ${activity.name}`).length).map(item => item.code);
    if (byCode.length) { out.push({ activityId: activity.id, itemCodes: byCode, ...scopeOf(activity), score: 1, by: "code" }); continue; }
    let best: { code: string; score: number } | null = null;
    const label = activity.name.replace(/\b(?:z(?:one)?|blk|block)[\s\-_.]*\d{1,4}\b/gi, " ").trim();
    for (const item of Array.from(items.values())) for (const name of item.names) {
      const score = nameScore(name, label);
      if (!best || score > best.score) best = { code: item.code, score };
    }
    if (!best || best.score < threshold) continue;
    out.push({ activityId: activity.id, itemCodes: [best.code], ...scopeOf(activity), score: round(Math.min(1, best.score)), by: "name" });
  }
  return out;
}

export type LinkIssue = { activityId: string; problem: "UNKNOWN_ACTIVITY" | "UNKNOWN_ITEM" | "UNKNOWN_SCOPE_VALUE" | "SCOPE_VALUES_REQUIRED"; value?: string };
/** What makes a person's links unsavable — the whole save is refused when any is found, before anything is written. */
export function validateActivityLinks(links: Array<Pick<ActivityLink, "activityId" | "itemCodes" | "scope" | "scopeValues">>, known: { activityIds: Set<string>; definitions: PlanDefinition[]; units: PlanUnit[] }): LinkIssue[] {
  const items = new Set(known.definitions.map(definition => norm(definition.code)));
  const values: Record<Exclude<LinkScope, "all">, Set<string>> = {
    zones: new Set(known.units.map(unit => norm(unit.zoneCode))), blocks: new Set(known.units.map(unit => norm(unit.blockCode))), units: new Set(known.units.map(unit => norm(String(unit.unitNumber)))),
  };
  const issues: LinkIssue[] = [];
  for (const link of links) {
    if (!known.activityIds.has(link.activityId)) { issues.push({ activityId: link.activityId, problem: "UNKNOWN_ACTIVITY" }); continue; }
    if (!link.itemCodes.length) continue; // an empty link removes it
    for (const code of link.itemCodes) if (!items.has(norm(code))) issues.push({ activityId: link.activityId, problem: "UNKNOWN_ITEM", value: code });
    if (link.scope === "all") continue;
    if (!link.scopeValues.length) { issues.push({ activityId: link.activityId, problem: "SCOPE_VALUES_REQUIRED" }); continue; }
    for (const value of link.scopeValues) if (!values[link.scope].has(norm(value))) issues.push({ activityId: link.activityId, problem: "UNKNOWN_SCOPE_VALUE", value });
  }
  return issues;
}

