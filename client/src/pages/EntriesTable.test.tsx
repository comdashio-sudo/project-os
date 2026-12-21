// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-82: the entries table — rows, ticking, delete after a counted preview, edit on the cell. Synthetic data only.
const h = vi.hoisted(() => ({ reverseCalls: [] as Array<Record<string, unknown>>, editCalls: [] as Array<Record<string, unknown>>,
  entries: [
  { id: "e1", at: "2026-12-02T09:00:00.000Z", source: "manual", note: "batch x", from: "IN_PROGRESS", to: "COMPLETE", byUserId: 1, byName: "Site engineer (synthetic)", villa: "701", blockCode: "B1", activityCode: "FOOT", activityName: "Footings", reversed: false, latest: true, canChange: true },
  { id: "e2", at: "2026-12-02T08:00:00.000Z", source: "manual", note: "batch y", from: null, to: "IN_PROGRESS", byUserId: 1, byName: "Site engineer (synthetic)", villa: "701", blockCode: "B1", activityCode: "FOOT", activityName: "Footings", reversed: false, latest: false, canChange: false },
  { id: "e3", at: "2026-12-01T08:00:00.000Z", source: "dailyReport", note: "Daily report 2026-12-01", from: null, to: "IN_PROGRESS", byUserId: 2, byName: "Planner (synthetic)", villa: "702", blockCode: "B1", activityCode: "PAINT", activityName: "Paint", reversed: false, latest: true, canChange: true },
],
  mutation: (calls: Array<Record<string, unknown>>, answer: (input: Record<string, unknown>) => unknown) => ({ useMutation: (options?: { onSuccess?: () => void }) => ({
  isPending: false, error: null,
  mutate: (input: Record<string, unknown>) => { calls.push(input); options?.onSuccess?.(); },
  mutateAsync: async (input: Record<string, unknown>) => { calls.push(input); return answer(input); },
}) }),
}));
vi.mock("wouter", () => ({ useParams: () => ({ tenantId: "t", projectId: "p" }), Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ id, options, value, onValueChange, "aria-label": label }: { id?: string; options: Array<{ value: string; label: string }>; value?: string; onValueChange: (value: string) => void; "aria-label"?: string }) => (
  <select id={id} aria-label={label} value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ pmc: { invalidate: vi.fn() } }),
  pmc: {
    siteRecordEntries: { useQuery: () => ({ data: { records: [], truncated: false, manager: false, fields: [] }, isLoading: false, isError: false, error: null }) },
    correctSiteRecordField: { useMutation: () => ({ isPending: false, error: null, mutate: vi.fn() }) },
    trialProject: { useQuery: () => ({ data: undefined, isLoading: false, isError: false, error: null }) },
    setTrialProject: { useMutation: () => ({ isPending: false, error: null, mutateAsync: vi.fn() }) },
    wipeTrialData: { useMutation: () => ({ isPending: false, error: null, mutateAsync: vi.fn() }) },
    entries: { useQuery: () => ({ data: { entries: h.entries, truncated: false, manager: true, statuses: ["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"] }, isLoading: false, isError: false, error: null, refetch: vi.fn() }) },
    reverseEntries: h.mutation(h.reverseCalls, input => ({ entries: (input.ids as string[]).length, cells: (input.ids as string[]).length, villas: 2, written: !input.dryRun })),
    editEntry: h.mutation(h.editCalls, input => ({ id: input.id, from: "COMPLETE", to: input.status })),
  },
} }));

import EntriesTable from "./EntriesTable";

afterEach(() => { cleanup(); h.reverseCalls.length = 0; h.editCalls.length = 0; });

describe("EntriesTable (Q-82)", () => {
  it("one row per entry with villa, activity, before and after; a row that is not the cell's latest cannot be ticked", () => {
    render(<EntriesTable />);
    const rows = Array.from(document.querySelectorAll("[data-entry-row]"));
    expect(rows.map(row => row.getAttribute("data-entry-row"))).toEqual(["open", "locked", "open"]);
    expect(rows[0].textContent).toContain("701");
    expect(rows[0].textContent).toContain("On Progress");
    expect(rows[0].textContent).toContain("Done");
    expect(rows[1].textContent).toContain("Not the latest");
    expect(rows[2].textContent).toContain("Daily report");
    expect((screen.getByRole("checkbox", { name: "Select 701 FOOT — Footings Done", hidden: true }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getAllByRole("checkbox").filter(box => (box as HTMLButtonElement).disabled)).toHaveLength(1);
  });

  it("delete stays off until rows are ticked; it asks the server for a preview first (dry run), then deletes only on confirm", async () => {
    render(<EntriesTable />);
    const remove = document.querySelector("[data-entries-delete]") as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all shown" }));
    expect(remove.disabled).toBe(false);
    fireEvent.click(remove);
    await waitFor(() => expect(h.reverseCalls).toHaveLength(1));
    expect(h.reverseCalls[0]).toMatchObject({ ids: ["e1", "e3"], dryRun: true });
    expect(await screen.findByText(/2 entries will be deleted and 2 villas go back/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(h.reverseCalls).toHaveLength(2));
    expect(h.reverseCalls[1]).toEqual({ tenantId: "t", projectId: "p", ids: ["e1", "e3"] });
    expect(await screen.findByText(/Entries deleted/)).toBeTruthy();
  });

  it("edit: a double-click on the status opens a choice; saving sends the new status for that entry only; a locked row does not open", () => {
    render(<EntriesTable />);
    const rows = Array.from(document.querySelectorAll("[data-entry-row]"));
    fireEvent.doubleClick(rows[1].querySelectorAll("td")[6]);
    expect(screen.queryByRole("combobox", { name: "After" })).toBeNull();
    fireEvent.doubleClick(rows[0].querySelectorAll("td")[6]);
    fireEvent.change(screen.getByRole("combobox", { name: "After" }), { target: { value: "UNDER_REVIEW" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(h.editCalls).toEqual([{ tenantId: "t", projectId: "p", id: "e1", status: "UNDER_REVIEW" }]);
  });
});
