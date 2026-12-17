// Q-86: a synthetic planning site plan of the shape a real one has, until the owner uploads the real file and confirms the units register.
// Every drawing, number, block name and register row below is built in this file; no real drawing or project data.
//
// The shape: each plot is a closed LWPOLYLINE on layer PLOT; its number is a block reference (INSERT of PLOT_NO) carrying an
// attribute (ATTRIB, tag NO); its area is a separate TEXT; the villa type is a block reference whose block name is the type.
import { describe, expect, it } from "vitest";
import { matchDrawingToUnits, type ProjectUnit } from "./dxfMatch";
import { readDxf } from "./dxfReader";
import { buildReview, confirmAllProposals, confirmLink, confirmedLinks, reviewQueue, summarizeReview } from "./dxfReview";

type Group = [number, string | number];
const group = (code: number, value: string | number): string => `${code}\r\n${value}\r\n`;
const entity = (type: string, groups: Group[]): string => group(0, type) + groups.map(([code, value]) => group(code, value)).join("");

function document(entities: string): Uint8Array {
  const layers = ["PLOT", "PLOT_NO", "AREA", "TYPE"];
  const records = layers.map(name => group(0, "LAYER") + group(2, name) + group(70, 0) + group(62, 7) + group(6, "CONTINUOUS")).join("");
  return new TextEncoder().encode(
    group(0, "SECTION") + group(2, "HEADER") + group(9, "$ACADVER") + group(1, "AC1027") + group(0, "ENDSEC") +
    group(0, "SECTION") + group(2, "TABLES") + group(0, "TABLE") + group(2, "LAYER") + group(70, layers.length) + records + group(0, "ENDTAB") + group(0, "ENDSEC") +
    group(0, "SECTION") + group(2, "ENTITIES") + entities + group(0, "ENDSEC") + group(0, "EOF"),
  );
}

const plot = (x: number, y: number, size = 20): string =>
  entity("LWPOLYLINE", [[8, "PLOT"], [90, 4], [70, 1], [10, x], [20, y], [10, x + size], [20, y], [10, x + size], [20, y + size], [10, x], [20, y + size]]);
// The plot number as an attribute of a PLOT_NO block reference: INSERT (66 = attributes follow), ATTRIB, SEQEND.
const plotNumber = (x: number, y: number, value: string): string =>
  entity("INSERT", [[8, "PLOT_NO"], [2, "PLOT_NO"], [10, x], [20, y], [66, 1]]) +
  entity("ATTRIB", [[8, "PLOT_NO"], [10, x], [20, y], [40, 1.5], [1, value], [2, "NO"], [70, 0]]) +
  entity("SEQEND", [[8, "PLOT_NO"]]);
const area = (x: number, y: number, value: string): string => entity("TEXT", [[8, "AREA"], [10, x], [20, y], [40, 1], [1, value]]);
const villaType = (x: number, y: number, block: string): string => entity("INSERT", [[8, "TYPE"], [2, block], [10, x], [20, y]]);

// A register of 2 blocks × 6 villas, types V1 and V2 (synthetic).
const REGISTER: (ProjectUnit & { blockCode: string })[] = Array.from({ length: 12 }, (_, index) => ({
  id: `unit-${index + 1}`,
  code: String(101 + index),
  blockCode: index < 6 ? "A" : "B",
  modelCode: index % 2 === 0 ? "V1" : "V2",
}));

/** A plot drawn the way a site plan draws it: number, area and type inside. */
const fullPlot = (column: number, number: string, type: string): string => {
  const x = column * 30;
  return plot(x, 0) + plotNumber(x + 8, 12, number) + area(x + 6, 6, "312.50 m²") + villaType(x + 10, 3, type);
};

describe("reading a site plan's block references (Q-86)", () => {
  it("POSITIVE: a plot number written as a block attribute is read as text at its place, with its tag; the type block is read as a reference", () => {
    const parsed = readDxf(document(fullPlot(0, "101", "V1")));
    if (!parsed.ok) throw new Error("fixture must read");
    expect(parsed.drawing.texts).toEqual([
      { layer: "PLOT_NO", position: { x: 8, y: 12 }, text: "101", tag: "NO" },
      { layer: "AREA", position: { x: 6, y: 6 }, text: "312.50 m²" },
    ]);
    expect(parsed.drawing.inserts).toEqual([
      { layer: "PLOT_NO", block: "PLOT_NO", position: { x: 8, y: 12 } },
      { layer: "TYPE", block: "V1", position: { x: 10, y: 3 } },
    ]);
  });

  it("NEGATIVE: a block reference without attributes adds no text, and an empty attribute is not a plot number", () => {
    const parsed = readDxf(document(plot(0, 0) + villaType(5, 5, "V1") +
      entity("INSERT", [[8, "PLOT_NO"], [2, "PLOT_NO"], [10, 8], [20, 12], [66, 1]]) + entity("ATTRIB", [[8, "PLOT_NO"], [10, 8], [20, 12], [1, "  "], [2, "NO"]]) + entity("SEQEND", [])));
    if (!parsed.ok) throw new Error("fixture must read");
    expect(parsed.drawing.texts).toEqual([]);
    expect(parsed.drawing.inserts?.map(insert => insert.block)).toEqual(["V1", "PLOT_NO"]);
  });
});

