// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductDetail from "./ProductDetail";
import { CHOSEN_PRODUCT_KEY } from "@shared/productCatalog";

const state = vi.hoisted(() => ({ authenticated: false, language: "ar" as "ar" | "en" | "ur", code: "pmo", navigate: vi.fn(), startLogin: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/const", () => ({ startLogin: state.startLogin }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products/pmo", state.navigate], useParams: () => ({ code: state.code }) }));

afterEach(() => { cleanup(); sessionStorage.clear(); state.authenticated = false; state.language = "ar"; state.code = "pmo"; state.navigate.mockClear(); state.startLogin.mockClear(); document.title = ""; });

describe("product page (V4.0 §02)", () => {
  it("shows problem, solution, steps, modules, a sample labelled as made-up, a pending price and no amount of money", () => {
    const { container } = render(<ProductDetail />);
    expect(screen.getByRole("heading", { name: "مكتب إدارة المشاريع" })).toBeTruthy();
    for (const name of ["المشكلة", "الحل", "كيف يعمل", "ما بداخله", "السعر"]) expect(screen.getByRole("heading", { name })).toBeTruthy();
    expect(screen.getByText("سجل المخاطر")).toBeTruthy();
    expect(screen.getByRole("note").textContent).toContain("مثال توضيحي ببيانات مختلقة");
    expect(container.querySelector('[data-price="pending"]')?.textContent).toContain("بانتظار الاعتماد");
    expect(container.textContent).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/);
    expect(container.querySelector("video")).toBeNull(); // no video yet, so none is shown
    expect(document.title).toBe("مكتب إدارة المشاريع · DASHIO");
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("المحفظة");
  });

  it("starting a trial keeps the product for the sign-up form and sends a visitor to sign in", async () => {
    const user = userEvent.setup();
    render(<ProductDetail />);
    await user.click(screen.getByRole("button", { name: "ابدأ تجربة هذا المنتج" }));
    expect(sessionStorage.getItem(CHOSEN_PRODUCT_KEY)).toBe("PMO");
    expect(state.startLogin).toHaveBeenCalledTimes(1);
  });

  it("links the other two products as the upgrade, and reads in English", () => {
    state.language = "en";
    state.code = "executive";
    const { container } = render(<ProductDetail />);
    expect(screen.getByRole("heading", { name: "Executive" })).toBeTruthy();
    expect(Array.from(container.querySelectorAll('a[data-cta="upgrade"]')).map(link => link.getAttribute("href"))).toEqual(["/products/project", "/products/pmo"]);
    expect(screen.getByRole("note").textContent).toContain("Illustrative example with made-up data");
  });

  it("an unknown product says so instead of rendering an empty page", () => {
    state.code = "nothing";
    render(<ProductDetail />);
    expect(screen.getByRole("alert").textContent).toBe("هذا المنتج غير موجود.");
  });
});
