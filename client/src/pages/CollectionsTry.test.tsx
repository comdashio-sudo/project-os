/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CollectionsTry from "./CollectionsTry";
import { ART_132, FORECAST_ASSUMPTIONS, collectionsPlan, messageLinks, type CollectionItem } from "../../../server/domain/collections";

// D127-COLLECT: the Collections Agent screen with the server mocked and the plan built by the real engine. Nothing is sent from the screen: the links
// to the person's own email and WhatsApp appear only after they confirm the day's batch. Every name and figure is made up.
const h = vi.hoisted(() => ({ access: null as unknown, previewData: undefined as unknown, previewMutate: vi.fn(), exportMutate: vi.fn(), language: "en" as "ar" | "en" | "ur", invalidate: vi.fn(), pending: false }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { rate: { useMutation: () => ({ mutate: () => undefined, isPending: false, isError: false }) } },
  useUtils: () => ({ collections: { access: { invalidate: h.invalidate } } }),
  collections: {
    access: { useQuery: () => ({ data: h.access, error: null }) },
    preview: { useMutation: () => ({ mutate: h.previewMutate, data: h.previewData, isPending: h.pending }) },
    export: { useMutation: () => ({ mutate: h.exportMutate, isPending: false }) },
  },
} }));
// the subscribe panel has its own tests (CheckoutPanel); here it only has to be there, for this product
vi.mock("@/components/store/CheckoutPanel", () => ({ CheckoutPanel: ({ sku }: { sku: string }) => <section data-checkout={sku} /> }));
afterEach(() => { cleanup(); vi.useRealTimers(); h.previewMutate.mockReset(); h.exportMutate.mockReset(); h.previewData = undefined; h.access = null; h.language = "en"; window.localStorage.clear(); });

const NOW = Date.UTC(2026, 11, 21, 7, 0, 0);
const running = { state: "trial_running", trialEndsAt: new Date(NOW + 30 * 60_000).toISOString(), exportAllowed: false };
const items: CollectionItem[] = [
  { id: "a", kind: "invoice", number: "INV-1", debtor: "Example Trading", email: "ap@client.example.test", phone: "966500000001", issueDate: null, dueDate: "2026-11-01", amount: 12000, paid: 2000, currency: "SAR", government: false, submittedDate: null, row: 2 },
  { id: "b", kind: "claim", number: "C-4", debtor: "Example Ministry", email: null, phone: null, issueDate: null, dueDate: "2026-12-01", amount: 50000, paid: 0, currency: "SAR", government: true, submittedDate: "2026-11-01", row: 3 },
];
function previewData(access: { state: string; trialEndsAt: string | null; exportAllowed: boolean } = running) {
  const plan = collectionsPlan(items, [], { today: "2026-12-21", sender: "Example Co" });
  return { access, import: { imported: 2, skipped: [{ source: "ar.xlsx", row: 4, reason: "ALREADY_PAID", number: "INV-9" }], files: [{ name: "ar.xlsx", kind: "sheet", imported: 2, skipped: 1, columns: { amount: "Amount", debtor: "Customer" } }] },
    plan: { ...plan, drafts: plan.drafts.map(d => ({ ...d, links: messageLinks(d) })), art132: ART_132, assumptions: FORECAST_ASSUMPTIONS } };
}