describe("a site-plan-shaped drawing through register → match → review → confirm (Q-86)", () => {
  // 9 clean plots (101–109, types as in the register), then the exceptions a real plan has:
  //  - two plots both numbered 110 (a duplicate number);
  //  - a plot with no number at all (only its type block);
  //  - plot 111 drawn with type V2 while the register says V1 (type mismatch);
  //  - a plot numbered 999, not in the register (area beside it);
  //  - a stray number 112 drawn outside every plot.
  const clean = Array.from({ length: 9 }, (_, index) => fullPlot(index, String(101 + index), REGISTER[index].modelCode!)).join("");
  const exceptions =
    fullPlot(9, "110", "V2") + fullPlot(10, "110", "V2") +
    plot(330, 0) + villaType(340, 3, "V1") +
    fullPlot(12, "111", "V2") +
    fullPlot(13, "999", "V1") +
    plotNumber(1000, 1000, "112");

  function run() {
    const parsed = readDxf(document(clean + exceptions));
    if (!parsed.ok) throw new Error("fixture must read");
    const report = matchDrawingToUnits(parsed.drawing, REGISTER);
    return { drawing: parsed.drawing, report, items: buildReview(parsed.drawing, report) };
  }

  it("POSITIVE: each clean plot links to its villa although its plot also holds the area — the number is the one line that is a register code", () => {
    const { report } = run();
    expect(report.linked.map(link => link.code).sort()).toEqual(["101", "102", "103", "104", "105", "106", "107", "108", "109", "111"]);
  });

  it("POSITIVE: every exception carries its reason; confirm-all confirms only the clean plots and leaves the type mismatch for a person", () => {
    const { report, items } = run();
    expect(report.ambiguous).toEqual([{ reason: "several_polygons_for_unit", unitId: "unit-10", code: "110", polygonIds: ["P10", "P11"] }]);
    expect(report.modelMismatches).toEqual([{ polygonId: "P13", unitId: "unit-11", code: "111", drawingModel: "V2", registerModel: "V1" }]);
    expect(report.unmatched).toEqual([
      { kind: "text", text: "112", layer: "PLOT_NO", position: { x: 1000, y: 1000 }, reason: "outside_polygons" },
      { kind: "polygon", polygonId: "P12", layer: "PLOT", reason: "no_text" },
      { kind: "polygon", polygonId: "P14", layer: "PLOT", reason: "no_register_code" },
    ]);

    const all = confirmAllProposals(items);
    expect(all).toMatchObject({ confirmed: 9, leftForPerson: 1 });
    expect(reviewQueue(all.items).map(entry => [entry.polygonId, entry.reason, entry.unitCode])).toEqual([
      ["P10", "several_polygons_for_unit", null],
      ["P11", "several_polygons_for_unit", null],
      ["P13", "model_mismatch", "111"],
    ]);
    expect(all.items.find(item => item.polygonId === "P12")?.reason).toBe("no_text");
    expect(all.items.find(item => item.polygonId === "P14")?.reason).toBe("no_register_code");

    // counts: confirmed and remaining, against the register
    expect(summarizeReview(all.items, REGISTER)).toEqual({ polygons: 14, confirmed: 9, proposed: 1, unlinked: 4, unitsTotal: 12, unitsConfirmed: 9, unitsRemaining: 3 });

    // a person checks the drawing and confirms the mismatch on purpose — then it is confirmed like any other
    const decided = confirmLink(all.items, "P13");
    if (!decided.ok) throw new Error("a person may confirm a proposal");
    expect(confirmedLinks(decided.items).map(link => link.unitCode)).toEqual(["101", "102", "103", "104", "105", "106", "107", "108", "109", "111"]);
    expect(summarizeReview(decided.items, REGISTER)).toMatchObject({ confirmed: 10, unitsRemaining: 2 });
  });

  it("NEGATIVE: two register numbers in one plot link neither; a type block that is no register type is never read as a type", () => {
    const parsed = readDxf(document(plot(0, 0) + plotNumber(5, 12, "101") + plotNumber(12, 12, "103") + plot(30, 0) + plotNumber(38, 12, "102") + villaType(40, 3, "TREE")));
    if (!parsed.ok) throw new Error("fixture must read");
    const report = matchDrawingToUnits(parsed.drawing, REGISTER);
    expect(report.ambiguous).toEqual([{ reason: "several_texts_in_polygon", polygonId: "P1", texts: ["101", "103"] }]);
    expect(report.linked).toEqual([{ unitId: "unit-2", code: "102", polygonId: "P2" }]);
    expect(report.modelMismatches).toEqual([]);
  });

  it("NEGATIVE: without types in the register nothing is checked — the same drawing raises no type mismatch", () => {
    const parsed = readDxf(document(fullPlot(0, "102", "V1")));
    if (!parsed.ok) throw new Error("fixture must read");
    const withoutTypes = REGISTER.map(unit => ({ id: unit.id, code: unit.code }));
    expect(matchDrawingToUnits(parsed.drawing, withoutTypes).modelMismatches).toEqual([]);
    expect(matchDrawingToUnits(parsed.drawing, REGISTER).modelMismatches).toEqual([{ polygonId: "P1", unitId: "unit-2", code: "102", drawingModel: "V1", registerModel: "V2" }]);
  });

  it("ISOLATION: a multi-line label (number and area in one MTEXT) links like separate texts, and one drawing's register never leaks into another's match", () => {
    const mtext = entity("MTEXT", [[8, "PLOT_NO"], [10, 5], [20, 12], [40, 1.5], [1, "104\\P280.00 m²"]]);
    const parsed = readDxf(document(plot(0, 0) + mtext));
    if (!parsed.ok) throw new Error("fixture must read");
    expect(matchDrawingToUnits(parsed.drawing, REGISTER).linked).toEqual([{ unitId: "unit-4", code: "104", polygonId: "P1" }]);
    // another project's register with other ids for the same number: the link carries that register's id only
    const other = [{ id: "other-project-unit", code: "104" }];
    expect(matchDrawingToUnits(parsed.drawing, other).linked).toEqual([{ unitId: "other-project-unit", code: "104", polygonId: "P1" }]);
  });
});
