// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's order 2026-12-21: «استيراد ملف ناهض» on the weights report — the button, the upload, the preview, its Excel and storing the month. Synthetic figures only.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur",
  canManage: true,
  upload: vi.fn(async () => "uploads/t1/p1/consultantExport/pending/k/nahedh.xlsx"),
  tableData: null as unknown, savedTable: vi.fn(),
  preview: vi.fn(), exported: vi.fn(), confirmed: vi.fn(), invalidated: vi.fn(),
  previewData: undefined as unknown,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language !== "en" }) }));
vi.mock("@/lib/permissions", () => ({ WriteGate: ({ children }: { children: React.ReactNode }) => (h.canManage ? <>{children}</> : null) }));
vi.mock("@/lib/useDirectUpload", () => ({ useDirectUpload: () => ({ upload: h.upload, percent: null, busy: false }) }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ pmc: { weightsReports: { invalidate: h.invalidated }, nahedhWeightsTable: { invalidate: h.invalidated } } }),
    pmc: {
      nahedhWeightsTable: { useQuery: () => ({ data: h.tableData, isLoading: false, error: null }) },
      saveNahedhWeightsTable: { useMutation: () => ({ mutate: h.savedTable, isPending: false, error: null, reset: vi.fn() }) },
      nahedhWeightsPreview: { useMutation: () => ({ mutate: h.preview, data: h.previewData, isPending: false, error: null, reset: vi.fn() }) },
      nahedhWeightsExport: { useMutation: () => ({ mutate: h.exported, isPending: false, error: null, reset: vi.fn() }) },
      nahedhWeightsConfirm: { useMutation: () => ({ mutate: h.confirmed, isPending: false, error: null, reset: vi.fn() }) },
    },
  },
}));

import { NAHEDH_TEXT, NahedhWeightsImport } from "./NahedhWeightsImport";
afterEach(() => cleanup());
beforeEach(() => { h.language = "en"; h.canManage = true; h.previewData = undefined; h.tableData = null; for (const fn of [h.savedTable, h.preview, h.exported, h.confirmed]) fn.mockReset(); h.upload.mockClear(); });

const preview = (overrides: Record<string, unknown> = {}) => ({
  fileSha256: "a".repeat(64), fileName: "nahedh.xlsx", asOf: "2026-11-30", month: "2026-11", canConfirm: true, stored: null,
  preview: {
    layout: "current", sheet: "s", exportDate: "2026-11-30", projectInFile: "Synthetic", projectPercentInFile: 0.5,
    units: { inFile: 31, onPlatform: 30, byNumberOnly: 0, notOnPlatform: [{ row: 38, zone: "1", block: "1", unit: "9999" }], platformUnitsNotInFile: [] },
    items: { inFile: 12, inReport: 12, named: { table: 12, platform: 0, file: 0 }, onPlatform: 11, addedToTable: [], tableOnly: [], notOnPlatform: [{ wir: "WIR.9.9.9999", name: "Synthetic" }], platformItemsNotInFile: [] },
    cells: { ok: 200, dash: 172, other: 0, otherExamples: [] },
    ratio: { compared: 31, equal: 31, different: 0, maxDifference: 0, examples: [] as unknown[] },
    weights: { total: 1, changed: [] },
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
    expect(document.querySelector("[data-nahedh-ratio='agree']")!.textContent).toBe("The progress equals Nahedh's for every villa (31)");
    expect(document.querySelector("[data-nahedh-units]")!.textContent).toBe("Villas in the report: 31");
    expect(document.querySelector("[data-nahedh-items]")!.textContent).toBe("Items in the report: 12, their weights add up to 100.00%");
    expect(document.querySelector("[data-nahedh-cells]")!.textContent).toBe("Cells: Ok = 200, «-» or empty = 172, other values (counted 0) = 0");
    expect(document.querySelector("[data-nahedh-progress]")!.textContent).toBe("Project progress in the report: 45.12%, in the Nahedh file: 50.00%");
    expect(document.querySelector("[data-nahedh-platform]")!.textContent).toContain("50.00%");
    expect(document.querySelector("[data-nahedh-cross]")!.textContent).toContain(": 5 —");
    expect(document.querySelector("[data-nahedh-list='units-not-on-platform']")!.textContent).toContain("1-1-9999");
    expect(document.querySelector("[data-nahedh-list='not-on-platform']")!.textContent).toContain("WIR.9.9.9999");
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

  it("the weights table: uploaded by a PMC manager, shown once saved; a reader sees it without the upload", async () => {
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    fireEvent.click(screen.getByRole("button", { name: "Import a Nahedh file" }));
    expect(document.querySelector("[data-nahedh-table]")!.textContent).toContain("No weights table is saved yet");
    await act(async () => { fireEvent.change(screen.getByLabelText("Upload the weights table"), { target: { files: [new File(["x"], "monthly.xlsx")] } }); });
    expect(h.savedTable).toHaveBeenCalledWith(expect.objectContaining({ tenantId: "t1", projectId: "p1", fileName: "monthly.xlsx" }));
    expect(h.preview).not.toHaveBeenCalled();
    cleanup(); h.canManage = false; h.tableData = { fileName: "monthly.xlsx", items: 128 };
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    fireEvent.click(screen.getByRole("button", { name: "Import a Nahedh file" }));
    expect(document.querySelector("[data-nahedh-table]")!.textContent).toContain("monthly.xlsx — 128 items");
    expect(screen.queryByLabelText("Replace the weights table")).toBeNull();
  });

  it("a month already stored is replaced only by the button that says so", async () => {
    h.previewData = preview({ stored: { id: "r1", sameFile: true, fileName: "older.xlsx", progressPercent: 12.5 } });
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    await pick();
    expect(screen.getByRole("note").textContent).toContain("(older.xlsx) at 12.50%");
    expect(screen.queryByRole("button", { name: "Store as the month's report (Nahedh)" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Replace the month's report" }));
    expect(h.confirmed).toHaveBeenCalledWith(expect.objectContaining({ replace: true }));
  });

  it("NEGATIVE: without PMC management there is no store button; when a villa's ratio differs the report is not stored, and the villa is listed", async () => {
    h.canManage = false; h.previewData = preview();
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    await pick();
    expect(document.querySelector("[data-nahedh-store]")).toBeNull();
    expect(document.querySelector("[data-nahedh-excel]")).toBeTruthy();
    cleanup();
    h.canManage = true; const bad = preview({ canConfirm: false });
    bad.preview.ratio = { compared: 31, equal: 29, different: 2, maxDifference: 0.05, examples: [{ zone: "1", block: "2", unit: "7", file: 0.8, computed: 0.75 }] }; h.previewData = bad;
    render(<NahedhWeightsImport tenantId="t1" projectId="p1" />);
    await pick();
    expect(document.querySelector("[data-nahedh-ratio='differ']")!.textContent).toContain("2 of 31 villas, by up to 5.00%");
    expect(document.querySelector("[data-nahedh-list='ratio']")!.textContent).toContain("1-2-7: 80.00% → 75.00%");
    expect((document.querySelector("[data-nahedh-store]") as HTMLButtonElement).disabled).toBe(true);
  });

  it("the three languages carry the same keys", () => {
    const keys = (value: object) => Object.keys(value).sort();
    expect(keys(NAHEDH_TEXT.ur)).toEqual(keys(NAHEDH_TEXT.en));
    expect(keys(NAHEDH_TEXT.ar)).toEqual(keys(NAHEDH_TEXT.en));
  });
});
