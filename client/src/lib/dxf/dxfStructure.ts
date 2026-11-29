// Q-74 part 1: linking a drawing that carries NO numbers in it (a vector PDF whose digits are outlines, not text). The text matcher (dxfMatch.ts) links
// nothing there, and rule 5 forbids guessing from geometry — so the structure only ever PROPOSES, and a person confirms:
//   1. shapes much larger than a villa (a page frame, a title box) are set aside;
//   2. the rest are grouped into blocks by touching or near-touching (a gap under one villa width);
//   3. a group is matched to a project block by its COUNT of shapes = the block's count of villas: one group and one block of that count is automatic; equal
//      counts need ONE choice by the person (which block this group is); a count no block has is refused, never guessed;
//   4. inside a block the villas take the numbering of two (or more) facing rows: row i, left to right, gets the block's numbers i, i+R, i+2R… (a block of two
//      rows of seven: 455,457…467 above and 456,458…468 below), and the person may mirror the direction or swap which row is lowest.
// Nothing here is confirmed, saved or sent anywhere: the result is a list of proposals the person confirms block by block.
import type { DxfDrawing, DxfPolygon } from "./dxfReader";

export type StructUnit = { id: string; code: string; blockCode: string | null };
export type ShapeGroup = { id: string; polygonIds: string[]; rows: string[][]; /** the group's centre and size, in drawing units (the order the blocks are laid out in is read from them) */ cx: number; cy: number; width: number; height: number };
export type Verdict =
  | { state: "ready"; blockCode: string; chosen: boolean; /** found from the order the blocks are laid out in, not from a count alone */ inferred?: boolean }
  | { state: "choose"; candidates: string[] }
  | { state: "refused"; reason: "no_block_of_this_size" | "rows_uneven" | "no_block_field" | "numbers_missing" };
export type Flips = { mirror: boolean; swapRows: boolean };

type Box = { id: string; minX: number; minY: number; maxX: number; maxY: number; cx: number; cy: number; width: number; height: number; area: number };

function boxOf(polygon: DxfPolygon): Box {
  const xs = polygon.points.map(point => point.x); const ys = polygon.points.map(point => point.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs); const minY = Math.min(...ys); const maxY = Math.max(...ys);
  return { id: polygon.id, minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, width: maxX - minX, height: maxY - minY, area: (maxX - minX) * (maxY - minY) };
}
const median = (values: number[]): number => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] ?? 0; };

/** The villa number in a unit's code: its last run of digits. */
export function numberOfCode(code: string): number | null {
  const runs = code.match(/\d+/g);
  if (!runs) return null;
  const n = Number(runs[runs.length - 1]);
  return Number.isInteger(n) ? n : null;
}

/** Rows of a group, top to bottom (larger y first: a drawing's y grows upward), each left to right. */
function rowsOf(boxes: Box[]): string[][] {
  const tolerance = median(boxes.map(box => box.height)) * 0.5;
  const sorted = [...boxes].sort((a, b) => b.cy - a.cy);
  const rows: Box[][] = [];
  for (const box of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last[0]!.cy - box.cy) <= tolerance) last.push(box); else rows.push([box]);
  }
  return rows.map(row => row.sort((a, b) => a.cx - b.cx).map(box => box.id));
}

/** Setting aside the shapes far larger than a villa, then grouping the rest into blocks. Deterministic: groups are numbered from the top-left. */
export function groupShapes(drawing: DxfDrawing): { groups: ShapeGroup[]; setAside: string[] } {
  const boxes = drawing.polygons.map(boxOf).filter(box => box.width > 0 && box.height > 0);
  if (!boxes.length) return { groups: [], setAside: [] };
  const typical = median(boxes.map(box => box.area));
  const kept = boxes.filter(box => box.area <= typical * 6);
  const setAside = boxes.filter(box => box.area > typical * 6).map(box => box.id);
  const reach = median(kept.map(box => box.width)); // a gap under one villa width joins two shapes into one block
  const cell = Math.max(reach, 1e-6);
  const grid = new Map<string, number[]>();
  kept.forEach((box, index) => { const key = `${Math.floor(box.cx / cell)},${Math.floor(box.cy / cell)}`; (grid.get(key) ?? grid.set(key, []).get(key)!).push(index); });
  const parent = kept.map((_, index) => index);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]!]!; i = parent[i]!; } return i; };
  const near = (a: Box, b: Box) => Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX)) <= reach && Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY)) <= reach;
  kept.forEach((box, i) => {
    const gx = Math.floor(box.cx / cell); const gy = Math.floor(box.cy / cell);
    for (let dx = -2; dx <= 2; dx += 1) for (let dy = -2; dy <= 2; dy += 1) for (const j of grid.get(`${gx + dx},${gy + dy}`) ?? []) if (j > i && near(box, kept[j]!)) parent[find(j)] = find(i);
  });
  const byRoot = new Map<number, Box[]>();
  kept.forEach((box, i) => { const root = find(i); (byRoot.get(root) ?? byRoot.set(root, []).get(root)!).push(box); });
  const groups = Array.from(byRoot.values())
    .sort((a, b) => Math.max(...b.map(box => box.cy)) - Math.max(...a.map(box => box.cy)) || Math.min(...a.map(box => box.cx)) - Math.min(...b.map(box => box.cx)))
    .map((members, index): ShapeGroup => {
      const minX = Math.min(...members.map(box => box.minX)); const maxX = Math.max(...members.map(box => box.maxX)); const minY = Math.min(...members.map(box => box.minY)); const maxY = Math.max(...members.map(box => box.maxY));
      return { id: `G${index + 1}`, polygonIds: members.map(box => box.id), rows: rowsOf(members), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, width: maxX - minX, height: maxY - minY };
    });
  return { groups, setAside };
}

