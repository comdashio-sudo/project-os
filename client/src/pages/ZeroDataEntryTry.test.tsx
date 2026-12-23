/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ZeroDataEntryTry from "./ZeroDataEntryTry";

// D126-ZERO: the trial screen with the server mocked. Before a file: the trial has not started and export is locked. After the D113 file (12 + 8 = 20,
// the file says 22): the tables, the mismatch line, the timer, export still locked. When the server's end time passes: the screen locks and says nothing
// was charged. Paid: export opens. Every name and figure is made up.
const h = vi.hoisted(() => ({ access: null as unknown, previewData: undefined as unknown, previewMutate: vi.fn(), exportMutate: vi.fn(), language: "en" as "ar" | "en" | "ur", invalidate: vi.fn(), pending: false }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { rate: { useMutation: () => ({ mutate: () => undefined, isPending: false, isError: false }) } },
  useUtils: () => ({ zeroDataEntry: { access: { invalidate: h.invalidate } } }),
  zeroDataEntry: {
    access: { useQuery: () => ({ data: h.access, error: null }) },
    preview: { useMutation: () => ({ mutate: h.previewMutate, data: h.previewData, isPending: h.pending, reset: vi.fn() }) },
    export: { useMutation: () => ({ mutate: h.exportMutate, isPending: false }) },
  },
} }));
afterEach(() => { cleanup(); vi.useRealTimers(); h.previewMutate.mockReset(); h.exportMutate.mockReset(); h.previewData = undefined; h.access = null; h.language = "en"; h.pending = false; });

