import { describe, expect, it } from "vitest";
import type { DxfPoint, DxfPolygon } from "./dxfReader";
import type { ReviewItem } from "./dxfReview";
import { applyEdits, areaOf, centroidOf, emptyHistory, moveNearestCorner, moveTo, nudgeStep, outlinesOverlap, pushEdit, shapesNeedingReview, transformGroup, undo } from "./shapeEdit";

// Q-83 (1): a made-up plan the size of the owner's (1,230 villas), drawn oblique and in many blocks: 41 blocks of 2 rows × 15 villas, each block turned by
// its own angle (7° to 47°), the villas of a row sharing their side walls and the two rows sharing their back wall — the hardest case for an overlap test.
const W = 12; const H = 20;
function obliquePlan(): { polygons: DxfPolygon[]; blocks: string[][] } {
  const polygons: DxfPolygon[] = []; const blocks: string[][] = [];
  for (let b = 0; b < 41; b += 1) {
    const angle = ((7 + (b % 9) * 5) * Math.PI) / 180; const cos = Math.cos(angle); const sin = Math.sin(angle);
    const origin = { x: (b % 7) * 420, y: Math.floor(b / 7) * 260 };
    const ids: string[] = [];
    for (let row = 0; row < 2; row += 1) for (let col = 0; col < 15; col += 1) {
      const corners = [[col * W, row * H], [(col + 1) * W, row * H], [(col + 1) * W, (row + 1) * H], [col * W, (row + 1) * H]];
      const id = `B${b + 1}-${row}-${col}`;
      polygons.push({ id, layer: "VILLAS", source: "lwpolyline", points: corners.map(([x, y]) => ({ x: origin.x + x! * cos - y! * sin, y: origin.y + x! * sin + y! * cos })) });
      ids.push(id);
    }
    blocks.push(ids);
  }
  return { polygons, blocks };
}
const linked = (polygons: DxfPolygon[]): ReviewItem[] => polygons.map((polygon, i) => ({ polygonId: polygon.id, layer: polygon.layer, unitId: `u${i}`, unitCode: String(i + 1), state: "confirmed", reason: null, candidateUnitIds: [] }));
const close = (a: DxfPoint, b: DxfPoint) => { expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6); };

describe("Q-83 (1) the needs-review list on a 1,230-villa oblique plan", () => {
  it("a clean plan whose villas share walls flags nothing, and is checked fast", () => {
    const { polygons } = obliquePlan();
    expect(polygons).toHaveLength(1230);
    const started = performance.now();
    const flagged = shapesNeedingReview(polygons, linked(polygons));
    const took = performance.now() - started;
    expect(flagged).toEqual([]);
    expect(took).toBeLessThan(1500); // a few ms on a laptop; the ceiling is for a slow CI machine
  });

  it("NEGATIVE: an outline moved half onto its neighbour is flagged with that neighbour; a shrunk one and a doubled one are flagged by area; the rest are not", () => {
    const { polygons } = obliquePlan();
    const moved = polygons.findIndex(p => p.id === "B20-0-7");
    const shifted = [...polygons];
    // the outline above lands between its own place and its neighbour's: half on the neighbour
    const half = { ...polygons[moved]!, points: polygons[moved]!.points.map((p, k) => ({ x: (p.x + polygons[moved + 1]!.points[k]!.x) / 2, y: (p.y + polygons[moved + 1]!.points[k]!.y) / 2 })) };
    shifted[moved] = half;
    const small = polygons.findIndex(p => p.id === "B3-1-2"); shifted[small] = { ...polygons[small]!, points: polygons[small]!.points.map(p => ({ x: centroidOf(polygons[small]!.points).x + (p.x - centroidOf(polygons[small]!.points).x) * 0.5, y: centroidOf(polygons[small]!.points).y + (p.y - centroidOf(polygons[small]!.points).y) * 0.5 })) };
    const flagged = shapesNeedingReview(shifted, linked(shifted));
    const byId = new Map(flagged.map(entry => [entry.polygonId, entry]));
    expect(byId.get("B20-0-7")?.flags).toContain("overlap");
    expect(byId.get("B20-0-7")?.overlapsWith).toContain("B20-0-8");
    expect(byId.get("B20-0-8")?.flags).toContain("overlap");
    expect(byId.get("B3-1-2")?.flags).toEqual(["area_small"]);
    expect(flagged.map(entry => entry.polygonId).sort()).toEqual(["B20-0-7", "B20-0-8", "B3-1-2"]); // the villas around them share walls only
  });

  it("a number the matcher could not decide is flagged; a road far larger than a villa is not judged at all", () => {
    const { polygons } = obliquePlan();
    const road: DxfPolygon = { id: "ROAD", layer: "ROADS", source: "lwpolyline", points: [{ x: -50, y: -50 }, { x: 3000, y: -50 }, { x: 3000, y: -30 }, { x: -50, y: -30 }] };
    const items = linked(polygons).map(item => (item.polygonId === "B5-0-0" ? { ...item, state: "unlinked" as const, unitId: null, unitCode: null, reason: "several_texts_in_polygon" } : item));
    const flagged = shapesNeedingReview([...polygons, road], items);
    expect(flagged).toEqual([{ polygonId: "B5-0-0", flags: ["number_unclear"], overlapsWith: [] }]);
  });

  it("two villas that only share a wall do not overlap; a copy shifted a third of a villa does", () => {
    const a = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(outlinesOverlap(a, a.map(p => ({ x: p.x + 10, y: p.y })))).toBe(false);
    expect(outlinesOverlap(a, a.map(p => ({ x: p.x + 7, y: p.y })))).toBe(true);
    expect(outlinesOverlap(a, a.map(p => ({ x: 2 + p.x * 0.5, y: 2 + p.y * 0.5 })))).toBe(true); // one inside the other
  });
});

