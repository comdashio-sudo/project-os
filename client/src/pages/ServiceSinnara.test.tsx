// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// صنّارة beside the marketing agent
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
    expect(Array.from(page.querySelectorAll("[data-way] li p b")).map(step => step.textContent)).toEqual(["اكتب تخصصك وأعمالك", "تصلك الطلبات المناسبة على بريدك كل يوم", "افتح الرابط، انسخ العرض الجاهز، وقدّم"]);
    expect(page.querySelector(".sv-top [data-flat] b")?.textContent?.replace(/\D/g, "")).toBe("99"); expect(page.querySelector(".sv-top")?.textContent).toContain("أسبوع إضافي مجاناً");
    expect(page.querySelector('[data-sample="day"]')?.textContent).toContain("نص العرض"); expect(page.querySelector("#sample")?.textContent).toContain("المشتركة وأعمالها مختلقة");
    expect(page.querySelector("[data-fields]")?.textContent).toContain("اكتب أي تخصص ومهاراتك بكلماتك");
    for (const part of ["4 طلبات أو أكثر في الأسبوع", "لا نأخذ منك اشتراكاً", "أول 10 مشتركين، بأي تخصص"]) expect(page.querySelector("[data-fields]")?.textContent).toContain(part);
    expect(page.querySelector('[data-cta="order-service"]')?.textContent).toBe("اطلب صنّارة"); expect(page.querySelector("#order")?.textContent).toContain("قبل أن تدفع"); expect(page.querySelector("#order")?.textContent).toContain("من دلّك علينا؟");
    for (const part of ["كشف في آخر الشهر", "وننصحك ألا تجدد", "والفوز به ليس مضموناً", "لا تجديد تلقائي", "نضيف لك أسبوعين مجاناً"]) expect(page.querySelector("[data-money]")?.textContent).toContain(part);
    expect(page.textContent).not.toMatch(/تلميحات|في الرسائل والتعليقات/); expect(page.textContent).not.toMatch(/كل المواقع|مواقع العالم|أفضل من|أذكى/);
    for (const part of ["لا نعدك بالفوز", "لا نعدك بعدد طلبات", "ولا يتجدد وحده", "ولا ندخل حسابك", "ثمن الأيام الباقية", "وليست نسبة فوز"]) expect(page.querySelector("[data-honest]")?.textContent).toContain(part);
    expect(Array.from(page.querySelectorAll('[data-promise]')).map(line => line.textContent)).toEqual(Array(2).fill("مر أسبوع بلا طلب يناسبك؟ نمدد اشتراكك أسبوعاً.نفعلها من أنفسنا ونكتب لك التاريخ الجديد، ولا تحتاج أن تطلب."));
    const ask = page.querySelector<HTMLElement>("#try-sample")!;
    expect(page.querySelector('[data-cta="ask-sample"]')?.getAttribute("href")).toBe("#try-sample");
    for (const part of ["عينة واحدة لكل شخص، لأول 20. تصلك على بريدك.", "وعنوان واحد منها بلا رابط", "بلا بطاقة ولا اشتراك", "تخصصك ومهاراتك بكلماتك"]) expect(ask.textContent).toContain(part);
    expect(ask.querySelector('input[type="file"], input[type="checkbox"]')).toBeNull();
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
