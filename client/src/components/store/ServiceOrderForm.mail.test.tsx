// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_SERVICES } from "@shared/storeServices";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/services", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null, data: undefined }) } } } }));
import { ServiceOrderForm } from "./ServiceOrderForm";

// Beside every order form, the store's mailbox as a written way to reach us that our tools can read (critic, 2026-12-28: TikTok messages were the only one).
afterEach(cleanup);
describe("the order form names the store's mailbox", () => {
  it.each(["ar", "en", "ur"] as const)("%s", language => {
    state.language = language;
    const { container } = render(<ServiceOrderForm service={STORE_SERVICES[0].id} onService={vi.fn()} speed="normal" onSpeed={vi.fn()} />);
    const mail = container.querySelector<HTMLAnchorElement>('[data-contact="mail"] a');
    expect(mail?.getAttribute("href")).toBe("mailto:orders@mail.tasleemsa.com");
    expect(mail?.textContent).toBe("orders@mail.tasleemsa.com");
  });
});
