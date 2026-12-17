import { describe, expect, it } from "vitest";
import { confirmAllProposals, reviewQueue, type ReviewItem } from "./dxfReview";

// Q-62 batch 3: «confirm all» on a vector plan — every clear proposal confirmed at once; anything doubtful left for a person.
const item = (polygonId: string, state: ReviewItem["state"], unitId: string | null): ReviewItem => ({ polygonId, layer: "PDF", unitId, unitCode: unitId, state, reason: null, candidateUnitIds: [] });

describe("confirming every proposal at once (Q-62 batch 3)", () => {
  it("POSITIVE: every proposal with one shape for its villa is confirmed as proposed; unlinked and confirmed shapes stay as they are", () => {
    const result = confirmAllProposals([item("p1", "proposed", "700"), item("p2", "proposed", "701"), item("p3", "unlinked", null), item("p4", "confirmed", "702")]);
    expect(result).toMatchObject({ confirmed: 2, leftForPerson: 0 });
    expect(result.items.map(entry => [entry.polygonId, entry.state, entry.unitId])).toEqual([["p1", "confirmed", "700"], ["p2", "confirmed", "701"], ["p3", "unlinked", null], ["p4", "confirmed", "702"]]);
  });

  it("NEGATIVE: a villa already confirmed elsewhere, or proposed on two shapes, is never guessed — left proposed for a person", () => {
    const result = confirmAllProposals([item("p1", "proposed", "700"), item("p2", "proposed", "700"), item("p3", "proposed", "702"), item("p4", "confirmed", "702"), item("p5", "proposed", "703")]);
    expect(result).toMatchObject({ confirmed: 1, leftForPerson: 3 });
    expect(result.items.filter(entry => entry.state === "proposed").map(entry => entry.polygonId)).toEqual(["p1", "p2", "p3"]);
  });
});

describe("the shapes a person must decide (asala order 04-12, C item 3)", () => {
  const doubt = (polygonId: string, reason: string): ReviewItem => ({ ...item(polygonId, "unlinked", null), reason });
  it("POSITIVE: proposals «confirm all» leaves and the matcher's ambiguous shapes are listed, in drawing order, with why", () => {
    const items = [item("p1", "proposed", "700"), item("p2", "proposed", "700"), item("p3", "proposed", "702"), item("p4", "confirmed", "702"), doubt("p5", "several_texts_in_polygon"), doubt("p6", "duplicate_unit_code"), doubt("p7", "several_polygons_for_unit"), item("p8", "proposed", "703")];
    expect(reviewQueue(items).map(entry => [entry.polygonId, entry.index, entry.reason])).toEqual([["p1", 0, "unit_proposed_twice"], ["p2", 1, "unit_proposed_twice"], ["p3", 2, "unit_confirmed_elsewhere"], ["p5", 4, "several_texts_in_polygon"], ["p6", 5, "duplicate_unit_code"], ["p7", 6, "several_polygons_for_unit"]]);
    // exactly what «confirm all» leaves proposed is what the list shows as proposals to decide
    const left = confirmAllProposals(items).items.filter(entry => entry.state === "proposed").map(entry => entry.polygonId);
    expect(reviewQueue(items).filter(entry => entry.reason.startsWith("unit_")).map(entry => entry.polygonId)).toEqual(left);
  });
  it("NEGATIVE: clear proposals, confirmed shapes, rejected shapes and shapes with no text are not doubtful", () => {
    expect(reviewQueue([item("p1", "proposed", "700"), item("p2", "confirmed", "701"), doubt("p3", "rejected_by_reviewer"), doubt("p4", "no_text"), item("p5", "unlinked", null)])).toEqual([]);
  });
});
