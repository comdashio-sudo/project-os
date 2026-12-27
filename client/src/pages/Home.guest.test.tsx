// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";

const state = vi.hoisted(() => ({ isArabic: false, startLogin: vi.fn((_next?: string) => undefined) }));

vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false, isAuthenticated: false, logout: vi.fn() }) }));
vi.mock("@/components/BrandMark", () => ({ BrandIcon: () => <span>Dashio icon</span>, BrandMark: () => <span>Dashio</span> }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.isArabic, language: (state.isArabic) ? "ar" : "en", isRtl: state.isArabic }) }));
vi.mock("@/const", () => ({ startLogin: (next?: string) => state.startLogin(next) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Safe error" }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>, useLocation: () => ["/", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { levelReads: { entry: { useQuery: () => ({ data: undefined }) } }, accessSummary: { mine: { useQuery: () => ({ data: undefined }) } }, tenant: { mine: { useQuery: () => ({ data: [], isLoading: false, isSuccess: true, isError: false, refetch: vi.fn() }) } }, selfService: { plans: { useQuery: () => ({ data: [], isLoading: false }) }, signup: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) } } } }));

afterEach(() => { cleanup(); state.startLogin.mockClear(); state.isArabic = false; });

describe("public PROJECT OS website", () => {
  it("presents the operating model, capabilities and secure entry in English", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { name: /Run projects from operational truth/i })).toBeTruthy();
    expect(screen.getByText("Planning and schedule")).toBeTruthy();
    expect(screen.getAllByText("Every level sees the decision it owns").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Enter secure workspace" }).length).toBeGreaterThan(0);
  });

  it("has no way to the store, and signing in from it opens the workspace (owner, 2026-12-27: «لا اريد للي داخل المنصة ان يروا المتجر ابداً»)", () => {
    const { container } = render(<Home />);
    expect(screen.queryByRole("link", { name: /Store/i })).toBeNull();
    expect(container.querySelector('[data-cta="store"], [data-cta="store-hero"]')).toBeNull();
    const storePages = /^\/(?:$|products|services|assistant|policies|for-companies|free\/)/;
    expect(Array.from(container.querySelectorAll("a[href]")).map(link => link.getAttribute("href")!).filter(href => storePages.test(href))).toEqual([]);
    for (const button of screen.getAllByRole("button", { name: "Enter secure workspace" })) button.click();
    screen.getByRole("button", { name: "Sign in" }).click();
    expect(state.startLogin.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(state.startLogin.mock.calls.every(([next]) => next === "/workspace")).toBe(true);
  });

  it("has no store link in Arabic either", () => {
    state.isArabic = true;
    render(<Home />);
    expect(screen.queryByText(/المتجر/)).toBeNull();
  });

  it("presents the same governed capabilities in Arabic", () => {
    state.isArabic = true;
    render(<Home />);
    expect(screen.getByRole("heading", { name: /إدارة المشروع من الحقيقة التشغيلية/ })).toBeTruthy();
    expect(screen.getByText("التخطيط والجدول")).toBeTruthy();
    expect(screen.getAllByText("كل مستوى يرى القرار الذي يخصه").length).toBeGreaterThan(0);
  });
});
