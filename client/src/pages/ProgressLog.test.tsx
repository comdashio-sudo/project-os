// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-70 (1): the progress log screen. Synthetic data only.
const h = vi.hoisted(() => ({ can: false, rowUndos: [] as Array<Record<string, unknown>>, loading: false, meFails: false, calls: [] as Array<Record<string, unknown>>, exported: { rows: [] as unknown[], columns: [] as Array<{ header: string; value: (row: unknown) => unknown }> } }));
vi.mock("@/lib/permissions", () => ({ useCan: () => h.can }));
// I4 (4 د): the address holds the filters — a tiny store stands for the browser's location (navigate replaces it, as the page asks)
const address = vi.hoisted(() => { let search = ""; const listeners = new Set<() => void>(); return { get: () => search, set: (value: string) => { search = value; listeners.forEach(listener => listener()); }, subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); }, navigations: [] as Array<[string, unknown]> }; });
vi.mock("@/components/pmc/DelayAnswer", () => ({ DelayAnswer: ({ enabled }: { enabled?: boolean }) => <div data-delay-answer="mock" data-enabled={String(enabled ?? true)} /> }));
vi.mock("wouter", async () => { const { useSyncExternalStore } = await import("react"); return { useSearch: () => useSyncExternalStore(address.subscribe, address.get), useLocation: () => ["/projects/t/p/progress-log", (to: string, options: unknown) => { address.navigations.push([to, options]); address.set(to.split("?")[1] ?? ""); }], useParams: () => ({ tenantId: "t", projectId: "p" }), Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }; });
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/components/ExportExcelButton", () => ({ ExportExcelButton: (props: { rows: unknown[]; columns: Array<{ header: string; value: (row: unknown) => unknown }> }) => { h.exported.rows = props.rows; h.exported.columns = props.columns; return <button type="button">Export</button>; } }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ id, options, value, onValueChange }: { id?: string; options: Array<{ value: string; label: string }>; value?: string; onValueChange: (value: string) => void }) => (
  <select id={id} value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));
const entries = [
  { key: "a", at: "2026-11-20T09:00:00.000Z", day: "2026-11-20", source: "manual", activityCode: "ACT01", activityName: "Excavation", from: null, to: "COMPLETE", byUserId: 1, byName: "Site engineer (synthetic)", villas: ["700", "701", "702", "703", "705"], blocks: ["BLK 33", "BLK 34"], villaCount: 5 },
  { key: "b", at: "2026-11-19T09:00:00.000Z", day: "2026-11-19", source: "qc", activityCode: "ACT02", activityName: "Backfill", from: null, to: "RECEIVED", byUserId: 2, byName: "QC engineer (synthetic)", villas: ["700"], blocks: ["BLK 33"], villaCount: 1 },
];
// the mock answers like the server does: a block filter keeps the entries that touched it, with only that block's villas (pmcProgressLog.ts)
const villaBlock: Record<string, string> = { "700": "BLK 33", "701": "BLK 33", "702": "BLK 34", "703": "BLK 34", "705": "BLK 34" };
const answer = (input: Record<string, unknown>) => entries
  .filter(entry => !input.source || entry.source === input.source)
  .filter(entry => !input.blockCode || entry.blocks.includes(String(input.blockCode)))
  .map(entry => (input.blockCode ? { ...entry, villas: entry.villas.filter(villa => villaBlock[villa] === input.blockCode), blocks: [String(input.blockCode)] } : entry))
  .map(entry => ({ ...entry, villaCount: entry.villas.length }));
vi.mock("@/lib/trpc", () => ({ trpc: { auth: { me: { useQuery: () => (h.meFails ? { data: undefined, error: new Error("me failed (synthetic)"), refetch: vi.fn() } : { data: { id: 1 }, error: null, refetch: vi.fn() }) } }, useUtils: () => ({ pmc: { invalidate: vi.fn() } }), pmc: { undoProgressBatch: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) }, undoProgressRow: { useMutation: () => ({ mutate: (input: Record<string, unknown>) => { h.rowUndos.push(input); }, reset: () => undefined, isPending: false, isSuccess: false, error: null }) },  progressLog: { useQuery: (input: Record<string, unknown>) => { h.calls.push(input); if (h.loading) return { data: undefined, isLoading: true, error: null }; return { data: { entries: answer(input), truncated: false, maxRows: 20000, filters: { people: [{ id: 1, name: "Site engineer (synthetic)" }, { id: 2, name: "QC engineer (synthetic)" }], blocks: ["BLK 33", "BLK 34"], activities: [{ code: "ACT01", name: "Excavation" }, { code: "ACT02", name: "Backfill" }] } }, isError: false, error: null, refetch: vi.fn() }; } } } } }));

