// The Deck Builder (client/public/tools/deck-builder) is a static page; its engine is loaded here the way the browser loads it (kit, control, then the engine).
// Skill factory 2026-12-23: the deck is built only after the tracking file is checked across its sheets, and a figure that disagrees is said first. The
// store's picture of it (shared/storeStages.ts DECK_BUILDER) shows the same contradiction its own try-out button gives, so the two never drift apart.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { STAGES } from "./storeStages";

const load = () => {
  const context: Record<string, unknown> = {};
  context.window = context;
  for (const file of ["client/public/tools/kit/kit.js", "client/public/tools/deck-builder/control.js", "client/public/tools/deck-builder/engine.js"]) runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  return context.DeckEngine as any;
};
const E = load();
type Check = { ok: boolean; ar: string; en: string };
const checksOf = (data: unknown, lang: "ar" | "en") => E.build(lang === "ar" ? E.SAMPLES.status.notes : E.SAMPLES.status.notesEn, { type: "status", data }).stats.control as { checks: Check[]; ok: boolean };

describe("deck builder: the tracking file is checked before the deck", () => {
  it.each(["ar", "en"] as const)("in %s, the sample file passes every check across its sheets", lang => {
    const control = checksOf(lang === "ar" ? E.SAMPLES.status.data : E.SAMPLES.status.dataEn, lang);
    expect(control.checks.length).toBeGreaterThanOrEqual(8);
    expect(control.checks.filter(check => !check.ok)).toEqual([]);
    expect(control.ok).toBe(true);
  });

  it.each(["ar", "en"] as const)("NEGATIVE in %s: one monthly cost typed 2 m too high is the one failed check, and the reading says it first", lang => {
    const control = checksOf(E.faultySample(lang), lang);
    const failed = control.checks.filter(check => !check.ok);
    expect(failed).toHaveLength(1);
    expect(failed[0]![lang]).toContain("56.6");
    expect(failed[0]![lang]).toContain("54.6");
    const deck = E.build(lang === "ar" ? E.SAMPLES.status.notes : E.SAMPLES.status.notesEn, { type: "status", data: E.faultySample(lang) });
    const first = E.read(deck, lang).insights[0];
    expect(first.tone).toBe("bad");
    expect(first.body).toContain("56.6");
  });

  it("the store's picture shows the same two figures as the product's own faulty try-out", () => {
    const stage = STAGES.DECK_BUILDER!;
    const lit = stage.paper!.lines.filter(line => line.tone === "bad");
    expect(lit.map(line => line.value)).toEqual(["56.6"]);
    expect(stage.rows!.find(row => row.tone === "bad")!.value).toBe("56.6 ≠ 54.6");
    expect(stage.verdict.text.ar).toContain("56.6");
    expect(stage.verdict.text.en).toContain("54.6");
  });
});
