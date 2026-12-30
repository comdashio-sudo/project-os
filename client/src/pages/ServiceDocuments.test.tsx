// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", freeSample: undefined as boolean | undefined, sent: false, mailed: true, error: null as null | { message: string }, mutate: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/documents-to-excel", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [], freeSample: state.freeSample }, isError: false }) }, lead: { useMutation: () => ({ mutate: state.mutate, isPending: false, isSuccess: state.sent, data: { ref: "D-261227-K7QX", mailed: state.mailed }, error: state.error }) } } } }));
import ServiceDocuments from "./ServiceDocuments";

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T09:00:00Z") }); }); // the free sample ends on January 4, 2027
afterEach(() => { cleanup(); vi.useRealTimers(); Object.assign(state, { language: "ar", freeSample: undefined, sent: false, mailed: true, error: null }); state.mutate.mockReset(); });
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
    for (const part of ["حتى 100 سطر", "199", "279", "يومان (2) من أيام العمل", "يوم عمل واحد", "من وصول دفعك وملفاتك"]) expect(top.textContent, part).toContain(part);
    expect(container.querySelector("[data-order-how]")?.textContent).toContain("ترسل ملفاتك رداً على رسالتنا");
    expect(container.textContent).not.toMatch(/اليوم أو غد/);
    expect(container.querySelector(".sl-steps")?.textContent).toContain("ترسل ملفاتك رداً على رسالتنا");
  });

  it("no Arabic on the English page but the names copied from the paper", () => {
    state.language = "en";
    const { container } = render(<ServiceDocuments />);
    container.querySelectorAll('[lang="ar"]').forEach(node => node.remove());
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("shows one whole order before and after, marked as made up, in the page's language", () => {
    const box = render(<ServiceDocuments />).container.querySelector('[data-section="before-after"]')!;
    expect(box.querySelector("img")?.getAttribute("src")).toBe("/store/samples/before-after/documents-ar.webp"); expect(box.textContent).toContain("مختلقة"); expect(box.textContent).toContain("645");
  });

  it("offers the first five invoices free under the price, with every condition, and opens the form on it with no price and no speed (owner, 2026-12-26)", () => {
    const { container } = render(<ServiceDocuments />);
    const offer = container.querySelector('[data-section="free-sample"]') as HTMLElement;
    for (const part of ["أول 5 فواتير مجاناً", "عينة واحدة لكل منشأة", "بشكل واحد", "مطبوع", "خلال يومي عمل", "لا تدفع شيئاً", "4 يناير 2027", "10 منشآت", "228.85"]) expect(offer.textContent, part).toContain(part);
    expect(offer.textContent).not.toMatch(/بقي|متبقي|سارع|آخر فرصة/); // the limit, never a count or a hurry
    expect(container.querySelector(".dx-free-chip")?.textContent).toContain("أول 5 فواتير مجاناً");
    const form = container.querySelector('[data-order="form"]') as HTMLElement;
    fireEvent.click(offer.querySelector('[data-cta="free-sample"]')!);
    expect(form.querySelector(".sv-chosen")?.textContent).toMatch(/عينة مجانية.*مجاناً/);
    expect(form.querySelector(".sv-chosen")?.textContent).not.toContain("199");
    expect(form.querySelectorAll("[data-sample-terms] li")).toHaveLength(5);
    expect(form.querySelector('input[type="radio"]')).toBeNull();
    const [name, email] = Array.from(form.querySelectorAll("input")).filter(input => input.name !== "website");
    fireEvent.change(name, { target: { value: "أحمد" } }); fireEvent.change(email, { target: { value: "shop@example.com" } });
    fireEvent.submit(form.querySelector("form")!);
    expect(state.mutate).toHaveBeenCalledTimes(1);
    expect(state.mutate.mock.calls[0][0]).toMatchObject({ product: "DOCS_FREE_SAMPLE", email: "shop@example.com" });
    expect(state.mutate.mock.calls[0][0]).not.toHaveProperty("speed");
  });

  it("the offer is gone after January 4 and when the server says ten shops have taken it, and a page left open says it has ended", () => {
    vi.setSystemTime(new Date("2027-01-04T21:00:00Z"));
    expect(render(<ServiceDocuments />).container.querySelector('[data-section="free-sample"]')).toBeNull();
    cleanup(); vi.setSystemTime(new Date("2026-12-28T09:00:00Z")); state.freeSample = false;
    expect(render(<ServiceDocuments />).container.textContent).not.toMatch(/عينة مجانية|فواتير مجاناً/);
    cleanup(); state.freeSample = true; state.error = { message: "PROJECT_OS_STORE_SAMPLE_CLOSED" };
    expect(render(<ServiceDocuments />).container.querySelector('[role="alert"]')?.textContent).toContain("انتهى عرض العينة");
  });

  it("after sending, says how the invoices reach us: by replying at once when the automatic mail went, else when we answer", () => {
    state.sent = true;
    for (const language of ["ar", "en", "ur"] as const) for (const mailed of [true, false]) {
      state.language = language; state.mailed = mailed;
      const { container } = render(<ServiceDocuments />);
      // the page opens on the paid service, so the free sample is chosen first; the answer then follows the choice
      fireEvent.click(container.querySelector('[data-cta="free-sample"]')!);
      const done = container.querySelector('[data-order="sent"]') as HTMLElement;
      expect(done.textContent, language).toContain("D-261227-K7QX");
      expect(done.querySelector(".sv-done-reply")?.textContent, language).toMatch(mailed ? /15/ : /يوم عمل واحد|one business day|ایک کاروباری دن/);
      expect(done.textContent, language).not.toMatch(/تحويل بنكي|bank transfer|بینک ٹرانسفر/);
      cleanup();
    }
  });
});