describe("Collections Agent screen", () => {
  it("before anything: the trial waits for the first import, the start button waits for a source, export is locked, and it says nothing is sent", () => {
    h.access = { state: "none", trialEndsAt: null, exportAllowed: false };
    render(<CollectionsTry />);
    expect(screen.getByRole("status").textContent).toBe("The one-week trial (up to 25 imports) starts at your first successful import.");
    expect((screen.getByRole("button", { name: "Start the agent" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Export Excel" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/nothing is sent from it/)).toBeTruthy();
  });

  it("pasting a sheet enables the start button and sends the pasted text with the person's records", () => {
    h.access = { state: "none", trialEndsAt: null, exportAllowed: false };
    render(<CollectionsTry />);
    fireEvent.click(screen.getByRole("radio", { name: "Paste from Google Sheets" }));
    fireEvent.change(screen.getByLabelText("Paste from Google Sheets"), { target: { value: "Customer\tAmount\tDue Date\nExample\t100\t2026-12-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Start the agent" }));
    expect(h.previewMutate).toHaveBeenCalledTimes(1);
    expect(h.previewMutate.mock.calls[0][0]).toMatchObject({ sheet: null, pasted: "Customer\tAmount\tDue Date\nExample\t100\t2026-12-01", documents: [], events: [] });
  });

  it("after the import: how many came in and why one did not, the totals, and today's batch with no send link until the person confirms", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = previewData();
    render(<CollectionsTry />);
    expect(document.querySelector("[data-imported]")!.textContent).toBe("Imported 2 items; 1 left out, with the reason below. The plan is below.");
    expect(screen.getByText("Row 4 (INV-9): Fully paid")).toBeTruthy();
    expect(document.querySelector("[data-totals]")!.textContent).toContain("60,000 SAR");
    expect(screen.getByRole("status").textContent).toBe("Trial running: 30:00 left");
    const reminder = document.querySelector("[data-reminder='example trading']")!;
    expect(reminder.textContent).toContain("Firm");
    expect(document.querySelector("[data-open]")).toBeNull();
    fireEvent.click(screen.getByLabelText(/I've looked over the message/));
    const email = document.querySelector("[data-open=email]") as HTMLAnchorElement;
    expect(email.getAttribute("href")).toMatch(/^mailto:ap%40client\.example\.test\?subject=Reminder%3A/);
    expect((document.querySelector("[data-open=whatsapp]") as HTMLAnchorElement).getAttribute("href")).toMatch(/^https:\/\/wa\.me\/966500000001\?text=/);
    // the debtor with no contact is in the board but cannot be in the batch
    expect(screen.getAllByText("No email or WhatsApp for this customer. Add them in the file.")).toHaveLength(1);
    act(() => { email.click(); });
    expect(JSON.parse(window.localStorage.getItem("dashio.collections.v1.events")!)).toEqual([{ type: "reminded", debtor: "Example Trading", stage: "firm", channel: "email", date: "2026-12-21" }]);
    // the plan is asked for again with that record, and the screen says what was opened today
    expect(h.previewMutate).toHaveBeenCalledTimes(0); // no source in this mocked screen: nothing to plan again
    expect(document.querySelector("[data-opened-today]")!.textContent).toContain("Example Trading");
  });

  it("records a promise to pay with its date on this device", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = previewData();
    render(<CollectionsTry />);
    const row = document.querySelector("[data-item=a]")!;
    fireEvent.click(Array.from(row.querySelectorAll("button")).find(b => b.textContent === "Promise to pay")!);
    fireEvent.change(row.querySelector("input[type=date]")!, { target: { value: "2026-12-28" } });
    fireEvent.click(Array.from(row.querySelectorAll("button")).find(b => b.textContent === "Save")!);
    const saved = JSON.parse(window.localStorage.getItem("dashio.collections.v1.events")!);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ type: "promise", itemId: "a", date: "2026-12-28" });
  });

  it("shows a government claim's art. 132 deadlines with the official sources", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = previewData();
    render(<CollectionsTry />);
    const gov = document.querySelector("[data-government]")!;
    expect(gov.textContent).toContain("article 132");
    expect(Array.from(gov.querySelectorAll("a")).map(a => a.getAttribute("href"))).toEqual(ART_132.sources.map(s => s.url));
  });

  it("a week's trial counts days and hours, not minutes (owner's «موافق» 2026-12-23)", () => {
    vi.useFakeTimers({ now: NOW });
    const week = { ...running, trialEndsAt: new Date(NOW + 7 * 86_400_000 - 3_600_000).toISOString() };
    h.access = week; h.previewData = previewData(week);
    render(<CollectionsTry />);
    expect(screen.getByRole("status").textContent).toBe("Trial running: 6 days 23 hours left");
  });

  it("when the server's end time passes the end is not a dead end: what was read stays, sending and new runs lock, and the price and the way to subscribe show", () => {
    vi.useFakeTimers({ now: NOW });
    h.access = running; h.previewData = previewData();
    render(<CollectionsTry />);
    act(() => { vi.advanceTimersByTime(30 * 60_000 + 1000); });
    expect(screen.getByRole("status").textContent).toBe("Your trial has ended. Nothing was charged. Export opens once payment is confirmed.");
    expect(document.querySelector("[data-board]")).not.toBeNull(); // the plan stays readable
    expect(document.querySelector("[data-trial-end] [data-checkout]")?.getAttribute("data-checkout")).toBe("COLLECTIONS");
    expect((screen.getByRole("button", { name: "Recalculate" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Export Excel" }) as HTMLButtonElement).disabled).toBe(true);
    // NEGATIVE: no reminder can be opened for sending once the trial ended, even with the day's batch confirmed
    const confirm = document.querySelector("[data-batch] [role=checkbox], [data-batch] input[type=checkbox]") as HTMLElement | null;
    expect(confirm).not.toBeNull();
    fireEvent.click(confirm as HTMLElement);
    expect(document.querySelector('a[href^="mailto:"], a[href*="wa.me"]')).toBeNull();
  });

  it("paid: export opens", () => {
    const paid = { state: "paid", trialEndsAt: null, exportAllowed: true };
    h.access = paid; h.previewData = previewData(paid);
    render(<CollectionsTry />);
    const button = screen.getByRole("button", { name: "Export Excel" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(h.exportMutate).toHaveBeenCalledTimes(1);
  });

  it("in Arabic: the screen and the reminders are Arabic", () => {
    vi.useFakeTimers({ now: NOW });
    h.language = "ar"; h.access = running; h.previewData = previewData();
    render(<CollectionsTry />);
    expect(screen.getByText("وكيل التحصيل: جرّبه بفواتيرك")).toBeTruthy();
    expect(document.querySelector("[data-reminder='example trading']")!.textContent).toContain("تذكير: مبالغ متأخرة");
  });
});
