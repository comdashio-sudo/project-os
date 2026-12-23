/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ nav: { data: undefined as unknown, isLoading: false, error: null as unknown }, logout: vi.fn(async () => undefined), language: "ar" as "ar" | "en", location: "/" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar", isRtl: state.language === "ar" }) }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ logout: state.logout, user: { name: "Field user (synthetic)" } }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { navigation: { get: { useQuery: () => state.nav } } } }));
vi.mock("@/components/ProductShell", async () => {
  const { PROJECT_SECTION_TITLES } = await import("@shared/projectStructure");
  const Icon = () => <svg data-section-icon="" />;
  return { navItemLabel: (item: { id: string }) => `label:${item.id}`, SECTION_TITLES: PROJECT_SECTION_TITLES, SECTION_ICONS: { site: Icon, reports: Icon, company: Icon } };
});
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => [state.location, () => undefined] }));
import { FieldMenu } from "./FieldMenu";

afterEach(() => { cleanup(); state.nav = { data: undefined, isLoading: false, error: null }; state.logout.mockClear(); });

describe("FieldMenu (owner's order 20-12: no dead-end screen)", () => {
  it("always offers the home page, also with no company (tenant-less pages)", () => {
    render(<FieldMenu />);
    expect(screen.getByRole("link", { name: /الصفحة الرئيسية/ }).getAttribute("href")).toBe("/workspace");
    expect(screen.queryByRole("button", { name: "القائمة" })).toBeNull();
  });

  it("opens the side menu with the modules the server grants, grouped project / company, plus sign-out", async () => {
    state.nav = { data: [{ id: "project-daily-report", labelKey: "x", href: "/m/t/p/report", group: "project" }, { id: "levels", labelKey: "y", href: "/levels/t" }, { id: "no-link", labelKey: "z" }], isLoading: false, error: null };
    render(<FieldMenu tenantId="t" projectId="p" />);
    fireEvent.click(screen.getByRole("button", { name: "القائمة" }));
    await waitFor(() => expect(document.querySelector("[data-field-menu-list]")).not.toBeNull());
    const list = document.querySelector("[data-field-menu-list]")!;
    const hrefs = Array.from(list.querySelectorAll("a")).map(a => a.getAttribute("href"));
    expect(hrefs).toEqual(["/workspace", "/m/t/p/report", "/levels/t"]);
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
    expect(Array.from(document.querySelectorAll("[data-field-menu-list] a")).map(a => a.getAttribute("href"))).toEqual(["/workspace"]);
  });

  it("owner's note 2026-12-21: the same groups as the side menu — the board above, then each section with its title and icon, then the company — and the open page marked", async () => {
    state.location = "/projects/t/p/reports";
    state.nav = { data: [
      { id: "project-controls", labelKey: "a", href: "/projects/t/p/controls", group: "project", section: "overview" },
      { id: "project-daily-report", labelKey: "b", href: "/m/t/p/report", group: "project", section: "site" },
      { id: "project-reports", labelKey: "c", href: "/projects/t/p/reports", group: "project", section: "reports" },
      { id: "project-weights-report", labelKey: "d", href: "/projects/t/p/monthly-report?section=weights", group: "project", section: "reports" },
      { id: "levels", labelKey: "e", href: "/levels/t", group: "company", section: "company" },
    ], isLoading: false, error: null };
    render(<FieldMenu tenantId="t" projectId="p" />);
    fireEvent.click(screen.getByRole("button", { name: "القائمة" }));
    await waitFor(() => expect(document.querySelector("[data-field-menu-list]")).not.toBeNull());
    const groups = Array.from(document.querySelectorAll("[data-field-menu-group]"));
    expect(groups.map(group => group.getAttribute("data-field-menu-group"))).toEqual(["overview", "site", "reports", "company"]);
    expect(groups.map(group => group.querySelector("p")!.textContent)).toEqual(["المشروع", "الإدخال الميداني", "التقارير", "الشركة"]);
    expect(groups[2].querySelector("[data-section-icon]")).not.toBeNull();
    expect(document.querySelector('[aria-current="page"]')!.getAttribute("href")).toBe("/projects/t/p/reports");
    expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    state.location = "/";
  });
});
