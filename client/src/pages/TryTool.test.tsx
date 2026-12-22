// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const locked = { preview: false, export: false, download: false, share: false, raw: false, bulk_api: false, storage_link: false };
const state = vi.hoisted(() => ({ slug: "zero-data-entry", access: { state: "identity_required", trialEndsAt: null as string | null, allowed: {} as Record<string, boolean> }, register: vi.fn(), refetch: vi.fn() }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({ slug: state.slug }) }));
// the checkout card has its own test (CheckoutPanel.test.tsx); here it only has to appear while a trial is open
vi.mock("@/components/store/CheckoutPanel", () => ({ CheckoutPanel: ({ sku }: { sku: string }) => <section data-checkout={sku} /> }));
vi.mock("@/lib/trpc", () => ({ trpc: { productTrials: {
  access: { useQuery: () => ({ data: state.access, refetch: state.refetch, isLoading: false, isError: false, error: null, status: "success" }) },
  registerIdentity: { useMutation: () => ({ mutate: (input: unknown) => state.register(input), isPending: false, error: null }) },
} } }));

import TryTool from "./TryTool";

afterEach(() => { cleanup(); state.slug = "zero-data-entry"; state.register.mockClear(); });

describe("the trial screen of a tool (D126)", () => {
  it("asks for one mobile number before anything opens, and starts the trial with it, with no review step", async () => {
    state.access = { state: "identity_required", trialEndsAt: null, allowed: locked };
    const user = userEvent.setup();
    render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("رقم جوال واحد لكل شخص");
    await user.type(screen.getByLabelText("رقم الجوال"), "0550000000");
    expect(screen.queryByText(/مراجع/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "ابدأ التجربة" }));
    expect(state.register).toHaveBeenCalledWith({ phone: "0550000000" });
  });

  it("shows the server's end time while a trial runs, with export and sharing locked", () => {
    state.access = { state: "trial_active", trialEndsAt: new Date(Date.now() + 25 * 60 * 1000).toISOString(), allowed: { ...locked, preview: true } };
    const { container } = render(<TryTool />);
    expect(container.querySelector("[data-countdown]")?.textContent).toMatch(/2[45]:\d\d/);
    expect(screen.getByText("التصدير: مقفل")).toBeTruthy();
    expect(screen.getByText("المعاينة: مفتوح")).toBeTruthy();
    expect(screen.getByRole("link", { name: "افتح الأداة وارفع ملفك" }).getAttribute("href")).toBe("/zero-data-entry/try");
  });

  it("says plainly when the trial is over and that nothing was charged", () => {
    state.access = { state: "trial_expired", trialEndsAt: new Date(Date.now() - 1000).toISOString(), allowed: locked };
    render(<TryTool />);
    expect(screen.getByRole("status").textContent).toContain("لم يُخصم شيء");
    expect(screen.queryByRole("link", { name: "افتح الأداة وارفع ملفك" })).toBeNull();
  });

  it("an unknown tool says so", () => {
    state.slug = "nothing";
    render(<TryTool />);
    expect(screen.getByRole("alert").textContent).toBe("هذه الأداة غير موجودة.");
  });
});
