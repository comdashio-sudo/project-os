// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";

afterEach(cleanup);
const verdict = () => screen.getByRole("status");
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("the invoice example a visitor types in", () => {
  it("opens on the mistake, with its figures written as an invoice writes them", () => {
    render(<ZeroDataEntryExample />);
    expect(verdict().textContent).toBe("المبلغ مع الضريبة يساوي 1,380 والفاتورة تقول 1,400: فرق 20 يُوقف قبل أن يُكتب");
    expect(verdict().getAttribute("data-verdict")).toBe("mismatch");
  });
  it("reads the figure with its comma, in Eastern Arabic digits, and with halalas (site check, 2026-12-25: «1,380» was refused)", () => {
    render(<ZeroDataEntryExample />);
    for (const total of ["1,380", "1380.00", "١٬٣٨٠"]) { type("الإجمالي المكتوب في الفاتورة", total); expect(verdict().textContent, total).toBe("المجموع صحيح"); }
    type("المبلغ قبل الضريبة", "0.10"); type("ضريبة القيمة المضافة", "0.20"); type("الإجمالي المكتوب في الفاتورة", "0.30");
    expect(verdict().getAttribute("data-verdict")).toBe("ok");
  });
  it("NEGATIVE: a figure that can mean two things is asked about, not judged", () => {
    render(<ZeroDataEntryExample />);
    type("الإجمالي المكتوب في الفاتورة", "1.380");
    expect(verdict().textContent).toContain("اكتب المبلغ مثل 1,200");
    expect(verdict().getAttribute("data-verdict")).toBe("unread");
  });
});
