// Q-74 part 1. A synthetic drawing with NO texts: 58 blocks of two facing rows (7 or more shapes per row), 1,230 villas, blocks separated by roads wider than a villa,
// plus a page frame and a title box. Block sizes repeat (they must: 58 blocks hold 1,230 villas), so most groups need ONE choice — never a guess.
import { describe, expect, it } from "vitest";
import type { DxfDrawing, DxfPolygon } from "./dxfReader";
import { blocksOf, groupShapes, linksOf, matchGroups, numberOfCode, proposalsOf, type StructUnit } from "./dxfStructure";

const square = (id: string, x: number, y: number, w = 10, h = 10): DxfPolygon => ({ id, layer: "PDF", points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], source: "lwpolyline" });
/** 58 blocks of two rows: sizes 22 and 20 alternate (1,218 villas) and the first six even-numbered blocks grow by 2 to reach 1,230. */
function sizes(): number[] { const list = Array.from({ length: 58 }, (_, i) => (i % 2 === 0 ? 22 : 20)); let sum = list.reduce((a, b) => a + b, 0); for (let i = 0; sum < 1230; i += 2) { list[i]! += 2; sum += 2; } return list; }

function build() {
  const polygons: DxfPolygon[] = [square("frame", -50, -50, 5000, 4000)];
  const units: StructUnit[] = [];
  let next = 1; let n = 0;
  sizes().forEach((size, blockIndex) => {
    const perRow = size / 2; const originX = (blockIndex % 8) * 300; const originY = Math.floor(blockIndex / 8) * 60; // a road wider than a villa between blocks
    const code = `BLK ${String(blockIndex + 1).padStart(2, "0")}`;
    for (let i = 0; i < size; i += 1) units.push({ id: `u${next + i}`, code: String(next + i), blockCode: code });
    // top row gets next, next+2…; bottom row next+1, next+3… (left to right)
    for (let k = 0; k < perRow; k += 1) { polygons.push(square(`s${n++}`, originX + k * 11, originY + 11)); polygons.push(square(`s${n++}`, originX + k * 11, originY)); }
    next += size;
  });
  polygons.push(square("title", 0, 3000, 600, 80));
  const drawing: DxfDrawing = { layers: ["PDF"], polygons, texts: [], warnings: [], ignoredEntities: {} };
  return { drawing, units };
}

