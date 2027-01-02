// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ overview: { data: undefined as unknown, error: null as unknown }, setPrice: vi.fn(), review: vi.fn(), record: vi.fn(),
  pending: [] as unknown[], trials: [] as unknown[], transfers: [] as unknown[] }));
// the service orders section has its own test (ServiceOrderPay.test.tsx and storeServiceOrders.database.test.ts)
vi.mock("@/components/store/StoreAdminPosts", () => ({ StoreAdminPosts: () => null })); // its own test: StoreAdminPosts.test.tsx
vi.mock("@/components/store/StoreAdminServiceOrders", () => ({ StoreAdminServiceOrders: () => null }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ storeCommerce: { adminOverview: { invalidate: vi.fn() }, storefront: { invalidate: vi.fn() }, bankTransfers: { invalidate: vi.fn() } }, productTrials: { pendingIdentities: { invalidate: vi.fn() }, recentTrials: { invalidate: vi.fn() } } }),
  productTrials: {
    pendingIdentities: { useQuery: () => ({ data: state.pending, error: null }) },
    recentTrials: { useQuery: () => ({ data: state.trials, error: null }) },
    reviewIdentity: { useMutation: () => ({ mutate: state.review, isPending: false, error: null }) },
  },
  storeCommerce: {
    adminOverview: { useQuery: () => state.overview },
    setPrice: { useMutation: () => ({ mutate: state.setPrice, isPending: false, error: null }) },
    createOffer: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) }, updateOffer: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
    sendCampaign: { useMutation: () => ({ mutate: vi.fn(), isPending: false, data: undefined, error: null }) },
    previewCampaign: { useQuery: () => ({ data: undefined, error: null }) },
    bankTransfers: { useQuery: () => ({ data: state.transfers, error: null }) },
    recordBankTransfer: { useMutation: () => ({ mutate: state.record, isPending: false, data: undefined, error: null }) },
  },
} }));
import StoreAdmin from "./StoreAdmin";

afterEach(() => { cleanup(); state.setPrice.mockClear(); state.review.mockClear(); state.record.mockClear(); state.overview = { data: undefined, error: null }; state.pending = []; state.trials = []; state.transfers = []; });

describe("the store owner's screen (D126-STORE)", () => {
  it("shows the server's refusal to anyone who is not the store owner, and nothing else", () => {
    state.overview = { data: { allowed: false }, error: null };
    render(<StoreAdmin />);
    expect(screen.getByRole("alert").textContent).toBe("هذه الشاشة لمالك المتجر وحده.");
    expect(screen.queryByRole("button", { name: "احفظ" })).toBeNull();
  });

  it("edits a price in riyals and sends it in halalas; offers show how many people used them", async () => {
    state.overview = { error: null, data: { allowed: true, vatPercent: 15, consent: { optedIn: 2, withdrawn: 1 }, log: [],
      prices: [{ sku: "DOCS_EMPLOYEE", name: { ar: "موظف المستندات", en: "Docs" }, unit: "month", amountHalalas: 9900, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"] }],
      offers: [{ id: "o1", title: { ar: "أول عشرة", en: "First ten" }, kind: "percent", value: 30, skus: ["DOCS_EMPLOYEE"], startsAt: "2026-12-22T00:00:00.000Z", endsAt: "2026-12-31T00:00:00.000Z", code: null, maxPeople: 10, used: 4, seatsLeft: 6, showSeatsLeft: true, active: true, live: true }] } };
    const user = userEvent.setup();
    const { container } = render(<StoreAdmin />);
    expect(container.querySelector('[data-admin-offer="o1"] [data-used]')?.textContent).toBe("استفاد 4 من 10، بقي 6");
    const input = container.querySelector('[data-admin-price="DOCS_EMPLOYEE"] input') as HTMLInputElement;
    expect(input.value).toBe("99");
    await user.clear(input);
    await user.type(input, "89.50");
    await user.click(screen.getByRole("button", { name: "احفظ" }));
    expect(state.setPrice).toHaveBeenCalledWith({ sku: "DOCS_EMPLOYEE", amountHalalas: 8950 });
  });

  it("D126 journey: lists trial requests by e-mail for the owner to approve, and activates a purchase after a bank transfer with no amount typed", async () => {
    state.overview = { error: null, data: { allowed: true, vatPercent: 15, consent: { optedIn: 0, withdrawn: 0 }, log: [], offers: [],
      prices: [{ sku: "DOCS_EMPLOYEE", name: { ar: "موظف المستندات", en: "Docs" }, unit: "month", amountHalalas: 9900, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"] },
        { sku: "P6_SMALL", name: { ar: "جدول P6", en: "P6" }, unit: "service", amountHalalas: 111900, tools: [] }] } };
    state.pending = [{ identityId: "11111111-1111-4111-8111-111111111111", createdAt: "2026-12-22T10:00:00.000Z", accounts: 1, emails: ["visitor@example.test"] }];
    state.trials = [{ product: "ZERO_DATA_ENTRY", email: "visitor@example.test", startedAt: "2026-12-22T10:05:00.000Z", endsAt: "2026-12-22T10:35:00.000Z", paid: false }];
    const user = userEvent.setup();
    const { container } = render(<StoreAdmin />);
    const card = container.querySelector('[data-trial-request="11111111-1111-4111-8111-111111111111"]') as HTMLElement;
    expect(card.textContent).toContain("visitor@example.test");
    await user.click(card.querySelector('[data-cta="approve-identity"]') as HTMLElement);
    expect(state.review).toHaveBeenCalledWith({ identityId: "11111111-1111-4111-8111-111111111111", approve: true });
    expect(container.querySelector('[data-section="admin-recent-trials"]')?.textContent).toContain("لم يشترِ");
    await user.type(container.querySelector('[data-field="buyer-email"]') as HTMLElement, "visitor@example.test");
    await user.type(container.querySelector('[data-field="transfer-ref"]') as HTMLElement, "TR-2026-0001");
    await user.click(container.querySelector('[data-cta="record-bank-transfer"]') as HTMLElement);
    // only an item that opens a tool can be activated, and the screen sends no amount: the server takes the store's price
    expect(state.record).toHaveBeenCalledWith({ email: "visitor@example.test", sku: "DOCS_EMPLOYEE", transferRef: "TR-2026-0001" });
  });
});
