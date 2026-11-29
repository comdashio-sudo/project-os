import { describe, expect, it } from "vitest";
import { labelFor, numbersVisible, screenWidthOf, zoomForNumbers } from "./masterPlanLabels";
import { linkStatus, nothingStartedYet, shapeLook, type ReviewItem } from "./dxf/dxfReview";

const item = (state: ReviewItem["state"], id: string, unitId: string | null = null): ReviewItem => ({ polygonId: id, layer: "L", state, unitId, unitCode: unitId, reason: null, candidateUnitIds: [] } as ReviewItem);
const units = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, code: `V${i}`, name: "", status: "not_started" }) as never);

describe("Q-74 numbers on the plan", () => {
  it("a villa 2.5 px wide shows no number; 14 px does", () => {
    expect(numbersVisible(10, 4000, 1000, 100)).toBe(false);
    expect(numbersVisible(10, 4000, 1000, 575)).toBe(true);
    expect(screenWidthOf(10, 4000, 1000, 100)).toBeCloseTo(2.5);
  });
  it("the zoom for numbers is the first quarter-step that makes the median villa 14 px, capped at 800", () => {
    expect(zoomForNumbers([10, 10, 10], 4000, 1000)).toBe(575);
    expect(zoomForNumbers([1], 4000, 1000)).toBe(800);
    expect(zoomForNumbers([], 4000, 1000)).toBe(200);
  });
  it("the label is the whole code when it fits, else the villa's number, else nothing", () => {
    expect(labelFor("B1-U-0042", 42, 100)).toBe("B1-U-0042");
    expect(labelFor("B1-U-0042", 42, 30)).toBe("42");
    expect(labelFor("B1-U-0042", 42, 13)).toBeNull();
    expect(labelFor("X", null, 20)).toBe("X");
  });
});

describe("Q-74 link status and the look of a shape", () => {
  it("counts villas linked, those left, and the unlinked shapes that cannot be villas", () => {
    const items = [item("confirmed", "a", "u0"), item("confirmed", "b", "u1"), item("unlinked", "frame"), item("unlinked", "title")];
    expect(linkStatus(items, units(2))).toEqual({ total: 2, linked: 2, remaining: 0, noNumber: 2, complete: true });
    expect(linkStatus(items, units(3))).toMatchObject({ remaining: 1, noNumber: 1, complete: false });
    expect(linkStatus([item("proposed", "p", "u0"), item("unlinked", "frame")], units(1))).toMatchObject({ remaining: 1, noNumber: 1 });
  });
  it("nothing started: every linked villa at «not started», and only then", () => {
    const items = [item("confirmed", "a", "u0"), item("confirmed", "b", "u1")];
    expect(nothingStartedYet(items, () => "not_started")).toBe(true);
    expect(nothingStartedYet(items, id => (id === "u1" ? "in_progress" : "not_started"))).toBe(false);
    expect(nothingStartedYet([item("unlinked", "x")], () => null)).toBe(false);
  });
  it("not started is filled and solid; not linked is empty, red and dashed", () => {
    const base = { dimmed: false, background: false, picked: false, selected: false };
    const todo = shapeLook(item("confirmed", "a", "u0"), "not_started", base);
    const none = shapeLook(item("unlinked", "b"), null, base);
    expect(todo.fill).not.toBe("none");
    expect(todo.dash).toBeUndefined();
    expect(none.fill).toBe("none");
    expect(none.dash).toBeTruthy();
    expect(none.stroke).not.toBe(todo.stroke);
    expect(shapeLook(item("unlinked", "b"), null, { ...base, dimmed: true }).fillOpacity).toBe(0.08);
  });
});
