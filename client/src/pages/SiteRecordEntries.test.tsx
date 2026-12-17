// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-82 (I3 03-12 (3)): the site record in the entries table — fields as entered, the corrected one marked, a double-click correction on an open record only. Synthetic data only.
const figures = (overrides: Record<string, string> = {}) => ({ workforceCount: "40", shift: "day", weather: "Clear", summary: "Pour slab B1 (synthetic)", ...overrides });
const h = vi.hoisted(() => ({ correctCalls: [] as Array<Record<string, unknown>>, failing: false }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ pmc: { invalidate: vi.fn() } }),
  pmc: {
    siteRecordEntries: { useQuery: () => h.failing
      ? { data: undefined, isLoading: false, isError: true, error: { message: "PROJECT_OS_PERMISSION_DENIED", data: { code: "FORBIDDEN" } }, refetch: vi.fn() }
      : { data: { records: [
        { id: "f1", reportNumber: "FR-7", reportType: "daily", reportedAt: "2026-12-02T06:00:00.000Z", status: "submitted", createdByUserId: 1, createdByName: "Site engineer (synthetic)", figures: figures(), corrected: { workforceCount: "44", shift: "night" }, corrections: 2, canCorrect: true },
        { id: "f2", reportNumber: "FR-3", reportType: "inspection", reportedAt: "2026-11-20T06:00:00.000Z", status: "approved", createdByUserId: 2, createdByName: "Planner (synthetic)", figures: figures({ weather: "—" }), corrected: {}, corrections: 0, canCorrect: false },
      ], truncated: false, manager: false, fields: [] }, isLoading: false, isError: false, error: null, refetch: vi.fn() } },
    correctSiteRecordField: { useMutation: (options?: { onSuccess?: () => void }) => ({ isPending: false, error: null, mutate: (input: Record<string, unknown>) => { h.correctCalls.push(input); options?.onSuccess?.(); } }) },
  },
} }));

import SiteRecordEntries from "./SiteRecordEntries";

const view = () => render(<SiteRecordEntries tenantId="t" projectId="p" from="2026-11-01" to="2026-12-02" setFrom={vi.fn()} setTo={vi.fn()} today="2026-12-02" />);
afterEach(() => { cleanup(); h.correctCalls.length = 0; h.failing = false; });

describe("SiteRecordEntries (Q-82, I3 03-12)", () => {
  it("one row per record on its site day; the corrected value is shown, marked, with what was entered beside it; another's record is not open", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-site-record-row]"));
    expect(rows.map(row => row.getAttribute("data-site-record-row"))).toEqual(["open", "locked"]);
    expect(rows[0].textContent).toContain("2026-12-02");
    const workforce = rows[0].querySelector('[data-site-record-cell="workforceCount"]')!;
    expect(workforce.textContent).toContain("44");
    expect(workforce.textContent).toMatch(/Corrected.*Entered: 40/);
    expect(rows[0].querySelector('[data-site-record-cell="shift"]')!.textContent).toMatch(/Night.*Entered: Day/);
    expect(rows[1].textContent).toContain("Not allowed");
    expect((rows[0].querySelector("a") as HTMLAnchorElement).getAttribute("href")).toBe("/projects/t/p/field-records");
  });

  it("a double-click on a field of an open record opens it; save sends that record, field and value; the same value cannot be saved", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-site-record-row]"));
    fireEvent.doubleClick(rows[0].querySelector('[data-site-record-cell="weather"]')!);
    const input = screen.getByRole("textbox", { name: "Weather" }) as HTMLInputElement;
    expect(input.value).toBe("Clear");
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(input, { target: { value: "Dusty" } });
    fireEvent.click(save);
    expect(h.correctCalls).toEqual([{ tenantId: "t", projectId: "p", reportId: "f1", field: "weather", value: "Dusty" }]);
    expect(screen.getByRole("status").textContent).toContain("recorded beside the record");
  });

  it("NEGATIVE: a double-click on a locked record opens nothing, and a refused read says so instead of an empty table", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-site-record-row]"));
    fireEvent.doubleClick(rows[1].querySelector('[data-site-record-cell="summary"]')!);
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    cleanup();
    h.failing = true;
    view();
    expect(document.querySelector("[data-site-record-table]")).toBeNull();
    expect(document.body.textContent).not.toContain("No records with this filter.");
  });
});
