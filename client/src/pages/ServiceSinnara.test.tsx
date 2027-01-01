// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// صنّارة as it will be once it opens, beside the marketing agent. Today it is closed (shared/flatOpen.ts) and stands in no list; the other tests hold it so
vi.mock("@shared/flatOpen", () => ({ FLAT_OPEN: ["MARKETING_STAFF", "SINNARA"], FLAT_HELD: [] }));
const state = vi.hoisted(() => ({ at: "/services" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, Redirect: () => null, useParams: () => ({}), useLocation: () => [state.at, vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceSinnara from "./ServiceSinnara";
import Services from "./Services";
afterEach(cleanup);

describe("the two agents", () => {
  it("صنّارة: three steps under the title, 99 with a free week, one day's mail, and what it does not do", () => {
    state.at = "/services/sinnara";
    const page = render(<ServiceSinnara />).container;
    expect(page.querySelector("h1")?.textContent).toBe("صنّارة: الطلبات المناسبة لتخصصك، مع السعر والعرض");
    expect(Array.from(page.querySelectorAll("[data-way] li")).map(step => step.textContent)).toEqual(["اختر تخصصك ووقتك", "تصلك الطلبات مع السعر ونص العرض", "انسخ وأرسل"]);
    expect(page.querySelector(".sv-top [data-flat] b")?.textContent?.replace(/\D/g, "")).toBe("99"); expect(page.querySelector(".sv-top")?.textContent).toContain("أسبوع إضافي مجاناً");
    expect(page.querySelector('[data-sample="day"]')?.textContent).toContain("نص العرض"); expect(page.querySelector("#sample")?.textContent).toContain("المشتركة وأعمالها مختلقة");
    for (const part of ["لا نعدك بالفوز", "ولا ندخل حسابك", "ثمن الأيام الباقية", "وليست نسبة فوز"]) expect(page.querySelector("[data-honest]")?.textContent).toContain(part);
    expect(page.innerHTML).not.toMatch(/mostaql\.com/);
  });

  it("/services opens on both, each with one sentence, its price and the way in, and neither again in the list under them", () => {
    state.at = "/services";
    const page = render(<Services />).container, cards = Array.from(page.querySelectorAll("[data-agent]"));
    expect(page.querySelector('[data-section="agents"] h2')?.textContent).toBe("وكلاء يعملون عنك");
    expect(cards.map(card => [card.querySelector("strong")?.textContent, card.getAttribute("href"), card.querySelector("[data-flat-from]")?.getAttribute("data-flat-from")])).toEqual([["مغناطيس", "/services/marketing-employee", "29900"], ["صنّارة", "/services/sinnara", "9900"]]);
    expect(page.querySelector('[data-lead="marketing-employee"]')).toBeNull();
  });
});
