import { describe, expect, it } from "vitest";
import { groupProgressLog, sourceOf, type LogRow } from "./progressLog";

// Q-70 (1): history rows folded back into the entries a person made. Synthetic data only.
const row = (id: string, villa: string, extra: Partial<LogRow> = {}): LogRow => ({ id, at: new Date("2026-11-20T09:00:00Z"), note: "batch b1", activityCode: "ACT01", activityName: "Excavation", from: null, to: "COMPLETE", byUserId: 1, byName: "Engineer (synthetic)", villa, blockCode: "BLK 33", ...extra });

describe("the progress log's entries (Q-70 1)", () => {
  it("POSITIVE: the 4 rows of one save are one entry with 4 villas; an import of the same day is one entry per activity and change", () => {
    const entries = groupProgressLog([row("1", "702"), row("2", "700"), row("3", "701"), row("4", "703", { blockCode: "BLK 34" }),
      row("5", "700", { note: "import", at: new Date("2026-11-19T08:00:00Z") }), row("6", "701", { note: "import", at: new Date("2026-11-19T10:00:00Z") })]);
    expect(entries.map(entry => [entry.source, entry.villas])).toEqual([["manual", ["700", "701", "702", "703"]], ["import", ["700", "701"]]]);
    expect(entries[0].blocks).toEqual(["BLK 33", "BLK 34"]);
  });

  it("NEGATIVE: different saves, people, changes, days or single-cell edits are never folded together", () => {
    const entries = groupProgressLog([row("1", "700"), row("2", "701", { note: "batch b2" }), row("3", "702", { byUserId: 2 }), row("4", "703", { to: "IN_PROGRESS" }),
      row("5", "704", { note: null }), row("6", "705", { note: null }),
      row("7", "706", { note: "import", at: new Date("2026-11-18T08:00:00Z") }), row("8", "707", { note: "import", at: new Date("2026-11-19T08:00:00Z") })]);
    expect(entries).toHaveLength(8);
  });

  it("names the source from the note", () => {
    expect([sourceOf({ note: "batch x" }), sourceOf({ note: "undo x" }), sourceOf({ note: "import" }), sourceOf({ note: "Daily report 2026-11-20" }), sourceOf({ note: null }), sourceOf({ note: null, isQc: true })])
      .toEqual(["manual", "undo", "import", "dailyReport", "cell", "qc"]);
  });

  it("I3 04-12 17:38 (4): an import's rows name it («import <id>», «import (historical) <id>») and still read as an import; its undo reads as an undo; a hand note starting «import…» does not", () => {
    const id = "0f0e0d0c-0b0a-4000-8000-000000000001";
    expect([sourceOf({ note: `import ${id}` }), sourceOf({ note: `import (historical) ${id}` }), sourceOf({ note: "import (historical)" }), sourceOf({ note: `undo import ${id}` }), sourceOf({ note: "imported by hand" })])
      .toEqual(["import", "import", "import", "undo", "cell"]);
  });

  it("I3 (2): a save's entry carries one line per villa (to take back ONE); a line taken back alone, or the whole save, is marked; other sources carry none", () => {
    const B = "11111111-1111-4111-8111-111111111111"; const L2 = "22222222-2222-4222-8222-222222222222";
    const entries = groupProgressLog([row("aaaaaaaa-0000-4000-8000-000000000001", "702", { note: `batch ${B}` }), row(L2, "700", { note: `batch ${B}` }),
      row("aaaaaaaa-0000-4000-8000-000000000003", "700", { note: `undo ${B} row ${L2}`, from: "COMPLETE", to: "NOT_STARTED", at: new Date("2026-11-20T10:00:00Z") }), row("i1", "703", { note: "import" })]);
    const save = entries.find(entry => entry.source === "manual")!;
    expect(save.lines).toEqual([{ id: L2, villa: "700", block: "BLK 33", undone: true }, { id: "aaaaaaaa-0000-4000-8000-000000000001", villa: "702", block: "BLK 33", undone: false }]);
    expect(entries.find(entry => entry.source === "import")!.lines).toBeUndefined();
    expect(entries.find(entry => entry.source === "undo")!.lines).toBeUndefined();
    const whole = groupProgressLog([row("bbbbbbbb-0000-4000-8000-000000000001", "702", { note: `batch ${B}` }), row("bbbbbbbb-0000-4000-8000-000000000002", "702", { note: `undo ${B}`, at: new Date("2026-11-20T10:00:00Z") })]);
    expect(whole.find(entry => entry.source === "manual")!.lines!.every(line => line.undone)).toBe(true);
  });
});
