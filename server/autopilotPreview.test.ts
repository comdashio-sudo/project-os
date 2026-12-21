// D126: the in-product Autopilot preview, against a stand-in of the shared trial layer (the real one is the store's; it registers itself the same way).
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { previewAutopilotForUser } from "./autopilotPreview";
import { registerProductTrialGate, resetProductTrialGate, type ProductTrialGate, type TrialAccess } from "./autopilotTrialGate";
// @ts-expect-error -- plain ES module without type declarations (the synthetic sample generator of the engine)
import * as E from "../autopilot/google-workspace/src/engine.js";

const docx = () => Buffer.from(E.sampleDailyReport("ar") as Uint8Array).toString("base64");
/** A trial layer in memory: one trial per user, 30 minutes from the first successful result, on a clock the test moves. */
function memoryGate(now: () => number) {
  const started = new Map<number, number>(), paid = new Set<number>(), calls: string[] = [];
  const access = (userId: number): TrialAccess => {
    if (paid.has(userId)) return { state: "paid" };
    const s = started.get(userId);
    if (s == null) return { state: "none" };
    return now() < s + 30 * 60_000 ? { state: "active", endsAt: new Date(s + 30 * 60_000) } : { state: "expired" };
  };
  const gate: ProductTrialGate = {
    async access(userId) { calls.push("access"); return access(userId); },
    async startOnFirstResult(userId) { calls.push("start"); if (!started.has(userId)) started.set(userId, now()); return access(userId); },
  };
  return { gate, started, paid, calls };
}
afterEach(() => resetProductTrialGate());

describe("autopilot.preview (D126)", () => {
  it("shows the tabs, the 20 ≠ 22 alert and the draft, and starts the 30 minutes at that first successful result", async () => {
    let t = Date.UTC(2026, 11, 22, 6, 0);
    const m = memoryGate(() => t); registerProductTrialGate(m.gate);
    const a = await previewAutopilotForUser({ userId: 7, fileName: "report.docx", fileBase64: docx() });
    expect(a.preview.ok).toBe(true);
    expect(a.preview.tabs.find(x => x.key === "issues")?.rows[0]).toContain("total: 20 ≠ 22");
    expect(a.preview.draft).toMatch(/المكتوب 22 ومجموع الأسطر 20/);
    expect(a.trial).toEqual({ state: "active", endsAt: new Date(t + 30 * 60_000).toISOString() });
    // a second file 10 minutes later: same window, not a new one
    t += 10 * 60_000;
    const b = await previewAutopilotForUser({ userId: 7, fileName: "again.docx", fileBase64: docx() });
    expect(b.trial.endsAt).toBe(a.trial.endsAt);
    expect(m.calls.filter(c => c === "start")).toHaveLength(1);
  });

  it("after the 30 minutes the file is not read and the answer is PROJECT_OS_TRIAL_ENDED; a paid user keeps previewing", async () => {
    let t = Date.UTC(2026, 11, 22, 6, 0);
    const m = memoryGate(() => t); registerProductTrialGate(m.gate);
    await previewAutopilotForUser({ userId: 8, fileName: "r.docx", fileBase64: docx() });
    t += 30 * 60_000;
    await expect(previewAutopilotForUser({ userId: 8, fileName: "r.docx", fileBase64: docx() })).rejects.toThrow("PROJECT_OS_TRIAL_ENDED");
    expect(m.calls.at(-1)).toBe("access");
    m.paid.add(8);
    expect((await previewAutopilotForUser({ userId: 8, fileName: "r.docx", fileBase64: docx() })).trial.state).toBe("paid");
  });

  it("two people are separate: one person's ended trial does not touch another's", async () => {
    let t = Date.UTC(2026, 11, 22, 6, 0);
    const m = memoryGate(() => t); registerProductTrialGate(m.gate);
    await previewAutopilotForUser({ userId: 1, fileName: "r.docx", fileBase64: docx() });
    t += 31 * 60_000;
    await expect(previewAutopilotForUser({ userId: 1, fileName: "r.docx", fileBase64: docx() })).rejects.toThrow("PROJECT_OS_TRIAL_ENDED");
    expect((await previewAutopilotForUser({ userId: 2, fileName: "r.docx", fileBase64: docx() })).trial.state).toBe("active");
  });

  it("a file that cannot be read starts no trial; empty and oversized files are refused", async () => {
    const m = memoryGate(() => Date.UTC(2026, 11, 22, 6, 0)); registerProductTrialGate(m.gate);
    const bad = await previewAutopilotForUser({ userId: 3, fileName: "bad.docx", fileBase64: Buffer.from([1, 2, 3]).toString("base64") });
    expect(bad.preview.ok).toBe(false);
    expect(bad.trial.state).toBe("none");
    expect(m.started.size).toBe(0);
    await expect(previewAutopilotForUser({ userId: 3, fileName: "a.docx", fileBase64: "" })).rejects.toThrow("PROJECT_OS_AUTOPILOT_FILE_MISSING");
    await expect(previewAutopilotForUser({ userId: 3, fileName: "a.docx", fileBase64: Buffer.alloc(3_000_001).toString("base64") })).rejects.toThrow("PROJECT_OS_AUTOPILOT_FILE_TOO_LARGE");
  });

  it("with no trial layer registered the gate is closed: nothing is previewed", async () => {
    await expect(previewAutopilotForUser({ userId: 4, fileName: "r.docx", fileBase64: docx() })).rejects.toThrow("PROJECT_OS_TRIAL_ENDED");
  });

  it("the answer carries nothing that points outside the preview (no Drive or Gmail links, no addresses, no hashes)", async () => {
    registerProductTrialGate(memoryGate(() => 0).gate);
    const a = await previewAutopilotForUser({ userId: 5, fileName: "r.docx", fileBase64: docx() });
    expect(JSON.stringify(a)).not.toMatch(/drive\.google|mail\.google|@|[0-9a-f]{64}/);
  });

  it("the server reads only the generated module, not files on disk at run time (the Vercel bundle carries it)", () => {
    const src = readFileSync(new URL("../autopilot/google-workspace/src/preview.mjs", import.meta.url), "utf8");
    expect(src).not.toMatch(/readFileSync|node:fs/);
  });
});
