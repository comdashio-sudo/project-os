// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/documents-to-excel", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceDocuments from "./ServiceDocuments";

afterEach(() => { cleanup(); state.language = "ar"; });
const said = (box: HTMLElement) => box.querySelector(".dx-close p")?.textContent ?? "";

describe("documents to Excel, on its own page (owner, 2026-12-25)", () => {
  it("opens on the price under the stamp: nothing is written in its cell, the row is framed on the paper and we say what we ask", () => {
    const { container } = render(<ServiceDocuments />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelectorAll(".dx-out tbody tr")).toHaveLength(9);
    expect(container.querySelectorAll(".dx-out tr[data-ask]")).toHaveLength(3);
    expect(container.querySelector(".dx-out tr[data-on]")?.textContent).toContain("سؤال");
    expect(said(container)).toContain("87.00");
    expect(container.querySelector(".dx-scan polygon")?.getAttribute("points")?.split(" ")).toHaveLength(4);
  });

  it("a pressed row shows its own place; the missing quantity and the copied note each say what we did", () => {
    const { container } = render(<ServiceDocuments />);
    const before = container.querySelector("polygon")?.getAttribute("points");
    fireEvent.click(container.querySelectorAll(".dx-out tbody button")[0]);
    expect(container.querySelector("polygon")?.getAttribute("points")).not.toBe(before);
    expect(said(container)).toContain("السطر مطابق");
    const tabs = container.querySelectorAll(".dx-tabs button");
    fireEvent.click(tabs[1]);
    expect(said(container)).toContain("الكمية غير مكتوبة"); expect(said(container)).toContain("15");
    fireEvent.click(tabs[2]);
    expect(container.querySelector(".dx-out table")).toBeNull();
    expect(container.querySelector(".dx-copy")?.textContent).toContain("نسخة من الصفحة 3");
  });

  it("holds both sizes at their approved prices and speeds, opens the form on the smaller one, and says when we answer with a price instead (owner, 2026-12-25 «نعم، بالسعرين»)", () => {
    const { container } = render(<ServiceDocuments />);
    const [small, large] = Array.from(container.querySelectorAll(".sv-buy")).map(box => box.textContent ?? "");
    for (const part of ["199", "228.85", "279", "320.85", "يومان (2) من أيام العمل", "يوم عمل واحد"]) expect(small, part).toContain(part);
    for (const part of ["559", "669"]) expect(large, part).toContain(part);
    const form = container.querySelector('[data-order="form"]') as HTMLElement;
    expect(form.querySelector(".sv-chosen")?.textContent).toContain("199");
    expect(form.querySelector("[data-quote-instead]")?.textContent).toMatch(/خط اليد.*بسعر/);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    expect(form.querySelector(".sv-chosen")?.textContent).toContain("559");
    expect(container.querySelector("#docs-to-excel-100 .sv-outside")?.textContent).toMatch(/خط اليد.*الترجمة/);
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/documents-to-excel.xlsx");
    expect(container.querySelector('[data-cta="open-scans"]')?.getAttribute("href")).toBe("/store/samples/documents-scans.pdf");
    expect(container.textContent).not.toMatch(/100%|نضمن/);
    expect(container.querySelector("[data-sample]")?.textContent).toContain("مختلق");
  });

  it("says under its title what the buyer pays with VAT, how long each speed takes from payment, and how the files reach us (critic's walk, 26 Dec 2026)", () => {
    const { container } = render(<ServiceDocuments />);
    const top = container.querySelector(".sl-h1")?.nextElementSibling as HTMLElement;
    expect(top.dataset.priceTop).toBe("DOCS_TO_EXCEL_100");
    expect(Array.from(top.querySelectorAll(".sv-speeds b")).map(price => price.textContent)).toEqual([expect.stringContaining("228.85"), expect.stringContaining("320.85")]);
    for (const part of ["حتى 100 صف", "199", "279", "يومان (2) من أيام العمل", "يوم عمل واحد", "من وصول دفعك وملفاتك"]) expect(top.textContent, part).toContain(part);
    expect(container.querySelector("[data-order-how]")?.textContent).toContain("ترسل ملفاتك على واتساب");
    expect(container.textContent).not.toMatch(/اليوم أو غد/);
    expect(container.querySelector(".sl-steps")?.textContent).toContain("ترسل ملفاتك في محادثة واتساب");
  });

  it("no Arabic on the English page but the names copied from the paper", () => {
    state.language = "en";
    const { container } = render(<ServiceDocuments />);
    container.querySelectorAll('[lang="ar"]').forEach(node => node.remove());
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("shows one whole order before and after, marked as made up, in the page's language", () => {
    const box = render(<ServiceDocuments />).container.querySelector('[data-section="before-after"]')!;
    expect(box.querySelector("img")).toBeNull(); expect(box.querySelector("[data-scene=docs-match]")).toBeTruthy(); expect(box.textContent).toContain("مختلق"); expect(box.textContent).toContain("106,476.50");
  });
});
