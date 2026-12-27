// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/branch-closing", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import { CLOSING_BRANCHES, CLOSING_RUN, closingFigure, closingTotal, eveningTotal, HELD } from "@shared/storeClosingSample";
import ServiceBranchClosing from "./ServiceBranchClosing";

afterEach(() => { cleanup(); state.language = "ar"; });
const lit = (container: HTMLElement) => Array.from(container.querySelectorAll(".bc-file li[data-on]")).map(line => line.querySelector("bdi")?.textContent);

describe("every branch's closing in one report, on its own page (owner, 2026-12-26)", () => {
  it("the sample's figures are the program's own report on the same four files", () => {
    const report = { olaya: [2975, 5950, 2645, 11570, 255, 2975], malaz: [2140, 4700, 2150, 8990, 218, 1955], jeddah: [4245, 8475, 4460, 17180, 396, 4245], khobar: [2935, 5375, 2190, 10500, 267, 2935] } as Record<string, number[]>;
    for (const branch of CLOSING_BRANCHES) expect([closingFigure(branch, "cash"), closingFigure(branch, "card"), closingFigure(branch, "apps"), closingTotal(branch), closingFigure(branch, "orders"), closingFigure(branch, "drawer")], branch.id).toEqual(report[branch.id]);
    expect([eveningTotal(false), eveningTotal(true)]).toEqual([31060, 48240]);
    expect(CLOSING_BRANCHES.map(branch => branch.file), "the names a visitor meets in the downloaded report").toEqual(["إغلاق العليا 2026-12-21.xlsx", "malaz_2026-12-21.csv", "واتساب الخبر 2026-12-21.txt", "Jeddah 2026-12-21.xlsx"]);
    expect(CLOSING_RUN.tried).toBe(750 + 1933 + 46);
    expect(closingTotal(CLOSING_BRANCHES.find(branch => branch.id === HELD.branch)!)).toBe(HELD.adds);
  });

  it("a pressed figure opens that branch's file at its lines; a figure of two shifts lights both", () => {
    const { container } = render(<ServiceBranchClosing />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(lit(container)).toEqual(["5,375"]);
    fireEvent.click(container.querySelectorAll(".bc tbody tr")[1].querySelectorAll("button")[0]);
    expect(container.querySelector(".bc-file")?.getAttribute("data-kind")).toBe("csv");
    expect(lit(container)).toEqual(["2,140.00"]);
    fireEvent.click(container.querySelector(".bc-fix")!);
    fireEvent.click(container.querySelectorAll(".bc tbody tr")[3].querySelectorAll("button")[0]);
    expect(lit(container)).toEqual(["1757.40", "2487.60"]);
  });

  it("the file that contradicts itself stays out of the total, says why, and joins once corrected", () => {
    const { container } = render(<ServiceBranchClosing />);
    expect(container.querySelector(".bc-sum")?.textContent).toMatch(/31,060.*3 من 4/);
    expect(container.querySelector(".bc tr[data-held]")?.textContent).toContain("موقوف للمراجعة");
    expect(container.querySelector(".bc-look")?.textContent).toMatch(/جدة الكورنيش غير محسوب بعد.*17,680.*17,180.*500 ريال.*للفروع الثلاثة الأخرى.*الملز محسوب في المجموع.*185/); // each branch by name: the line under Khobar's open file read as Khobar's (marketing, 2026-12-27)
    fireEvent.click(container.querySelector(".bc-fix")!);
    expect(container.querySelector(".bc-sum")?.textContent).toMatch(/48,240.*4 من 4/);
    expect(container.querySelector(".bc tr[data-held]")).toBeNull();
    expect(lit(container)).toEqual(["17180"]);
  });

  it("is ordered at the approved price of one workflow, opens the report, and says what was not tried", () => {
    const { container } = render(<ServiceBranchClosing />);
    expect(container.querySelector("[data-service-item]")?.textContent).toMatch(/أربعة أشكال ملفات.*أول 30 يوماً ضمن السعر.*وسحب الرسائل من واتساب/);
    for (const price of ["1,119", "1,339"]) expect(container.querySelector(".sv-buy")?.textContent, price).toContain(price);
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("1,119");
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/branch-closing-report.xlsx");
    expect(container.querySelector('[data-section="sample-file"]')?.textContent).toMatch(/ولم نجرّبه بعد عند عميل.*113\.85 ريالاً شاملة/);
  });

  it("no Arabic on the English page", () => {
    state.language = "en";
    const { container } = render(<ServiceBranchClosing />);
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });
});
