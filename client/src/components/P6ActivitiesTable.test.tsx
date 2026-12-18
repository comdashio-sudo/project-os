/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-66 (I68): the P6 card's activities as read, before confirming — a page from the server, a search that asks the server again, the next page, and a
// date the schedule does not carry said on its row. Synthetic rows only.
const h = vi.hoisted(() => ({ language: "en" as "ar" | "en" | "ur", inputs: [] as Array<Record<string, unknown>>, data: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en", setLanguage: () => undefined }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Localized error" }));
vi.mock("@/lib/trpc", () => ({ trpc: { smartImport: { p6Grid: { useQuery: (input: Record<string, unknown>) => { h.inputs.push(input); return { data: h.data, isLoading: false, error: null }; } } } } }));
import { P6ActivitiesTable } from "./P6ActivitiesTable";

const rows = Array.from({ length: 200 }, (_, index) => ({ row: index + 1, code: `A${1000 + index}`, name: `Activity ${index + 1} (synthetic)`, wbsCode: "PRJ.1", plannedStart: "2026-01-01", plannedFinish: "2026-01-10", percentComplete: 0, status: "TK_NotStart", missingDates: false }));
beforeEach(() => { h.language = "en"; h.inputs = []; h.data = { total: 611, wbs: 140, missingDates: 1, shownTotal: 611, offset: 0, pageSize: 200, rows: [...rows.slice(0, 199), { ...rows[199], plannedStart: "", plannedFinish: "", missingDates: true }], issues: [] }; });
afterEach(() => cleanup());

describe("P6ActivitiesTable (Q-66)", () => {
  it("shows the page the server read, with the file's totals; a row without dates says so instead of inventing them", () => {
    render(<P6ActivitiesTable tenantId="t" projectId="p" uploadKey="imports/t/p/smart/k/s.xer" language="en" />);
    expect(h.inputs[0]).toEqual({ tenantId: "t", projectId: "p", uploadKey: "imports/t/p/smart/k/s.xer", offset: 0 });
    expect(document.querySelector("[data-p6-activities-summary]")!.textContent).toBe("Activities: 611 · WBS items: 140 · Activities without dates: 1");
    expect(document.querySelectorAll("[data-p6-activity]")).toHaveLength(200);
    expect(document.querySelector("[data-p6-activity='A1000']")!.textContent).toContain("Not started");
    expect(document.querySelector("[data-p6-activity='A1199']")!.textContent).toContain("No date in the schedule");
    expect(document.querySelector("[data-p6-activities-page]")!.textContent).toBe("1–200 of 611");
  });

  it("the search and the next page ask the server again (the file is never sent whole)", () => {
    render(<P6ActivitiesTable tenantId="t" projectId="p" uploadKey="k" language="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(h.inputs.at(-1)).toEqual({ tenantId: "t", projectId: "p", uploadKey: "k", offset: 200 });
    fireEvent.change(screen.getByLabelText("Search the activities"), { target: { value: "A1150" } });
    expect(h.inputs.at(-1)).toEqual({ tenantId: "t", projectId: "p", uploadKey: "k", offset: 0, search: "A1150" });
  });

  it("a column header asks the SERVER to sort the whole file (not this page), from the first page; pressed again, descending", () => {
    render(<P6ActivitiesTable tenantId="t" projectId="p" uploadKey="k" language="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    const header = screen.getByRole("columnheader", { name: /Activity code/ });
    fireEvent.click(within(header).getByRole("button"));
    expect(h.inputs.at(-1)).toEqual({ tenantId: "t", projectId: "p", uploadKey: "k", offset: 0, sort: { key: "code", direction: "asc" } });
    expect(header.getAttribute("aria-sort")).toBe("ascending");
    fireEvent.click(within(header).getByRole("button"));
    expect(h.inputs.at(-1)).toMatchObject({ offset: 0, sort: { key: "code", direction: "desc" } });
    // the rows are drawn as the server sent them: the page is not re-sorted in the browser
    expect(Array.from(document.querySelectorAll("[data-p6-activity]")).slice(0, 2).map(row => row.getAttribute("data-p6-activity"))).toEqual(["A1000", "A1001"]);
  });

  it("NEGATIVE: nothing matching says so, in Arabic", () => {
    h.language = "ar"; h.data = { total: 611, wbs: 140, missingDates: 0, shownTotal: 0, offset: 0, pageSize: 200, rows: [], issues: [] };
    render(<P6ActivitiesTable tenantId="t" projectId="p" uploadKey="k" language="ar" />);
    expect(screen.getByText("لا نشاط يطابق البحث.")).toBeTruthy();
    expect(document.querySelector("[data-p6-activities-page]")).toBeNull();
  });
});