const NOW = Date.UTC(2026, 11, 22, 7, 0, 0);
const view = {
  format: "pdf", title: "Daily report", header: {}, found: ["manpower", "equipment", "work"], missing: [], photoCount: 0,
  manpower: [{ company: "Example Contracting", direct: 12, indirect: 8, total: 20 }], equipment: [{ name: "Excavator", capacity: null, quantity: 2 }],
  work: [{ area: null, activity: "Concrete", unit: "m3", planned: 40, actual: 36, variance: -4, cumulative: null, remarks: null }],
  inspections: [], materials: [], constraints: [], tomorrow: [], hse: [],
  checks: { manpower: { computed: { direct: 12, indirect: 8, total: 20 }, stated: { direct: 12, indirect: 8, total: 22 } }, equipment: { computed: 2, stated: null } },
  errors: [], warnings: [{ code: "TOTAL_MISMATCH", section: "manpower", detail: "total: 20 ≠ 22" }, { code: "VARIANCE_MISMATCH", section: "work", row: 1, detail: "36 − 40 ≠ -5" }],
  review: [{ section: "work", row: 0, code: "VARIANCE_MISMATCH" }], namesNeedReview: false,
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
    h.access = running; h.previewData = { access: running, kind: "dailyReport", document: null, preview: view };
    render(<ZeroDataEntryTry />);
    expect(screen.getAllByText("Example Contracting")).toHaveLength(2); // the wide-screen table and the phone card
    expect(screen.getByText("The file says 22, and its rows add up to 20.")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Trial running: 30:00 left");
    act(() => { vi.advanceTimersByTime(61_000); });
    expect(screen.getByRole("status").textContent).toBe("Trial running: 28:59 left");
    expect((screen.getByRole("button", { name: "Export Excel" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("a daily report row a problem names is marked for review, in the table and on the phone card", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); // the fixture trial ends at NOW + 30 minutes: read the clock at NOW, not today's date
    h.access = running; h.previewData = { access: running, kind: "dailyReport", document: null, preview: view };
    render(<ZeroDataEntryTry />);
    expect(document.querySelector("[data-result=done]")!.textContent).toBe("Read: Site daily report, 3 sections found, 1 to check. The result is below.");
    const marked = document.querySelectorAll("[data-review=yes]");
    expect(marked).toHaveLength(2); // the work row as a table row and as a card
    expect(marked[0].textContent).toMatch(/^Check.*Concrete/);
  });

  it("an invoice: its fields with a confidence each, the one to check marked with its reason, and the arithmetic", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); // the fixture trial ends at NOW + 30 minutes: read the clock at NOW, not today's date
    h.access = running;
    h.previewData = { access: running, kind: "invoice", preview: null, document: { kind: "invoice", needsReview: 1, lines: [],
      fields: [{ key: "invoiceNo", value: "INV-1", number: null, confidence: "high", review: [], required: true }, { key: "total", value: "11,600.00", number: 11600, confidence: "medium", review: ["CHECK_FAILED"], required: true }],
      checks: [{ code: "INVOICE_TOTAL", ok: false, detail: "10000 + 1500 = 11500 / 11600", fields: ["subtotal", "vat", "total"], computed: 11500, stated: 11600 }] } };
    render(<ZeroDataEntryTry />);
    expect(document.querySelector("[data-result=done]")!.textContent).toBe("Read: Tax invoice, 2 fields read, 1 to check. The result is below.");
    expect(screen.getByText("1 field needs a look; it is marked in the table.")).toBeTruthy();
    expect(screen.getAllByText("Doesn't match the arithmetic")).toHaveLength(2);
    // said in words, each figure left to right on its own (buyer check 2026-12-23), and the verdict leads the board
    const verdict = Array.from(document.querySelectorAll(".zl-verdict span")).find(el => el.textContent === "Differs: Before VAT + VAT = total. We count 11,500 and on the invoice it says 11,600, a difference of 100");
    expect(Array.from(verdict?.querySelectorAll("bdi[dir=ltr]") ?? []).map(el => el.textContent)).toEqual(["11,500", "11,600", "100"]);
    expect(document.querySelector('.zl-lead[data-lead="bad"]')?.textContent).toBe("We found one error in the arithmetic on the invoice. Check before you pay or record it.");
    expect(document.querySelectorAll("[data-review=yes]")).toHaveLength(2);
  });

  it("when the server's end time passes the screen locks, hides the results and says nothing was charged", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = { access: running, kind: "dailyReport", document: null, preview: view };
    render(<ZeroDataEntryTry />);
    act(() => { vi.advanceTimersByTime(30 * 60_000 + 1000); });
    expect(screen.getByRole("status").textContent).toMatch(/Your trial has ended\. Nothing was charged\./);
    expect(screen.queryAllByText("Example Contracting")).toHaveLength(0);
    expect(h.invalidate).toHaveBeenCalled();
  });

  it("paid: export opens and sends the same file again", async () => {
    h.access = { state: "paid", trialEndsAt: null, exportAllowed: true };
    render(<ZeroDataEntryTry />);
    const input = screen.getByLabelText("Choose the file") as HTMLInputElement;
    expect(screen.getByText("No file chosen yet.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Read the file and show the result" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { fireEvent.change(input, { target: { files: [new File(["x"], "report.docx")] } }); await new Promise(r => setTimeout(r, 20)); });
    // the file is received and named, nothing is read until the person presses the one next step
    expect(document.querySelector("[data-file]")?.textContent).toBe("File received: report.docx (1 KB)");
    expect(document.querySelector("[data-file] bdi")?.textContent).toBe("report.docx");
    expect(h.previewMutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Read the file and show the result" }));
    expect(h.previewMutate).toHaveBeenCalledWith({ fileName: "report.docx", fileBase64: "eA==" }, expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
    expect(h.exportMutate).toHaveBeenCalledWith({ fileName: "report.docx", fileBase64: "eA==", language: "en" }, expect.anything());
  });

  it("while the trial is not available: says so, and the file button and export are off", () => {
    h.access = { state: "unavailable", trialEndsAt: null, exportAllowed: false };
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("The trial isn't available right now.");
    expect((screen.getByLabelText("Choose the file") as HTMLInputElement).disabled).toBe(true);
  });

  it("while reading, the button says so and is busy; a file that is not read says why in one line", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); // the fixture trial ends at NOW + 30 minutes: read the clock at NOW, not today's date
    h.access = running; h.pending = true;
    const { unmount } = render(<ZeroDataEntryTry />);
    expect(screen.getByRole("button", { name: /Reading the file/ }).getAttribute("aria-busy")).toBe("true");
    unmount(); h.pending = false;
    h.previewData = { access: { state: "none", trialEndsAt: null, exportAllowed: false }, kind: "unknown", document: null, preview: { ...view, manpower: [], equipment: [], work: [], warnings: [], review: [], errors: [{ code: "PDF_SCANNED" }] } };
    render(<ZeroDataEntryTry />);
    expect(document.querySelector("[data-result=failed]")!.textContent).toBe("The file wasn't read: A PDF with no readable text (a scanned page). Upload the Word file or a PDF saved from the program.");
  });

  it("a person the shared trial cannot serve yet: its reason in their language, the way to the mobile number step, and nothing to upload", () => {
    h.access = { state: "blocked", reason: "PROJECT_OS_TRIAL_IDENTITY_REQUIRED", messages: { ar: "أضف رقم جوالك أولاً لتبدأ التجربة.", en: "Add your mobile number first to start the trial.", ur: "x" }, trialEndsAt: null, exportAllowed: false };
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("Add your mobile number first to start the trial.");
    expect(screen.getByRole("link", { name: "Complete the mobile number step" }).getAttribute("href")).toBe("/try/zero-data-entry");
    expect((screen.getByLabelText("Choose the file") as HTMLInputElement).disabled).toBe(true);
  });

  it("in Arabic", () => {
    h.language = "ar"; h.access = { state: "trial_ended", trialEndsAt: null, exportAllowed: false };
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("انتهت تجربتك. لم يُخصم أي مبلغ. التصدير يُفتح بعد تأكيد الدفع.");
  });
});

