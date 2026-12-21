/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ManpowerImport } from "./ManpowerImport";

// Owner's order 2026-12-20: «استيراد تقرير القوى العاملة». The server (mocked here) answers the preview; the dialog shows the date, the matches, the choices, the
// totals and the changes, sends the choices back, and imports only when the preview is ready. Everything is made up.
const h = vi.hoisted(() => ({
  previewMutate: vi.fn(), confirmMutate: vi.fn(), previewData: null as unknown, confirmOptions: null as null | { onSuccess: (result: unknown) => void },
}));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "localized refusal" }));
vi.mock("@/lib/trpc", () => ({ trpc: { siteReports: {
  manpowerPreview: { useMutation: () => ({ mutate: h.previewMutate, data: h.previewData, isPending: false, error: null, reset: vi.fn() }) },
  manpowerImport: { useMutation: (options: { onSuccess: (result: unknown) => void }) => { h.confirmOptions = options; return { mutate: h.confirmMutate, isPending: false, error: null, reset: vi.fn() }; } },
} } }));
afterEach(() => { cleanup(); h.previewMutate.mockReset(); h.confirmMutate.mockReset(); h.previewData = null; });

const scope = { tenantId: "t", projectId: "p" };
const companies = [{ id: "m", name: "Main Co (example)", active: true }, { id: "a", name: "Sub Alpha (example)", active: true }];
const roles = [{ id: "hl", name: "Helper (example)", active: true, category: "direct" }, { id: "wd", name: "Welder (example)", active: true, category: "direct" }, { id: "pm", name: "Project manager (example)", active: true, category: "indirect" }];
const preview = (patch: Record<string, unknown> = {}) => ({
  fileName: "m.xlsx", sha256: "0".repeat(64), sheetName: "MANPOWER", fileDate: "2026-12-03", reportDate: "2026-12-10", dateMatches: false, errors: [], warnings: [{ code: "TOTAL_MISMATCH", address: "B33", detail: "37≠36" }], canAddToLists: false,
  companies: [
    { key: "main:mainco", name: "MAIN CO", isMain: true, cells: 2, total: 3, match: { id: "m", name: "Main Co (example)" }, matchedBy: "main", decision: "matched", nameDiffers: true, problem: null },
    { key: "subgamma", name: "Sub Gamma (example)", isMain: false, cells: 1, total: 6, match: null, matchedBy: null, decision: "undecided", nameDiffers: false, problem: null },
  ],
  roles: [
    { choiceKey: "direct:helperexample", category: "direct", key: "helperexample", name: "Helper (example)", cells: 2, total: 10, match: { id: "hl", name: "Helper (example)" }, matchedBy: "name", decision: "matched", taken: null, problem: null },
    { choiceKey: "direct:scaffolder", category: "direct", key: "scaffolder", name: "Scaffolder", cells: 1, total: 3, match: null, matchedBy: null, decision: "undecided", taken: null, problem: null },
  ],
  cells: [], fileCells: 4, skippedCells: 0,
  totals: { indirectMain: 3, directMain: 4, indirectSubs: 1, directSubs: 14, overall: 22, perCompany: [], fileSummary: { overall: { value: 22, address: "I55" } }, fileSubTotals: [] },
  changes: [{ company: "Main Co (example)", role: "Helper (example)", shift: "day", from: 0, to: 4 }], unresolved: 2, choiceProblems: 0, ready: false, alreadyImported: false,
  ...patch,
});
const pick = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Import a manpower report" }));
  const input = screen.getByLabelText("Choose the file") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File([new Uint8Array([80, 75, 3, 4])], "m.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })] } });
  await waitFor(() => expect(h.previewMutate).toHaveBeenCalled());
};

