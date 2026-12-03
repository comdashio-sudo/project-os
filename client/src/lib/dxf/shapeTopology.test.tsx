import { describe, expect, it } from "vitest";
import type { DxfDrawing, DxfPoint, DxfPolygon } from "./dxfReader";
import type { ReviewItem } from "./dxfReview";
import { addedShapeId, applyEdits, areaOf, syncItems } from "./shapeEdit";
import { mergeEdit, mergeOutlines, splitEdit, splitOutline } from "./shapeTopology";

// Q-83 (5): merging two villa outlines into one and splitting one in two, on made-up shapes (no real plan).
const rect = (x: number, y: number, w: number, h: number): DxfPoint[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const turn = (points: DxfPoint[], degrees: number): DxfPoint[] => { const a = (degrees * Math.PI) / 180; return points.map(p => ({ x: 100 + p.x * Math.cos(a) - p.y * Math.sin(a), y: 50 + p.x * Math.sin(a) + p.y * Math.cos(a) })); };
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

describe("Q-83 (5) merging two outlines", () => {
  it("two halves of a villa that share a wall become one rectangle with four corners (the shared wall is gone)", () => {
    const result = mergeOutlines(rect(0, 0, 10, 12), rect(10, 0, 10, 12));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points).toHaveLength(4);
    expect(areaOf(result.points)).toBeCloseTo(240, 6);
  });

  it("the same on an oblique plan (turned 33°), and with the shapes drawn in opposite directions", () => {
    const result = mergeOutlines(turn(rect(0, 0, 10, 12), 33), turn(rect(10, 0, 10, 12), 33).reverse());
    expect(result.ok && result.points.length).toBe(4);
    expect(result.ok && areaOf(result.points)).toBeCloseTo(240, 6);
  });

  it("a villa drawn over part of its neighbour: the outline of both, the overlap counted once", () => {
    const result = mergeOutlines(rect(0, 0, 10, 10), rect(6, 0, 10, 10));
    expect(result.ok && result.points.length).toBe(4);
    expect(result.ok && areaOf(result.points)).toBeCloseTo(160, 6);
  });

  it("a shorter shape against part of a wall makes an L with six corners", () => {
    const result = mergeOutlines(rect(0, 0, 10, 20), rect(10, 0, 6, 8));
    expect(result.ok && result.points.length).toBe(6);
    expect(result.ok && areaOf(result.points)).toBeCloseTo(248, 6);
  });

  it("NEGATIVE: shapes apart, or meeting only at a corner, are not merged", () => {
    expect(mergeOutlines(rect(0, 0, 10, 10), rect(30, 0, 10, 10))).toEqual({ ok: false, code: "NOT_TOUCHING" });
    expect(mergeOutlines(rect(0, 0, 10, 10), rect(10, 10, 10, 10))).toEqual({ ok: false, code: "NOT_TOUCHING" });
  });
});

describe("Q-83 (5) splitting one outline", () => {
  it("a villa drawn as one with its neighbour (24 × 10) is cut across its long side at the tap: the larger piece first", () => {
    const result = splitOutline(rect(0, 0, 24, 10), { x: 14, y: 5 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pieces.map(piece => piece.length)).toEqual([4, 4]);
    expect(areaOf(result.pieces[0])).toBeCloseTo(140, 6);
    expect(areaOf(result.pieces[1])).toBeCloseTo(100, 6);
  });

  it("on an oblique villa the cut is across the villa, not along the page", () => {
    const outline = turn(rect(0, 0, 24, 10), 38);
    const centre = turn([{ x: 12, y: 5 }], 38)[0]!;
    const result = splitOutline(outline, centre);
    expect(result.ok && result.pieces.map(piece => areaOf(piece))).toEqual([expect.closeTo(120, 6), expect.closeTo(120, 6)]);
  });

  it("NEGATIVE: a tap beyond the villa misses; a tap on its very end is a sliver; a cut through both arms of a bent outline is refused", () => {
    expect(splitOutline(rect(0, 0, 24, 10), { x: 30, y: 5 })).toEqual({ ok: false, code: "CUT_MISSES" });
    expect(splitOutline(rect(0, 0, 24, 10), { x: 0.5, y: 5 })).toEqual({ ok: false, code: "CUT_TOO_THIN" });
    const u: DxfPoint[] = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 20 }, { x: 22, y: 20 }, { x: 22, y: 6 }, { x: 8, y: 6 }, { x: 8, y: 20 }, { x: 0, y: 20 }];
    expect(splitOutline(u, { x: 15, y: 12 }, { x: 1, y: 0 })).toEqual({ ok: false, code: "CUT_BENT_OUTLINE" });
  });
});