describe("Zero Data Entry approved price", () => {
  it("shows the approved monthly price until the product is paid, in English and Arabic", () => {
    h.access = { state: "trial_running", trialEndsAt: new Date(Date.now() + 600_000).toISOString(), exportAllowed: false };
    const first = render(<ZeroDataEntryTry />);
    expect(first.container.querySelector("[data-price]")!.textContent).toContain("SAR 99 per company per month before 15% VAT");
    cleanup(); h.language = "ar";
    const arabic = render(<ZeroDataEntryTry />);
    expect(arabic.container.querySelector("[data-price]")!.textContent).toContain("99 ريالًا للشركة شهريًا");
    cleanup(); h.access = { state: "paid", trialEndsAt: null, exportAllowed: true };
    expect(render(<ZeroDataEntryTry />).container.querySelector("[data-price]")).toBeNull();
  });
});

describe("Zero Data Entry payment claim lines", () => {
  it("shows the claim's item lines with the one to check marked, and offers the TASLEEM Money file once paid", () => {
    h.access = { state: "paid", trialEndsAt: null, exportAllowed: true };
    h.previewData = { access: h.access, kind: "paymentClaim", preview: null, document: { kind: "paymentClaim", needsReview: 1,
      fields: [{ key: "claimNo", value: "08", number: 8, confidence: "high", review: [], required: true }],
      checks: [{ code: "ARITHMETIC_VARIANCE", ok: false, detail: "410000 / 400000", fields: ["thisPeriod"] }],
      lines: [{ lineNo: 1, code: "A100", description: "Concrete", unit: "m3", location: "Villa 14", boqQty: 1200, previousQty: 600, qty: 250, toDateQty: 850, rate: 1000, amount: 260000, review: ["LINE_AMOUNT"] }] } };
    const { container } = render(<ZeroDataEntryTry />);
    expect(container.textContent).toContain("Item lines");
    expect(container.textContent).toContain("Quantity × rate is not the amount");
    expect(container.textContent).toContain("Differs: Cover gross = sum of the lines. 410000 / 400000"); // the test's check carries no computed/stated, so the bare figures stay
    fireEvent.click(screen.getByRole("button", { name: "Excel for TASLEEM Money" }));
    expect(h.exportMutate).not.toHaveBeenCalled(); // no file chosen in this view: the button is there but waits for the file
  });
});