type Block = { code: string; unitIds: string[]; firstNumber: number };
/** The project's blocks, each with its villas in ascending number; a block with a missing or repeated number is left out (named by `numbersMissing`). */
export function blocksOf(units: StructUnit[]): { blocks: Block[]; numbersMissing: string[]; hasBlockField: boolean } {
  const byBlock = new Map<string, Array<{ id: string; n: number | null }>>();
  for (const unit of units) if (unit.blockCode) (byBlock.get(unit.blockCode) ?? byBlock.set(unit.blockCode, []).get(unit.blockCode)!).push({ id: unit.id, n: numberOfCode(unit.code) });
  const blocks: Block[] = []; const numbersMissing: string[] = [];
  for (const [code, list] of Array.from(byBlock.entries())) {
    const numbers = list.map(entry => entry.n);
    if (numbers.some(n => n === null) || new Set(numbers).size !== numbers.length) { numbersMissing.push(code); continue; }
    const sortedList = [...list].sort((a, b) => a.n! - b.n!);
    blocks.push({ code, unitIds: sortedList.map(entry => entry.id), firstNumber: sortedList[0]!.n! });
  }
  return { blocks: blocks.sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })), numbersMissing, hasBlockField: byBlock.size > 0 };
}

/**
 * Q-74 part 1, learning the order: project blocks are numbered in the order they were laid out (block 1 holds villas 1…n1, block 2 the next n2…). Read the
 * groups in each plausible scan — bands left to right or right to left, top down or bottom up, straight or snake, rows of blocks or columns of blocks (16 ways) —
 * and keep a scan only if the sizes of the groups, in that order, are exactly the sizes of the project's blocks in their number order. A person's choice of block
 * for a group (an anchor) removes the scans that disagree with it. A group is then given its block only where every scan left standing agrees.
 */
function scanOrders(groups: ShapeGroup[]): ShapeGroup[][] {
  const orders: ShapeGroup[][] = []; const seen = new Set<string>();
  for (const byColumn of [false, true]) {
    const band = (group: ShapeGroup) => (byColumn ? group.cx : group.cy);
    const along = (group: ShapeGroup) => (byColumn ? group.cy : group.cx);
    const tolerance = median(groups.map(group => (byColumn ? group.width : group.height))) * 0.6;
    const sorted = [...groups].sort((a, b) => band(a) - band(b));
    const bands: ShapeGroup[][] = [];
    for (const group of sorted) { const last = bands[bands.length - 1]; if (last && Math.abs(band(last[0]!) - band(group)) <= tolerance) last.push(group); else bands.push([group]); }
    for (const bandsDescending of [false, true]) for (const firstAscending of [true, false]) for (const snake of [false, true]) {
      const ordered = bandsDescending ? [...bands].reverse() : bands;
      const list = ordered.flatMap((members, index) => { const ascending = snake && index % 2 === 1 ? !firstAscending : firstAscending; return [...members].sort((a, b) => (ascending ? along(a) - along(b) : along(b) - along(a))); });
      const key = list.map(group => group.id).join(",");
      if (!seen.has(key)) { seen.add(key); orders.push(list); }
    }
  }
  return orders;
}

