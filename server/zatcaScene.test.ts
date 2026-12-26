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
    // the five files beyond 30 + 4 + 1, said under the figures (critic, 2026-12-25: «40, then 30, 4 and 1, which is 35»): one invoice off by a halala of
    // rounding, two QR-only receipts, one photo not read, one quote that is not an invoice; and the 30 + 4 + 1 + those five make the 40
    const rounding = rows.filter(r => r.rounding).length;
    expect({ rounding, qr: v.counts.qr, pictures: v.counts.pictures, none: v.counts.none, broken: v.counts.broken }).toEqual({ rounding: 1, qr: 2, pictures: 1, none: 1, broken: 0 });
    expect(Number(figs[1]) + Number(figs[2]) + Number(figs[3]) + rounding + v.counts.qr + v.counts.pictures + v.counts.none).toBe(40);
    expect(scene).toMatch(/والخمسة الباقية: فاتورة فرقها هللة تقريب، وإيصالان برمز QR فقط، وصورة لم نقرأ رمزها، وعرض سعر ليس فاتورة\./);
    // the example as it really comes: one notice, planted (a simplified invoice over 1,000 riyals to the company), and none from dates drawn at random
    expect(v.notices?.map(n => n.code)).toEqual(["SIMPLIFIED_LARGE_TO_COMPANY"]);
  });
});
