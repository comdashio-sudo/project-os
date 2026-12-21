// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Extraction, ExtractField } from "@shared/investExtract";
import { InvestStudyImport } from "./InvestStudyImport";

// DASHIO Invest, step 6 on screen: choose a study file, see that it was read and what was found with where, then one button puts the figures
// in the form and says what to press next. The server's answer is stood in for. Synthetic figures only.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en", data: undefined as unknown, isPending: false, error: null as unknown, mutate: vi.fn(), reset: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { investSimulator: { extract: { useMutation: () => ({ mutate: state.mutate, reset: state.reset, data: state.data, isPending: state.isPending, error: state.error }) } } } }));
afterEach(() => { cleanup(); state.data = undefined; state.isPending = false; state.error = null; state.language = "ar"; state.mutate.mockClear(); state.reset.mockClear(); });

const labels = { landArea: "مساحة الأرض", builtArea: "مسطح البناء", sellableArea: "المساحة القابلة للبيع", salePricePerM2: "سعر البيع", constructionCostPerM2: "تكلفة البناء", softCostPercent: "التكاليف غير المباشرة", landPrice: "ثمن الأرض", durationMonths: "مدة التطوير", debtPercent: "نسبة التمويل البنكي", annualRatePercent: "معدل التمويل السنوي", financingFeePercent: "رسوم التمويل", targetMarginPercent: "الهامش الصافي المستهدف" } as Record<ExtractField, string>;
const show = (_field: ExtractField, value: number) => `[${value}]`;
const found: Extraction = {
  proposals: [
    { field: "landPrice", value: 22_000_000, label: "ثمن الأرض", source: "B8", check: "ok" },
    { field: "debtPercent", value: 50, label: "نسبة التمويل", source: "B10", check: "converted" },
    { field: "durationMonths", value: 30.5, label: "المدة بالأشهر", source: "B9", check: "look" },
  ],
  missing: ["targetMarginPercent"], rowsRead: 14,
};
const file = (size: number, name = "study.xlsx") => new File([new Uint8Array(size)], name);

describe("DASHIO Invest: read an existing study (step 6)", () => {
  it("sends the chosen file by name and content, and says it is reading", async () => {
    render(<InvestStudyImport labels={labels} show={show} onApply={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("اختر ملف الدراسة"), { target: { files: [file(4)] } });
    await waitFor(() => expect(state.mutate).toHaveBeenCalledWith({ fileName: "study.xlsx", fileBase64: "AAAAAA==" }));
    cleanup(); state.isPending = true;
    render(<InvestStudyImport labels={labels} show={show} onApply={vi.fn()} />);
    expect(screen.getByRole("status").textContent).toContain("نقرأ الملف…");
  });

  it("refuses a file over 3 MB on the device, with its size and the limit, and sends nothing", async () => {
    render(<InvestStudyImport labels={labels} show={show} onApply={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("اختر ملف الدراسة"), { target: { files: [file(3 * 1024 * 1024 + 1)] } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/والحد/));
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("confirms the read, lists each figure with where it was found and its check, names what is missing, and puts the figures in the form on one button", () => {
    state.data = found;
    const onApply = vi.fn();
    render(<InvestStudyImport labels={labels} show={show} onApply={onApply} />);
    expect(screen.getByText("تمت القراءة: وجدنا 3 من 12 رقماً. راجعها ثم ضعها في النموذج.")).toBeTruthy();
    expect(screen.getByText("[22000000]")).toBeTruthy();
    expect(screen.getByText("من: «ثمن الأرض» (B8)")).toBeTruthy();
    expect(screen.getByText("حوّلناه")).toBeTruthy();
    expect(screen.getByText("راجعه")).toBeTruthy();
    expect(screen.getByText("لم نجد: الهامش الصافي المستهدف. تبقى قيمته الحالية في النموذج.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ضع الأرقام في النموذج" }));
    expect(onApply).toHaveBeenCalledWith({ landPrice: 22_000_000, debtPercent: 50, durationMonths: 30.5 });
    expect(screen.getByText("وُضعت 3 أرقام في النموذج. راجعها ثم اضغط «احسب النتائج».")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "ضع الأرقام في النموذج" })).toBeNull();
  });

  it("says plainly when a file holds no study figures, and works in English", () => {
    state.data = { proposals: [], missing: Object.keys(labels), rowsRead: 3 };
    render(<InvestStudyImport labels={labels} show={show} onApply={vi.fn()} />);
    expect(screen.getByText(/لم نجد أرقام دراسة جدوى/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "ضع الأرقام في النموذج" })).toBeNull();
    cleanup(); state.language = "en"; state.data = found;
    render(<InvestStudyImport labels={labels} show={show} onApply={vi.fn()} />);
    expect(screen.getByText("Read: 3 of 12 figures found. Check them, then put them in the form.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Put the figures in the form" })).toBeTruthy();
  });
});