function inferBlocksByOrder(groups: ShapeGroup[], blocks: Block[], chosen: Record<string, string>): Record<string, string> {
  if (groups.length < 2 || groups.length !== blocks.length) return {};
  const unitsOf = new Map(blocks.map(block => [block.code, block.unitIds.length]));
  const byFirstVilla = [...blocks].sort((a, b) => a.firstNumber - b.firstNumber);
  const standing = scanOrders(groups).filter(order => order.every((group, i) => group.polygonIds.length === byFirstVilla[i]!.unitIds.length && unitsOf.has(byFirstVilla[i]!.code))
    && Object.entries(chosen).every(([groupId, code]) => { const at = order.findIndex(group => group.id === groupId); return at < 0 || byFirstVilla[at]!.code === code; }));
  if (!standing.length) return {};
  const out: Record<string, string> = {};
  for (const group of groups) {
    const codes = new Set(standing.map(order => byFirstVilla[order.findIndex(entry => entry.id === group.id)]!.code));
    if (codes.size === 1) out[group.id] = Array.from(codes)[0]!;
  }
  return out;
}

const evenRows = (group: ShapeGroup) => group.rows.length > 0 && group.rows.every(row => row.length === group.rows[0]!.length);

/**
 * The verdict for every group. `chosen` maps a group to the block the person named. A group is automatic only when it and one project block are the only
 * ones of their count; equal counts ask for one choice (and a block already chosen for another group is no longer offered).
 */
export function matchGroups(groups: ShapeGroup[], units: StructUnit[], chosen: Record<string, string> = {}): Record<string, Verdict> {
  const { blocks, numbersMissing, hasBlockField } = blocksOf(units);
  const verdicts: Record<string, Verdict> = {};
  const taken = new Set(Object.values(chosen));
  const inferred = hasBlockField ? inferBlocksByOrder(groups, blocks, chosen) : {};
  for (const group of groups) {
    const size = group.polygonIds.length;
    if (!hasBlockField) { verdicts[group.id] = { state: "refused", reason: "no_block_field" }; continue; }
    const named = chosen[group.id];
    const sameSize = blocks.filter(block => block.unitIds.length === size);
    if (named) {
      const block = blocks.find(entry => entry.code === named);
      verdicts[group.id] = block && block.unitIds.length === size && evenRows(group) ? { state: "ready", blockCode: named, chosen: true } : { state: "refused", reason: evenRows(group) ? "no_block_of_this_size" : "rows_uneven" };
      continue;
    }
    if (!sameSize.length) { verdicts[group.id] = { state: "refused", reason: numbersMissing.length ? "numbers_missing" : "no_block_of_this_size" }; continue; }
    if (!evenRows(group)) { verdicts[group.id] = { state: "refused", reason: "rows_uneven" }; continue; }
    if (inferred[group.id]) { verdicts[group.id] = { state: "ready", blockCode: inferred[group.id]!, chosen: false, inferred: true }; continue; }
    const groupsOfSize = groups.filter(entry => entry.polygonIds.length === size).length;
    if (sameSize.length === 1 && groupsOfSize === 1 && !taken.has(sameSize[0]!.code)) verdicts[group.id] = { state: "ready", blockCode: sameSize[0]!.code, chosen: false };
    else verdicts[group.id] = { state: "choose", candidates: sameSize.filter(block => !taken.has(block.code)).map(block => block.code) };
  }
  return verdicts;
}

/** The proposed links of one group in its block: row i (left to right) takes the block's numbers i, i+R, i+2R… */
export function linksOf(group: ShapeGroup, block: Block, flips: Flips = { mirror: false, swapRows: false }): Array<{ polygonId: string; unitId: string }> {
  if (!evenRows(group) || block.unitIds.length !== group.polygonIds.length) return [];
  const rows = flips.swapRows ? [...group.rows].reverse() : group.rows;
  const links: Array<{ polygonId: string; unitId: string }> = [];
  rows.forEach((row, i) => (flips.mirror ? [...row].reverse() : row).forEach((polygonId, k) => links.push({ polygonId, unitId: block.unitIds[i + rows.length * k]! })));
  return links;
}

/** Every proposal the structure makes, from the verdicts: [group id] → its links (only `ready` groups). */
export function proposalsOf(groups: ShapeGroup[], units: StructUnit[], verdicts: Record<string, Verdict>, flips: Record<string, Flips> = {}): Record<string, Array<{ polygonId: string; unitId: string }>> {
  const { blocks } = blocksOf(units);
  const out: Record<string, Array<{ polygonId: string; unitId: string }>> = {};
  for (const group of groups) {
    const verdict = verdicts[group.id];
    if (verdict?.state !== "ready") continue;
    const block = blocks.find(entry => entry.code === verdict.blockCode);
    if (block) out[group.id] = linksOf(group, block, flips[group.id]);
  }
  return out;
}
