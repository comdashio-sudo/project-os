/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImportGrid } from "./ImportGrid";

// Q-66 batch 1: the review grid of a PMC import. Synthetic rows and values only.
type Row = { index: number; row: number; class: "data" | "total" | "leftOut"; status: "ready" | "corrected" | "error" | "ignored"; cells: Record<string, { value: string; from?: string; why?: string; errors?: Array<{ code: string }>; warning?: { code: string; fileValue: number | null; readSum: number; model?: string } }>; rowErrors: Array<{ code: string }>; unused?: Record<string, string> };
const state = vi.hoisted(() => ({ answer: null as unknown, inputs: [] as unknown[], rows: [] as unknown[], total: 0, counts: {} as Record<string, number>, sheets: [] as unknown[], warnings: [] as number[], fetch: vi.fn(), correct: vi.fn(), reanalyze: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ dataImports: { progress: { invalidate: vi.fn() }, grid: { invalidate: vi.fn(), fetch: state.fetch } } }),
  dataImports: {
    // one answer per state (as react-query keeps it): a new object only when the test changes what the server holds
    grid: { useQuery: (input: unknown) => {
      state.inputs.push(input);
      state.answer ??= { data: { fields: [{ key: "unitNumber", header: "Villa No", required: true }, { key: "modelCode", header: "Type", required: true }], ignoredColumns: ["Remarks"], sheets: state.sheets, warnings: state.warnings, counts: state.counts, tab: "all", shownTotal: state.total, offset: 0, pageSize: 200, rows: state.rows, fileErrors: [] }, dataUpdatedAt: 1, isLoading: false, error: null };
      return state.answer;
    } },
    correct: { useMutation: () => ({ mutate: state.correct, isPending: false, error: null }) },
    reanalyze: { useMutation: () => ({ mutate: state.reanalyze, isPending: false, error: null }) },
    gridDownload: { useMutation: (options: { onSuccess: (result: { url: string; fileName: string }) => void }) => ({ mutate: (input: unknown) => { state.download(input); options.onSuccess({ url: "https://storage.example.test/cleaned.xlsx", fileName: "pmc-cleaned.xlsx" }); }, isPending: false, error: null }) },
  },
} }));
vi.mock("@/components/ds/Select", () => ({ Select: ({ options, value, onValueChange, "aria-label": label }: { options: { value: string; label: string }[]; value: string; onValueChange: (value: string) => void; "aria-label": string }) => (
  <select aria-label={label} value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));

const scope = { tenantId: "t-1", projectId: "p-1", importId: "i-1" };
const columns = { headers: ["Villa No", "Type", "Remarks"], fields: [{ key: "unitNumber", required: true, header: "Villa No" }, { key: "modelCode", required: true, header: "Type" }], overridden: false };
const sample: Row[] = [
  { index: 0, row: 2, class: "data", status: "ready", cells: { unitNumber: { value: "101" }, modelCode: { value: "A" } }, rowErrors: [] },
  { index: 1, row: 3, class: "data", status: "corrected", cells: { unitNumber: { value: "102", from: "102x", why: "edited" }, modelCode: { value: "A" } }, rowErrors: [] },
  { index: 2, row: 4, class: "data", status: "error", cells: { unitNumber: { value: "abc", errors: [{ code: "IMPORT_INVALID_NUMBER" }] }, modelCode: { value: "A" } }, rowErrors: [] },
  { index: 3, row: 5, class: "total", status: "ignored", cells: { unitNumber: { value: "Total" }, modelCode: { value: "" } }, rowErrors: [] },
];
const grid = (props: Partial<React.ComponentProps<typeof ImportGrid>> = {}) => render(<ImportGrid {...scope} columns={columns} applied={[{ row: 3, field: "unitNumber", header: "Villa No", from: "102x", to: "102" }]} ignoredRows={[9]} readRows={[]} language="en" {...props} />);
beforeEach(() => { state.answer = null; state.inputs = []; state.sheets = []; state.warnings = []; state.rows = sample; state.total = sample.length; state.counts = { all: 4, ready: 2, corrected: 1, errors: 1, ignored: 1 }; state.fetch.mockReset(); state.correct.mockReset(); state.reanalyze.mockReset(); });
afterEach(() => cleanup());
const cell = (row: number, field: string) => document.querySelector(`tr[data-row="${row}"] td[data-cell="${field}"]`) as HTMLElement;

describe("ImportGrid (Q-66 batch 1)", () => {
  it("POSITIVE: two-line headers (the platform's field and the file's column), row numbers, and each cell's state said in colour AND in words", () => {
    grid();
    expect(screen.getByRole("columnheader", { name: /Villa number/ })).toBeTruthy();
    expect((screen.getByLabelText("Column for «Villa number» in your file") as HTMLSelectElement).value).toBe("Villa No");
    expect(cell(3, "unitNumber").dataset.state).toBe("corrected");
    expect(cell(3, "unitNumber").textContent).toContain("You corrected it · In the file: «102x»");
    expect(cell(4, "unitNumber").dataset.state).toBe("error");
    expect(cell(4, "unitNumber").textContent).toContain("Not a valid number");
    expect(cell(2, "unitNumber").dataset.state).toBe("ok");
    const total = document.querySelector('tr[data-row="5"]')!;
    expect(total.getAttribute("data-status")).toBe("ignored");
    expect(total.textContent).toContain("Totals line: not read");
    expect(screen.getByText(/Columns of your file that will not be imported/).textContent).toContain("Remarks");
    expect(screen.getAllByRole("tab").map(tab => tab.textContent)).toEqual(["All 4", "Ready 2", "Corrected 1", "Errors 1", "Ignored 1"]);
  });

  it("Q-81 (4): a company's own column (custom:<id>) is headed by its name, from the grid's fields, and its cell shows its problem", () => {
    state.answer = { data: { fields: [{ key: "unitNumber", header: "Villa No", required: true }, { key: "custom:c-1", header: "Plot area", required: false }], ignoredColumns: [], sheets: [], warnings: [], counts: { all: 1, ready: 0, corrected: 0, errors: 1, ignored: 0 }, rows: [{ index: 0, row: 2, class: "data", status: "error", cells: { unitNumber: { value: "101" }, "custom:c-1": { value: "big", errors: [{ code: "IMPORT_INVALID_NUMBER" }] } }, rowErrors: [] }], shownTotal: 1, tab: "all", offset: 0, pageSize: 200, blocked: false, fileErrors: [], kind: "locations" }, isLoading: false, error: null, dataUpdatedAt: 1, refetch: vi.fn() };
    grid({ editable: false });
    expect(screen.getByRole("columnheader", { name: /Plot area/ })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: /custom:c-1/ })).toBeNull();
    expect(cell(2, "custom:c-1").dataset.state).toBe("error");
    // its own column has no «column in your file» choice (it is read by its name), so it never says «not read»
    expect(screen.queryByLabelText("Column for «Plot area» in your file")).toBeNull();
    expect(document.querySelector('th[data-field="custom:c-1"] [data-custom-source]')!.textContent).toBe("Plot area");
  });

  it("a tapped row says in words what the reader did to it (a touch screen has no hover)", () => {
    grid();
    expect(document.querySelector("[data-grid-detail]")).toBeNull();
    fireEvent.click(cell(4, "unitNumber"));
    expect(document.querySelector("[data-grid-detail]")!.textContent).toContain("Row 4 · Errors");
    expect(document.querySelector("[data-grid-detail]")!.textContent).toContain("Villa number: ");
    expect(document.querySelector("[data-grid-detail]")!.textContent).toContain("Not a valid number");
    fireEvent.click(document.querySelector('tr[data-row="5"] th')!);
    expect(document.querySelector("[data-grid-detail]")!.textContent).toContain("Totals line: not read");
  });

  it("a tab and the search are asked of the server (the counts stay those of the whole file)", async () => {
    vi.useFakeTimers();
    grid();
    fireEvent.click(screen.getByRole("tab", { name: /Errors/ }));
    expect(state.inputs.at(-1)).toMatchObject({ ...scope, tab: "errors", offset: 0 });
    fireEvent.change(screen.getByPlaceholderText("Search the table"), { target: { value: " 102 " } });
    await act(async () => { vi.advanceTimersByTime(400); });
    expect(state.inputs.at(-1)).toMatchObject({ tab: "errors", search: "102" });
    vi.useRealTimers();
  });

  it("POSITIVE: a cell corrected in place (double click, Enter) waits with the others, then goes as the full set with the corrections already applied", () => {
    grid();
    fireEvent.doubleClick(cell(4, "unitNumber"));
    const input = screen.getByLabelText("Villa number · row 4");
    fireEvent.change(input, { target: { value: "103" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(cell(4, "unitNumber").dataset.state).toBe("corrected");
    expect(state.correct).not.toHaveBeenCalled();
    expect(screen.getByText("1 correction(s) not analysed yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Analyse again with these corrections" }));
    expect(state.correct).toHaveBeenCalledWith({ ...scope, edits: { cells: [{ row: 3, field: "unitNumber", value: "102" }, { row: 4, field: "unitNumber", value: "103" }], ignoreRows: [9] } });
  });

  it("NEGATIVE: a value typed back to what was read is no correction; Escape leaves the cell; a row not read cannot be edited", () => {
    grid();
    fireEvent.doubleClick(cell(2, "modelCode"));
    fireEvent.change(screen.getByLabelText("Model · row 2"), { target: { value: "A" } });
    fireEvent.keyDown(screen.getByLabelText("Model · row 2"), { key: "Enter" });
    fireEvent.doubleClick(cell(2, "unitNumber"));
    fireEvent.change(screen.getByLabelText("Villa number · row 2"), { target: { value: "999" } });
    fireEvent.keyDown(screen.getByLabelText("Villa number · row 2"), { key: "Escape" });
    expect(screen.queryByText(/not analysed yet/)).toBeNull();
    fireEvent.doubleClick(cell(5, "unitNumber"));
    expect(screen.queryByLabelText("Villa number · row 5")).toBeNull();
  });

  it("Q-66 (5b) POSITIVE: a corrected cell offers its correction for every cell like it in the column; taken, it goes as one rule with the full set", () => {
    grid();
    fireEvent.doubleClick(cell(2, "modelCode"));
    fireEvent.change(screen.getByLabelText("Model · row 2"), { target: { value: "B" } });
    fireEvent.keyDown(screen.getByLabelText("Model · row 2"), { key: "Enter" });
    expect(document.querySelector("[data-grid-offer]")!.textContent).toContain("Apply «B» to every «A» in the Model column");
    fireEvent.click(screen.getByRole("button", { name: "Apply to every cell like it" }));
    expect(document.querySelector("[data-grid-offer]")).toBeNull();
    expect(document.querySelector('[data-rule="new"]')!.textContent).toContain("Model: every «A» → «B»");
    expect(screen.getByText("1 correction(s) not analysed yet")).toBeTruthy(); // the cell's own draft is covered by the rule
    fireEvent.click(screen.getByRole("button", { name: "Analyse again with these corrections" }));
    expect(state.correct).toHaveBeenCalledWith({ ...scope, edits: { cells: [{ row: 3, field: "unitNumber", value: "102" }], ignoreRows: [9], replace: [{ field: "modelCode", from: "A", to: "B" }] } });
  });

  it("Q-66 (5b): «this cell only» keeps the single correction; an applied rule is listed with its cells, and undoing it drops it from the next set", () => {
    grid({ replaced: [{ field: "unitNumber", header: "Villa No", from: "1O1", to: "101", cells: 7 }] });
    expect(document.querySelector('[data-rule="applied"]')!.textContent).toContain("Villa number: every «1O1» → «101» · 7 cell(s)");
    fireEvent.doubleClick(cell(2, "modelCode"));
    fireEvent.change(screen.getByLabelText("Model · row 2"), { target: { value: "C" } });
    fireEvent.keyDown(screen.getByLabelText("Model · row 2"), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "This cell only" }));
    fireEvent.click(screen.getByRole("button", { name: "Analyse again with these corrections" }));
    expect(state.correct).toHaveBeenLastCalledWith({ ...scope, edits: { cells: [{ row: 2, field: "modelCode", value: "C" }, { row: 3, field: "unitNumber", value: "102" }], ignoreRows: [9], replace: [{ field: "unitNumber", from: "1O1", to: "101" }] } });
    cleanup();
    grid({ replaced: [{ field: "unitNumber", header: "Villa No", from: "1O1", to: "101", cells: 7 }] });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(document.querySelector('[data-rule="applied"]')!.textContent).toContain("Will be removed");
    fireEvent.click(screen.getByRole("button", { name: "Analyse again with these corrections" }));
    expect(state.correct).toHaveBeenLastCalledWith({ ...scope, edits: { cells: [{ row: 3, field: "unitNumber", value: "102" }], ignoreRows: [9] } });
  });

  it("NEGATIVE: no offer for an empty cell or an emptied one, nor when the value is typed back", () => {
    grid();
    fireEvent.doubleClick(cell(5, "unitNumber"));
    fireEvent.doubleClick(cell(2, "unitNumber"));
    fireEvent.change(screen.getByLabelText("Villa number · row 2"), { target: { value: "" } });
    fireEvent.keyDown(screen.getByLabelText("Villa number · row 2"), { key: "Enter" });
    expect(document.querySelector("[data-grid-offer]")).toBeNull();
    fireEvent.doubleClick(cell(2, "modelCode"));
    fireEvent.change(screen.getByLabelText("Model · row 2"), { target: { value: "A" } });
    fireEvent.keyDown(screen.getByLabelText("Model · row 2"), { key: "Enter" });
    expect(document.querySelector("[data-grid-offer]")).toBeNull();
  });

  it("a column's source changed from its header is applied only by its button, as a new reading of the file", () => {
    grid();
    expect(screen.queryByRole("button", { name: "Read again with these columns" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Column for «Model» in your file"), { target: { value: "Remarks" } });
    expect(state.reanalyze).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Read again with these columns" }));
    expect(state.reanalyze).toHaveBeenCalledWith({ ...scope, mappingOverride: { unitNumber: "Villa No", modelCode: "Remarks", __others__: "ignore" } });
  });

  it("50,000 rows: only the rows in view are drawn, and the next page is asked for as the end of what is loaded comes near", () => {
    state.rows = Array.from({ length: 200 }, (_unused, index) => ({ index, row: index + 2, class: "data", status: "ready", cells: { unitNumber: { value: String(1000 + index) }, modelCode: { value: "A" } }, rowErrors: [] }));
    state.total = 50_000;
    state.counts = { all: 50_000, ready: 50_000, corrected: 0, errors: 0, ignored: 0 };
    state.fetch.mockResolvedValue({ rows: [] });
    grid();
    expect(document.querySelectorAll("tbody tr[data-row]").length).toBeLessThan(60);
    expect(screen.getByText("200 of 50000")).toBeTruthy();
    expect(state.fetch).not.toHaveBeenCalled();
    const scroller = document.querySelector("[data-grid-scroller]") as HTMLElement;
    fireEvent.scroll(scroller, { target: { scrollTop: 190 * 40 } });
    expect(state.fetch).toHaveBeenCalledWith(expect.objectContaining({ ...scope, tab: "all", offset: 200 }));
    expect(document.querySelector('tr[data-row="195"]')).toBeTruthy();
    expect(document.querySelector('tr[data-row="2"]')).toBeNull();
  });

  it("Q-66 (8): «download the cleaned copy» asks the server in the page's language and opens the link it returns", () => {
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    grid({ language: "ur" });
    fireEvent.click(screen.getByRole("button", { name: "صاف شدہ نقل ڈاؤن لوڈ کریں (Excel)" }));
    expect(state.download).toHaveBeenCalledWith({ ...scope, language: "ur" });
    expect(clicked).toHaveBeenCalledTimes(1);
    clicked.mockRestore();
  });

  it("the summary bar: rows ready and rejected, and each totals check with ✅ or ❌", () => {
    grid({ checks: [{ label: "Weights of model A", ok: true, detail: "100%" }, { label: "Weights of model B", ok: false, detail: "98%" }], language: "ar" });
    const bar = document.querySelector("[data-grid-summary]")!;
    expect(bar.textContent).toContain("2 صف جاهز");
    expect(bar.textContent).toContain("1 صف مرفوض");
    expect(Array.from(bar.querySelectorAll("[data-check]")).map(node => [node.getAttribute("data-check"), node.textContent])).toEqual([["ok", "Weights of model A(100%)✅"], ["fails", "Weights of model B(98%)❌"]]);
  });
  it("Q-66 (7): a file of several sheets shows them as tabs under the grid — the one read marked — and each tab says why it was or was not read; the rows stay", () => {
    state.sheets = [{ name: "Cover", read: false, why: "missing", headerRow: 1, missing: ["unitNumber", "modelCode"] }, { name: "Villas", read: true, why: "complete", headerRow: 4 }, { name: "Lists", read: false, why: "hidden" }];
    grid();
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-grid-sheets] button[data-sheet]"));
    expect(tabs.map(tab => [tab.dataset.sheet, tab.dataset.sheetRead, tab.getAttribute("aria-pressed")])).toEqual([["Cover", "no", "false"], ["Villas", "yes", "true"], ["Lists", "no", "false"]]);
    const why = () => document.querySelector("[data-sheet-why]")!.textContent;
    expect(why()).toBe("Sheet «Villas» was read: its header on row 4 names every required column.");
    const before = state.inputs.length;
    fireEvent.click(tabs[0]);
    expect(why()).toBe("Sheet «Cover» was not read: it lacks Villa number, Model.");
    fireEvent.click(tabs[2]);
    expect(why()).toBe("Sheet «Lists» was not read: it is hidden in the file.");
    expect(state.inputs.slice(before).every(input => !("sheet" in (input as object)))).toBe(true); // showing only: nothing else is asked of the server
    expect(document.querySelectorAll("tbody tr[data-row]")).toHaveLength(4);
  });

  it("NEGATIVE: a one-sheet file shows no sheet tabs", () => {
    state.sheets = [];
    grid();
    expect(document.querySelector("[data-grid-sheets]")).toBeNull();
    cleanup(); state.answer = null; state.sheets = [{ name: "Only", read: true, why: "complete", headerRow: 1 }];
    grid();
    expect(document.querySelector("[data-grid-sheets]")).toBeNull();
  });

  it("Q-66 (I68 (3)) POSITIVE: a totals line that differs from what was read is orange — framed, with an icon, not struck through — and says why in words", () => {
    state.rows = [...sample.slice(0, 3), { index: 3, row: 5, class: "total", status: "ignored", cells: { unitNumber: { value: "120", warning: { code: "IMPORT_TOTAL_DIFFERS", fileValue: 120, readSum: 118, model: "A" } }, modelCode: { value: "" } }, rowErrors: [] }];
    state.warnings = [5];
    grid();
    const warned = cell(5, "unitNumber");
    expect(warned.dataset.state).toBe("warning");
    expect(warned.className).toContain("ring-warning");
    expect(warned.className).not.toContain("line-through");
    expect(warned.querySelector("svg")).toBeTruthy(); // said without colour too
    expect(warned.textContent).toContain("Warning: the file says 120, while the sum read for model A is 118");
    expect(cell(5, "modelCode").dataset.state).toBe("ignored"); // the rest of the line is still not read
    expect(document.querySelector("[data-grid-warnings]")!.textContent).toBe("A warning on one row (orange): it does not stop the import, but check it. Rows: 5");
    fireEvent.click(document.querySelector('tr[data-row="5"] th')!);
    expect(document.querySelector("[data-grid-detail]")!.textContent).toContain("Totals line: not read");
    expect(document.querySelector("[data-grid-detail]")!.textContent).toContain("the sum read for model A is 118");
    // a warned cell is not a correction: a row not read cannot be edited
    fireEvent.doubleClick(warned);
    expect(warned.querySelector("input")).toBeNull();
  });

  it("NEGATIVE: no warning — no orange cell and no warnings line; Urdu and Arabic say it in their words", () => {
    grid();
    expect(document.querySelector("[data-grid-warnings]")).toBeNull();
    expect(document.querySelectorAll('td[data-state="warning"]').length).toBe(0);
    cleanup(); state.answer = null; state.warnings = [5, 9];
    grid({ language: "ar" });
    expect(document.querySelector("[data-grid-warnings]")!.textContent).toContain("تحذيرات في 2 صفوف (برتقالي)");
    cleanup(); state.answer = null;
    grid({ language: "ur" });
    expect(document.querySelector("[data-grid-warnings]")!.textContent).toContain("2 قطاروں پر انتباہ (نارنجی)");
  });

  it("Q-66 (I68 (2)) POSITIVE: a column the import does not read is shown at the end, faded, «Will not be imported», with each row's value — never editable", () => {
    state.rows = [{ ...sample[0], unused: { Remarks: "check on site" } }, ...sample.slice(1)];
    grid();
    const header = document.querySelector('th[data-unused-column="Remarks"]') as HTMLElement;
    expect(header.textContent).toBe("RemarksWill not be imported");
    expect(header.className).toContain("text-muted-foreground");
    const value = document.querySelector('tr[data-row="2"] td[data-unused-cell="Remarks"]') as HTMLElement;
    expect(value.textContent).toBe("check on site");
    expect(value.getAttribute("aria-label")).toBe("Remarks — Will not be imported");
    expect(value.className).toContain("opacity-70");
    expect(value.hasAttribute("tabindex")).toBe(false);
    fireEvent.doubleClick(value);
    expect(value.querySelector("input")).toBeNull();
    expect(document.querySelector('tr[data-row="3"] td[data-unused-cell="Remarks"]')!.textContent).toBe(""); // a row with nothing there
    // it is the last column: after every field read
    const headers = Array.from(document.querySelectorAll("thead th")).map(cell => (cell as HTMLElement).dataset.field ?? (cell as HTMLElement).dataset.unusedColumn ?? "row");
    expect(headers).toEqual(["row", "unitNumber", "modelCode", "Remarks"]);
  });

  it("NEGATIVE: a file with every column read has no faded column", () => {
    state.answer = { data: { fields: [{ key: "unitNumber", header: "Villa No", required: true }], ignoredColumns: [], sheets: [], warnings: [], counts: state.counts, tab: "all", shownTotal: 1, offset: 0, pageSize: 200, rows: [sample[0]], fileErrors: [] }, dataUpdatedAt: 1, isLoading: false, error: null };
    grid({ language: "ar" });
    expect(document.querySelector("[data-unused-column]")).toBeNull();
    expect(document.querySelector("[data-unused-cell]")).toBeNull();
  });
});

describe("ImportGrid: a file refused for its columns (B's note 2 on #590)", () => {
  const blockedAnswer = (blocked: boolean) => ({ data: { fields: [{ key: "unitNumber", header: "Villa No", required: true }, { key: "modelCode", header: "", required: true }], ignoredColumns: ["Kind of villa"], sheets: [], warnings: [], counts: { all: 2, ready: 2, corrected: 0, errors: 0, ignored: 0 }, tab: "all", shownTotal: 2, offset: 0, pageSize: 200,
    rows: [{ index: 0, row: 2, class: "data", status: "ready", cells: { unitNumber: { value: "101" } }, rowErrors: [], unused: { "Kind of villa": "A" } }, { index: 1, row: 3, class: "data", status: "ready", cells: { unitNumber: { value: "102" } }, rowErrors: [], unused: { "Kind of villa": "B" } }],
    fileErrors: blocked ? [{ rowNumber: 1, code: "IMPORT_REQUIRED_COLUMN_MISSING", field: "modelCode", detail: "Villa No | Kind of villa" }] : [], blocked }, dataUpdatedAt: 1, isLoading: false, error: null });
  const blockedColumns = { headers: ["Villa No", "Kind of villa"], fields: [{ key: "unitNumber", required: true, header: "Villa No" }, { key: "modelCode", required: true, header: null }], overridden: false };

  it("POSITIVE: the rows are shown with the reason, no tabs and no «ready» count; choosing the column reads the file again", () => {
    state.answer = blockedAnswer(true);
    grid({ columns: blockedColumns as never });
    const banner = document.querySelector("[data-grid-blocked]")!;
    expect(banner.getAttribute("role")).toBe("alert");
    expect(banner.textContent).toContain("The file is not read yet");
    expect(banner.querySelectorAll("li").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(document.querySelector("[data-grid-summary]")).toBeNull(); // «2 ready» would say what is not true
    expect(document.querySelector("[data-grid-download]")).toBeNull(); // nor a «cleaned copy» of a file that was not read
    expect(document.querySelectorAll("tr[data-row]")).toHaveLength(2);
    expect(document.querySelector('tr[data-row="2"] [data-unused-cell]')!.textContent).toContain("A");
    fireEvent.change(screen.getByLabelText("Column for «Model» in your file"), { target: { value: "Kind of villa" } });
    fireEvent.click(screen.getByRole("button", { name: "Read again with these columns" }));
    expect(state.reanalyze).toHaveBeenCalledWith(expect.objectContaining({ ...scope, mappingOverride: expect.objectContaining({ modelCode: "Kind of villa" }) }));
  });

  it("NEGATIVE: a file that is read shows neither the banner nor hides the tabs", () => {
    state.answer = blockedAnswer(false);
    grid({ columns: blockedColumns as never });
    expect(document.querySelector("[data-grid-blocked]")).toBeNull();
    expect(screen.getAllByRole("tab").length).toBe(5);
    expect(document.querySelector("[data-grid-summary]")).not.toBeNull();
    expect(document.querySelector("[data-grid-download]")).not.toBeNull();
  });
});

describe("ImportGrid in another importer's screen (Q-66, I68: one grid in every import screen)", () => {
  it("POSITIVE: the importer's own names for its fields and its sentences for its reasons; the read-only hint", () => {
    grid({ editable: false, fieldLabel: field => ({ unitNumber: "Employee number", modelCode: "Job title" } as Record<string, string>)[field], reason: error => `ledger says ${error.code}` });
    expect(screen.getByRole("columnheader", { name: /Employee number/ })).toBeTruthy();
    expect(cell(4, "unitNumber").textContent).toContain("ledger says IMPORT_INVALID_NUMBER");
    expect(screen.getByText(/correct the file itself and upload it again/)).toBeTruthy();
    expect(screen.queryByText(/Double-click a cell to correct it/)).toBeNull();
  });

  it("NEGATIVE: with editable={false} a double-click or Enter opens no editor and offers no correction; the column can still be chosen and read again", () => {
    grid({ editable: false });
    fireEvent.doubleClick(cell(2, "unitNumber"));
    fireEvent.keyDown(cell(2, "unitNumber"), { key: "Enter" });
    expect(screen.queryByLabelText("Villa number · row 2")).toBeNull();
    expect(state.correct).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Column for «Model» in your file"), { target: { value: "Remarks" } });
    fireEvent.click(screen.getByRole("button", { name: "Read again with these columns" }));
    expect(state.reanalyze).toHaveBeenCalledTimes(1);
  });
});
