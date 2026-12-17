// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-82 batch 4: «حذف كل بيانات التجربة» — the manager's panel: marking needs the typed name; in a trial project the wipe asks the server for a count first, then
// sends the typed name; an approval in the project disables it; anyone else sees nothing. Synthetic data only.
const counts = { cells: 12, qcReceived: 4, dailyReportsKept: 3, siteRecordsKept: 1, confirmationsBlocking: 0 };
const h = vi.hoisted(() => ({ status: null as null | Record<string, unknown>, wipeCalls: [] as Array<Record<string, unknown>>, setCalls: [] as Array<Record<string, unknown>> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ pmc: { invalidate: vi.fn() } }),
  pmc: {
    trialProject: { useQuery: () => ({ data: h.status, isLoading: false, isError: false, error: null }) },
    setTrialProject: { useMutation: () => ({ isPending: false, error: null, mutateAsync: async (input: Record<string, unknown>) => { h.setCalls.push(input); return { isTrial: input.isTrial }; } }) },
    wipeTrialData: { useMutation: () => ({ isPending: false, error: null, mutateAsync: async (input: Record<string, unknown>) => { h.wipeCalls.push(input); return { ...(h.status!.counts as object), written: !input.dryRun }; } }) },
  },
} }));

import TrialData from "./TrialData";

const view = () => render(<TrialData tenantId="t" projectId="p" />);
afterEach(() => { cleanup(); h.wipeCalls.length = 0; h.setCalls.length = 0; });

describe("TrialData (Q-82 batch 4)", () => {
  it("a live project: the manager marks it as a trial only after typing its exact name", async () => {
    h.status = { name: "Villas trial (synthetic)", isTrial: false, manager: true, counts };
    view();
    expect(document.querySelector("[data-trial-data]")!.getAttribute("data-trial-data")).toBe("live");
    expect(document.querySelector("[data-trial-wipe]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mark the project as a trial" }));
    const confirm = screen.getByRole("button", { name: "Confirm" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Villas trial" } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Villas trial (synthetic)" } });
    fireEvent.click(confirm);
    await waitFor(() => expect(h.setCalls).toEqual([{ tenantId: "t", projectId: "p", isTrial: true, confirmName: "Villas trial (synthetic)" }]));
    expect((await screen.findByRole("status")).textContent).toContain("marked as a trial");
  });

  it("a trial project: delete asks for the count first (dry run), shows what goes back and what is kept, then sends the typed name", async () => {
    h.status = { name: "Villas trial (synthetic)", isTrial: true, manager: true, counts };
    view();
    fireEvent.click(document.querySelector("[data-trial-wipe]") as HTMLButtonElement);
    await waitFor(() => expect(h.wipeCalls).toEqual([{ tenantId: "t", projectId: "p", dryRun: true }]));
    expect(await screen.findByText(/Kept as they are: 3 daily reports, 1 site records/)).toBeTruthy();
    const confirm = screen.getByRole("button", { name: "Delete the trial data" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Villas trial (synthetic)" } });
    fireEvent.click(confirm);
    await waitFor(() => expect(h.wipeCalls[1]).toEqual({ tenantId: "t", projectId: "p", confirmName: "Villas trial (synthetic)" }));
    expect((await screen.findByRole("status")).textContent).toContain("12 activities and 4 QC receipts went back");
  });

  it("NEGATIVE: a submitted or approved work confirmation disables the wipe; someone who is not the manager sees no panel", () => {
    h.status = { name: "Villas trial (synthetic)", isTrial: true, manager: true, counts: { ...counts, confirmationsBlocking: 2 } };
    view();
    expect((document.querySelector("[data-trial-wipe]") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("2 subcontract work confirmations");
    cleanup();
    h.status = { name: "Villas trial (synthetic)", isTrial: true, manager: false, counts };
    view();
    expect(document.querySelector("[data-trial-data]")).toBeNull();
  });
});
