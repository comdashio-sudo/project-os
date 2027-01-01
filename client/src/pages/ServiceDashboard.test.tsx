// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/sales-dashboard", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceDashboard from "./ServiceDashboard";

afterEach(() => { cleanup(); state.language = "ar"; });
const tiles = (box: HTMLElement) => Array.from(box.querySelectorAll(".db-tiles dd")).map(node => node.textContent ?? "");

describe("a dashboard from your data, on its own page (owner, 2026-12-25)", () => {
  it("says its own service's price under the title, and names no price of a service under its final check", () => {
    const { container } = render(<ServiceDashboard />);
    const top = container.querySelector("[data-price-top]") as HTMLElement;
    expect(top.dataset.priceTop).toBe("EXCEL_DASHBOARD");
    expect(top.textContent).toContain("964.85");
    expect(container.querySelector("[data-order-how]")?.textContent).not.toMatch(/ريال|Power BI/);
  });

  it("opens on the branch whose sales hide a problem, with the figures of the Excel file", () => {
    const { container } = render(<ServiceDashboard />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    const [sales, target, cost, ticket] = tiles(container);
    expect(sales).toContain("172,986"); expect(container.querySelector(".db-tiles dt")?.textContent).toBe("المبيعات (الملقا)"); // one branch's sales, and it says whose
    expect(target).toContain("109%"); expect(cost).toContain("34.6%"); expect(ticket).toContain("17.03");
    expect(container.querySelector(".db-says")?.textContent).toMatch(/14,986.*3\.9/);
    expect(container.querySelector(".db-hidden")).not.toBeNull();
  });

  it("a branch and a month move every figure; the table marks what needs a look; the rows are one press away", () => {
    const { container } = render(<ServiceDashboard />);
    fireEvent.click(container.querySelectorAll(".db-branches button")[3]);
    expect(tiles(container)[0]).toContain("117,891");
    expect(container.querySelector(".db-says")?.textContent).toContain("30,109");
    expect(container.querySelectorAll(".db-table tr[data-bad]")).toHaveLength(2);
    fireEvent.click(container.querySelectorAll(".db-bars button")[0]);
    expect(container.querySelector(".db-bars [aria-pressed=true]")?.getAttribute("aria-label")).toContain("يناير");
    expect((container.querySelectorAll(".db-month button")[0] as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelectorAll(".db-table tr[data-bad]")).toHaveLength(1);
    fireEvent.click(container.querySelectorAll(".dx-tabs button")[0]);
    expect(container.querySelector("[data-view=rows]")?.textContent).toContain("4,008");
    expect(container.querySelectorAll(".db-raw tbody tr")).toHaveLength(8);
  });

  it("holds the Excel dashboard at its approved price and the two under their final check with none, opens the file, says what the sample is and is not", () => {
    const { container } = render(<ServiceDashboard />);
    const boxes = Array.from(container.querySelectorAll(".sv-buy")).map(box => box.textContent ?? "");
    for (const price of ["839", "999"]) expect(boxes[0], price).toContain(price);
    for (const box of boxes.slice(1)) { expect(box).toContain("اطلب عرض سعر"); expect(box).not.toMatch(/ريال|\d/); }
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("839");
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/sales-dashboard.xlsx");
    expect(container.querySelector(".dx-honest")?.textContent).toMatch(/لا في برنامج Excel نفسه.*Power BI.*ليست في هذا المثال/);
    expect(container.querySelector("[data-sample]")?.textContent).toContain("مختلق");
  });

  it("no Arabic on the English page but the rows of the file", () => {
    state.language = "en";
    const { container } = render(<ServiceDashboard />);
    fireEvent.click(container.querySelectorAll(".dx-tabs button")[0]);
    container.querySelectorAll('[lang="ar"]').forEach(node => node.remove());
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });
});
