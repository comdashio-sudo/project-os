// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ seller: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { seller: { useQuery: () => ({ data: state.seller, isError: false }) } } } }));
import StorePolicies from "./StorePolicies";

afterEach(cleanup);
describe("the store's policies page (Moyasar readiness, draft for the owner's approval)", () => {
  it("shows the seller's details from the owner's settings, and says «not published yet» for one he has not set, never a made-up value", () => {
    state.seller = { name: "شركة اختبار (مختلقة)", cr: null, vat: null, email: "help@example.test", phone: null };
    const { container } = render(<StorePolicies />);
    const seller = container.querySelector("[data-seller]") as HTMLElement;
    expect(seller.textContent).toContain("شركة اختبار (مختلقة)");
    expect(seller.textContent).toContain("help@example.test");
    expect(seller.querySelectorAll("[data-unset]")).toHaveLength(3);
    expect(container.textContent).toContain("الاسترداد");
    expect(container.textContent).toContain("Moyasar");
  });
});
