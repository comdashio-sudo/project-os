// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const locked = { preview: false, export: false, download: false, share: false, raw: false, bulk_api: false, storage_link: false };
const state = vi.hoisted(() => ({ slug: "zero-data-entry", access: { state: "identity_required", trialEndsAt: null as string | null, allowed: {} as Record<string, boolean>, reviewRequired: true as boolean | undefined }, register: vi.fn(), refetch: vi.fn() }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({ slug: state.slug }), useLocation: () => ["/try", () => undefined] }));
// the checkout card has its own test (CheckoutPanel.test.tsx); here it only has to appear while a trial is open
vi.mock("@/components/store/CheckoutPanel", () => ({ CheckoutPanel: ({ sku }: { sku: string }) => <section data-checkout={sku} /> }));
vi.mock("@/components/store/StoreInvoices", () => ({ StoreInvoices: ({ intentId }: { intentId?: string }) => <section data-store-invoices={intentId ?? "all"} /> }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { rate: { useMutation: () => ({ mutate: () => undefined, isPending: false, isError: false }) } }, productTrials: {
  access: { useQuery: () => ({ data: state.access, refetch: state.refetch, isLoading: false, isError: false, error: null, status: "success" }) },
  registerIdentity: { useMutation: () => ({ mutate: (input: unknown) => state.register(input), isPending: false, error: null }) },
} } }));

import TryTool from "./TryTool";

afterEach(() => { cleanup(); state.slug = "zero-data-entry"; state.register.mockClear(); });