describe("Q-74 part 1: the structure of a drawing with no texts", () => {
  it("sets the page frame and the title box aside and finds the 58 blocks", () => {
    const { drawing } = build();
    const { groups, setAside } = groupShapes(drawing);
    expect(setAside.sort()).toEqual(["frame", "title"]);
    expect(groups).toHaveLength(58);
    expect(groups.reduce((sum, group) => sum + group.polygonIds.length, 0)).toBe(1230);
    expect(groups.every(group => group.rows.length === 2)).toBe(true);
  });

  it("the order the blocks are laid out in gives every block with NO click when the sizes in that order are the project's sizes: 1,230 links, none wrong", () => {
    const { drawing, units } = build();
    const { groups } = groupShapes(drawing);
    const verdicts = matchGroups(groups, units);
    expect(Object.values(verdicts).every(v => v.state === "ready" && v.inferred === true)).toBe(true);
    const links = Object.values(proposalsOf(groups, units, verdicts)).flat();
    expect(links).toHaveLength(1230);
    expect(new Set(links.map(link => link.unitId)).size).toBe(1230); // no villa twice
    expect(new Set(links.map(link => link.polygonId)).size).toBe(1230); // no shape twice
    // the construction put villa (2k+1) on the top row and (2k+2) below it: shape s{2m} is top, s{2m+1} bottom
    expect(links.find(link => link.polygonId === "s0")!.unitId).toBe("u1");
    expect(links.find(link => link.polygonId === "s1")!.unitId).toBe("u2");
    expect(links.find(link => link.polygonId === "s2")!.unitId).toBe("u3");
    // every shape is on the villa its block holds: shape index → block by the cumulative sizes
    for (const group of groups) { const verdict = verdicts[group.id]!; if (verdict.state !== "ready") continue; const first = Math.min(...group.polygonIds.filter(id => id.startsWith("s")).map(id => Number(id.slice(1)))); expect(verdict.blockCode).toBe(`BLK ${String(blockIndexOf({ polygonIds: [`s${first}`] }) + 1).padStart(2, "0")}`); }
  });

  it("equal block sizes cannot be told apart by the order alone: nothing is inferred until the person anchors blocks, and then only where every reading agrees", () => {
    const polygons: DxfPolygon[] = []; const units: StructUnit[] = []; let next = 1; let n = 0;
    for (let b = 0; b < 6; b += 1) {
      const originX = (b % 3) * 300; const originY = -Math.floor(b / 3) * 60; // 2 bands of 3 blocks; the first band is the top one (larger y)
      for (let k = 0; k < 2; k += 1) { polygons.push(square(`s${n++}`, originX + k * 11, originY + 11)); polygons.push(square(`s${n++}`, originX + k * 11, originY)); }
      for (let i = 0; i < 4; i += 1) units.push({ id: `u${next + i}`, code: String(next + i), blockCode: `BLK ${b + 1}` });
      next += 4;
    }
    const { groups } = groupShapes({ layers: [], polygons, texts: [], warnings: [], ignoredEntities: {} });
    const at = (index: number) => groups.find(group => group.polygonIds.includes(`s${index * 4}`))!; // the group built as block index
    const none = matchGroups(groups, units);
    expect(Object.values(none).every(v => v.state === "choose")).toBe(true);
    const anchored = matchGroups(groups, units, { [at(0).id]: "BLK 1", [at(1).id]: "BLK 2", [at(3).id]: "BLK 4" });
    expect(Object.values(anchored).every(v => v.state === "ready")).toBe(true);
    expect((anchored[at(5).id] as { blockCode: string }).blockCode).toBe("BLK 6");
    expect((anchored[at(4).id] as { blockCode: string }).blockCode).toBe("BLK 5");
  });

  it("when the groups are not as many as the project's blocks, the order is not used: each group asks for its choice", () => {
    const { drawing, units } = build();
    const dropped = { ...drawing, polygons: drawing.polygons.filter(polygon => !(polygon.id.startsWith("s") && Number(polygon.id.slice(1)) < 24)) }; // block 1’s 24 shapes are missing from the drawing
    const { groups } = groupShapes(dropped);
    expect(groups).toHaveLength(57);
    expect(Object.values(matchGroups(groups, units)).some(v => v.state === "ready" && v.inferred)).toBe(false);
  });

  it("a group whose count no block has is refused, not guessed — and its neighbours still link", () => {
    const { drawing, units } = build();
    drawing.polygons.push(square("x1", 2400, 3200), square("x2", 2411, 3200), square("x3", 2422, 3200)); // a block of 3 (odd, one row of three)
    const { groups } = groupShapes(drawing);
    const odd = groups.find(group => group.polygonIds.includes("x1"))!;
    const verdicts = matchGroups(groups, units);
    expect(verdicts[odd.id]).toEqual({ state: "refused", reason: "no_block_of_this_size" });
    expect(proposalsOf(groups, units, verdicts)[odd.id]).toBeUndefined();
  });

  it("one group and one block of their count is automatic, and mirroring the direction reverses each row", () => {
    const polygons = [square("a", 0, 11), square("b", 11, 11), square("c", 0, 0), square("d", 11, 0)];
    const drawing: DxfDrawing = { layers: [], polygons, texts: [], warnings: [], ignoredEntities: {} };
    const units: StructUnit[] = ["455", "456", "457", "458"].map(code => ({ id: `u${code}`, code, blockCode: "BLK 07" }));
    const { groups } = groupShapes(drawing);
    const verdicts = matchGroups(groups, units);
    expect(verdicts[groups[0]!.id]).toEqual({ state: "ready", blockCode: "BLK 07", chosen: false });
    const block = blocksOf(units).blocks[0]!;
    const byShape = (flips?: Parameters<typeof linksOf>[2]) => Object.fromEntries(linksOf(groups[0]!, block, flips).map(link => [link.polygonId, link.unitId]));
    expect(byShape()).toEqual({ a: "u455", b: "u457", c: "u456", d: "u458" }); // top row 455,457 — bottom row 456,458
    expect(byShape({ mirror: true, swapRows: false })).toEqual({ a: "u457", b: "u455", c: "u458", d: "u456" });
    expect(byShape({ mirror: false, swapRows: true })).toEqual({ c: "u455", d: "u457", a: "u456", b: "u458" });
  });

  it("without a block field on the villas, or with uneven rows, nothing is proposed", () => {
    const { drawing } = build();
    const { groups } = groupShapes(drawing);
    const noBlocks = matchGroups(groups, [{ id: "u1", code: "1", blockCode: null }]);
    expect(Object.values(noBlocks).every(v => v.state === "refused" && v.reason === "no_block_field")).toBe(true);
    const uneven = groupShapes({ layers: [], polygons: [square("a", 0, 11), square("b", 11, 11), square("c", 0, 0)], texts: [], warnings: [], ignoredEntities: {} });
    expect(matchGroups(uneven.groups, ["1", "2", "3"].map(code => ({ id: code, code, blockCode: "B" })))[uneven.groups[0]!.id]).toEqual({ state: "refused", reason: "rows_uneven" });
  });

  it("the number of a code is its last run of digits", () => {
    expect(numberOfCode("B1-U-0042")).toBe(42);
    expect(numberOfCode("villa")).toBeNull();
  });
});

/** Which block (index) the group's first shape was built in: shape index → block by the cumulative sizes. */
function blockIndexOf(group: { polygonIds: string[] }): number {
  const shapeNumbers = group.polygonIds.filter(id => id.startsWith("s")).map(id => Number(id.slice(1)));
  const first = Math.min(...shapeNumbers);
  let total = 0;
  for (const [index, size] of Array.from(sizes().entries())) { total += size; if (first < total) return index; }
  return -1;
}
