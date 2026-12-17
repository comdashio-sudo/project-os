import { describe, expect, it } from "vitest";
import { CHAR_WIDTH, INNER, labelFor, LINE_HEIGHT, MAX_TEXT_PX, MIN_TEXT_PX, numbersVisible, screenWidthOf, shortStep, villaDetail, zoomForNumbers, zoomForReadableNumbers } from "./masterPlanLabels";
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

describe("Q-78 (2): what a villa shows follows its size on screen", () => {
  const villa = (widthPx: number, heightPx: number, extra: Partial<Parameters<typeof villaDetail>[0]> = {}) => villaDetail({ widthPx, heightPx, code: "1042", number: 1042, percent: 37.6, step: "استلام القطعة والرفع", ...extra });

  it("POSITIVE: richer with size — colour only, then the number, then number and progress, then also the step; every line ≥ 9 px and whole", () => {
    expect(villa(20, 10)).toEqual({ level: "colour", fontPx: 0, lines: [] });
    expect(villa(34, 14)).toMatchObject({ level: "number", lines: ["1042"] }); // «1042» at 9 px: 4 × 0.8 × 9 / 0.9 = 32 px wide, 12 px tall
    expect(villa(40, 26)).toMatchObject({ level: "numberPercent", lines: ["1042", "38%"] });
    expect(villa(170, 40)).toMatchObject({ level: "full", lines: ["1042", "استلام القطعة والرفع", "38%"] }); // 20 characters: 160 px wide
    for (const size of [[34, 14], [40, 26], [170, 40], [400, 300]]) {
      const shown = villa(size[0]!, size[1]!);
      expect(shown.fontPx).toBeGreaterThanOrEqual(MIN_TEXT_PX);
      expect(shown.fontPx).toBeLessThanOrEqual(MAX_TEXT_PX);
      // the lines fit the villa: their height, and the longest line's width
      expect(shown.lines.length * shown.fontPx * LINE_HEIGHT).toBeLessThanOrEqual(size[1]! * INNER + 1e-9);
      expect(Math.max(...shown.lines.map(line => line.length)) * shown.fontPx * CHAR_WIDTH).toBeLessThanOrEqual(size[0]! * INNER + 1e-9);
    }
  });

  it("the villa's code when it fits, else its own number; a long step is cut at a word with «…», never inside a word", () => {
    expect(villaDetail({ widthPx: 80, heightPx: 14, code: "B1-U-1042", number: 1042 }).lines).toEqual(["B1-U-1042"]);
    expect(villaDetail({ widthPx: 34, heightPx: 14, code: "B1-U-1042", number: 1042 }).lines).toEqual(["1042"]);
    expect(shortStep("أعمال الخرسانة المسلحة للأسقف والجسور والأعمدة")).toBe("أعمال الخرسانة…"); // ≤ 22 characters with the «…»
    expect(shortStep("أعمال الخرسانة المسلحة للأسقف والجسور والأعمدة").length).toBeLessThanOrEqual(22);
    expect(shortStep("Excavation")).toBe("Excavation");
    expect(shortStep("x".repeat(30))).toBe("x".repeat(30)); // one long word is not cut (the full level then needs room for it)
  });

  it("NEGATIVE: no progress known ⇒ the number only, never «0%» invented; nothing under 9 px ever drawn", () => {
    expect(villaDetail({ widthPx: 400, heightPx: 300, code: "1042", number: 1042 })).toMatchObject({ level: "number", lines: ["1042"] });
    expect(villaDetail({ widthPx: 400, heightPx: 300, code: "1042", number: 1042, percent: null, step: "Excavation" }).level).toBe("number");
    expect(villa(400, 11.9).level).toBe("colour"); // 11.9 px tall: a 9 px line needs 1.2 × 9 / 0.9 = 12
  });

  it("«zoom to where numbers show» lands on the lowest zoom at which a typical villa holds its number — not further", () => {
    // villas of 10 × 14 units in a 4,000-unit plan fitted into 1,000 px: 2.5 × 3.5 px at 100%; «1042» needs 32 × 12 px ⇒ beyond 800% → capped at 800
    expect(zoomForReadableNumbers([{ width: 10, height: 14 }], 4000, 1000, "1042")).toBe(800);
    // villas of 40 × 40 units: 10 px at 100%; «1042» needs 32 px wide ⇒ 320% ⇒ 325
    expect(zoomForReadableNumbers([{ width: 40, height: 40 }, { width: 40, height: 40 }, { width: 400, height: 400 }], 4000, 1000, "1042")).toBe(325);
    expect(zoomForReadableNumbers([], 4000, 1000)).toBe(200);
  });
});

describe("Q-90 (2): a selected villa's number and the label halo", () => {
  it("POSITIVE: a selected villa too small for text still writes its number, at 13 px at least, with a halo", async () => {
    const { villaDetail, villaLabel, SELECTED_TEXT_PX } = await import("./masterPlanLabels");
    const tiny = villaDetail({ widthPx: 6, heightPx: 6, code: "1234", number: 1234 });
    expect(tiny.level).toBe("colour");
    const shown = villaLabel(tiny, { selected: true, code: "1234", ink: "dark" })!;
    expect(shown.lines).toEqual(["1234"]); expect(shown.fontPx).toBeGreaterThanOrEqual(SELECTED_TEXT_PX);
    expect(shown.halo).toBe("var(--card)"); expect(shown.haloPx).toBeGreaterThanOrEqual(2);
    const small = villaDetail({ widthPx: 40, heightPx: 14, code: "12", number: 12 });
    expect(villaLabel(small, { selected: true, code: "12", ink: "light" })!.fontPx).toBeGreaterThanOrEqual(SELECTED_TEXT_PX);
    expect(villaLabel(small, { selected: true, code: "12", ink: "light" })!.halo).toBe("var(--map-progress-ink-0)");
  });
  it("NEGATIVE: an unselected villa too small stays colour only (no overlap with neighbours), and its size is not raised", async () => {
    const { villaDetail, villaLabel } = await import("./masterPlanLabels");
    expect(villaLabel(villaDetail({ widthPx: 6, heightPx: 6, code: "1234", number: 1234 }), { selected: false, code: "1234", ink: "dark" })).toBeNull();
    const small = villaDetail({ widthPx: 40, heightPx: 14, code: "12", number: 12 });
    expect(villaLabel(small, { selected: false, code: "12", ink: "dark" })!.fontPx).toBe(small.fontPx);
  });
});
