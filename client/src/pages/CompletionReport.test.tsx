// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-70 (2): the completion report screen. Synthetic data only.
const row = (villa: string, activityCode: string, status: string) => ({ unitId: `u-${villa}`, activityId: `a-${activityCode}`, manualUpdate: null as null | Record<string, unknown>, villa, blockCode: "BLK 33", phase: "PH1", modelCode: "C", activityCode, activityName: activityCode === "ACT01" ? "Excavation" : "Footings", weightPercent: 50, status, startedOn: status === "NOT_STARTED" ? null : "2026-11-20", completedOn: status === "COMPLETE" ? "2026-11-21" : null, qcReceived: null, qcOn: null, lastBy: null, lastAt: null });
const all = [row("700", "ACT01", "COMPLETE"), row("700", "ACT02", "IN_PROGRESS"), row("701", "ACT01", "NOT_STARTED"), row("701", "ACT02", "NOT_STARTED"), row("702", "ACT01", "COMPLETE"), row("702", "ACT02", "UNDER_REVIEW")];
const h = vi.hoisted(() => ({ loading: false, can: new Set<string>(), mutations: [] as Array<[string, Record<string, unknown>]>, calls: [] as Array<Record<string, unknown>>, fetches: [] as Array<Record<string, unknown>>, built: [] as unknown[], meta: null as null | { extra?: Array<[string, string]>; filters?: string }, downloaded: [] as string[] }));
vi.mock("@/components/pmc/DelayAnswer", () => ({ DelayAnswer: () => null }));
vi.mock("wouter", () => ({ useParams: () => ({ tenantId: "t", projectId: "p" }), Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/excelExport", () => ({ buildTableWorkbook: async (input: { rows: unknown[]; meta: { extra?: Array<[string, string]>; filters?: string } }) => { h.built = input.rows; h.meta = input.meta; return new ArrayBuffer(1); }, downloadWorkbook: (name: string) => { h.downloaded.push(name); }, exportFileName: (name: string) => `${name}.xlsx` }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ id, options, value, onValueChange }: { id?: string; options: Array<{ value: string; label: string }>; value?: string; onValueChange: (value: string) => void }) => (
  <select id={id} value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));
const page = (input: { offset?: number; limit?: number; status?: string; activityCodes?: string[] }) => {
  const rows = all.filter(item => (!input.status || item.status === input.status) && (!input.activityCodes?.length || input.activityCodes.includes(item.activityCode))); const offset = input.offset ?? 0; const limit = input.limit ?? 200;
  // I3 04-12 (5) ب: the figure (from the server, with the first page only)
  const summary = offset === 0 ? { dataAsOf: "2026-12-04T09:30:00.000Z", progressPercent: input.status ? null : 41.25, villas: input.status ? null : 3, activity: null, rows: rows.length,
    byStatus: { NOT_STARTED: rows.filter(item => item.status === "NOT_STARTED").length, IN_PROGRESS: rows.filter(item => item.status === "IN_PROGRESS").length, UNDER_REVIEW: rows.filter(item => item.status === "UNDER_REVIEW").length, COMPLETE: rows.filter(item => item.status === "COMPLETE").length } } : null;
  return { summary, total: rows.length, offset, limit, rows: rows.slice(offset, offset + limit), nextOffset: offset + limit < rows.length ? offset + limit : null, filters: offset === 0 ? { blocks: ["BLK 33"], phases: ["PH1"], activities: [{ code: "ACT01", name: "Excavation" }, { code: "ACT02", name: "Footings" }] } : null };
};
vi.mock("@/lib/permissions", () => ({ useCan: (code: string) => h.can.has(code) }));
vi.mock("@/lib/trpc", () => { const mutation = (name: string) => ({ useMutation: () => ({ mutate: (input: Record<string, unknown>) => { h.mutations.push([name, input]); }, reset: () => undefined, isPending: false, error: null }) }); return { trpc: {
  auth: { me: { useQuery: () => ({ data: { id: 7 } }) } },
  useUtils: () => ({ pmc: { invalidate: vi.fn(), completionReport: { fetch: async (input: Record<string, unknown>) => { h.fetches.push(input); return page({ ...input, limit: 2 }); } } } }),
  pmc: { setUnitActivityStatus: mutation("edit"), undoProgressRow: mutation("row"), undoProgressBatch: mutation("batch"), completionReport: { useQuery: (input: Record<string, unknown>) => { h.calls.push(input); return { data: h.loading ? undefined : page(input), isError: false, error: null, refetch: vi.fn() }; } } },
} }; });

import CompletionReport from "./CompletionReport";

beforeEach(() => { h.loading = false; h.can = new Set(); h.mutations = []; all.forEach(item => { item.manualUpdate = null; }); h.calls = []; h.fetches = []; h.built = []; h.meta = null; h.downloaded = []; });
afterEach(() => cleanup());

describe("CompletionReport (Q-70 2)", () => {
  it("POSITIVE: a row per villa × activity with its status and days; the export reads EVERY page of the filters and writes them all, not only the page on screen", async () => {
    render(<CompletionReport />);
    expect(document.querySelector("[data-completion-report] [data-report-count]")!.textContent).toBe("6 rows");
    expect(document.querySelectorAll("[data-completion-report] tbody tr")).toHaveLength(6);
    expect(document.querySelector("[data-completion-report] tbody")!.textContent).toContain("Done · awaiting review"); // review of #574 (C, change 1): never the raw word
    expect(document.querySelector("[data-completion-report] tbody")!.textContent).not.toContain("UNDER_REVIEW");
    fireEvent.click(screen.getByRole("button", { name: "Export 6 rows to Excel" }));
    await waitFor(() => expect(h.downloaded).toEqual(["completion-report.xlsx"]));
    expect(h.fetches.map(input => input.offset)).toEqual([0, 2, 4]); // three pages of two
    expect(h.built).toEqual(all);
  });

  it("NEGATIVE: a filter goes to the server and back to the first page; the export then carries the same filter", async () => {
    render(<CompletionReport />);
    fireEvent.change(document.getElementById(screen.getByText("Status", { selector: "label" }).getAttribute("for")!)!, { target: { value: "NOT_STARTED" } });
    expect(h.calls.at(-2)).toMatchObject({ status: "NOT_STARTED", offset: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Export 2 rows to Excel" }));
    await waitFor(() => expect(h.downloaded).toHaveLength(1));
    expect(h.fetches.every(input => input.status === "NOT_STARTED")).toBe(true);
    expect(h.built).toEqual(all.filter(item => item.status === "NOT_STARTED"));
  });

  it("Q-108: several items are «any of the chosen»: the server gets the list, the badges name each item, and the export carries the very same list and rows", async () => {
    render(<CompletionReport />);
    fireEvent.click(document.querySelector("[data-item-filter-toggle]")!);
    fireEvent.click(document.querySelector('[data-item-option="ACT01"] input')!);
    fireEvent.click(document.querySelector('[data-item-option="ACT02"] input')!);
    const tableCall = h.calls.filter(call => call.limit === 200).at(-1)!;
    expect(tableCall).toMatchObject({ activityCodes: ["ACT01", "ACT02"], offset: 0 });
    expect(tableCall).not.toHaveProperty("activityCode");
    expect(document.querySelectorAll("[data-report-badge^='activity:']")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Export \d+ rows to Excel/ }));
    await waitFor(() => expect(h.downloaded).toHaveLength(1));
    expect(h.fetches.every(input => JSON.stringify(input.activityCodes) === JSON.stringify(["ACT01", "ACT02"]))).toBe(true);
    expect(h.built).toEqual(all.filter(item => ["ACT01", "ACT02"].includes(item.activityCode)));
  });

  it("POSITIVE (I3 04-12 (5) ب): the figure above the table — data date, project progress, rows by status — and the Excel file carries the very same lines", async () => {
    render(<CompletionReport />);
    const figure = document.querySelector("[data-report-figure]")!.textContent!;
    expect(figure).toContain("Data as of"); expect(figure).toContain("\u206641.25%\u2069 · 3 villas"); expect(figure).toContain("Done 2 · Done · awaiting review 1 · On Progress 1 · Not Started 2");
    fireEvent.click(screen.getByRole("button", { name: "Export 6 rows to Excel" }));
    await waitFor(() => expect(h.downloaded).toHaveLength(1));
    const lines = Array.from(document.querySelectorAll("[data-report-figure] dt")).map(dt => [dt.textContent, dt.nextElementSibling!.textContent]);
    expect(h.meta?.extra).toEqual(lines);
    expect(lines.map(line => line[0])).toEqual(["Data as of", "Project progress", "Rows by status"]);
  });

  it("NEGATIVE (I3 04-12 (5) ب): with a status filter no weighted figure is claimed — it says so, on screen and in the file", async () => {
    render(<CompletionReport />);
    fireEvent.change(document.getElementById(screen.getByText("Status", { selector: "label" }).getAttribute("for")!)!, { target: { value: "NOT_STARTED" } });
    expect(document.querySelector("[data-report-figure]")!.textContent).toContain("No weighted figure with an activity, status or villa filter");
    expect(document.querySelector("[data-report-figure]")!.textContent).not.toContain("%");
    fireEvent.click(screen.getByRole("button", { name: "Export 2 rows to Excel" }));
    await waitFor(() => expect(h.downloaded).toHaveLength(1));
    expect(h.meta?.extra?.[1]).toEqual(["Project progress", "No weighted figure with an activity, status or villa filter"]);
    // owner's order 13-12: the file says which filters it was made with, and the same choice is on screen as a badge that comes off alone
    expect(h.meta?.filters).toBe("Status: Not Started");
    expect(document.querySelector('[data-report-badge="status"]')!.textContent).toContain("Not Started");
    fireEvent.click(document.querySelector('[data-report-badge="status"] button')!);
    expect(document.querySelector("[data-report-badge]")).toBeNull();
  });

  // I3 04-12 15:45 (2): the row's own actions
  const openActions = (key: string) => fireEvent.click(document.querySelector(`[data-row-actions="${key}"]`)!);
  const summary = () => document.querySelector("[data-action-summary]")!.textContent;

  it("NEGATIVE (read only): without project.pmc.update there is no actions column at all", () => {
    render(<CompletionReport />);
    expect(document.querySelector("[data-row-actions]")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Actions" })).toBeNull();
  });

  it("POSITIVE (edit): the dialog names the villa, the activity, the status now and after; confirming sends the screen's «last changed» stamp so another user's newer change is not overwritten", () => {
    h.can = new Set(["project.pmc.update"]);
    all[1].lastAt = "2026-11-20T08:00:00.000Z" as never;
    render(<CompletionReport />);
    openActions("700/ACT02");
    expect(screen.getByRole("dialog").textContent).toContain("Villa 700 — actions");
    fireEvent.change(document.getElementById(screen.getByText("New status", { selector: "label" }).getAttribute("for")!)!, { target: { value: "COMPLETE" } });
    expect(summary()).toContain("700"); expect(summary()).toContain("Footings"); expect(summary()).toContain("On Progress"); expect(document.querySelector("[data-action-after]")!.textContent).toBe("Done");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(h.mutations).toEqual([["edit", { tenantId: "t", projectId: "p", unitId: "u-700", activityDefinitionId: "a-ACT02", status: "COMPLETE", expectedLastChangedAt: "2026-11-20T08:00:00.000Z" }]]);
    all[1].lastAt = null as never;
  });

  it("POSITIVE (this villa vs the whole save): «this villa» sends its own line and says the other villas do not change; «the whole save» says how many villas it moves", () => {
    h.can = new Set(["project.pmc.update", "project.manage"]);
    all[0].manualUpdate = { historyId: "h-700", batchId: "b-1", byUserId: 7, from: "IN_PROGRESS", to: "COMPLETE", batchVillas: 3 };
    render(<CompletionReport />);
    openActions("700/ACT01");
    fireEvent.click(document.querySelector('[data-action-mode="row"]')!);
    expect(document.querySelector("[data-action-after]")!.textContent).toBe("On Progress");
    expect(document.querySelector("[data-action-impact]")!.textContent).toContain("The other villas of this save (2) do not change.");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(h.mutations[0][0]).toBe("row");
    expect(h.mutations[0][1]).toMatchObject({ tenantId: "t", projectId: "p", historyId: "h-700" });
    expect(String(h.mutations[0][1].clientRequestId)).toMatch(/^[0-9a-f-]{36}$/);
    fireEvent.click(document.querySelector('[data-action-mode="batch"]')!);
    expect(document.querySelector("[data-action-impact]")!.textContent).toContain("Every villa of this save (3)");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(h.mutations[1]).toEqual(["batch", { tenantId: "t", projectId: "p", batchId: "b-1", correctHistorical: true }]);
  });

  it("NEGATIVE: another person's save, or a last change that is not a save, offers no undo (the reason is said, no confirm button)", () => {
    h.can = new Set(["project.pmc.update", "project.manage"]);
    all[0].manualUpdate = { historyId: "h-700", batchId: "b-1", byUserId: 99, from: "IN_PROGRESS", to: "COMPLETE", batchVillas: 3 };
    render(<CompletionReport />);
    openActions("700/ACT01");
    fireEvent.click(document.querySelector('[data-action-mode="row"]')!);
    expect(document.querySelector("[data-action-unavailable]")!.textContent).toContain("Only the person who saved");
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    cleanup(); render(<CompletionReport />);
    openActions("701/ACT01");
    fireEvent.click(document.querySelector('[data-action-mode="batch"]')!);
    expect(document.querySelector("[data-action-unavailable]")!.textContent).toContain("not a progress update");
    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    expect(h.mutations).toEqual([]);
  });

  it("I3 (2): every column is said where it changes — the status in the row, the villa/activity/weight at their source (linked), the days and «last moved by» computed from the log", () => {
    render(<CompletionReport />);
    const kinds = Object.fromEntries(Array.from(document.querySelectorAll("[data-field]")).map(row => [row.getAttribute("data-field"), row.getAttribute("data-field-kind")]));
    expect(kinds).toEqual({ villa: "source", block: "source", phase: "source", model: "source", activity: "source", weight: "source", status: "row", started: "computed", completed: "computed", qc: "source", lastBy: "computed" });
    const link = (field: string) => document.querySelector(`[data-field="${field}"] a`)!.getAttribute("href");
    expect([link("weight"), link("status"), link("started"), link("qc")]).toEqual(["/projects/t/p/pmc", "/m/t/p/progress", "/projects/t/p/progress-log", "/m/t/p/qc"]);
    // every column of the table has its line (none left unexplained)
    expect(document.querySelectorAll("[data-field]")).toHaveLength(document.querySelectorAll("[data-completion-report] thead th").length);
  });

  // I4 04-12 15:45 (4 د): on a slow first load the table said «No rows» before any row was read — an empty project, as far as the reader could tell
  it("#646: a long activity name wraps inside its column and keeps its code whole; the other columns stay on one line", () => {
    render(<CompletionReport />);
    const cells = Array.from(document.querySelectorAll<HTMLElement>("[data-activity-cell]"));
    expect(cells.length).toBeGreaterThan(0);
    for (const cell of cells) {
      expect(cell.className).toContain("whitespace-normal");
      expect(cell.className).toContain("max-w-96");
      expect(cell.className).not.toContain("whitespace-nowrap");
      expect(cell.querySelector("bdi")?.className).toContain("whitespace-nowrap");
    }
  });

  it("NEGATIVE (I4): while the first page is still being read the table says so, never «no rows»", () => {
    h.loading = true;
    render(<CompletionReport />);
    expect(document.querySelector("[data-rows-loading]")?.textContent).toBe("Reading the rows…");
    expect(screen.queryByText("No rows with this filter.")).toBeNull();
    expect(screen.queryByText(/^No rows/)).toBeNull();
  });
});
