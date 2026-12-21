// D126: the in-product Autopilot preview, against a stand-in of the shared product layer plugged into the same seam as Zero Data Entry
// (server/zeroDataEntry.ts): Autopilot is that product's automatic entry point, so both screens share one trial per person.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { previewAutopilotForUser } from "./autopilotPreview";
import { useProductAccessProvider, ZERO_DATA_ENTRY_PRODUCT, type ProductAccess, type ProductAccessProvider } from "./zeroDataEntry";
// @ts-expect-error -- plain ES module without type declarations (the synthetic sample generator of the engine)
import * as E from "../autopilot/google-workspace/src/engine.js";

const docx = () => Buffer.from(E.sampleDailyReport("ar") as Uint8Array).toString("base64");
/** A product layer in memory: one trial per user and product, 30 minutes from its start, on the clock the call passes. */
function memoryLayer() {
  const started = new Map<string, number>(), paid = new Set<number>(), calls: string[] = [];
  const key = (userId: number, product: string) => `${userId}:${product}`;
  const read = (userId: number, product: string, now: Date): ProductAccess => {
    if (paid.has(userId)) return { state: "paid" };
    const s = started.get(key(userId, product));
    if (s == null) return { state: "none" };
    return now.getTime() < s + 30 * 60_000 ? { state: "trial_running", trialEndsAt: new Date(s + 30 * 60_000) } : { state: "trial_ended", trialEndsAt: new Date(s + 30 * 60_000) };
  };
  const provider: ProductAccessProvider = {
    async get({ userId, product, now }) { calls.push(`get:${product}`); return read(userId, product, now); },
    async startTrial({ userId, product, now }) { calls.push(`start:${product}`); if (!started.has(key(userId, product))) started.set(key(userId, product), now.getTime()); return read(userId, product, now); },
  };
  useProductAccessProvider(provider);
  return { started, paid, calls, key };
}
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 22, 6, 0) + minutes * 60_000);
afterEach(() => useProductAccessProvider(null));

describe("autopilot.preview (D126)", () => {
  it("shows the tabs, the 20 ≠ 22 alert and the draft, and starts the 30 minutes at that first successful result", async () => {
    const m = memoryLayer();
    const a = await previewAutopilotForUser({ userId: 7, fileName: "report.docx", fileBase64: docx(), now: at(0) });
    expect(a.preview.ok).toBe(true);
    expect(a.preview.tabs.find(x => x.key === "issues")?.rows[0]).toContain("total: 20 ≠ 22");
    expect(a.preview.draft).toMatch(/المكتوب 22 ومجموع الأسطر 20/);
    expect(a.trial).toEqual({ state: "active", endsAt: at(30).toISOString() });
    // a second file 10 minutes later: same window, not a new one
    const b = await previewAutopilotForUser({ userId: 7, fileName: "again.docx", fileBase64: docx(), now: at(10) });
    expect(b.trial.endsAt).toBe(a.trial.endsAt);
    expect(m.calls.filter(c => c.startsWith("start"))).toEqual([`start:${ZERO_DATA_ENTRY_PRODUCT}`]);
  });

  it("one product, one trial: a Zero Data Entry trial already running is the same window here, and one that ended is ended here", async () => {
    const m = memoryLayer();
    m.started.set(m.key(9, ZERO_DATA_ENTRY_PRODUCT), at(0).getTime());
    expect((await previewAutopilotForUser({ userId: 9, fileName: "r.docx", fileBase64: docx(), now: at(5) })).trial).toEqual({ state: "active", endsAt: at(30).toISOString() });
    await expect(previewAutopilotForUser({ userId: 9, fileName: "r.docx", fileBase64: docx(), now: at(30) })).rejects.toThrow("PROJECT_OS_ZDE_TRIAL_ENDED");
  });

  it("after the 30 minutes the file is not read and the answer is PROJECT_OS_ZDE_TRIAL_ENDED; a paid user keeps previewing", async () => {
    const m = memoryLayer();
    await previewAutopilotForUser({ userId: 8, fileName: "r.docx", fileBase64: docx(), now: at(0) });
    await expect(previewAutopilotForUser({ userId: 8, fileName: "r.docx", fileBase64: docx(), now: at(30) })).rejects.toThrow("PROJECT_OS_ZDE_TRIAL_ENDED");
    expect(m.calls.at(-1)).toBe(`get:${ZERO_DATA_ENTRY_PRODUCT}`);
    m.paid.add(8);
    expect((await previewAutopilotForUser({ userId: 8, fileName: "r.docx", fileBase64: docx(), now: at(40) })).trial).toEqual({ state: "paid", endsAt: null });
  });

  it("two people are separate: one person's ended trial does not touch another's", async () => {
    memoryLayer();
    await previewAutopilotForUser({ userId: 1, fileName: "r.docx", fileBase64: docx(), now: at(0) });
    await expect(previewAutopilotForUser({ userId: 1, fileName: "r.docx", fileBase64: docx(), now: at(31) })).rejects.toThrow("PROJECT_OS_ZDE_TRIAL_ENDED");
    expect((await previewAutopilotForUser({ userId: 2, fileName: "r.docx", fileBase64: docx(), now: at(31) })).trial.state).toBe("active");
  });

  it("in English the sheet, the alert and the draft come back in English", async () => {
    memoryLayer();
    const en = Buffer.from(E.sampleDailyReport("en") as Uint8Array).toString("base64");
    const a = await previewAutopilotForUser({ userId: 6, fileName: "report.docx", fileBase64: en, language: "en", now: at(0) });
    expect(a.preview.statusLabel).toBe("Read — has errors");
    expect(a.preview.tabs.map(x => x.name)).toContain("Alerts");
    expect(a.preview.draft).toMatch(/^Hello,/);
  });

  it("a file that cannot be read starts no trial; empty and oversized files are refused", async () => {
    const m = memoryLayer();
    const bad = await previewAutopilotForUser({ userId: 3, fileName: "bad.docx", fileBase64: Buffer.from([1, 2, 3]).toString("base64"), now: at(0) });
    expect(bad.preview.ok).toBe(false);
    expect(bad.trial.state).toBe("none");
    expect(m.started.size).toBe(0);
    await expect(previewAutopilotForUser({ userId: 3, fileName: "a.docx", fileBase64: "" })).rejects.toThrow("PROJECT_OS_AUTOPILOT_FILE_MISSING");
    await expect(previewAutopilotForUser({ userId: 3, fileName: "a.docx", fileBase64: Buffer.alloc(3_000_001).toString("base64") })).rejects.toThrow("PROJECT_OS_AUTOPILOT_FILE_TOO_LARGE");
  });

  it("with no product layer plugged in nothing is previewed", async () => {
    await expect(previewAutopilotForUser({ userId: 4, fileName: "r.docx", fileBase64: docx() })).rejects.toThrow("PROJECT_OS_ZDE_TRIAL_UNAVAILABLE");
  });

  it("the answer carries nothing that points outside the preview (no Drive or Gmail links, no addresses, no hashes)", async () => {
    memoryLayer();
    const a = await previewAutopilotForUser({ userId: 5, fileName: "r.docx", fileBase64: docx(), now: at(0) });
    expect(JSON.stringify(a)).not.toMatch(/drive\.google|mail\.google|@|[0-9a-f]{64}/);
  });

  it("the server reads only the generated module, not files on disk at run time (the Vercel bundle carries it)", () => {
    const src = readFileSync(new URL("../autopilot/google-workspace/src/preview.mjs", import.meta.url), "utf8");
    expect(src).not.toMatch(/readFileSync|node:fs/);
  });
});
