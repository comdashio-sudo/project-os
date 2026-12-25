// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/website-test", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceSiteTest from "./ServiceSiteTest";

afterEach(() => { cleanup(); state.language = "ar"; });
const picture = (box: HTMLElement) => box.querySelector(".st-shot img")?.getAttribute("src");

describe("your website tested, on its own page (owner, 2026-12-25)", () => {
  it("opens on the first fault as we found it, and one press shows it fixed", () => {
    const { container } = render(<ServiceSiteTest />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(picture(container)).toBe("/store/samples/website-test/button-before.webp");
    const [before, after] = Array.from(container.querySelectorAll<HTMLButtonElement>(".st-shot .dx-tabs button"));
    expect(before.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(after);
    expect(picture(container)).toBe("/store/samples/website-test/button-after.webp");
  });

  it("another fault opens on its own words and on the day it was found", () => {
    const { container } = render(<ServiceSiteTest />);
    fireEvent.click(container.querySelectorAll(".st-shot .dx-tabs button")[1]);
    fireEvent.click(container.querySelectorAll(".st-faults button")[2]);
    expect(picture(container)).toBe("/store/samples/website-test/comma-before.webp");
    expect(container.querySelector(".st-says")?.textContent).toContain("اكتب أرقاماً");
  });

  it("no price until the owner approves one: on quote, with this service chosen in the form", () => {
    const { container } = render(<ServiceSiteTest />);
    const list = container.querySelector('[data-section="service-list"]')!;
    expect(list.querySelector('[data-service-item="AI_SITE_TEST"]')?.getAttribute("data-state")).toBe("quote");
    expect(list.textContent).not.toMatch(/ريال/);
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("اختبار موقعك أو تطبيقك");
  });

  it("says whose store it is, that no phone is held, and opens the sample report", () => {
    const { container } = render(<ServiceSiteTest />);
    expect(container.querySelector("[data-sample] figcaption")?.textContent).toContain("متجرنا نحن");
    expect(container.querySelector(".dx-honest")?.textContent).toMatch(/بمقاس شاشة الجوال، وليس جهازاً في اليد/);
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/website-test-report.pdf");
  });

  it("no Arabic on the English page", () => {
    state.language = "en";
    const { container } = render(<ServiceSiteTest />);
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });
});
