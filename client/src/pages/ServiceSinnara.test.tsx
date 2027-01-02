// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// صنّارة beside the marketing agent
vi.mock("@shared/flatOpen", () => ({ FLAT_OPEN: ["MARKETING_STAFF", "SINNARA"], FLAT_HELD: [], FLAT_WAITING: ["SINNARA"] }));
const state = vi.hoisted(() => ({ at: "/services" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, Redirect: () => null, useParams: () => ({}), useLocation: () => [state.at, vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceSinnara from "./ServiceSinnara";
import Services from "./Services";
afterEach(cleanup);

describe("the two agents", () => {
  it("صنّارة takes registrations only (2027-01-02): preparing the sources, nothing to pay, no order and no sample; no source, daily mail or count is promised", () => {
    state.at = "/services/sinnara";
    const page = render(<ServiceSinnara />).container, form = page.querySelector<HTMLElement>("#order")!;
    expect(page.querySelector("h1")?.textContent).toBe("صنّارة: نكتب لك عروض العمل الحر");
    expect(page.querySelector(".fl-gets")?.textContent).toBe("رسالة عرض جاهزة للإرسال: السعر، وعدد الأيام، والنص كاملاً.");
    expect(page.querySelector("[data-waiting]")?.textContent).toBe("نجهّز مصادر الطلبات الآن، ولا تدفع شيئاً.سجّل بريدك، ونكتب لك حين تجهز الخدمة.");
    expect(page.querySelector('.fl-scene[data-scene="phone"]')?.getAttribute("src")).toBe("/store/scenes/hook-720.webp"); expect(page.querySelector('.fl-scene[data-scene="phone"]')?.getAttribute("alt")).toContain("صنّارة كبيرة");
    expect(page.querySelector('[data-cta="register"]')?.getAttribute("href")).toBe("#order");
    expect(page.querySelector("#sample")?.textContent).toContain("الطلب والعرض مختلقان من كتابتنا");
    for (const part of ["لم تُفتح بعد", "لا نعدك بعدد طلبات، ولا بالفوز", "ولا ندخل حسابك", "بريدك لهذا التنبيه فقط"]) expect(page.querySelector("[data-honest]")?.textContent).toContain(part);
    for (const part of ["أخبرني حين تُفتح", "نجهّز مصادر الطلبات الآن، ولا تدفع شيئاً", "ما تخصصك؟"]) expect(form.textContent).toContain(part);
    expect(form.querySelectorAll('input[type="email"]')).toHaveLength(1); expect(form.querySelector('[role="combobox"], select, input[type="radio"]')).toBeNull();
    expect(page.querySelector('[data-flat], [data-price-top], [data-cta="order-service"], [data-cta="ask-sample"], #try-sample')).toBeNull();
    expect(page.textContent).not.toMatch(/مستقل|خمسات|mostaql|upwork|freelancer\.com|كل يوم|عدد طلباته|قبل أن تدفع/i);
  });

  it("/services opens on both, each with one sentence and the way in, مغناطيس with its price and صنّارة with no price while it only takes registrations, and neither again in the list under them", () => {
    state.at = "/services";
    const page = render(<Services />).container, cards = Array.from(page.querySelectorAll("[data-agent]"));
    expect(page.querySelector('[data-section="agents"] h2')?.textContent).toBe("وكلاء يعملون عنك");
    expect(cards.map(card => [card.querySelector("strong")?.textContent, card.getAttribute("href"), card.querySelector("[data-flat-from]")?.getAttribute("data-flat-from")])).toEqual([["مغناطيس", "/services/marketing-employee", "29900"], ["صنّارة", "/services/sinnara", undefined]]);
    expect(cards[1].textContent).toContain("قيد التطوير"); expect(cards[1].textContent).toContain("بلا دفع"); expect(cards[1].querySelector("b")?.textContent).toBe("سجّل بريدك"); expect(cards[1].textContent).not.toMatch(/كل يوم|مستقل/);
    expect(page.querySelector('[data-lead="marketing-employee"]')).toBeNull();
  });
});
