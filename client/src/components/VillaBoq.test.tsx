/** @vitest-environment jsdom */
// Q-93 batch 2: the BOQ in the villa's card — this villa, its block and the project side by side; nothing for a person who may not see BOQ money;
// no table of zeros for a project with nothing priced; what the server could not price is counted under the table, never guessed.
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ data: undefined as unknown, isLoading: false, error: null as unknown, asked: [] as unknown[] }));
vi.mock("@/lib/trpc", () => ({ trpc: { masterPlans: { boqByVilla: { useQuery: (input: unknown, options: { enabled?: boolean }) => { if (options?.enabled !== false) h.asked.push(input); return { data: h.data, isLoading: h.isLoading, error: h.error }; } } } } }));

import { VillaBoq } from "./VillaBoq";

const money = (planned: number | null, executed: number | null, approved: number | null, invoiced: number | null) => ({ planned, executed, approved, invoiced });
// synthetic figures in riyals, the same shape the server's database test proves: villa 1 and 2 in B1, villa 3 in B2
const rollup = (visible = true, gaps = { activitiesWithoutLink: 1, unpricedApprovedLines: 0 }) => {
  const m = (a: number, b: number, c: number, d: number) => visible ? money(a, b, c, d) : money(null, null, null, null);
  return { moneyVisible: visible, currency: "SAR", ...m(5550, 2700, 1575, 1275), gaps, blocks: [
    { blockId: "b1", code: "B1", name: "B1", ...m(3700, 1850, 1275, 1275), villas: [{ unitId: "u1", unitNumber: 1, modelCode: "MDL-A", ...m(1850, 1850, 850, 850) }, { unitId: "u2", unitNumber: 2, modelCode: "MDL-A", ...m(1850, 0, 425, 425) }] },
    { blockId: "b2", code: "B2", name: "B2", ...m(1850, 850, 300, 0), villas: [{ unitId: "u3", unitNumber: 3, modelCode: "MDL-A", ...m(1850, 850, 300, 0) }] },
  ] };
};
const cell = (id: string) => document.querySelector(`[data-villa-boq-cell="${id}"]`)!.textContent;

describe("VillaBoq", () => {
  afterEach(cleanup);
  beforeEach(() => { h.data = rollup(); h.isLoading = false; h.error = null; h.asked = []; });

  it("POSITIVE: villa 2 beside its block B1 and the project — planned, executed, approved, invoiced in riyals", () => {
    render(<VillaBoq tenantId="t" projectId="p" unitNumber={2} language="en" />);
    expect(h.asked).toEqual([{ tenantId: "t", projectId: "p" }]);
    expect(cell("villa-planned")).toContain("1,850");
    expect(cell("villa-executed")).toBe("0");
    expect(cell("villa-approved")).toContain("425");
    expect(cell("villa-invoiced")).toContain("425");
    expect(cell("block-planned")).toContain("3,700");
    expect(cell("block-approved")).toContain("1,275");
    expect(cell("project-planned")).toContain("5,550");
    expect(cell("project-invoiced")).toContain("1,275");
    expect(screen.getByText("Block B1")).toBeTruthy();
    // the definition of each row is said, so «invoiced» is not read as Q-92's «billed» (any certificate not cancelled)
    expect(screen.getByText(/Invoiced: those in an approved or paid certificate/)).toBeTruthy();
  });

  it("POSITIVE: a villa in another block reads that block's sums (villa 3 → B2)", () => {
    render(<VillaBoq tenantId="t" projectId="p" unitNumber={3} language="en" />);
    expect(cell("block-planned")).toContain("1,850");
    expect(cell("villa-invoiced")).toBe("0");
    expect(screen.getByText("Block B2")).toBeTruthy();
  });

  it("Arabic: the row names and the riyal label", () => {
    render(<VillaBoq tenantId="t" projectId="p" unitNumber={1} language="ar" />);
    for (const name of ["المخطط", "المنفذ", "المعتمد", "المفوتر"]) expect(screen.getByText(name)).toBeTruthy();
    expect(document.querySelector("[data-villa-boq-currency]")!.textContent).toBe("ريال");
    expect(cell("villa-planned")).toBe("1,850"); // the figure alone: the riyal is said once, in the caption
  });

  it("what the server could not price is counted under the table, never added", () => {
    h.data = rollup(true, { activitiesWithoutLink: 2, unpricedApprovedLines: 1 });
    render(<VillaBoq tenantId="t" projectId="p" unitNumber={1} language="en" />);
    expect(document.querySelector("[data-villa-boq-gaps]")!.textContent).toBe("2 activities without an item link · 1 approved lines without a rate — not in the amounts.");
  });

  it("NEGATIVE: a person who may not see BOQ money (the server sends no amount) gets no panel and no zeros", () => {
    h.data = rollup(false);
    const { container } = render(<VillaBoq tenantId="t" projectId="p" unitNumber={1} language="en" />);
    expect(container.textContent).toBe("");
  });

  it("NEGATIVE: a project with nothing priced from the BOQ draws no table of zeros", () => {
    h.data = { ...rollup(true, { activitiesWithoutLink: 0, unpricedApprovedLines: 0 }), planned: 0, executed: 0, approved: 0, invoiced: 0 };
    const { container } = render(<VillaBoq tenantId="t" projectId="p" unitNumber={1} language="en" />);
    expect(container.textContent).toBe("");
  });

  it("NEGATIVE: a villa not on the BOQ reads dashes in its own column, never another villa's figures", () => {
    render(<VillaBoq tenantId="t" projectId="p" unitNumber={99} language="en" />);
    expect(cell("villa-planned")).toBe("—");
    expect(cell("project-planned")).toContain("5,550");
  });

  it("loading and a failed read say so; a plan number that is not a villa asks nothing", () => {
    h.isLoading = true;
    const { unmount } = render(<VillaBoq tenantId="t" projectId="p" unitNumber={1} language="en" />);
    expect(document.querySelector('[data-villa-boq="loading"]')).not.toBeNull(); unmount();
    h.isLoading = false; h.error = { message: "PROJECT_OS_REQUEST_FAILED" }; h.data = undefined;
    const second = render(<VillaBoq tenantId="t" projectId="p" unitNumber={1} language="en" />);
    expect(document.querySelector('[data-villa-boq="failed"]')).not.toBeNull(); second.unmount();
    h.asked = [];
    const { container } = render(<VillaBoq tenantId="t" projectId="p" unitNumber={null} language="en" />);
    expect(container.textContent).toBe(""); expect(h.asked).toEqual([]);
  });
});
