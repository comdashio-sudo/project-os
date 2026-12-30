// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/app-repair", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceAppRepair from "./ServiceAppRepair";

afterEach(() => { cleanup(); state.language = "ar"; });
const picture = (box: HTMLElement) => box.querySelector(".st-shot img")?.getAttribute("src");

describe("an AI-built app repaired, on its own page (owner, 2026-12-25)", () => {
  it("opens on the first complaint as it was, and one press shows it fixed", () => {
    const { container } = render(<ServiceAppRepair />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(picture(container)).toBe("/store/samples/app-repair/publish-before.webp");
    fireEvent.click(container.querySelectorAll(".st-shot .dx-tabs button")[1]);
    expect(picture(container)).toBe("/store/samples/app-repair/publish-after.webp");
    fireEvent.click(container.querySelectorAll(".st-faults button")[2]);
    expect(picture(container)).toBe("/store/samples/app-repair/twin-before.webp");
    expect(container.querySelector(".st-says")?.textContent).toContain("1015");
  });

  it("no price until the owner approves one: on quote, with this service chosen in the form", () => {
    const { container } = render(<ServiceAppRepair />);
    const list = container.querySelector('[data-section="service-list"]')!;
    expect(list.querySelector('[data-service-item="AI_APP_REPAIR"]')?.getAttribute("data-state")).toBe("quote");
    expect(list.textContent).not.toMatch(/ريال/);
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("تطبيق بنيته بالذكاء الاصطناعي");
  });

  it("says the shops are not real, what was not tried, and never claims to beat an AI assistant", () => {
    const { container } = render(<ServiceAppRepair />);
    expect(container.querySelector("[data-sample] figcaption")?.textContent).toContain("غير حقيقيين");
    expect(container.querySelector(".dx-honest")?.textContent).toMatch(/وليس على جهاز في اليد ولا على طابعة إيصالات/);
    expect(container.textContent).not.toMatch(/أفضل من الذكاء|يتفوق على/);
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/app-repair-before-after.pdf");
  });

  it("no Arabic on the English page", () => {
    state.language = "en";
    const { container } = render(<ServiceAppRepair />);
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });
});
