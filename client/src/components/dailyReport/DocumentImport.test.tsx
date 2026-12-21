/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentImport } from "./DocumentImport";

// Owner's order 2026-12-20: «استيراد التقرير اليومي (Word / PDF)». The server (mocked here) answers the preview; the dialog shows each section — what is written,
// the matches, the choices, the warnings, the file's totals, the photos with their captions and the approval names (shown only) — sends the choices back, and
// imports only when the preview is ready; then the report is read again. A file over 3 MB goes through the direct upload. Everything is made up.
const h = vi.hoisted(() => ({
  previewMutate: vi.fn(), confirmMutate: vi.fn(), previewData: null as unknown, confirmOptions: null as null | { onSuccess: (result: unknown) => void }, upload: vi.fn(async () => "uploads/t/p/dailyReportDocument/pending/k/r.pdf"),
}));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "localized refusal" }));
vi.mock("@/lib/useDirectUpload", () => ({ useDirectUpload: () => ({ upload: h.upload, percent: null, busy: false }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { siteReports: {
  documentPreview: { useMutation: () => ({ mutate: h.previewMutate, data: h.previewData, isPending: false, error: null, reset: vi.fn() }) },
  documentImport: { useMutation: (options: { onSuccess: (result: unknown) => void }) => { h.confirmOptions = options; return { mutate: h.confirmMutate, isPending: false, error: null, reset: vi.fn() }; } },
} } }));
afterEach(() => { cleanup(); h.previewMutate.mockReset(); h.confirmMutate.mockReset(); h.upload.mockClear(); h.previewData = null; });

const scope = { tenantId: "t", projectId: "p" };
const preview = (patch: Record<string, unknown> = {}) => ({
  fileName: "r.docx", sha256: "0".repeat(64), format: "docx", title: "Daily Progress Report No.12", found: ["manpower", "equipment", "work", "inspections", "materials", "hse", "constraints", "tomorrow", "photos"], missing: ["approval"],
  errors: [], warnings: [{ code: "TOTAL_MISMATCH", section: "manpower", detail: "total: 24 ≠ 27" }], canAddToLists: false,
  file: { projectName: "Example project", reportNo: "12", dateText: "16/Dec/2026", date: "2026-12-16", day: "Wednesday" }, reportDate: "2026-12-17", dateMatches: false,
  header: { weather: { file: "Foggy", value: null, rule: "notes" }, temperature: { file: "12 - 19 °C", value: 19, rule: "max" }, wind: { file: "Moderate", value: "moderate", rule: "option" }, workHours: { file: "6:30 AM to 4:30 PM", value: 9, rule: "length" } },
  notes: ["Weather: Foggy"], summaryChanged: true,
  manpower: { state: "differs", write: false, undecided: true,
    companies: [{ key: "mainbuilder", name: "Main Builder (example)", direct: 12, indirect: 5, total: 17, isFirst: true, match: { id: "m", name: "Prime (example)" }, matchedBy: "main", decision: "matched", problem: null },
      { key: "subgamma", name: "Sub Gamma (example)", direct: 2, indirect: 0, total: 2, isFirst: false, match: null, matchedBy: null, decision: "undecided", problem: null }],
    roles: [{ category: "direct", needed: true, addName: "Direct manpower", problem: null, options: [{ id: "gl", name: "General labourer" }], match: { id: "gl", name: "General labourer" }, decision: "matched" },
      { category: "indirect", needed: true, addName: "Indirect manpower", problem: null, options: [{ id: "se", name: "Site engineer (example)" }], match: null, decision: "undecided" }],
    cells: [], totals: { file: { direct: 14, indirect: 5, total: 27 }, computed: { direct: 14, indirect: 5, total: 19 }, report: { direct: 3, indirect: 0 } } },
  equipment: { write: true, rows: [{ key: "loader:1", name: "Loader (example)", capacity: null, quantity: 2, match: null, decision: "undecided", problem: null, candidates: [{ id: "l1", name: "Loader · EX-1" }, { id: "l2", name: "Loader · EX-2" }] }], totals: { file: 2, computed: 2 }, current: 0 },
  work: { write: true, replaces: 1, lines: [{ area: "Villa 7", activity: "Blockwork (example)", unit: "m2", planned: 40, actual: 35, cumulative: 300, remarks: null, description: "Villa 7 · Blockwork (example) · Unit: m2", match: { unitId: "u7", unitNumber: 7, activityDefinitionId: "d", activity: "BLK — Blockwork" } }] },
  inspections: { file: [{ type: "wir", label: "Work Inspection Requests", submitted: 2, approved: 1, rejected: null, pending: 1, total: 2, remarks: null }], platform: { wir: { submitted: 0, approved: 0, rejected: 0, pending: 0 }, rfi: { submitted: 0, approved: 0, rejected: 0, pending: 0 } } },
  materials: { write: false, keptBySpecialist: true, rows: [], file: 2 }, hse: { write: true, keptBySpecialist: false, rows: [{ kind: "meeting", description: "Toolbox talk: 25" }], file: 1 },
  constraints: { write: true, rows: [] }, tomorrow: { write: true, rows: [{ area: "Villa 7", activity: "Blockwork (example)", quantity: 40 }] },
  photos: [{ index: 0, name: "image2.png", caption: "Blockwork at villa 7 (example)", sizeBytes: 70, contentType: "image/png", skip: null, thumbnail: "data:image/png;base64,AAAA" }, { index: 1, name: "image3.emf", caption: null, sizeBytes: 70, contentType: "image/emf", skip: "TYPE", thumbnail: null }],
  approval: [{ role: "Prepared by", name: "Engineer Alpha (example)" }],
  unresolved: 4, choiceProblems: 0, ready: false, alreadyImported: false,
  ...patch,
});
const pick = async (file = new File([new Uint8Array([80, 75, 3, 4])], "r.docx")) => {
  fireEvent.click(screen.getByRole("button", { name: "Import the daily report (Word / PDF)" }));
  fireEvent.change(screen.getByLabelText("Choose the file"), { target: { files: [file] } });
  await waitFor(() => expect(h.previewMutate).toHaveBeenCalled());
};

describe("the daily report document import dialog", () => {
  it("a new report is saved as a draft first; a file over 3 MB goes through the upload, not inside the request", async () => {
    const ensure = vi.fn(async () => "new-1");
    render(<DocumentImport scope={scope} reportId={null} ensureReport={ensure} onImported={() => undefined} />);
    await pick();
    expect(ensure).toHaveBeenCalledTimes(1);
    expect(h.previewMutate).toHaveBeenCalledWith(expect.objectContaining({ reportId: "new-1", fileName: "r.docx", locale: "en", fileBase64: expect.any(String) }));
    cleanup(); h.previewMutate.mockClear();
    render(<DocumentImport scope={scope} reportId="r1" onImported={() => undefined} />);
    await pick(new File([new Uint8Array(3 * 1024 * 1024 + 1)], "big.pdf", { type: "application/pdf" }));
    expect(h.upload).toHaveBeenCalledWith(expect.any(File), "application/pdf");
    expect(h.previewMutate).toHaveBeenCalledWith(expect.objectContaining({ uploadKey: "uploads/t/p/dailyReportDocument/pending/k/r.pdf" }));
    expect(h.previewMutate.mock.calls[0][0].fileBase64).toBeUndefined();
    cleanup(); h.previewMutate.mockClear();
    render(<DocumentImport scope={scope} reportId={null} ensureReport={async () => null} onImported={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Import the daily report (Word / PDF)" }));
    fireEvent.change(screen.getByLabelText("Choose the file"), { target: { files: [new File([new Uint8Array([1])], "r.docx")] } });
    expect(await screen.findByText(/could not be saved before the import/)).toBeTruthy();
    expect(h.previewMutate).not.toHaveBeenCalled();
  });

  it("shows every section of the preview with its rules, matches, choices, warnings, totals, photos and the approval names; the choices go back; import waits until ready", async () => {
    h.previewData = preview();
    const view = render(<DocumentImport scope={scope} reportId="r1" onImported={() => undefined} />);
    await pick();
    for (const section of ["header", "manpower", "equipment", "work", "inspections", "materials", "hse", "constraints", "tomorrow", "photos", "approval"]) expect(document.querySelector(`[data-preview-section="${section}"]`)).toBeTruthy();
    expect(screen.getByText(/A range: the highest value is taken/)).toBeTruthy();
    expect(screen.getByText(/The file's total differs from the sum of its rows · Manpower · total: 24 ≠ 27/)).toBeTruthy();
    expect(screen.getByText(/The project's main contractor: Prime \(example\)/)).toBeTruthy();
    expect(screen.getByText(/Tied to villa 7 · BLK — Blockwork \(no status/)).toBeTruthy();
    expect(screen.getByText(/Written by the specialist in this report: kept/)).toBeTruthy();
    expect(screen.getByText("Unsupported type")).toBeTruthy();
    expect(screen.getByAltText("Blockwork at villa 7 (example)")).toBeTruthy();
    expect(screen.getByText("Engineer Alpha (example)")).toBeTruthy();
    expect(screen.getByText(/the approval chain is the platform's own/)).toBeTruthy();
    expect(screen.getByText("Computed total 19 · in the file 27")).toBeTruthy();
    const importButton = screen.getByRole("button", { name: "Import into the report" }) as HTMLButtonElement;
    expect(importButton.disabled).toBe(true);
    // the choices: the unmatched company skipped, the indirect category mapped, the loader mapped to one of the two, the labour section replaced, the other day accepted
    fireEvent.change(screen.getByLabelText("Choice: Sub Gamma (example)"), { target: { value: "skip" } });
    fireEvent.change(screen.getByLabelText("The role the indirect manpower is recorded under"), { target: { value: "map:se" } });
    fireEvent.change(screen.getByLabelText("Choice: Loader (example)"), { target: { value: "map:l2" } });
    fireEvent.click(screen.getByRole("button", { name: "Replace it with the file" }));
    fireEvent.click(screen.getByLabelText("Import into the open report's day (2026-12-17)"));
    expect(h.previewMutate).toHaveBeenLastCalledWith(expect.objectContaining({ companyChoices: { subgamma: { action: "skip" } }, roleChoices: { indirect: { action: "map", id: "se" } }, equipmentChoices: { "loader:1": { action: "map", id: "l2" } }, labourMode: "replace", acceptDate: true }));
    h.previewData = preview({ ready: true, unresolved: 0 });
    view.rerender(<DocumentImport scope={scope} reportId="r1" onImported={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Import into the report" }));
    expect(h.confirmMutate).toHaveBeenCalledWith(expect.objectContaining({ reportId: "r1", labourMode: "replace", acceptDate: true }));
  });

  it("after the import the report is read again from the server; the same file again says nothing was written", async () => {
    h.previewData = preview({ ready: true, unresolved: 0 });
    const reloaded = vi.fn();
    render(<DocumentImport scope={scope} reportId="r1" onImported={reloaded} />);
    await pick();
    h.confirmOptions!.onSuccess({ imported: true, noop: false });
    expect(reloaded).toHaveBeenCalledWith("r1");
    expect(await screen.findByText("The report was imported into its sections.")).toBeTruthy();
    h.confirmOptions!.onSuccess({ imported: false, noop: true });
    expect(await screen.findByText(/already in this report; nothing was written/)).toBeTruthy();
    expect(reloaded).toHaveBeenCalledTimes(1);
  });

  it("owner 2026-12-21: what the project's lists lack is shown as added by default (the choice reads «add»), may still be mapped or skipped, and the work line's own text is shown first", async () => {
    h.previewData = preview({
      canAddToLists: true, ready: true, unresolved: 0,
      manpower: { ...preview().manpower, state: "empty", undecided: false, companies: [preview().manpower.companies[0], { ...preview().manpower.companies[1], decision: "add", auto: true }],
        roles: [preview().manpower.roles[0], { ...preview().manpower.roles[1], decision: "add", auto: true }] },
      equipment: { ...preview().equipment, rows: [{ ...preview().equipment.rows[0], key: "boom:1", name: "Boom truck (example)", candidates: [], decision: "add", auto: true }] },
      work: { write: true, replaces: 0, lines: [{ area: "Boundary wall", activity: "Install barriers (example)", unit: "LM", planned: null, actual: 48, cumulative: 3224, remarks: null, text: "Install barriers (example)", description: "Area: Boundary wall · Unit: LM · Cumulative to date: 3224", match: null }] },
    });
    render(<DocumentImport scope={scope} reportId="r1" onImported={() => undefined} />);
    await pick();
    expect(document.querySelectorAll("[data-auto-add]")).toHaveLength(3);
    expect((screen.getByLabelText("Choice: Sub Gamma (example)") as HTMLSelectElement).value).toBe("add");
    expect((screen.getByLabelText("The role the indirect manpower is recorded under") as HTMLSelectElement).value).toBe("add");
    expect((screen.getByLabelText("Choice: Boom truck (example)") as HTMLSelectElement).value).toBe("add");
    const work = document.querySelector('[data-preview-section="work"] li')!;
    expect(work.firstElementChild?.textContent).toBe("Install barriers (example)");
    expect(work.textContent).toContain("Area: Boundary wall · Unit: LM · Cumulative to date: 3224");
    // ready without a single choice; a person who prefers to skip one still can
    expect((screen.getByRole("button", { name: "Import into the report" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("Choice: Sub Gamma (example)"), { target: { value: "skip" } });
    expect(h.previewMutate).toHaveBeenLastCalledWith(expect.objectContaining({ companyChoices: { subgamma: { action: "skip" } } }));
  });
});
