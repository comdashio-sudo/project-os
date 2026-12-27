// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_SERVICES, UNDER_CHECK, underCheck } from "@shared/storeServices";

// What a buyer sees once the order is sent. The release test of 2026-12-27: a service under its final check still showed its price and days there.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/services", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: true, error: null, data: { received: true, ref: "D-261227-K7QX", mailed: false } }) } } } }));
import { ServiceOrderForm } from "./ServiceOrderForm";

afterEach(cleanup);
const sent = (service: string, language: "ar" | "en" | "ur") => {
  state.language = language;
  const { container } = render(<ServiceOrderForm service={service} onService={vi.fn()} speed="normal" onSpeed={vi.fn()} />);
  return container.querySelector<HTMLElement>('[data-order="sent"]')!;
};
const PRICE = /(ريال|SAR|ریال)/, DAYS = /(يوم|أيام|يومي) عمل|working day|business day|کاروباری/, PAY = /بتحويل بنكي|bank transfer|بینک ٹرانسفر/;

describe("the screen after an order is sent", () => {
  it.each(UNDER_CHECK)("%s, under its final check: its name and state, and no price, days or payment step", id => {
    for (const language of ["ar", "en", "ur"] as const) {
      const screen = sent(id, language);
      expect(screen.querySelector("[data-under-check]")?.textContent, language).toBe({ ar: "في الفحص الأخير", en: "Under final checks", ur: "آخری جانچ میں" }[language]);
      for (const words of [PRICE, PAY]) expect(screen.textContent, `${language} ${words}`).not.toMatch(words);
      expect(screen.querySelector(".sv-chosen")?.textContent, language).not.toMatch(DAYS); // the time we answer in («one business day») stands above it, and stays
      cleanup();
    }
  });
  it("any other priced service keeps its price, its days and the payment step", () => {
    const screen = sent(STORE_SERVICES.find(service => !underCheck(service.id))!.id, "ar");
    expect(screen.textContent).toMatch(PRICE);
    expect(screen.textContent).toMatch(PAY);
    expect(screen.querySelector(".sv-chosen")?.textContent).toMatch(DAYS);
    expect(screen.querySelector("[data-under-check]")).toBeNull();
  });
});