import ProgressLog, { villaRanges } from "./ProgressLog";

afterEach(() => { cleanup(); address.set(""); address.navigations.length = 0; });
const select = (label: string, value: string) => fireEvent.change(document.getElementById(screen.getAllByText(label).find(node => node.closest("label"))!.closest("label")!.getAttribute("for")!)!, { target: { value } });

describe("ProgressLog (Q-70 1)", () => {
  it("Q-73 (2): while the log is read, its rows' shape shows as a busy status, not an empty list", () => {
    h.loading = true;
    try {
      render(<ProgressLog />);
      const state = document.querySelector("[data-screen-state=loading]")!;
      expect(state.getAttribute("aria-busy")).toBe("true");
      expect(state.querySelector("[data-skeleton=list]")).toBeTruthy();
      expect(document.querySelector("[data-log-entry]")).toBeNull();
    } finally { h.loading = false; }
  });
  it("I4 regression: the «where the project stands» strip does not read while the log's first page is read (one tRPC batch made the log wait for the board); it reads once the log has answered", () => {
    h.loading = true;
    try {
      render(<ProgressLog />);
      expect(document.querySelector("[data-delay-answer]")!.getAttribute("data-enabled")).toBe("false");
    } finally { h.loading = false; }
    cleanup();
    render(<ProgressLog />);
    expect(document.querySelector("[data-delay-answer]")!.getAttribute("data-enabled")).toBe("true");
  });
  it("the signed-in user's failure is said (an alert with a retry), and the log itself still shows; NEGATIVE: no alert while the user is read", () => {
    render(<ProgressLog />);
    expect(screen.queryByRole("alert", { name: "Signed-in user" })).toBeNull();
    cleanup();
    h.meFails = true;
    try {
      render(<ProgressLog />);
      expect(screen.getByRole("alert", { name: "Signed-in user" }).textContent).toContain("Could not load: Signed-in user");
      expect(document.querySelectorAll("[data-log-entry]")).toHaveLength(2);
    } finally { h.meFails = false; }
  });
  it("POSITIVE: one row per entry, its villas as ranges, before → after and the source; the Excel export is exactly the rows shown", () => {
    render(<ProgressLog />);
    const rows = Array.from(document.querySelectorAll("[data-log-entry]"));
    expect(rows.map(row => row.getAttribute("data-log-entry"))).toEqual(["manual", "qc"]);
    expect(rows[0].textContent).toContain("700–703, 705");
    expect(rows[0].textContent).toContain("— → Done");
    expect(rows[1].textContent).toContain("QC receipt");
    expect(h.exported.rows).toHaveLength(2);
    const villas = h.exported.columns.find(column => column.header === "Villas")!;
    expect(villas.value(h.exported.rows[0])).toBe("700–703, 705");
  });

  it("review of #569 (C, change 1): a block goes to the server, and an entry that touched two blocks shows — and exports — only the chosen block's villas", () => {
    render(<ProgressLog />);
    select("Block", "BLK 33");
    expect(h.calls.at(-1)).toMatchObject({ blockCode: "BLK 33" });
    const rows = Array.from(document.querySelectorAll("[data-log-entry]"));
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("700–701");
    expect(rows[0].textContent).not.toContain("702");
    expect((h.exported.rows as Array<{ villas: string[] }>)[0].villas).toEqual(["700", "701"]);
  });

  it("NEGATIVE: a source the server leaves out is gone from the screen AND the export; a filter nothing matches says so", () => {
    render(<ProgressLog />);
    select("Source", "qc");
    expect(h.calls.at(-1)).toMatchObject({ source: "qc" });
    expect(Array.from(document.querySelectorAll("[data-log-entry]")).map(row => row.getAttribute("data-log-entry"))).toEqual(["qc"]);
    expect(h.exported.rows).toHaveLength(1);
    select("Block", "BLK 34");
    expect(document.querySelectorAll("[data-log-entry]")).toHaveLength(0);
    expect(h.exported.rows).toEqual([]);
    expect(screen.getByText("No entries with this filter.")).toBeTruthy();
  });

  it("review of #574 (C, change 1, sibling): a change through review reads «Done · awaiting review» in its language, never the raw status word", () => {
    entries.push({ ...entries[0], key: "c", from: "UNDER_REVIEW", to: "COMPLETE" } as unknown as (typeof entries)[number]);
    try {
      render(<ProgressLog />);
      const row = Array.from(document.querySelectorAll("[data-log-entry]")).find(item => item.textContent?.includes("Done · awaiting review"))!;
      expect(row.textContent).toContain("Done · awaiting review → Done");
      expect(document.body.textContent).not.toContain("UNDER_REVIEW");
    } finally { entries.pop(); }
  });

  it("villa ranges fold only consecutive numbers", () => {
    expect(villaRanges(["1", "2", "3", "5", "7", "8"])).toBe("1–3, 5, 7–8");
    expect(villaRanges(["A1", "A2"])).toBe("A1, A2");
    expect(villaRanges([])).toBe("");
  });

  it("I3 (2): on my own save, ONE villa is taken back from the log — the dialog names the villa, the status now and after, and that the other villas do not change; a villa already back is disabled", () => {
    h.can = true; h.rowUndos = [];
    const save = entries[0] as Record<string, unknown>;
    save.lines = [{ id: "11111111-1111-4111-8111-111111111111", villa: "700", block: "BLK 33", undone: false }, { id: "22222222-2222-4222-8222-222222222222", villa: "701", block: "BLK 33", undone: true }];
    try {
      render(<ProgressLog />);
      expect((document.querySelector('[data-line="701"]') as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(document.querySelector('[data-line="700"]')!);
      expect(screen.getByRole("dialog").textContent).toContain("Take back the update of villa 700");
      expect(document.querySelector("[data-line-summary]")!.textContent).toContain("Done");
      expect(document.querySelector("[data-line-summary]")!.textContent).toContain("Not Started");
      expect(document.querySelector("[data-line-impact]")!.textContent).toBe("The other villas of this save (1) do not change.");
      fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
      expect(h.rowUndos).toHaveLength(1);
      expect(h.rowUndos[0]).toMatchObject({ tenantId: "t", projectId: "p", historyId: "11111111-1111-4111-8111-111111111111" });
    } finally { h.can = false; delete save.lines; }
  });

  it("NEGATIVE (I3 2): without the correction's permission there is no per-villa undo", () => {
    (entries[0] as Record<string, unknown>).lines = [{ id: "11111111-1111-4111-8111-111111111111", villa: "700", block: "BLK 33", undone: false }];
    try { render(<ProgressLog />); expect(document.querySelector("[data-line-undo]")).toBeNull(); } finally { delete (entries[0] as Record<string, unknown>).lines; }
  });

  it("I4 (4 د): the filters are read from the address — a link from an indicator opens the log already filtered (villa, activity, every date)", () => {
    address.set("from=&villa=705&activity=ACT01");
    render(<ProgressLog />);
    const last = h.calls[h.calls.length - 1];
    expect(last).toMatchObject({ villa: "705", activityCodes: ["ACT01"] });
    expect(last.from).toBeUndefined(); // an empty «from» is every date, not the last 30 days
    expect((document.querySelector("[data-villa-filter]") as HTMLInputElement).value).toBe("705");
  });
  it("Q-108: several items in the address are «any of the chosen»: the server gets the list, each item is a badge that comes off alone", () => {
    address.set("from=&activity=ACT01,ACT02");
    render(<ProgressLog />);
    expect(h.calls.at(-1)).toMatchObject({ activityCodes: ["ACT01", "ACT02"] });
    expect(h.calls.at(-1)).not.toHaveProperty("activityCode");
    expect(document.querySelectorAll("[data-report-badge^='activity:']")).toHaveLength(2);
  });
  it("I4 (4 د): choosing a filter writes it into the address (replace, so «back» leaves the log with the filters as they were); NEGATIVE: «All» removes it", () => {
    render(<ProgressLog />);
    select("Source", "qc");
    expect(address.get()).toBe("source=qc");
    expect(address.navigations[0]).toEqual(["/projects/t/p/progress-log?source=qc", { replace: true }]);
    expect(h.calls[h.calls.length - 1]).toMatchObject({ source: "qc" });
    select("Source", "__all");
    expect(address.get()).toBe("");
  });
});
