// The offer page's scene for Zero Data Entry (client/src/components/store/scenes/ZeroDataEntryXmlScene.tsx) says it shows the try-out month's result:
// every figure it draws must be the one the month checker gives for that month (server/zatcaSample.ts), worked out the way the screen works it out.
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleMonth } from "./zatcaSample";
import { invoiceRows, sar } from "../client/src/lib/zatcaMonthScreen";

describe("Zero Data Entry's offer scene", () => {
  it("draws the try-out month's own figures", async () => {
    const v = await sampleMonth();
    const rows = invoiceRows(v.faults as never), big = rows.filter(r => !r.rounding);
    const touched = new Set([...v.faults, ...v.questions].flatMap(f => f.files));
    const scene = fs.readFileSync("client/src/components/store/scenes/ZeroDataEntryXmlScene.tsx", "utf8");
    const figs = scene.match(/const FIGS = \{ fine: (\d+), back: (\d+), ask: (\d+), vat: "([\d,.]+)" \}/)!;
    expect({ fine: Number(figs[1]), back: Number(figs[2]), ask: Number(figs[3]), vat: figs[4] }).toEqual({ fine: v.counts.exact - touched.size, back: big.length, ask: v.questions.length, vat: sar(rows.reduce((n, r) => n + r.vat, 0)) });
    const shown = [...scene.matchAll(/\{ invoice: "([^"]+)", amount: "([^"]+)", seller: "(\w+)"/g)].map(m => ({ invoice: m[1], amount: m[2], seller: scene.match(new RegExp(`ar: \\{[^\\n]*?${m[3]}: "([^"]+)"`))?.[1] }));
    expect(shown).toEqual(big.slice(0, 2).map(r => ({ invoice: r.invoice, amount: sar(r.amount), seller: r.seller })));
    expect(scene).toMatch(/40 ملفاً مختلقاً لخمسة موردين/);
    expect(v.counts.exact + v.counts.qr + v.counts.none + v.counts.pictures + v.counts.broken).toBe(40);
  });
});
