/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-81 (1)(2)(5): «My imported files» — one table of every import with its kind, date, who uploaded it, rows and status, and per file what the person
// may do: delete an attempt that wrote nothing, delete a confirmed import after a window that counts what will go (or says why it cannot, and what
// depends on it), and open the page of that kind to replace it. Synthetic data only.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur",
  canManage: true,
  rows: [] as Array<Record<string, unknown>>,
  preview: null as unknown,
  calls: [] as Array<[string, unknown]>,
  mutation: (name: string, onResult?: () => unknown) => (options?: { onSuccess?: (result: unknown) => void }) => ({
    mutate: (input: unknown) => { h.calls.push([name, input]); options?.onSuccess?.(onResult ? onResult() : {}); }, reset: () => undefined, isPending: false, error: null,
  }),
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en", setLanguage: () => undefined }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} className={className}>{children}</a> }));
vi.mock("@/lib/permissions", () => ({ useCan: (permission: string) => (permission === "project.manage" ? h.canManage : false) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Localized error" }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ dataImports: { list: { invalidate: vi.fn() } } }),
  dataImports: {
    list: { useQuery: () => ({ data: h.rows, isLoading: false, error: null, isFetching: false, refetch: vi.fn() }) },
    discard: { useMutation: h.mutation("discard") },
    rollbackPreview: { useMutation: h.mutation("rollbackPreview", () => h.preview) },
    rollback: { useMutation: h.mutation("rollback") },
  },
} }));
vi.mock("@/components/ImportVersionEditor", () => ({ ImportVersionEditor: ({ importId, pagePath }: { importId: string; pagePath: string }) => <div data-editor-for={importId} data-path={pagePath} /> }));
import { ImportedFilesList } from "./ImportedFilesList";

