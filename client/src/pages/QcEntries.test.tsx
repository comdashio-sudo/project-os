// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-82 batch 3: the QC receipts in the entries table — rows, ticking, delete after a counted preview, edit of the mark and date on the cell. Synthetic data only.
const h = vi.hoisted(() => ({ reverseCalls: [] as Array<Record<string, unknown>>, editCalls: [] as Array<Record<string, unknown>>,
  entries: [
    { id: "q1", at: "2026-12-02T09:00:00.000Z", from: true, to: false, on: "2026-12-02", byUserId: 1, byName: "QC engineer (synthetic)", villa: "701", activityCode: "FOOT", activityName: "Footings", latest: true, canChange: true },
    { id: "q2", at: "2026-12-01T09:00:00.000Z", from: null, to: true, on: "2026-12-01", byUserId: 1, byName: "QC engineer (synthetic)", villa: "701", activityCode: "FOOT", activityName: "Footings", latest: false, canChange: false },
    { id: "q3", at: "2026-12-01T08:00:00.000Z", from: null, to: true, on: "2026-12-01", byUserId: 2, byName: "Other QC (synthetic)", villa: "702", activityCode: "PAINT", activityName: "Paint", latest: true, canChange: true },
  ],
  mutation: (calls: Array<Record<string, unknown>>, answer: (input: Record<string, unknown>) => unknown) => ({ useMutation: (options?: { onSuccess?: () => void }) => ({
    isPending: false, error: null,
    mutate: (input: Record<string, unknown>) => { calls.push(input); options?.onSuccess?.(); },
    mutateAsync: async (input: Record<string, unknown>) => { calls.push(input); return answer(input); },
  }) }),
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ id, options, value, onValueChange, "aria-label": label }: { id?: string; options: Array<{ value: string; label: string }>; value?: string; onValueChange: (value: string) => void; "aria-label"?: string }) => (
  <select id={id} aria-label={label} value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ pmc: { invalidate: vi.fn() } }),
  pmc: {
    qcEntries: { useQuery: () => ({ data: { entries: h.entries, truncated: false, manager: false }, isLoading: false, isError: false, error: null, refetch: vi.fn() }) },
    reverseQcEntries: h.mutation(h.reverseCalls, input => ({ entries: (input.ids as string[]).length, villas: 2, written: !input.dryRun })),
    editQcEntry: h.mutation(h.editCalls, input => ({ id: input.id, received: input.received, date: input.date })),
  },
} }));

import QcEntries from "./QcEntries";

const view = () => render(<QcEntries tenantId="t" projectId="p" from="2026-11-01" to="2026-12-02" setFrom={vi.fn()} setTo={vi.fn()} today="2026-12-02" />);
afterEach(() => { cleanup(); h.reverseCalls.length = 0; h.editCalls.length = 0; });

describe("QcEntries (Q-82 batch 3)", () => {
  it("one row per QC change with villa, activity, before and after; a change that is not its receipt's latest cannot be ticked", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-qc-row]"));
    expect(rows.map(row => row.getAttribute("data-qc-row"))).toEqual(["open", "locked", "open"]);
    expect(rows[0].textContent).toMatch(/701.*Footings.*Received.*Not received/);
    expect(rows[1].textContent).toContain("Not the latest");
    expect(screen.getAllByRole("checkbox").filter(box => (box as HTMLButtonElement).disabled)).toHaveLength(1);
  });

  it("delete asks the server for a preview first (dry run), then deletes only the ticked rows on confirm", async () => {
    view();
    const remove = document.querySelector("[data-qc-entries-delete]") as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all shown" }));
    fireEvent.click(remove);
    await waitFor(() => expect(h.reverseCalls).toHaveLength(1));
    expect(h.reverseCalls[0]).toMatchObject({ ids: ["q1", "q3"], dryRun: true });
    expect(await screen.findByText(/2 changes will be deleted and the receipts of 2 villas go back/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(h.reverseCalls).toHaveLength(2));
    expect(h.reverseCalls[1]).toEqual({ tenantId: "t", projectId: "p", ids: ["q1", "q3"] });
  });

  it("edit: a double-click opens the mark and the date; saving sends both for that change; a locked row does not open; the same value cannot be saved", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-qc-row]"));
    fireEvent.doubleClick(rows[1].querySelector("[data-qc-cell]")!);
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    fireEvent.doubleClick(rows[0].querySelector("[data-qc-cell]")!);
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Receipt date"), { target: { value: "2026-11-30" } });
    fireEvent.change(screen.getByRole("combobox", { name: "After" }), { target: { value: "true" } });
    fireEvent.click(save);
    expect(h.editCalls).toEqual([{ tenantId: "t", projectId: "p", id: "q1", received: true, date: "2026-11-30" }]);
    expect(screen.getByRole("status").textContent).toContain("Receipt edited");
  });
});
