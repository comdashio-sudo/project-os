// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's order 2026-12-21: «استيراد ملف ناهض» on the weights report — the button, the upload, the preview, its Excel and storing the month. Synthetic figures only.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur",
  canManage: true,
  upload: vi.fn(async () => "uploads/t1/p1/consultantExport/pending/k/nahedh.xlsx"),
  preview: vi.fn(), exported: vi.fn(), confirmed: vi.fn(), invalidated: vi.fn(),
  previewData: undefined as unknown,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language !== "en" }) }));
vi.mock("@/lib/permissions", () => ({ WriteGate: ({ children }: { children: React.ReactNode }) => (h.canManage ? <>{children}</> : null) }));
vi.mock("@/lib/useDirectUpload", () => ({ useDirectUpload: () => ({ upload: h.upload, percent: null, busy: false }) }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ pmc: { weightsReports: { invalidate: h.invalidated } } }),
    pmc: {
      nahedhWeightsPreview: { useMutation: () => ({ mutate: h.preview, data: h.previewData, isPending: false, error: null, reset: vi.fn() }) },
      nahedhWeightsExport: { useMutation: () => ({ mutate: h.exported, isPending: false, error: null, reset: vi.fn() }) },
      nahedhWeightsConfirm: { useMutation: () => ({ mutate: h.confirmed, isPending: false, error: null, reset: vi.fn() }) },
    },
  },
}));

import { NAHEDH_TEXT, NahedhWeightsImport } from "./NahedhWeightsImport";
afterEach(() => cleanup());
beforeEach(() => { h.language = "en"; h.canManage = true; h.previewData = undefined; for (const fn of [h.preview, h.exported, h.confirmed]) fn.mockReset(); h.upload.mockClear(); });

const preview = (overrides: Record<string, unknown> = {}) => ({
  fileSha256: "a".repeat(64), fileName: "nahedh.xlsx", asOf: "2026-11-30", month: "2026-11", canConfirm: true, stored: null,
  preview: {
    layout: "current", sheet: "s", exportDate: "2026-11-30", projectInFile: "Synthetic", projectPercentInFile: 0.5,
    units: { inFile: 31, matched: 30, byNumberOnly: 0, notInProject: [{ row: 38, zone: "1", block: "1", unit: "9999" }], projectUnitsNotInFile: [] },
    columns: { inFile: 12, matched: 11, byOwner: 0, byCode: 11, byNumber: 0, unmatched: [{ column: "T", wir: "WIR.9.9.9999", activity: "Synthetic", reason: "NO_ITEM" }], itemsNotInFile: [] },
    cells: { ok: 200, dash: 172, other: 0, otherExamples: [] },
    ratio: { compared: 30, equal: 30, different: 0, maxDifference: 0, examples: [] },
    weights: { compared: 11, different: 0, examples: [] },
    consultantProgress: 0.4512, platformProgress: 0.5, comparison: { doneAndApproved: 150, doneNotApproved: 20, approvedNotDone: 5, neither: 197 },
  },
  ...overrides,
});
async function pick() {
  fireEvent.click(screen.getByRole("button", { name: "Import a Nahedh file" }));
  const input = screen.getByLabelText("Choose the Nahedh file") as HTMLInputElement;
  const file = new File(["x"], "nahedh.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  await act(async () => { fireEvent.change(input, { target: { files: [file] } }); });
}

describe("NahedhWeightsImport", () => {
  it("the button opens the import; the file is uploaded straight to Storage, then previewed with the file's own date", async () => {
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    const open = screen.getByRole("button", { name: "Import a Nahedh file" });
    expect(open.className).toContain("min-h-11");
    await pick();
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(h.preview).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p1", uploadKey: "uploads/t1/p1/consultantExport/pending/k/nahedh.xlsx", fileName: "nahedh.xlsx", locale: "en" });
  });

  it("the preview: units, columns, cells, the ratio check, both progresses and the cross; then the Excel and storing the month", async () => {
    h.previewData = preview();
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    await pick();
    expect(document.querySelector("[data-nahedh-units]")!.textContent).toBe("Units matched: 30 of 31 in the file");
    expect(document.querySelector("[data-nahedh-columns]")!.textContent).toContain("Items matched: 11 of 12");
    expect(document.querySelector("[data-nahedh-cells]")!.textContent).toBe("Cells: Ok = 200, «-» or empty = 172, other values (counted 0) = 0");
    expect(document.querySelector("[data-nahedh-ratio]")!.textContent).toContain("30 of 30");
    expect(document.querySelector("[data-nahedh-progress]")!.textContent).toBe("Project progress: by the consultant 45.12%, by the platform 50.00%");
    expect(document.querySelector("[data-nahedh-cross]")!.textContent).toContain(": 5 —");
    expect(document.querySelector("[data-nahedh-list='not-in-project']")!.textContent).toContain("1-1-9999");
    expect(document.querySelector("[data-nahedh-list='columns']")!.textContent).toContain("WIR.9.9.9999");
    fireEvent.click(screen.getByRole("button", { name: "Weights report from Nahedh (Excel)" }));
    expect(h.exported).toHaveBeenCalledWith(expect.objectContaining({ uploadKey: "uploads/t1/p1/consultantExport/pending/k/nahedh.xlsx", locale: "en" }));
    const store = screen.getByRole("button", { name: "Store as the month's report (Nahedh)" });
    expect(store.className).toContain("min-h-11");
    fireEvent.click(store);
    expect(h.confirmed).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p1", uploadKey: "uploads/t1/p1/consultantExport/pending/k/nahedh.xlsx", fileName: "nahedh.xlsx", approvedSha256: "a".repeat(64) });
    // a chosen date previews again with it
    fireEvent.change(screen.getByLabelText("Report date"), { target: { value: "2026-11-28" } });
    expect(h.preview).toHaveBeenLastCalledWith(expect.objectContaining({ asOf: "2026-11-28" }));
  });

  it("NEGATIVE: without PMC management there is no store button; another file already stored this month disables storing and says so; nothing matched says so", async () => {
    h.canManage = false; h.previewData = preview();
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    await pick();
    expect(document.querySelector("[data-nahedh-store]")).toBeNull();
    expect(document.querySelector("[data-nahedh-excel]")).toBeTruthy();
    cleanup();
    h.canManage = true; h.previewData = preview({ stored: { id: "r1", sameFile: false, fileName: "older.xlsx" } });
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    await pick();
    expect((document.querySelector("[data-nahedh-store]") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole("note").map(note => note.textContent)).toContain("This month already has a Nahedh report from another file (older.xlsx).");
    cleanup();
    h.language = "ar"; h.previewData = preview({ canConfirm: false });
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    fireEvent.click(screen.getByRole("button", { name: NAHEDH_TEXT.ar.open }));
    await act(async () => { fireEvent.change(screen.getByLabelText(NAHEDH_TEXT.ar.choose), { target: { files: [new File(["x"], "n.xlsx")] } }); });
    expect(screen.getAllByRole("note").map(note => note.textContent)).toContain(NAHEDH_TEXT.ar.nothing);
    expect((document.querySelector("[data-nahedh-store]") as HTMLButtonElement).disabled).toBe(true);
  });

  it("the three languages carry the same keys", () => {
    const keys = (value: object) => Object.keys(value).sort();
    expect(keys(NAHEDH_TEXT.ur)).toEqual(keys(NAHEDH_TEXT.en));
    expect(keys(NAHEDH_TEXT.ar)).toEqual(keys(NAHEDH_TEXT.en));
  });
});
