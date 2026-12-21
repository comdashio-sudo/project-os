// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ overview: { data: undefined as unknown, error: null as unknown }, setPrice: vi.fn() }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ storeCommerce: { adminOverview: { invalidate: vi.fn() }, storefront: { invalidate: vi.fn() } } }),
  storeCommerce: {
    adminOverview: { useQuery: () => state.overview },
    setPrice: { useMutation: () => ({ mutate: state.setPrice, isPending: false, error: null }) },
    createOffer: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) }, updateOffer: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
    sendCampaign: { useMutation: () => ({ mutate: vi.fn(), isPending: false, data: undefined, error: null }) },
    previewCampaign: { useQuery: () => ({ data: undefined, error: null }) },
  },
} }));
import StoreAdmin from "./StoreAdmin";

afterEach(() => { cleanup(); state.setPrice.mockClear(); state.overview = { data: undefined, error: null }; });

describe("the store owner's screen (D126-STORE)", () => {
  it("shows the server's refusal to anyone who is not the store owner, and nothing else", () => {
    state.overview = { data: undefined, error: { message: "PROJECT_OS_STORE_ADMIN_REQUIRED" } };
    render(<StoreAdmin />);
    expect(screen.getByRole("alert").textContent).toBe("هذه الشاشة لمالك المتجر وحده.");
    expect(screen.queryByRole("button", { name: "احفظ" })).toBeNull();
  });

  it("edits a price in riyals and sends it in halalas; offers show how many people used them", async () => {
    state.overview = { error: null, data: { vatPercent: 15, consent: { optedIn: 2, withdrawn: 1 }, log: [],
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
});
