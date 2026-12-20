/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ nav: { data: undefined as unknown, isLoading: false, error: null as unknown }, logout: vi.fn(async () => undefined), language: "ar" as "ar" | "en" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar", isRtl: state.language === "ar" }) }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ logout: state.logout, user: { name: "Field user (synthetic)" } }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { navigation: { get: { useQuery: () => state.nav } } } }));
vi.mock("@/components/ProductShell", () => ({ navItemLabel: (item: { id: string }) => `label:${item.id}` }));
import { FieldMenu } from "./FieldMenu";

afterEach(() => { cleanup(); state.nav = { data: undefined, isLoading: false, error: null }; state.logout.mockClear(); });

describe("FieldMenu (owner's order 20-12: no dead-end screen)", () => {
  it("always offers the home page, also with no company (tenant-less pages)", () => {
    render(<FieldMenu />);
    expect(screen.getByRole("link", { name: /الصفحة الرئيسية/ }).getAttribute("href")).toBe("/");
    expect(screen.queryByRole("button", { name: "القائمة" })).toBeNull();
  });

  it("opens the side menu with the modules the server grants, grouped project / company, plus sign-out", async () => {
    state.nav = { data: [{ id: "project-daily-report", labelKey: "x", href: "/m/t/p/report", group: "project" }, { id: "levels", labelKey: "y", href: "/levels/t" }, { id: "no-link", labelKey: "z" }], isLoading: false, error: null };
    render(<FieldMenu tenantId="t" projectId="p" />);
    fireEvent.click(screen.getByRole("button", { name: "القائمة" }));
    await waitFor(() => expect(document.querySelector("[data-field-menu-list]")).not.toBeNull());
    const list = document.querySelector("[data-field-menu-list]")!;
    const hrefs = Array.from(list.querySelectorAll("a")).map(a => a.getAttribute("href"));
    expect(hrefs).toEqual(["/", "/m/t/p/report", "/levels/t"]);
    expect(list.textContent).toContain("المشروع");
    expect(list.textContent).toContain("الشركة");
    fireEvent.click(list.querySelector("[data-field-sign-out]")!);
    expect(state.logout).toHaveBeenCalledTimes(1);
  });

  it("NEGATIVE: a failed menu says so and still leaves the home page", async () => {
    state.nav = { data: undefined, isLoading: false, error: new Error("boom") };
    render(<FieldMenu tenantId="t" />);
    fireEvent.click(screen.getByRole("button", { name: "القائمة" }));
    await waitFor(() => expect(document.querySelector("[data-field-menu-failed]")).not.toBeNull());
    expect(Array.from(document.querySelectorAll("[data-field-menu-list] a")).map(a => a.getAttribute("href"))).toEqual(["/"]);
  });
});
