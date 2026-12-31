// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClaimCheck } from "./ClaimCheck";

const lang = vi.hoisted(() => ({ current: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: lang.current, isArabic: lang.current === "ar" }) }));
afterEach(() => { cleanup(); lang.current = "ar"; });
const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ");
const view = () => render(<ClaimCheck open="افتح العينة" href="/store/samples/delivery/claim-review-ar.pdf" />).container;

describe("the contractor-bill check, item by item", () => {
  it("shows all twelve items with headings, the totals, and the four items that carry 22,856", () => {
    const box = view();
    expect(Array.from(box.querySelectorAll("thead th")).map(th => th.textContent)).toEqual(["البند", "المطالبة", "الصحيح", "الفرق"]);
    expect(box.querySelectorAll(".cc-table tbody tr:not(.cc-open)")).toHaveLength(12);
    expect(box.querySelectorAll(".cc-table tr[data-cut]")).toHaveLength(4);
    expect(plain(box.querySelector(".cc-sum")!.textContent)).toMatch(/537,956.*515,100.*في 4 بنود من 12.*22,856/);
    expect(Array.from(box.querySelectorAll(".cc-bar button span")).map(el => plain(el.textContent))).toEqual(["7,440", "7,200", "6,760", "1,456"]);
    expect(plain(box.querySelector(".cc-table tfoot")!.textContent)).toContain("22,856");
  });
  it("ties each reason to its own item, with the figures it was cut by and what to ask for", () => {
    const box = view();
    expect(plain(box.querySelector(".cc-why")!.textContent)).toMatch(/المطالبة: 64 م³ × 465 = 29,760.*تغطي 48 م³ فقط من 64.*الصحيح: 48 م³ × 465 = 22,320.*اطلب: طلب فحص معتمد لـ16 م³/);
    fireEvent.click(Array.from(box.querySelectorAll(".cc-bar button")).find(el => el.textContent!.includes("حديد"))!);
    expect(plain(box.querySelector(".cc-why")!.textContent)).toMatch(/سعر المستخلص 3,480 وسعر العقد 3,350.*الصحيح: 52 طن × 3,350 = 174,200.*تصحيح السعر/);
    fireEvent.click(Array.from(box.querySelectorAll(".cc-table td button")).find(el => el.textContent!.includes("عزل"))!);
    expect(plain(box.querySelector(".cc-why")!.textContent)).toMatch(/612 م² وجدول الكميات 560 م².*أمر تغيير معتمد للزيادة \(52 م²\)/);
    fireEvent.click(Array.from(box.querySelectorAll(".cc-table td button")).find(el => el.textContent!.includes("10 سم"))!);
    expect(plain(box.querySelector(".cc-why")!.textContent)).toMatch(/لا يوجد طلب فحص معتمد.*الصحيح: 0 م² × 48 = 0/);
    expect(box.querySelectorAll(".cc-open")).toHaveLength(1);
  });
  it("speaks English and Urdu to their readers", () => {
    lang.current = "en";
    expect(Array.from(view().querySelectorAll("thead th")).map(th => th.textContent)).toEqual(["Item", "Claimed", "Right", "Gap"]);
    cleanup(); lang.current = "ur";
    const box = view();
    expect(box.textContent).toContain("ستونوں کا کنکریٹ");
    expect(box.textContent).not.toMatch(/خرسانة|البند|الصحيح/);
  });
});
