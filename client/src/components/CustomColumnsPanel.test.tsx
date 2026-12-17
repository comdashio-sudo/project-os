/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-81 (4): the project's own columns for its activities — listed with their type and how many values they hold; added (name + type) and deleted (after a
// question that says how many values go) only by whoever may import the schedule. Synthetic data only.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur",
  can: new Set<string>(["project.schedule.manage"]),
  fields: [] as unknown[],
  calls: [] as Array<[string, unknown]>,
  fail: null as unknown,
  mutation: (name: string) => (options: { onSuccess: () => void }) => ({ mutate: (input: unknown) => { h.calls.push([name, input]); if (!h.fail) options.onSuccess(); }, isPending: false, get error() { return h.fail; } }),
}));
vi.mock("@/lib/permissions", () => ({ useCan: (permission: string) => h.can.has(permission) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: (error: { message: string }) => `localized:${error.message}` }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en", setLanguage: () => undefined }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ customFields: { list: { invalidate: vi.fn() } } }),
  customFields: { list: { useQuery: (input: unknown) => { h.calls.push(["list", input]); return { data: h.fields, isLoading: false, error: null }; } }, create: { useMutation: h.mutation("create") }, delete: { useMutation: h.mutation("delete") } },
  pmc: { exportUnits: { useMutation: (options: { onSuccess: (result: unknown) => void }) => ({ mutate: (input: unknown) => { h.calls.push(["exportUnits", input]); }, isPending: false, error: null }) } },
} }));
import { CustomColumnsPanel } from "./CustomColumnsPanel";

const FIELD = { id: "00000000-0000-4000-8000-0000000000c1", label: "Supplier", dataType: "text", values: 12 };
beforeEach(() => { h.language = "en"; h.can = new Set(["project.schedule.manage"]); h.fields = [FIELD]; h.calls = []; h.fail = null; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("CustomColumnsPanel (Q-81 (4))", () => {
  it("lists each added column with its type and its saved values", () => {
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="en" />);
    expect(document.querySelector(`[data-custom-column='${FIELD.id}']`)!.textContent).toContain("Supplier · Text · Saved values: 12");
  });

  it("adds a column with its name and type", () => {
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="en" />);
    fireEvent.change(screen.getByLabelText("Column name"), { target: { value: "Crew size" } });
    fireEvent.click(screen.getByRole("button", { name: "Add column" }));
    expect(h.calls.filter(([name]) => name !== "list")).toEqual([["create", { tenantId: "t", projectId: "p", entity: "activity", label: "Crew size", dataType: "text" }]]);
    expect(screen.getByRole("status").textContent).toBe("The column was added.");
  });

  it("deletes a column only after a question that counts the values going with it", () => {
    const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete column" }));
    expect(ask).toHaveBeenLastCalledWith("Delete the column «Supplier»? 12 saved value(s) will be deleted with it.");
    expect(h.calls.filter(([name]) => name !== "list")).toEqual([]); // declined: nothing sent
    fireEvent.click(screen.getByRole("button", { name: "Delete column" }));
    expect(h.calls.filter(([name]) => name !== "list")).toEqual([["delete", { tenantId: "t", projectId: "p", fieldId: FIELD.id }]]);
  });

  it("NEGATIVE: without the schedule import's permission there is no add and no delete; the list is still read", () => {
    h.can = new Set();
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="en" />);
    expect(screen.queryByRole("button", { name: "Add column" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete column" })).toBeNull();
    expect(screen.getByText("Supplier")).toBeTruthy();
  });

  it("batch 5: the units' columns — listed for the units, added as a unit column, and the units can be downloaded with them (the PMC importer)", () => {
    h.can = new Set(["project.pmc.manage"]);
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="en" entity="unit" />);
    expect(screen.getByRole("heading").textContent).toBe("Columns added to units");
    expect(h.calls[0]).toEqual(["list", { tenantId: "t", projectId: "p", entity: "unit" }]);
    fireEvent.change(screen.getByLabelText("Column name"), { target: { value: "Plot area" } });
    fireEvent.click(screen.getByRole("button", { name: "Add column" }));
    fireEvent.click(screen.getByRole("button", { name: "Download the units with their columns" }));
    expect(h.calls.filter(([name]) => name !== "list")).toEqual([["create", { tenantId: "t", projectId: "p", entity: "unit", label: "Plot area", dataType: "text" }], ["exportUnits", { tenantId: "t", projectId: "p", locale: "en" }]]);
  });

  it("NEGATIVE batch 5: the schedule import's permission alone adds, deletes and downloads no unit column", () => {
    h.can = new Set(["project.schedule.manage", "project.wbs.manage"]);
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="en" entity="unit" />);
    expect(screen.queryByRole("button", { name: "Add column" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete column" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Download the units with their columns" })).toBeNull();
  });

  it("NEGATIVE: the server's refusal is shown in the person's language (Arabic)", () => {
    h.language = "ar"; h.fail = { message: "PROJECT_OS_CUSTOM_FIELD_RESERVED" };
    render(<CustomColumnsPanel tenantId="t" projectId="p" language="ar" />);
    fireEvent.change(screen.getByLabelText("اسم العمود"), { target: { value: "رمز النشاط" } });
    fireEvent.click(screen.getByRole("button", { name: "إضافة عمود" }));
    expect(screen.getByRole("alert").textContent).toBe("localized:PROJECT_OS_CUSTOM_FIELD_RESERVED");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
