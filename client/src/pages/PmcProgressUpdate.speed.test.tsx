// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Owner's note 2026-12-21: after choosing a section the activity list could not be used at once. Synthetic large catalogue: 150 items in 15 sections,
// 10 models, 500 villas. Real SearchCombobox and VillaPicker; the tRPC reads are recorded (path + input) to show which ask the server again.
const h = vi.hoisted(() => { const value = { calls: [] as string[], builds: 0, villaDraws: 0 }; (globalThis as unknown as { __speed: typeof value }).__speed = value; return value; });
// the villas side counts its draws: a section change must not draw it again
vi.mock("@/components/VillaPicker", async importOriginal => {
  const real = await importOriginal<typeof import("@/components/VillaPicker")>();
  return { ...real, VillaPicker: (props: Parameters<typeof real.VillaPicker>[0]) => { (globalThis as unknown as { __speed: { villaDraws: number } }).__speed.villaDraws += 1; return real.VillaPicker(props); } };
});
vi.mock("@/components/UnitJump", () => ({ UnitJump: ({ fallback }: { fallback: React.ReactNode }) => <>{fallback}</> }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>, useParams: () => ({ tenantId: "t", projectId: "p" }), useLocation: () => ["/", vi.fn()], useSearch: () => "" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("@/lib/permissions", () => ({ useCanPage: () => true, WriteGate: ({ children }: { children: React.ReactNode }) => <>{children}</>, useCan: () => true }));
vi.mock("@/components/ds/Feedback", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds/Feedback")>()), Toaster: () => null, notify: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/pmcItemOptions", async importOriginal => {
  const real = await importOriginal<typeof import("@/lib/pmcItemOptions")>();
  return { ...real, itemOptions: (...args: Parameters<typeof real.itemOptions>) => { h.builds += 1; return real.itemOptions(...args); } };
});
const d = vi.hoisted(() => {
  const hh = (globalThis as unknown as { __speed: { calls: string[] } }).__speed;
const MODELS = Array.from({ length: 10 }, (_, i) => `M${i + 1}`);
const ACTIVITIES = Array.from({ length: 150 }, (_, i) => ({ code: `A${String(i + 1).padStart(3, "0")}`, name: `Synthetic item ${i + 1}`, nameEn: null, sectionCode: `S${String(Math.floor(i / 10) + 1).padStart(2, "0")}`, section: `Section ${Math.floor(i / 10) + 1}`, sectionEn: null, minWeight: 1, maxWeight: 1, wirCode: null, models: MODELS }));
const VILLAS = Array.from({ length: 500 }, (_, i) => ({ villa: String(i + 1), number: i + 1, block: `BLK ${Math.floor(i / 20) + 1}`, phase: `PH${Math.floor(i / 100) + 1}`, model: MODELS[i % 10], status: "NOT_STARTED" }));
const group = (key: "block" | "phase" | "model") => Array.from(new Set(VILLAS.map(v => v[key]))).map(code => ({ code, villas: VILLAS.filter(v => v[key] === code).length }));
const PICKER = { villas: VILLAS, blocks: group("block"), phases: group("phase"), models: group("model") };
const stable = new Map<string, unknown>();
const read = (path: string, data: unknown) => ({ useQuery: (input: unknown) => {
  hh.calls.push(`${path}:${JSON.stringify(input ?? null)}`);
  const key = `${path}`; if (!stable.has(key)) stable.set(key, { data, isLoading: false, isError: false, error: null, refetch: (() => undefined) });
  return stable.get(key);
} });
  return { ACTIVITIES, PICKER, read };
});
const { ACTIVITIES } = d;
vi.mock("@/lib/trpc", () => ({ trpc: {
  auth: { me: d.read("auth.me", { id: 7 }) },
  useUtils: () => ({ client: { pmc: { updateProgress: { mutate: vi.fn() } } } }),
  pmc: {
    progressActivities: d.read("pmc.progressActivities", d.ACTIVITIES),
    progressPicker: d.read("pmc.progressPicker", d.PICKER),
    progressMapShapes: d.read("pmc.progressMapShapes", { shapes: [], yUp: false }),
    siteMessageContext: d.read("pmc.siteMessageContext", { projectName: "Synthetic", villas: [], activities: [], requests: [] }),
    recentProgressSaves: d.read("pmc.recentProgressSaves", []),
    progressHistory: d.read("pmc.progressHistory", []),
    undoProgressBatch: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
    updateProgress: { useMutation: () => ({ mutate: vi.fn(), isPending: false, data: undefined }) },
    qcCounters: d.read("pmc.qcCounters", []),
    qcHistory: d.read("pmc.qcHistory", []),
    undoQcReceiptBatch: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
    updateQcReceipts: { useMutation: () => ({ mutate: vi.fn(), isPending: false, data: undefined }) },
  },
} }));

import PmcProgressUpdate from "./PmcProgressUpdate";
import PmcQcReceipt from "./PmcQcReceipt";
afterEach(() => cleanup());

/** opens the section list, then times the press on one section until React has drawn the screen again */
const chooseSection = (label: string) => {
  fireEvent.click(document.querySelector('[data-combobox="section"]')!);
  const option = within(screen.getByRole("listbox")).getByRole("option", { name: label });
  const started = performance.now();
  fireEvent.click(option);
  return performance.now() - started;
};
const activityInput = () => document.querySelector('input[data-combobox="activity"]') as HTMLInputElement;

describe("PmcProgressUpdate — section → activity on a large catalogue (owner's note 2026-12-21)", () => {
  it("a section change asks the server for no activity list, keeps the activity search enabled, and builds the options once", () => {
    render(<PmcProgressUpdate />);
    const before = new Set(h.calls);
    h.builds = 0; h.villaDraws = 0;
    const took = chooseSection("Section 7");
    const asked = Array.from(new Set(h.calls)).filter(call => !before.has(call));
    console.info(`[speed] section change: ${took.toFixed(1)} ms, option builds ${h.builds}, new reads ${JSON.stringify(asked)}`);
    expect(asked.filter(call => call.startsWith("pmc.progressActivities"))).toEqual([]);
    expect(activityInput().disabled).toBe(false);
    expect(h.builds).toBeLessThanOrEqual(1);
    expect(h.villaDraws).toBe(0);
    // the list shows only that section's items, at once
    fireEvent.focus(activityInput());
    const shown = within(screen.getByRole("listbox")).getAllByRole("option").map(option => option.getAttribute("data-value"));
    expect(shown).toEqual(ACTIVITIES.filter(item => item.sectionCode === "S07").map(item => item.code));
    // typing in the activity search rebuilds no options
    h.builds = 0;
    const typed = performance.now();
    for (const text of ["S", "Sy", "Syn", "Synthetic item 6"]) fireEvent.change(activityInput(), { target: { value: text } });
    console.info(`[speed] 4 keystrokes: ${(performance.now() - typed).toFixed(1)} ms, option builds ${h.builds}`);
    expect(h.builds).toBe(0);
  });

  it("NEGATIVE: «All sections» gives the whole catalogue back (nothing dropped by the filter), grouped, with no read sent", () => {
    render(<PmcProgressUpdate />);
    chooseSection("Section 3");
    const before = new Set(h.calls);
    chooseSection("All sections");
    expect(Array.from(new Set(h.calls)).filter(call => !before.has(call) && call.startsWith("pmc.progressActivities"))).toEqual([]);
    fireEvent.focus(activityInput());
    // the long list opens on its first rows and is completed in the next draw (here, inside the same act): every item is there
    expect(within(screen.getByRole("listbox")).getAllByRole("option")).toHaveLength(ACTIVITIES.length);
    expect(within(screen.getByRole("listbox")).getAllByRole("presentation").map(node => node.textContent)).toContain("Section 15");
  });

  it("QC receipt: a section change sends no read, builds no options again, leaves the villas side alone and the activity search usable", () => {
    render(<PmcQcReceipt />);
    const before = new Set(h.calls);
    h.builds = 0; h.villaDraws = 0;
    const took = chooseSection("Section 2");
    console.info(`[speed] QC receipt section change: ${took.toFixed(1)} ms, option builds ${h.builds}, villa draws ${h.villaDraws}`);
    expect(Array.from(new Set(h.calls)).filter(call => !before.has(call))).toEqual([]);
    expect(h.builds).toBe(0);
    expect(h.villaDraws).toBe(0);
    expect(activityInput().disabled).toBe(false);
    fireEvent.focus(activityInput());
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map(option => option.getAttribute("data-value"))).toEqual(ACTIVITIES.filter(item => item.sectionCode === "S02").map(item => item.code));
  });
});
