// The Quote Builder scene on its offer page shows the tool's own answer, not a picture (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { quoteBuilderScene, render } from "../../scripts/store-scenes/quote-builder.mjs";
import { QUOTE_BUILDER_SCENE as S } from "./quoteBuilder";

const halalas = (value: number) => Math.round(value * 100);

describe("the Quote Builder scene's figures", () => {
  it("are what the Quote Builder engine gives on its own sample, today", () => {
    expect(readFileSync("shared/storeScenes/quoteBuilder.ts", "utf8")).toBe(render(quoteBuilderScene()));
  });

  it("read every typed line into one priced line, and the quote adds up to the halala", () => {
    expect(S.lines.length).toBe(S.chat.ar.length);
    expect(S.lines.length).toBe(S.chat.en.length);
    for (const line of S.lines) {
      expect(halalas(line.amount), line.desc.en).toBe(halalas(line.qty * line.price));
      expect(line.desc.ar.length).toBeGreaterThan(2);
      expect(line.unit.ar.length).toBeGreaterThan(0);
    }
    expect(S.lines.reduce((sum, line) => sum + halalas(line.amount), 0)).toBe(halalas(S.sub));
    expect(halalas(S.vat)).toBe(Math.round(halalas(S.sub) * 0.15));
    expect(halalas(S.sub) + halalas(S.vat)).toBe(halalas(S.total));
    expect(S.words.ar).toMatch(/^فقط .* لا غير$/);
    expect(S.words.en).toMatch(/only$/);
    // the figures on screen are 0-9, as the screens' rule asks
    expect(JSON.stringify(S)).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("tell the story the scene shows: the sample's 30/40/30 leaves the seller funding the work, 100% upfront covers it", () => {
    expect(S.terms.map(term => term.id)).toEqual(["304030", "5050", "adv100"]);
    const [sample, half, upfront] = S.terms;
    expect(sample.verdict).toBe("funds");
    expect(half.verdict).toBe("funds");
    expect(upfront.verdict).toBe("covered");
    expect(sample.fromPocket).toBeGreaterThan(half.fromPocket);
    expect(upfront.fromPocket).toBe(0);
    expect(upfront.firstNet).toBeGreaterThanOrEqual(S.cost);
    for (const term of S.terms) {
      // the payments on the quote add up to its total, to the halala
      expect(term.stages.reduce((sum, stage) => sum + halalas(stage.amount), 0), term.id).toBe(halalas(S.total));
      expect(term.stages.reduce((sum, stage) => sum + stage.pct, 0), term.id).toBe(100);
      expect(term.firstPaid).toBe(term.stages[0].amount);
      expect(halalas(term.firstNet), term.id).toBe(Math.round(halalas(S.sub) * term.stages[0].pct / 100));
      // what the first payment brings before VAT and what the seller puts in from pocket make the lines' cost exactly
      if (term.verdict === "funds") expect(halalas(term.firstNet) + halalas(term.fromPocket), term.id).toBe(halalas(S.cost));
    }
  });
});