// Daily improvement 2026-12-23: the trial line says the files left beside the time, counts days and hours the way Arabic counts them (no «0 يوم»),
// (a trial that used its 25 files is already refused by the trial layer with its own message).
describe("Zero Data Entry trial line", () => {
  const at = (ms: number, extra: Record<string, unknown> = {}) => ({ state: "trial_running", trialEndsAt: new Date(NOW + ms).toISOString(), exportAllowed: false, ...extra });
  it("shows days, hours and files left in English", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    h.access = at((6 * 24 + 23) * 3_600_000 + 30_000, { resultsLeft: 24 });
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("Trial running: 6 days, 23 hours and 24 files left");
  });
  it("counts in Arabic forms and leaves out a zero part", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    h.language = "ar"; h.access = at(5 * 3_600_000 + 30_000, { resultsLeft: 1 });
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("التجربة جارية: بقي 5 ساعات، وملف واحد");
    cleanup();
    h.access = at(2 * 86_400_000 + 30_000, { resultsLeft: 12 });
    render(<ZeroDataEntryTry />);
    expect(screen.getByRole("status").textContent).toBe("التجربة جارية: بقي يومان، و12 ملفاً");
  });
});

// the live check of 2026-12-23: «matches» only when every figure a check needs was read; otherwise «I couldn't check», the fields to enter, and the
// checks again with what the buyer typed. Each value opens to the printed line it was read from. Made-up figures.
describe("Zero Data Entry: no «matches» on a partial read", () => {
  const field = (key: string, value: string | null, number: number | null, extra: Record<string, unknown> = {}) => ({ key, value, number, confidence: value === null ? "low" : "high", review: value === null ? ["UNREADABLE"] : [], required: true, ...extra });
  const partial = {
    kind: "invoice",
    fields: [field("invoiceNo", "T-9", null, { source: { row: 1, text: "Invoice No: T-9" } }), field("vatNumber", "300000000000003", null), field("subtotal", "10,000", 10000), field("vat", "1,500", 1500), field("total", null, null, { labelFound: true })],
    checks: [{ code: "VAT_15", ok: true, detail: "15% × 10000 = 1500 / 1500", fields: ["subtotal", "vat"], computed: 1500, stated: 1500 }, { code: "VAT_NUMBER", ok: true, detail: "300000000000003", fields: ["vatNumber"] }],
    unchecked: [{ code: "INVOICE_TOTAL", reason: "MISSING_FIELDS", missing: ["total"], fields: ["subtotal", "vat", "total"] }],
    lines: [], summaryLines: [], needsReview: 1,
  };
  it("says it could not check, names the total, and never says matches", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    h.access = running; h.previewData = { access: running, kind: "invoice", document: partial, preview: null };
    render(<ZeroDataEntryTry />);
    const lead = document.querySelector("[data-lead]")!;
    expect(lead.getAttribute("data-lead")).toBe("unverified");
    expect(lead.textContent).toContain("I couldn't check the arithmetic yet: I didn't read Total");
    expect(lead.textContent).not.toMatch(/All the arithmetic/);
    expect(document.querySelector("[data-unchecked=INVOICE_TOTAL]")!.textContent).toContain("Not done");
  });
  it("checks again with the figure the buyer enters: a wrong total becomes a finding", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    h.access = running; h.previewData = { access: running, kind: "invoice", document: partial, preview: null };
    render(<ZeroDataEntryTry />);
    fireEvent.change(document.querySelector("[data-fill] input")!, { target: { value: "11,600" } });
    fireEvent.submit(document.querySelector("[data-fill]")!);
    expect(document.querySelector("[data-lead]")!.getAttribute("data-lead")).toBe("bad");
    expect(document.querySelector("[data-check=INVOICE_TOTAL]")!.textContent).toContain("Differs");
    expect(screen.getByText("Checked with the figures you entered.")).toBeTruthy();
  });
  it("a value opens to its printed line; after the result there is a way to subscribe and back to the product, no empty rating box, no email promise", () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    h.access = running; h.previewData = { access: running, kind: "invoice", document: partial, preview: null };
    render(<ZeroDataEntryTry />);
    expect(document.querySelector("[data-source] .zl-src-line")!.textContent).toContain("Line 2: Invoice No: T-9");
    expect(document.querySelector("[data-cta=zde-subscribe]")!.getAttribute("href")).toBe("https://www.tiktok.com/@dashio.sa");
    expect(document.querySelector("[data-cta=zde-back]")!.getAttribute("href")).toBe("/products/zero-data-entry");
    expect(document.body.textContent).not.toMatch(/email/i);
    expect(document.querySelector("[data-rating]")).toBeNull();
  });
});
