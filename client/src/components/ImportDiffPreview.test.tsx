// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Owner's order 18-12: the differences preview offers the WHOLE list as an Excel file (dataImports.diff with `full`), absent rows said as kept. Synthetic rows.
const h = vi.hoisted(() => ({ build: vi.fn(async () => new ArrayBuffer(8)), download: vi.fn() }));
vi.mock("@/contexts/optionalLanguage", () => ({ useOptionalLanguage: () => "en" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/excelExport", () => ({ buildTableWorkbook: h.build, downloadWorkbook: h.download, exportFileName: (base: string) => `${base}.xlsx` }));
import { ImportDiffPreview, diffLines } from "./ImportDiffPreview";

const page = { supported: true, moduleCode: "wbs", summary: { new: 1, modified: 1, unchanged: 0, conflict: 0, missing: 1, total: 2 }, diffHash: "h", offset: 0, pageSize: 200, shownTotal: 2, missingTotal: 1,
  entries: [{ rowNumber: 2, key: "Q.1", kind: "modified", changes: [{ field: "parentCode", oldValue: "", newValue: "Q" }] }], missing: [{ key: "Q.9" }] } as never;
const all = { ...(page as object), entries: [{ rowNumber: 2, key: "Q.1", kind: "modified", changes: [{ field: "parentCode", oldValue: "", newValue: "Q" }] }, { rowNumber: 3, key: "Q.3", kind: "new", changes: [{ field: "name", oldValue: "", newValue: "Three" }] }] } as never;
afterEach(() => { cleanup(); h.build.mockClear(); h.download.mockClear(); });

describe("ImportDiffPreview: the whole list as Excel", () => {
  it("downloads every line of the full list (not the page), the absent row said as kept", async () => {
    const loadAll = vi.fn(async () => all);
    render(<ImportDiffPreview diff={page} isArabic={false} loadAll={loadAll} />);
    const button = document.querySelector("[data-diff-download]") as HTMLButtonElement;
    expect(button.className).toContain("min-h-11");
    fireEvent.click(button);
    await waitFor(() => expect(h.download).toHaveBeenCalled());
    expect(loadAll).toHaveBeenCalledTimes(1);
    const input = (h.build.mock.calls[0] as unknown as [{ rows: Array<{ key: string; kind: string }> }])[0];
    expect(input.rows).toEqual(diffLines(all as never));
    expect(input.rows.map(row => `${row.key}:${row.kind}`)).toEqual(["Q.1:modified", "Q.3:new", "Q.9:missing"]);
  });
  it("NEGATIVE: no loader, no button; nothing to list, no button", () => {
    render(<ImportDiffPreview diff={page} isArabic={false} />);
    expect(document.querySelector("[data-diff-download]")).toBeNull();
    cleanup();
    render(<ImportDiffPreview diff={{ ...(page as object), summary: { new: 0, modified: 0, unchanged: 3, conflict: 0, missing: 0, total: 3 }, entries: [], missing: [] } as never} isArabic={false} loadAll={vi.fn()} />);
    expect(document.querySelector("[data-diff-download]")).toBeNull();
  });
});