describe("Q-83 (5) who keeps the shape and the link", () => {
  const shapes: Record<string, DxfPoint[]> = { a: rect(0, 0, 10, 12), b: rect(10, 0, 10, 12) };
  const linked = { state: "confirmed", unitId: "unit-7" };
  it("the merged outline keeps the id of the shape linked to a villa; the other is taken away", () => {
    const result = mergeEdit({ chosenId: "a", tappedId: "b", pointsOf: id => shapes[id], itemOf: id => (id === "b" ? linked : { state: "unlinked", unitId: null }) });
    expect(result.ok && { kept: result.keptId, removed: result.removedId, gone: result.edits.a }).toEqual({ kept: "b", removed: "a", gone: null });
  });
  it("with neither linked, the chosen shape is kept", () => {
    const result = mergeEdit({ chosenId: "a", tappedId: "b", pointsOf: id => shapes[id], itemOf: () => undefined });
    expect(result.ok && result.keptId).toBe("a");
  });
  it("NEGATIVE: two shapes linked to two villas are not merged, nor a shape with itself", () => {
    expect(mergeEdit({ chosenId: "a", tappedId: "b", pointsOf: id => shapes[id], itemOf: () => linked })).toEqual({ ok: false, code: "BOTH_LINKED" });
    expect(mergeEdit({ chosenId: "a", tappedId: "a", pointsOf: id => shapes[id], itemOf: () => undefined })).toEqual({ ok: false, code: "SAME_SHAPE" });
  });
  it("a split keeps the id on the larger piece and gives the smaller a new id after it", () => {
    const result = splitEdit({ chosenId: "a", at: { x: 3, y: 6 }, points: rect(0, 0, 12, 10), newId: addedShapeId("a", ["a", "a~1"]) });
    expect(result.ok && result.newId).toBe("a~2");
    expect(result.ok && areaOf(result.edits.a!)).toBeCloseTo(90, 6);
  });
});

describe("Q-83 (5) the drawing and the villa list after a merge or a split", () => {
  const polygon = (id: string, points: DxfPoint[]): DxfPolygon => ({ id, layer: "VILLAS", source: "lwpolyline", points });
  const drawing: DxfDrawing = { polygons: [polygon("a", rect(0, 0, 10, 12)), polygon("b", rect(10, 0, 10, 12)), polygon("c", rect(30, 0, 10, 12))], texts: [], warnings: [], ignoredEntities: {} } as unknown as DxfDrawing;
  const item = (polygonId: string, state: ReviewItem["state"] = "unlinked", unitId: string | null = null): ReviewItem => ({ polygonId, layer: "VILLAS", unitId, unitCode: unitId ? "V-1" : null, state, reason: null, candidateUnitIds: [] });
  const items = [item("a"), item("b", "confirmed", "u1"), item("c")];

  it("a shape edited to null is gone; a split piece comes right after its shape, on its layer; nothing edited is the same drawing", () => {
    const after = applyEdits(drawing, { a: null, b: rect(0, 0, 20, 12), "c~1": rect(35, 0, 5, 12), c: rect(30, 0, 5, 12) });
    expect(after.polygons.map(p => p.id)).toEqual(["b", "c", "c~1"]);
    expect(after.polygons[2]).toMatchObject({ layer: "VILLAS", source: "lwpolyline" });
    expect(applyEdits(drawing, {})).toBe(drawing);
  });

  it("the list drops the merged-away shape and lists the new piece as unlinked after its shape; the link of the kept shape stays", () => {
    const synced = syncItems(items, applyEdits(drawing, { a: null, "c~1": rect(35, 0, 5, 12) }));
    expect(synced.map(entry => [entry.polygonId, entry.state, entry.unitId])).toEqual([["b", "confirmed", "u1"], ["c", "unlinked", null], ["c~1", "unlinked", null]]);
    expect(syncItems(items, drawing)).toBe(items);
  });

  it("after «undo» the merged-away shape is back in the list, unlinked", () => {
    const merged = syncItems(items, applyEdits(drawing, { a: null }));
    expect(syncItems(merged, drawing).map(entry => entry.polygonId).sort()).toEqual(["a", "b", "c"]);
  });
});