describe("the manpower import dialog", () => {
  it("a new report not saved yet: the draft is saved first and the file goes into it; a draft that cannot be saved says so and sends nothing", async () => {
    const ensure = vi.fn(async () => "new-1");
    render(<ManpowerImport scope={scope} reportId={null} ensureReport={ensure} companies={companies} roles={roles} onImported={() => undefined} />);
    await pick();
    expect(ensure).toHaveBeenCalledTimes(1);
    expect(h.previewMutate).toHaveBeenCalledWith(expect.objectContaining({ reportId: "new-1" }));
    cleanup(); h.previewMutate.mockClear();
    render(<ManpowerImport scope={scope} reportId={null} ensureReport={async () => null} companies={companies} roles={roles} onImported={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Import a manpower report" }));
    fireEvent.change(screen.getByLabelText("Choose the file"), { target: { files: [new File([new Uint8Array([80, 75, 3, 4])], "m.xlsx")] } });
    expect(await screen.findByText(/could not be saved before the import/)).toBeTruthy();
    expect(h.previewMutate).not.toHaveBeenCalled();
  });
  it("sends the file for a preview, then shows the date, the matches, what needs a choice, the totals and the changes; import waits until ready", async () => {
    const view = render(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={() => undefined} />);
    await pick();
    expect(h.previewMutate).toHaveBeenCalledWith({ ...scope, reportId: "r1", fileName: "m.xlsx", fileBase64: "UEsDBA==", companyChoices: {}, roleChoices: {}, acceptDate: false });
    h.previewData = preview();
    view.rerender(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={() => undefined} />);
    expect(screen.getByText("The date differs from the report's date.")).toBeTruthy();
    expect(screen.getByText("The project's main contractor: Main Co (example)")).toBeTruthy();
    expect(screen.getByText(/The file's total differs from the sum of the cells · B33 · 37≠36/)).toBeTruthy();
    expect(screen.getByText("1 of 2 roles match the project's lists.")).toBeTruthy();
    expect(screen.getByText("2 items need a choice before the import.")).toBeTruthy();
    expect(document.querySelector("[data-import-changes]")!.textContent).toContain("0 → 4");
    expect((screen.getByRole("button", { name: "Import into the report" }) as HTMLButtonElement).disabled).toBe(true);
    // without the reference-lists permission there is no «add»; a role is mapped only to a role of its own category
    const roleChoice = screen.getByLabelText("Choice: Scaffolder") as HTMLSelectElement;
    expect(Array.from(roleChoice.options).map(option => option.textContent)).toEqual(["Choose…", "Map to “Helper (example)”", "Map to “Welder (example)”", "Skip (its headcount is not imported)"]);
    fireEvent.change(roleChoice, { target: { value: "map:wd" } });
    expect(h.previewMutate).toHaveBeenLastCalledWith(expect.objectContaining({ roleChoices: { "direct:scaffolder": { action: "map", id: "wd" } } }));
    fireEvent.change(screen.getByLabelText("Choice: Sub Gamma (example)"), { target: { value: "skip" } });
    expect(h.previewMutate).toHaveBeenLastCalledWith(expect.objectContaining({ companyChoices: { subgamma: { action: "skip" } }, roleChoices: { "direct:scaffolder": { action: "map", id: "wd" } } }));
    fireEvent.click(screen.getByLabelText("Import into the open report's day (2026-12-10)"));
    expect(h.previewMutate).toHaveBeenLastCalledWith(expect.objectContaining({ acceptDate: true }));
  });

  it("offers «add» to whoever may edit the lists, imports when ready, and hands the new matrix back; the same file again says nothing changed", async () => {
    const onImported = vi.fn();
    const view = render(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={onImported} />);
    await pick();
    h.previewData = preview({ canAddToLists: true });
    view.rerender(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={onImported} />);
    expect(Array.from((screen.getByLabelText("Choice: Scaffolder") as HTMLSelectElement).options).map(option => option.textContent)).toContain("Add to the project's lists");
    h.previewData = preview({ canAddToLists: true, unresolved: 0, ready: true, dateMatches: true });
    view.rerender(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={onImported} />);
    fireEvent.click(screen.getByRole("button", { name: "Import into the report" }));
    expect(h.confirmMutate).toHaveBeenCalledWith(expect.objectContaining({ ...scope, reportId: "r1", fileName: "m.xlsx", fileBase64: "UEsDBA==" }));
    const labour = [{ companyId: "m", labourRoleId: "hl", shift: "day", headcount: 4 }];
    h.confirmOptions!.onSuccess({ imported: true, noop: false, cells: labour, labour });
    await waitFor(() => expect(onImported).toHaveBeenCalledWith(labour));
    expect(screen.getByRole("status").textContent).toBe("Labour section imported: 1 cells.");
    h.confirmOptions!.onSuccess({ imported: false, noop: true, cells: labour });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("This file is already imported into this report; nothing changed."));
    expect(onImported).toHaveBeenCalledTimes(1);
  });

  it("refuses a file over 3 MB in the browser and lists the errors that stop the import", async () => {
    const view = render(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Import a manpower report" }));
    fireEvent.change(screen.getByLabelText("Choose the file"), { target: { files: [new File([new Uint8Array(3 * 1024 * 1024 + 1)], "big.xlsx")] } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("The file is larger than 3 MB."));
    expect(h.previewMutate).not.toHaveBeenCalled();
    h.previewData = preview({ errors: [{ code: "BAD_HEADCOUNT", address: "C7", detail: "2.5" }], warnings: [] });
    view.rerender(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={() => undefined} />);
    expect(screen.getAllByRole("alert").map(item => item.textContent)).toEqual(expect.arrayContaining([expect.stringContaining("Invalid count (a whole number from zero is needed) · C7 · 2.5")]));
  });

  it("owner 2026-12-21: a company or role not on the lists reads «add» by default with a note; mapping or skipping it instead still goes back", async () => {
    h.previewData = preview({ canAddToLists: true, ready: true, unresolved: 0,
      companies: [preview().companies[0], { ...preview().companies[1], decision: "add", auto: true }],
      roles: [preview().roles[0], { ...preview().roles[1], decision: "add", auto: true }] });
    render(<ManpowerImport scope={scope} reportId="r1" companies={companies} roles={roles} onImported={() => undefined} />);
    await pick();
    expect(document.querySelectorAll("[data-auto-add]")).toHaveLength(2);
    expect((screen.getByLabelText("Choice: Sub Gamma (example)") as HTMLSelectElement).value).toBe("add");
    expect((screen.getByLabelText("Choice: Scaffolder") as HTMLSelectElement).value).toBe("add");
    fireEvent.change(screen.getByLabelText("Choice: Scaffolder"), { target: { value: "map:wd" } });
    expect(h.previewMutate).toHaveBeenLastCalledWith(expect.objectContaining({ roleChoices: { "direct:scaffolder": { action: "map", id: "wd" } } }));
  });
});
