/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ZeroDataEntryTry from "./ZeroDataEntryTry";

// D126-ZERO: the trial screen with the server mocked. Before a file: the trial has not started and export is locked. After the D113 file (12 + 8 = 20,
// the file says 22): the tables, the mismatch line, the timer, export still locked. When the server's end time passes: the screen locks and says nothing
// was charged. Paid: export opens. Every name and figure is made up.
const h = vi.hoisted(() => ({ access: null as unknown, previewData: undefined as unknown, previewMutate: vi.fn(), exportMutate: vi.fn(), language: "en" as "ar" | "en" | "ur", invalidate: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ zeroDataEntry: { access: { invalidate: h.invalidate } } }),
  zeroDataEntry: {
    access: { useQuery: () => ({ data: h.access, error: null }) },
    preview: { useMutation: () => ({ mutate: h.previewMutate, data: h.previewData, isPending: false }) },
    export: { useMutation: () => ({ mutate: h.exportMutate, isPending: false }) },
  },
} }));
afterEach(() => { cleanup(); vi.useRealTimers(); h.previewMutate.mockReset(); h.exportMutate.mockReset(); h.previewData = undefined; h.access = null; h.language = "en"; });

const NOW = Date.UTC(2026, 11, 22, 7, 0, 0);
const view = {
  format: "pdf", title: "Daily report", header: {}, found: ["manpower", "equipment", "work"], missing: [], photoCount: 0,
  manpower: [{ company: "Example Contracting", direct: 12, indirect: 8, total: 20 }], equipment: [{ name: "Excavator", capacity: null, quantity: 2 }],
  work: [{ area: null, activity: "Concrete", unit: "m3", planned: 40, actual: 36, variance: -4, cumulative: null, remarks: null }],
  inspections: [], materials: [], constraints: [], tomorrow: [], hse: [],
  checks: { manpower: { computed: { direct: 12, indirect: 8, total: 20 }, stated: { direct: 12, indirect: 8, total: 22 } }, equipment: { computed: 2, stated: null } },
  errors: [], warnings: [{ code: "TOTAL_MISMATCH", section: "manpower", detail: "total: 20 ≠ 22" }],
};
const running = { state: "trial_running", trialEndsAt: new Date(NOW + 30 * 60_000).toISOString(), exportAllowed: false };

describe("Zero Data Entry trial screen", () => {
  it("before a file: the trial waits for the first result and export is locked", () => {
    h.access = { state: "none", trialEndsAt: null, exportAllowed: false };
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toMatch(/starts at your file's first successful result/);
    expect((screen.getByRole("button", { name: "Export Excel" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/not saved in DASHIO/)).toBeTruthy();
  });

  it("after the file: its rows, the file's wrong total, the time left; export still locked", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = { access: running, preview: view };
    render(<ZeroDataEntryTry />);
    expect(screen.getAllByText("Example Contracting")).toHaveLength(2); // the wide-screen table and the phone card
    expect(screen.getByText("The file says 22, and its rows add up to 20.")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Trial running: 30:00 left");
    act(() => { vi.advanceTimersByTime(61_000); });
    expect(screen.getByRole("status").textContent).toBe("Trial running: 28:59 left");
    expect((screen.getByRole("button", { name: "Export Excel" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("when the server's end time passes the screen locks, hides the results and says nothing was charged", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = { access: running, preview: view };
    render(<ZeroDataEntryTry />);
    act(() => { vi.advanceTimersByTime(30 * 60_000 + 1000); });
    expect(screen.getByRole("status").textContent).toMatch(/Your trial has ended\. Nothing was charged\./);
    expect(screen.queryAllByText("Example Contracting")).toHaveLength(0);
    expect(h.invalidate).toHaveBeenCalled();
  });

  it("paid: export opens and sends the same file again", async () => {
    h.access = { state: "paid", trialEndsAt: null, exportAllowed: true };
    render(<ZeroDataEntryTry />);
    const input = screen.getByLabelText("Choose the report file") as HTMLInputElement;
    await act(async () => { fireEvent.change(input, { target: { files: [new File(["x"], "report.docx")] } }); await new Promise(r => setTimeout(r, 20)); });
    expect(h.previewMutate).toHaveBeenCalledWith({ fileName: "report.docx", fileBase64: "eA==" }, expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
    expect(h.exportMutate).toHaveBeenCalledWith({ fileName: "report.docx", fileBase64: "eA==" }, expect.anything());
  });

  it("while the trial is not available: says so, and the file button and export are off", () => {
    h.access = { state: "unavailable", trialEndsAt: null, exportAllowed: false };
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("The trial isn't available right now.");
    expect((screen.getByLabelText("Choose the report file") as HTMLInputElement).disabled).toBe(true);
  });

  it("in Arabic", () => {
    h.language = "ar"; h.access = { state: "trial_ended", trialEndsAt: null, exportAllowed: false };
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("انتهت تجربتك. لم يُخصم أي مبلغ. التصدير يُفتح بعد تأكيد الدفع.");
  });
});
