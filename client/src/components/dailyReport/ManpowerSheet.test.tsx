/** @vitest-environment jsdom */
import React, { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LABOUR_VIEW_KEY, LabourSection, ManpowerSheet, initialLabourView } from "./ManpowerSheet";
import type { LabourCells } from "./CoreSections";

// Owner's order 2026-12-20: the labour section as the site's MANPOWER sheet. The companies, roles and figures are made up.
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
beforeEach(() => { window.localStorage.setItem(LABOUR_VIEW_KEY, "sheet"); });
afterEach(() => { cleanup(); window.localStorage.clear(); });

const companies = [
  { id: "b", name: "Sub Beta (example)", role: "sub" as const, active: true, createdAt: "2026-01-03T00:00:00Z" },
  { id: "m", name: "Main Co (example)", role: "main" as const, active: true, createdAt: "2026-01-01T00:00:00Z" },
  { id: "a", name: "Sub Alpha (example)", role: "sub" as const, active: true, createdAt: "2026-01-02T00:00:00Z" },
  { id: "x", name: "Gone Co (example)", role: "sub" as const, active: false, createdAt: "2025-01-01T00:00:00Z" },
];
const roles = [
  { id: "dr", name: "Driver (example)", category: "indirect" as const, active: true, sortOrder: 20 },
  { id: "pm", name: "Project manager (example)", category: "indirect" as const, active: true, sortOrder: 10 },
  { id: "hl", name: "Helper (example)", category: "direct" as const, active: true, sortOrder: 10 },
  { id: "wd", name: "Welder (example)", category: "direct" as const, active: true, sortOrder: 20 },
];
const cells: LabourCells = { "m|pm|day": "1", "m|dr|day": "2", "b|dr|night": "1", "m|hl|day": "4", "a|hl|night": "5", "b|hl|day": "6" };

function Harness({ initial = cells, locked = false }: { initial?: LabourCells; locked?: boolean }) {
  const [state, setState] = useState(initial);
  return <LabourSection companies={companies} roles={roles} cells={state} onChange={setState} locked={locked} />;
}
const summaryOf = (key: string) => document.querySelector(`[data-summary="${key}"]`)!.textContent;

describe("the manpower sheet view", () => {
  it("draws two blocks with the main contractor first, the subcontractors in the order they were added, and the roles in their order", () => {
    render(<ManpowerSheet companies={companies} roles={roles} cells={cells} onChange={() => undefined} locked={false} hideEmpty={false} />);
    const indirect = document.querySelector('[data-sheet-block="indirect"]') as HTMLElement;
    expect(Array.from(indirect.querySelectorAll("[data-sheet-company]")).map(item => item.textContent)).toEqual(["Main Co (example)", "1- Sub Alpha (example)", "2- Sub Beta (example)"]);
    expect(Array.from(indirect.querySelectorAll("tbody th")).map(item => item.textContent)).toEqual(["Project manager (example)", "Driver (example)"]);
    expect(Array.from(document.querySelectorAll('[data-sheet-block="direct"] tbody th')).map(item => item.textContent)).toEqual(["Helper (example)", "Welder (example)"]);
    // an inactive company with no cell is not a column
    expect(screen.queryByText("Gone Co (example)")).toBeNull();
  });

  it("totals each column and fills the subcontractor list and the summary, live as a cell changes", () => {
    render(<Harness />);
    expect(document.querySelector('[data-sheet-column-total="m|day"]')!.textContent).toBe("3");
    expect(document.querySelector('[data-sheet-block="direct"] [data-sheet-column-total="m|day"]')!.textContent).toBe("4");
    expect(document.querySelector('[data-sheet-sub="a"]')!.textContent).toBe("1- Sub Alpha (example)5");
    expect(document.querySelector('[data-sheet-sub="b"]')!.textContent).toBe("2- Sub Beta (example)7");
    expect([summaryOf("indirectMain"), summaryOf("directMain"), summaryOf("indirectSubs"), summaryOf("directSubs"), summaryOf("overall")]).toEqual([
      "Total indirect manpower (Main Co (example))3", "Total direct manpower (Main Co (example))4", "Total indirect subcontractor manpower1", "Total direct subcontractor manpower11", "Overall total manpower19"]);
    fireEvent.change(screen.getByLabelText("Sub Alpha (example) · Welder (example) · Night"), { target: { value: "10" } });
    expect(document.querySelector('[data-sheet-block="direct"] [data-sheet-column-total="a|night"]')!.textContent).toBe("15");
    expect(summaryOf("overall")).toBe("Overall total manpower29");
    // a bad count is flagged, not counted
    fireEvent.change(screen.getByLabelText("Main Co (example) · Welder (example) · Day"), { target: { value: "-2" } });
    expect(screen.getByRole("alert").textContent).toBe("A count is a whole number from zero.");
    expect(summaryOf("overall")).toBe("Overall total manpower29");
  });

  it("hides the rows that are all empty on request", () => {
    render(<Harness />);
    expect(screen.getByText("Welder (example)")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Hide empty rows"));
    expect(screen.queryByText("Welder (example)")).toBeNull();
    expect(screen.getByText("Helper (example)")).toBeTruthy();
  });

  it("a locked report shows the same sheet without inputs", () => {
    render(<Harness locked />);
    expect(document.querySelector("[data-manpower-sheet] input")).toBeNull();
    expect(document.querySelector('[data-sheet-cell="b|hl|day"]')!.textContent).toBe("6");
    expect(summaryOf("overall")).toBe("Overall total manpower19");
  });

  it("switches between the sheet and the per-company cards and remembers the choice on this browser; a blocked storage does not break it", () => {
    window.localStorage.setItem(LABOUR_VIEW_KEY, "sheet");
    const view = render(<Harness />);
    expect(document.querySelector("[data-manpower-sheet]")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "A card per company" }));
    expect(document.querySelector("[data-manpower-sheet]")).toBeNull();
    expect(document.querySelector("[data-labour-matrix]")).toBeTruthy();
    expect(window.localStorage.getItem(LABOUR_VIEW_KEY)).toBe("cards");
    view.unmount();
    render(<Harness />);
    expect(document.querySelector("[data-labour-matrix]")).toBeTruthy();
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const media = vi.fn(() => ({ matches: true }));
    Object.defineProperty(window, "matchMedia", { configurable: true, value: media });
    expect(initialLabourView()).toBe("sheet"); // a desk's width without a kept choice
    fireEvent.click(screen.getByRole("radio", { name: "Sheet view" }));
    expect(document.querySelector("[data-manpower-sheet]")).toBeTruthy();
    getItem.mockRestore(); setItem.mockRestore();
    media.mockImplementation(() => ({ matches: false }));
    expect(initialLabourView()).toBe("cards"); // a phone's width
  });

  it("says so when the project has no main contractor, and still totals the subcontractors", () => {
    render(<ManpowerSheet companies={companies.filter(item => item.role !== "main")} roles={roles} cells={cells} onChange={() => undefined} locked hideEmpty={false} />);
    expect(screen.getByRole("note").textContent).toMatch(/no main contractor/);
    const indirect = document.querySelector('[data-sheet-block="indirect"]') as HTMLElement;
    expect(within(indirect).getAllByRole("columnheader").map(item => item.textContent)).toEqual(expect.arrayContaining(["1- Sub Alpha (example)", "2- Sub Beta (example)"]));
    expect(summaryOf("overall")).toBe("Overall total manpower12");
  });
});