const row = (over: Record<string, unknown>) => ({ id: "00000000-0000-4000-8000-000000000001", fileName: "programme.xer", moduleCode: "p6", sourceFormat: "xer", status: "completed", errorCount: 0, totalRows: 1250, createdAt: new Date("2026-11-30T09:15:00Z"), createdByName: "Planner (synthetic)", ...over });
beforeEach(() => { h.language = "en"; h.canManage = true; h.calls = []; h.preview = null; vi.spyOn(window, "confirm").mockReturnValue(true); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("ImportedFilesList (Q-81)", () => {
  it("one row per file: its name, kind in words, date, who uploaded it, rows and status; «open / replace» goes to the page of that kind", () => {
    h.rows = [row({}), row({ id: "00000000-0000-4000-8000-000000000002", fileName: "units.xlsx", moduleCode: "pmc.locations", status: "uploaded", totalRows: 40, createdByName: null })];
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    const first = document.querySelector("[data-imported-file='00000000-0000-4000-8000-000000000001']")!;
    expect(first.textContent).toContain("programme.xer");
    expect(first.textContent).toContain("Schedule (Primavera XER)");
    expect(first.textContent).toContain("Planner (synthetic)");
    expect(first.textContent).toContain("1,250");
    expect(first.textContent).toContain("Imported");
    expect(within(first as HTMLElement).getByText("Open its page").getAttribute("href")).toBe("/projects/t/p/import/programme");
    expect(within(first as HTMLElement).queryByText("Replace with a new file")).toBeNull(); // a full XER is replaced through the smart import box, not from here
    const second = document.querySelector("[data-imported-file='00000000-0000-4000-8000-000000000002']")!;
    expect(second.textContent).toContain("PMC: units and locations");
    expect(second.textContent).toContain("Awaiting confirmation");
    expect(within(second as HTMLElement).getByText("Open its page").getAttribute("href")).toBe("/projects/t/p/pmc?tab=import");
    expect(within(second as HTMLElement).queryByText("Replace with a new file")).toBeNull(); // not imported yet
  });

  it("Q-81 (1): an imported budget offers «replace with a new file», opening its page ready to replace it", () => {
    h.rows = [row({ id: "00000000-0000-4000-8000-000000000009", moduleCode: "budget", fileName: "budget-v1.xlsx" })];
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    expect(screen.getByText("Replace with a new file").getAttribute("href")).toBe("/projects/t/p/import/programme?replace=00000000-0000-4000-8000-000000000009");
  });

  it("Q-81 (3): a confirmed spreadsheet import offers «edit», which opens the sheet for that import; an XER or an unconfirmed attempt does not", () => {
    h.rows = [row({ id: "00000000-0000-4000-8000-000000000005", moduleCode: "wbs", sourceFormat: "xlsx", fileName: "wbs.xlsx" }), row({}), row({ id: "00000000-0000-4000-8000-000000000006", moduleCode: "wbs", sourceFormat: "xlsx", status: "uploaded" })];
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    const buttons = screen.getAllByRole("button", { name: "Edit" });
    expect(buttons).toHaveLength(1);
    expect(document.querySelector("[data-editor-for]")).toBeNull();
    fireEvent.click(buttons[0]!);
    const editor = document.querySelector("[data-editor-for]")!;
    expect(editor.getAttribute("data-editor-for")).toBe("00000000-0000-4000-8000-000000000005");
    expect(editor.getAttribute("data-path")).toBe("/projects/t/p/import/programme");
  });

  it("(5) an attempt that wrote nothing is deleted from the list itself; a confirmed import offers no «delete attempt»", () => {
    h.rows = [row({ id: "00000000-0000-4000-8000-000000000003", status: "uploaded", moduleCode: "wbs" }), row({})];
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    const buttons = screen.getAllByRole("button", { name: "Delete attempt" });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]!);
    expect(h.calls).toEqual([["discard", { tenantId: "t", projectId: "p", importId: "00000000-0000-4000-8000-000000000003" }]]);
    expect(screen.getByRole("status").textContent).toBe("The attempt was deleted.");
  });

  it("(2) «delete import» opens a window that counts what will be deleted, from the server's dry run; only the confirm deletes", () => {
    h.rows = [row({})];
    h.preview = { canRollback: true, deleted: { activities: 1200, wbs: 50, relationships: 0 }, restored: {} };
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete import" }));
    expect(h.calls).toEqual([["rollbackPreview", { tenantId: "t", projectId: "p", importId: "00000000-0000-4000-8000-000000000001" }]]); // asked, nothing deleted yet
    const counts = document.querySelector("[data-rollback-counts]")!;
    expect(counts.textContent).toContain("Activities: 1,200");
    expect(counts.textContent).toContain("WBS items: 50");
    expect(document.querySelector("[data-rollback-count='relationships']")).toBeNull(); // a kind with nothing to delete is not listed
    fireEvent.click(screen.getByRole("button", { name: "Delete the import" }));
    expect(h.calls.at(-1)).toEqual(["rollback", { tenantId: "t", projectId: "p", importId: "00000000-0000-4000-8000-000000000001" }]);
    expect(screen.getByRole("status").textContent).toBe("The import was deleted and recorded in the audit log.");
  });

  it("NEGATIVE (2): an import that cannot be deleted says why and what depends on it, in Arabic, and offers no confirm", () => {
    h.rows = [row({})];
    h.preview = { canRollback: false, reason: "PROJECT_OS_IMPORT_ROLLBACK_IN_USE", blockedBy: "progress_entries" };
    h.language = "ar";
    render(<ImportedFilesList tenantId="t" projectId="p" language="ar" />);
    fireEvent.click(screen.getByRole("button", { name: "حذف الاستيراد" }));
    const blocked = document.querySelector("[data-rollback-blocked]")!;
    expect(blocked.textContent).toContain("لا يمكن حذف هذا الاستيراد");
    expect(blocked.textContent).toContain("صارت مستعملة في مكان آخر");
    expect(blocked.textContent).toContain("تقدّم مسجَّل على الأنشطة");
    expect(screen.queryByRole("button", { name: "احذف الاستيراد" })).toBeNull();
    expect(h.calls.map(([name]) => name)).toEqual(["rollbackPreview"]);
  });

  it("I3 04-12 17:38 (4): a PMC status file offers «delete import»; its window says no row is deleted and how many cells go back to their status before the file", () => {
    h.rows = [row({ moduleCode: "pmc.status", fileName: "asala-test-status-2.xlsx" })];
    h.preview = { canRollback: true, deleted: {}, restored: { cells: 6 } };
    h.language = "ar";
    render(<ImportedFilesList tenantId="t" projectId="p" language="ar" />);
    fireEvent.click(screen.getByRole("button", { name: "حذف الاستيراد" }));
    const restored = document.querySelector("[data-rollback-preview]")!;
    expect(restored.textContent).toContain("لا يُحذف صف");
    expect(document.querySelector("[data-rollback-restore='cells']")!.textContent).toContain("خلايا (فيلا × نشاط) تعود إلى حالتها قبل الملف: 6");
    expect(document.querySelector("[data-rollback-counts]")).toBeNull(); // nothing to delete is not listed as a deletion
    fireEvent.click(screen.getByRole("button", { name: "احذف الاستيراد" }));
    expect(h.calls.at(-1)).toEqual(["rollback", { tenantId: "t", projectId: "p", importId: "00000000-0000-4000-8000-000000000001" }]);
  });

  it("NEGATIVE (4): a status file whose villas changed after it says so and names the villas (at most 40, then how many more), and offers no confirm", () => {
    h.rows = [row({ moduleCode: "pmc.status" })];
    const villas = Array.from({ length: 45 }, (_, index) => String(index + 1));
    h.preview = { canRollback: false, reason: "PROJECT_OS_IMPORT_ROLLBACK_CELLS_CHANGED", blockedBy: null, villas };
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete import" }));
    const named = document.querySelector("[data-rollback-villas]")!;
    expect(named.getAttribute("data-rollback-villas")).toBe("45");
    expect(named.textContent).toContain("Villas: 1, 2, 3");
    expect(named.textContent).toContain("40 (+5)");
    expect(named.textContent).not.toContain("41");
    expect(document.querySelector("[data-rollback-blocked]")!.textContent).toContain("changed after it was imported");
    expect(screen.queryByRole("button", { name: "Delete the import" })).toBeNull();
  });

  it("NEGATIVE: without project.manage there is no «delete import»; an undone import offers neither delete", () => {
    h.canManage = false;
    h.rows = [row({}), row({ id: "00000000-0000-4000-8000-000000000004", status: "cancelled" })];
    render(<ImportedFilesList tenantId="t" projectId="p" language="en" />);
    expect(screen.queryByRole("button", { name: "Delete import" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete attempt" })).toBeNull();
    expect(document.querySelector("[data-imported-file='00000000-0000-4000-8000-000000000004']")!.textContent).toContain("Deleted (undone)");
  });
});
