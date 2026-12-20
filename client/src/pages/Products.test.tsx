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
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products", state.navigate] }));

afterEach(() => { cleanup(); sessionStorage.clear(); state.authenticated = false; state.language = "ar"; state.navigate.mockClear(); state.startLogin.mockClear(); });

describe("public product catalogue (GPT-D95)", () => {
  it("shows the three standalone products in Arabic, each with its buyer, problem and modules, and no amount of money", () => {
    const { container } = render(<Products />);
    expect(screen.getByRole("heading", { name: "منتجات داشيو" })).toBeTruthy();
    const cards = container.querySelectorAll("article[data-product]");
    expect(Array.from(cards).map(card => card.getAttribute("data-product"))).toEqual(["PROJECT", "PMO", "EXECUTIVE"]);
    expect(within(cards[0] as HTMLElement).getByText("التقرير اليومي للموقع")).toBeTruthy();
    expect(container.textContent).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/);
  });

  it("filters by product and reads in English", async () => {
    state.language = "en";
    const user = userEvent.setup();
    const { container } = render(<Products />);
    await user.click(screen.getByRole("radio", { name: "PMO" }));
    expect(Array.from(container.querySelectorAll("article[data-product]")).map(card => card.getAttribute("data-product"))).toEqual(["PMO"]);
    expect(screen.getByText("Risk register")).toBeTruthy();
  });

  it("a visitor who chooses a product is sent to sign in with the choice kept for the sign-up form", async () => {
    const user = userEvent.setup();
    const { container } = render(<Products />);
    await user.click(within(container.querySelector('article[data-product="EXECUTIVE"]') as HTMLElement).getByRole("button", { name: "ابدأ بهذا المنتج" }));
    expect(sessionStorage.getItem(CHOSEN_PRODUCT_KEY)).toBe("EXECUTIVE");
    expect(state.startLogin).toHaveBeenCalledTimes(1);
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it("a signed-in person who chooses a product goes to the workspace instead of the sign-in", async () => {
    state.authenticated = true;
    const user = userEvent.setup();
    const { container } = render(<Products />);
    await user.click(within(container.querySelector('article[data-product="PROJECT"]') as HTMLElement).getByRole("button", { name: "ابدأ بهذا المنتج" }));
    expect(state.navigate).toHaveBeenCalledWith("/");
    expect(state.startLogin).not.toHaveBeenCalled();
  });
});
