// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Products from "./Products";
import { CHOSEN_PRODUCT_KEY } from "@shared/productCatalog";

const state = vi.hoisted(() => ({ authenticated: false, language: "ar" as "ar" | "en" | "ur", navigate: vi.fn(), startLogin: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/const", () => ({ startLogin: state.startLogin }));
// the prices come from the server (StorePrices.test.tsx); here the store's own sections
vi.mock("@/components/store/StorePrices", () => ({ StorePrices: () => <section data-section="prices" /> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products", state.navigate] }));

afterEach(() => { cleanup(); sessionStorage.clear(); state.authenticated = false; state.language = "ar"; state.navigate.mockClear(); state.startLogin.mockClear(); });

describe("the DASHIO and TASLEEM store (GPT-D95, D121, D126)", () => {
  it("shows the tools apart from the three packages and TASLEEM's products, with no amount of money", () => {
    const { container } = render(<Products />);
    expect(screen.getByRole("heading", { name: "متجر داشيو وتسليم" })).toBeTruthy();
    const kinds = (section: string) => Array.from(container.querySelectorAll(`[data-section="${section}"] article[data-product]`)).map(card => card.getAttribute("data-product"));
    expect(kinds("tools")).toEqual(["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST"]);
    expect(kinds("packages")).toEqual(["PROJECT", "PMO", "EXECUTIVE"]);
    expect(kinds("tasleem")).toContain("TSL-DAILY");
    expect(container.textContent).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/);
    expect(container.querySelector('img[src="/brand/partner/tasleem-mark.svg"]')).toBeTruthy();
  });

  it("filters by platform and by task, in English", async () => {
    state.language = "en";
    const user = userEvent.setup();
    const { container } = render(<Products />);
    await user.click(screen.getByRole("radio", { name: "TASLEEM" }));
    expect(container.querySelectorAll('article[data-platform="DASHIO"]').length).toBe(0);
    expect(container.querySelectorAll('article[data-platform="TASLEEM"]').length).toBeGreaterThan(0);
    await user.click(screen.getByRole("radio", { name: "All" }));
    await user.click(screen.getByRole("radio", { name: "Investment" }));
    expect(Array.from(container.querySelectorAll("article[data-product]")).map(card => card.getAttribute("data-product"))).toEqual(["INVEST"]);
  });

  it("opens a TASLEEM product on a TASLEEM page a visitor can use (its free trial, or contact while not open), in the visitor's language, never with a secret", () => {
    // D126 journey (checked as a visitor 2026-12-22): TASLEEM's /products/tsl-* pages and /money led to its sign-in page; until they are published, a running
    // product opens TASLEEM's public free trial and TASLEEM Money (not open to visitors yet) its contact page
    state.language = "en";
    const { container } = render(<Products />);
    const link = container.querySelector('article[data-product="TSL-DAILY"] a[data-cta="open-tasleem"]') as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("https://app.tasleemsa.com/en/trial");
    const money = container.querySelector('article[data-product="TSL-MONEY"] a[data-cta="ask-tasleem"]') as HTMLAnchorElement;
    expect(money.getAttribute("href")).toBe("https://app.tasleemsa.com/en/contact");
    cleanup(); state.language = "ar";
    const ar = render(<Products />).container.querySelector('article[data-product="TSL-DAILY"] a[data-cta="open-tasleem"]') as HTMLAnchorElement;
    expect(ar.getAttribute("href")).toBe("https://app.tasleemsa.com/trial");
    expect(ar.getAttribute("href")).not.toMatch(/token|key|secret|session/i);
  });

  it("the Zero Data Entry example finds 12 + 8 against 22, in the browser only", async () => {
    const user = userEvent.setup();
    const { container } = render(<Products />);
    const verdict = () => container.querySelector('[data-example="zero-data-entry"] [role="status"]') as HTMLElement;
    expect(verdict().getAttribute("data-verdict")).toBe("mismatch");
    expect(verdict().textContent).toContain("20");
    const stated = within(container.querySelector('[data-example="zero-data-entry"]') as HTMLElement).getByLabelText("المجموع المكتوب في التقرير");
    await user.clear(stated); await user.type(stated, "20");
    expect(verdict().getAttribute("data-verdict")).toBe("ok");
  });

  it("a visitor who chooses a package is sent to sign in with the choice kept for the sign-up form", async () => {
    const user = userEvent.setup();
    const { container } = render(<Products />);
    await user.click(within(container.querySelector('article[data-product="EXECUTIVE"]') as HTMLElement).getByRole("button", { name: "ابدأ بهذا المنتج" }));
    expect(sessionStorage.getItem(CHOSEN_PRODUCT_KEY)).toBe("EXECUTIVE");
    expect(state.startLogin).toHaveBeenCalledTimes(1);
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it("a signed-in person who picks a tool goes to its trial screen", async () => {
    state.authenticated = true;
    const user = userEvent.setup();
    const { container } = render(<Products />);
    await user.click(within(container.querySelector('article[data-product="ZERO_DATA_ENTRY"]') as HTMLElement).getByRole("button"));
    expect(state.navigate).toHaveBeenCalledWith("/try/zero-data-entry");
  });

  it("the live-shift hero shows the synthetic report read to a mismatch, says it is an example, and keeps the mobile bar hidden on the first screen", () => {
    const { container } = render(<Products />);
    const stage = container.querySelector('[data-stage="live"]') as HTMLElement;
    expect(stage.getAttribute("role")).toBe("img");
    expect(stage.textContent).toContain("لا يقرأ ملفاً ولا يرسل شيئاً");
    expect(stage.querySelector(".sl-verdict")?.hasAttribute("data-in")).toBe(true); // no matchMedia in jsdom: the still picture, ending on the verdict
    expect(stage.querySelector(".sl-verdict")?.textContent).toContain("20");
    expect(container.querySelector(".sl-mbar")?.hasAttribute("data-shown")).toBe(false);
    expect(container.querySelector('[data-clock="example"]')).toBeTruthy();
  });
});