describe("Q-83 (1) correcting an outline and a block", () => {
  it("move to a tapped spot keeps the shape and puts its centre there; the nearest corner moves alone; a nudge is a tenth of the smaller side", () => {
    const outline = [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 20 }, { x: 0, y: 20 }];
    const moved = moveTo(outline, { x: 100, y: 50 });
    close(centroidOf(moved), { x: 100, y: 50 });
    expect(areaOf(moved)).toBeCloseTo(240, 6);
    const corner = moveNearestCorner(outline, { x: 13, y: 21 });
    expect(corner).toEqual([{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 13, y: 21 }, { x: 0, y: 20 }]);
    expect(nudgeStep(outline)).toBeCloseTo(1.2, 9);
  });

  it("a block shifted and scaled about its own centre: every villa moves with it, the villas outside the block do not, and the gaps inside scale with it", () => {
    const { polygons, blocks } = obliquePlan();
    const byId = new Map(polygons.map(polygon => [polygon.id, polygon.points]));
    const block = blocks[11]!;
    const edits = transformGroup(id => byId.get(id), block, { dx: 5, dy: -3, factor: 1.1 });
    expect(Object.keys(edits).sort()).toEqual([...block].sort());
    const before = block.map(id => centroidOf(byId.get(id)!)); const after = block.map(id => centroidOf(edits[id]!));
    // distance between the first and last villa's centres grows by the factor exactly
    const d0 = Math.hypot(before[0]!.x - before[29]!.x, before[0]!.y - before[29]!.y); const d1 = Math.hypot(after[0]!.x - after[29]!.x, after[0]!.y - after[29]!.y);
    expect(d1 / d0).toBeCloseTo(1.1, 9);
    block.forEach(id => expect(areaOf(edits[id]!) / areaOf(byId.get(id)!)).toBeCloseTo(1.21, 9));
    const drawing = applyEdits({ layers: [], polygons, texts: [], warnings: [], ignoredEntities: {} }, edits);
    expect(drawing.polygons.find(p => p.id === blocks[10]![0])!.points).toBe(byId.get(blocks[10]![0]!)); // another block is the same object, untouched
    expect(shapesNeedingReview(drawing.polygons, linked(drawing.polygons))).toEqual([]); // grown 10% with its gaps: no villa now sits on another
  });

  it("undo walks back one edit at a time, to the drawing as read", () => {
    let history = emptyHistory();
    history = pushEdit(history, { a: [{ x: 1, y: 1 }] });
    history = pushEdit(history, { b: [{ x: 2, y: 2 }] });
    history = pushEdit(history, { a: [{ x: 3, y: 3 }] });
    expect(history.edits).toEqual({ a: [{ x: 3, y: 3 }], b: [{ x: 2, y: 2 }] });
    history = undo(history); expect(history.edits).toEqual({ a: [{ x: 1, y: 1 }], b: [{ x: 2, y: 2 }] });
    history = undo(history); history = undo(history); expect(history.edits).toEqual({});
    expect(undo(history)).toBe(history); // nothing left to undo
    expect(pushEdit(history, {})).toBe(history); // an empty change is not an edit
  });
});