describe("the trial screen of a tool (D126)", () => {
  it("asks for one mobile number before anything opens, and sends it for review", async () => {
    state.access = { state: "identity_required", trialEndsAt: null, allowed: locked, reviewRequired: true };
    const user = userEvent.setup();
    render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("رقم جوال واحد لكل شخص");
    await user.type(screen.getByLabelText("رقم الجوال"), "0550000000");
    await user.click(screen.getByRole("button", { name: "أرسل للمراجعة" }));
    expect(state.register).toHaveBeenCalledWith({ phone: "0550000000" });
  });

  it("for a tool whose trial is open (owner's decision 2026-12-22), the number starts it with no review", async () => {
    state.access = { state: "identity_required", trialEndsAt: null, allowed: locked, reviewRequired: false };
    const user = userEvent.setup();
    render(<TryTool />);
    expect(screen.queryByRole("button", { name: "أرسل للمراجعة" })).toBeNull();
    expect(screen.getByText(/وتبدأ مباشرة بلا انتظار/)).toBeTruthy();
    await user.type(screen.getByLabelText("رقم الجوال"), "0550000000");
    await user.click(screen.getByRole("button", { name: "ابدأ التجربة" }));
    expect(state.register).toHaveBeenCalledWith({ phone: "0550000000" });
  });

  it("shows the server's end time while a trial runs, with export and sharing locked", () => {
    state.access = { state: "trial_active", trialEndsAt: new Date(Date.now() + 25 * 60 * 1000).toISOString(), allowed: { ...locked, preview: true }, reviewRequired: false };
    const { container } = render(<TryTool />);
    expect(container.querySelector("[data-countdown]")?.textContent).toMatch(/2[45]:\d\d/);
    expect(screen.getByText("التصدير: مقفل")).toBeTruthy();
    expect(screen.getByText("المعاينة: مفتوح")).toBeTruthy();
    expect(screen.getByRole("link", { name: "افتح الأداة وارفع ملفك" }).getAttribute("href")).toBe("/zero-data-entry/xml"); // the tool's screen is now the e-invoice month checker (coordinator, 2026-12-25)
  });

  it("says plainly when the trial is over and that nothing was charged", () => {
    state.access = { state: "trial_expired", trialEndsAt: new Date(Date.now() - 1000).toISOString(), allowed: locked, reviewRequired: false };
    render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("لم يُخصم شيء");
    expect(screen.queryByRole("link", { name: "افتح الأداة وارفع ملفك" })).toBeNull();
  });

  it("tells a used-up collections trial apart from an ended week, and offers no price or payment in either (coordinator, 2026-12-25)", () => {
    state.slug = "collections";
    state.access = { state: "trial_limit_reached", trialEndsAt: new Date(Date.now() + 86_400_000).toISOString(), allowed: locked, reviewRequired: false };
    const used = render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("استعملت كل قراءات التجربة");
    expect(screen.getByRole("status").textContent).not.toContain("انتهى أسبوع");
    expect(used.container.querySelector("[data-checkout]")).toBeNull();
    used.unmount();
    state.access = { state: "trial_expired", trialEndsAt: new Date(Date.now() - 1000).toISOString(), allowed: locked, reviewRequired: false };
    const ended = render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("انتهى أسبوع التجربة");
    expect(ended.container.querySelector("[data-checkout]")).toBeNull();
  });

  // owner, 2026-12-24: free access opened by his code is «paid» for the tools, and this page says it is free and when it ends
  it("says free access by a code is free and ends by itself, and offers the code page to whoever has not paid", () => {
    const allOpen = Object.fromEntries(Object.keys(locked).map(op => [op, true]));
    state.access = { state: "paid", trialEndsAt: null, allowed: allOpen, reviewRequired: false, freeUntil: "2027-01-24T12:00:00.000Z", freeEnded: false } as never;
    const free = render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("ينتهي وحده ولا يُخصم منك شيء");
    expect(free.container.querySelector("[data-free-until]")?.textContent).toContain("2027");
    expect(free.container.querySelector('[data-cta="have-code"]')).toBeNull();
    // the trial's own rules («locked until payment») would contradict it
    expect(free.container.querySelector("[data-trial-rules]")).toBeNull();
    free.unmount();
    state.access = { state: "identity_required", trialEndsAt: null, allowed: locked, reviewRequired: false, freeUntil: null, freeEnded: true } as never;
    const ended = render(<TryTool />);
    expect(ended.container.querySelector("[data-free-ended]")?.textContent).toContain("لم يُخصم منك شيء");
    expect(ended.container.querySelector('[data-cta="have-code"]')?.getAttribute("href")).toBe("/redeem");
  });

  // marketing's check on the live site 2026-12-23: Zero Data Entry's page said «30 minutes» for a moment before the server's answer changed it to a week
  it("says the right trial length before the server answers: a week for Zero Data Entry and the collections agent, 30 minutes for Invest", () => {
    state.access = undefined as never;
    const zde = render(<TryTool />);
    expect(zde.container.querySelector("[data-trial-rules]")?.getAttribute("data-trial-rules")).toBe("week");
    zde.unmount();
    state.slug = "collections";
    const agent = render(<TryTool />);
    expect(agent.container.querySelector("[data-trial-rules]")?.getAttribute("data-trial-rules")).toBe("week");
    agent.unmount();
    state.slug = "invest";
    const invest = render(<TryTool />);
    expect(invest.container.querySelector("[data-trial-rules]")?.getAttribute("data-trial-rules")).toBe("thirty-minutes");
  });

  it("an unknown tool says so", () => {
    state.slug = "nothing";
    render(<TryTool />);
    expect(screen.getByRole("alert").textContent).toBe("هذه الأداة غير موجودة.");
  });

  it("shows a paid month's end, and after it «the period ended, renew» with the renewal checkout (owner, 2026-12-23: «لا يُجدَّد تلقائياً»)", () => {
    const all = { ...locked, preview: true, export: true };
    state.access = { state: "paid", trialEndsAt: null, allowed: all, reviewRequired: false, paidUntil: "2027-01-23T10:00:00.000Z", subscriptionEnded: false } as never;
    const paid = render(<TryTool />);
    expect(paid.container.querySelector("[data-paid-until]")?.textContent).toContain("اشتراكك ساري حتى");
    expect(paid.container.querySelector("[data-store-invoices]")).not.toBeNull(); // the buyer's invoices beside the paid tool
    expect(paid.container.querySelector("[data-subscription-ended]")).toBeNull();
    paid.unmount();
    state.access = { state: "trial_expired", trialEndsAt: "2026-12-10T10:00:00.000Z", allowed: locked, reviewRequired: false, paidUntil: "2027-01-23T10:00:00.000Z", subscriptionEnded: true } as never;
    const ended = render(<TryTool />);
    expect(ended.container.querySelector("[data-subscription-ended]")?.textContent).toContain("انتهت المدة، جدّد");
    expect(ended.container.querySelector("[data-subscription-ended]")?.textContent).toContain("ما حفظته سابقاً يبقى لك");
    expect(ended.container.querySelector("[data-checkout]")).not.toBeNull();
  });
});
