/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-81 (3): «edit» a confirmed import — cells changed, rows removed and rows added are sent together as a NEW version; nothing else is sent, and the
// person is sent to the kind's page to review the differences and confirm. Synthetic data only.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur",
  calls: [] as unknown[],
  fail: null as unknown,
  page: null as unknown,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en", setLanguage: () => undefined }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: (error: { message: string }) => `localized:${error.message}` }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ dataImports: { list: { invalidate: vi.fn() } } }),
  dataImports: {
    grid: { useQuery: () => ({ data: h.page, isLoading: false, error: null }) },
    createVersion: { useMutation: (options: { onSuccess: (result: unknown) => void }) => ({
      mutate: (input: unknown) => { h.calls.push(input); if (!h.fail) options.onSuccess({ id: "n", status: "analyzing", fileName: "wbs-edited.xlsx" }); },
      isPending: false, get error() { return h.fail; },
    }) },
  },
} }));
import { ImportVersionEditor } from "./ImportVersionEditor";

const PAGE = {
  fields: [{ key: "code", header: "WBS Code" }, { key: "name", header: "WBS Name" }, { key: "costCode", header: "" }],
  rows: [
    { index: 0, row: 2, status: "ready", cells: { code: { value: "A-1" }, name: { value: "Alpha" } }, rowErrors: [] },
    { index: 1, row: 3, status: "ready", cells: { code: { value: "A-2" }, name: { value: "Beta" } }, rowErrors: [] },
  ],
  shownTotal: 2, pageSize: 200, offset: 0,
};
const props = { tenantId: "t", projectId: "p", importId: "00000000-0000-4000-8000-000000000001", fileName: "wbs.xlsx", pagePath: "/projects/t/p/import/programme", language: "en" as const, onClose: () => undefined };
beforeEach(() => { h.language = "en"; h.calls = []; h.fail = null; h.page = PAGE; });
afterEach(() => cleanup());

describe("ImportVersionEditor (Q-81 (3))", () => {
  it("shows the import's rows under the file's own headers (a column the import did not read is not shown)", () => {
    render(<ImportVersionEditor {...props} />);
    expect(screen.getAllByRole("columnheader").map(cell => cell.textContent)).toEqual(["Row", "WBS Code", "WBS Name", "Remove row"]);
    expect((screen.getByLabelText("WBS Name — Row 3") as HTMLInputElement).value).toBe("Beta");
  });

  it("a changed cell, a removed row and an added row are sent together as a new version; then it points to the page to review and confirm", () => {
    render(<ImportVersionEditor {...props} />);
    fireEvent.change(screen.getByLabelText("WBS Name — Row 2"), { target: { value: "Alpha (edited)" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove row — Row 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Add row" }));
    fireEvent.change(screen.getByLabelText("WBS Code — New rows 1"), { target: { value: "A-3" } });
    fireEvent.change(screen.getByLabelText("WBS Name — New rows 1"), { target: { value: "Gamma" } });
    expect(document.querySelector("[data-version-summary]")!.textContent).toBe("Cells changed: 1 · Rows removed: 1 · Rows added: 1");
    fireEvent.click(screen.getByRole("button", { name: "Save as a new version" }));
    expect(h.calls).toEqual([{ tenantId: "t", projectId: "p", importId: props.importId, edits: { cells: [{ index: 0, field: "name", value: "Alpha (edited)" }], removeRows: [1], addRows: [{ code: "A-3", name: "Gamma" }] } }]);
    expect(screen.getByRole("status").textContent).toContain("wbs-edited.xlsx");
    expect(screen.getByText("Review the differences and confirm").getAttribute("href")).toBe("/projects/t/p/import/programme");
  });

  it("NEGATIVE: a cell typed back to its value is not an edit, a kept row is not removed, an empty new row is not sent", () => {
    render(<ImportVersionEditor {...props} />);
    const cell = screen.getByLabelText("WBS Code — Row 2");
    fireEvent.change(cell, { target: { value: "A-9" } });
    fireEvent.change(cell, { target: { value: "A-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove row — Row 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep row — Row 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Add row" }));
    fireEvent.click(screen.getByRole("button", { name: "Save as a new version" }));
    expect(h.calls).toEqual([{ tenantId: "t", projectId: "p", importId: props.importId, edits: { cells: [], removeRows: [], addRows: [] } }]);
  });

  it("NEGATIVE: the server's refusal is shown in the person's language, and nothing claims it was saved (Arabic)", () => {
    h.language = "ar"; h.fail = { message: "PROJECT_OS_IMPORT_VERSION_NO_CHANGES" };
    render(<ImportVersionEditor {...props} language="ar" />);
    fireEvent.click(screen.getByRole("button", { name: "احفظ كنسخة جديدة" }));
    expect(screen.getByRole("alert").textContent).toBe("localized:PROJECT_OS_IMPORT_VERSION_NO_CHANGES");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
