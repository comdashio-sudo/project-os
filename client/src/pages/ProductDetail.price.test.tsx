// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductDetail from "./ProductDetail";

// Live check 2026-12-22: the store showed 99 SAR for Dashio Invest while the tool's own page said the price awaited approval.
const state = vi.hoisted(() => ({ code: "invest", items: [] as unknown[], isError: false }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false, settled: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/const", () => ({ startLogin: vi.fn() }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>, useLocation: () => ["/products/invest", vi.fn()], useParams: () => ({ code: state.code }) }));
const leadMutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/lib/trpc", () => ({ trpc: { productTrials: { access: { useQuery: () => ({ data: undefined }) } }, storeCommerce: { lead: { useMutation: () => leadMutation }, paymentMode: { useQuery: () => ({ data: { mode: "test", bank: null } }) }, storefront: { useQuery: () => ((state as { loading?: boolean }).loading ? { data: undefined, isLoading: true, isPending: true, isError: false } : state.isError ? { data: undefined, isLoading: false, isError: true } : { data: { vatPercent: 15, items: state.items }, isLoading: false, isError: false }) } } } }));

const item = (sku: string, tools: string[], amount: number | null, unit = "month") => ({ sku, name: { ar: `اسم ${sku}`, en: sku }, unit, amountHalalas: amount, tools, vatHalalas: amount === null ? null : Math.round(amount * 0.15), offer: null });
afterEach(() => { cleanup(); state.items = []; state.code = "invest"; state.isError = false; (state as { loading?: boolean }).loading = false; });

describe("a tool's page shows the store's approved prices", () => {
  it("lists every priced item that covers the tool, with its VAT, and nothing for other tools", () => {
    state.items = [item("INVEST", ["INVEST"], 9900), item("INVEST_STUDY", ["INVEST"], 4500, "study"), item("DOCS_EMPLOYEE", ["ZERO_DATA_ENTRY", "AUTOPILOT"], 9900), item("QUOTE_ONLY", ["INVEST"], null)];
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="pending"]')).toBeNull();
    const live = container.querySelector('[data-price="live"]') as HTMLElement;
    expect(live).toBeTruthy();
    expect(live.querySelector('[data-price="INVEST"]')?.textContent).toContain("99");
    expect(live.querySelector('[data-price="INVEST_STUDY"]')?.textContent).toContain("45");
    // every price with its total with VAT beside it (the owner's approved /policies), the VAT as the server computed it
    // the price the buyer pays comes first (owner's review 2026-12-25), then the words that say so and the price before VAT
    for (const item of Array.from(live.querySelectorAll("li[data-price]"))) {
      expect(item.textContent, item.textContent ?? "").toMatch(/شامل الضريبة|with VAT/);
      const total = item.querySelector("[data-with-vat]") as HTMLElement;
      expect(total.tagName).toBe("B");
      expect(item.textContent!.indexOf(total.textContent!)).toBeLessThan(item.textContent!.indexOf("قبلها"));
    }
    expect(live.querySelector('[data-price="INVEST"] [data-with-vat]')?.textContent).toContain("113.85");
    expect(live.querySelector('[data-price="INVEST"]')?.textContent).toMatch(/شامل الضريبة، و.*99.*قبلها/);
    expect(live.querySelector('[data-price="DOCS_EMPLOYEE"]')).toBeNull();
    expect(live.querySelector('[data-price="QUOTE_ONLY"]')).toBeNull();
    expect(screen.getByRole("heading", { name: "السعر عند الفتح" })).toBeTruthy();
  });

  it("Autopilot is only previewed: «coming soon», no price and no order panel, even if a price row still names it (owner's rule 2026-12-23)", () => {
    state.code = "autopilot";
    state.items = [item("DOCS_EMPLOYEE", ["ZERO_DATA_ENTRY", "AUTOPILOT"], 9900), item("DASHIO_THREE", ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST"], 16900)];
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="soon"]')?.textContent).toContain("قريباً");
    expect(container.querySelector('[data-price="live"], [data-price="pending"], [data-price="loading"]')).toBeNull();
    expect(container.textContent).not.toContain("169");
    expect(container.querySelector('[data-checkout], [data-payment], [data-cta="test-checkout"]')).toBeNull();
    // closed to the buyer's own data (OWN_FILE_CLOSED): the only form is the one to leave a number, never an order
    expect(container.querySelector('#lead')?.getAttribute("data-own-file")).toBe("closed");
    expect(screen.queryByRole("heading", { name: "الدفع والتفعيل" })).toBeNull();
    expect(container.querySelector('[data-cta="subscribe"], a[href="#buy"]')).toBeNull(); // no «Payment and activation» link beside the preview
  });

  it("keeps the pending line when the server has no price for the tool", () => {
    state.items = [item("DOCS_EMPLOYEE", ["ZERO_DATA_ENTRY", "AUTOPILOT"], 9900)];
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="pending"]')?.textContent).toContain("نعلن السعر حين تُفتح الأداة");
    expect(container.textContent).not.toContain("بانتظار الاعتماد");
  });

  it("NEGATIVE: a price still on its way is never «awaiting approval»", () => {
    (state as { loading?: boolean }).loading = true;
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="pending"]')).toBeNull();
    expect(container.querySelector('[data-price="loading"]')).not.toBeNull();
    expect(container.textContent).not.toContain("بانتظار الاعتماد");
  });

  it("NEGATIVE: a failed read says it could not be loaded, never that the price awaits approval", () => {
    state.isError = true;
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="pending"]')).toBeNull();
    expect(container.querySelector('[data-price="error"]')?.textContent).toContain("تعذّر تحميل السعر");
  });
});
