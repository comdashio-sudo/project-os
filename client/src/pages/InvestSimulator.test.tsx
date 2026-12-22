// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { previewOf } from "../../../server/investSimulatorService";
import { sampleInvestInput, simulateInvestment } from "@shared/investFeasibility";
import { buildCashflow, defaultCashflowOptions, stressedInput } from "@shared/investCashflow";
import InvestSimulator from "./InvestSimulator";

// D126-INVEST: the DASHIO Invest page. The server's answer is stood in for (the gates themselves are tested in server/investSimulatorService.test.ts);
// here: the page opens on the labelled sample, refuses impossible values beside the field without asking the server, reads Arabic-Indic digits,
// draws operating profit, financing and net profit apart, says when the figures on screen are older than the inputs, and keeps export closed
// for the sample and for a locked trial. Synthetic figures only.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", data: undefined as unknown, variables: undefined as unknown, mutate: vi.fn(), exportMutate: vi.fn(), extractData: undefined as unknown }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("./ProjectBaselineCashFlow", () => ({ saveBase64File: vi.fn() }));
vi.mock("./InvestOptionsCompare", () => ({ InvestOptionsCompare: () => null })); // tested on its own in InvestOptionsCompare.test.tsx
vi.mock("./InvestFollowUp", () => ({ InvestFollowUp: () => null })); // tested on its own in InvestFollowUp.test.tsx
vi.mock("@/lib/trpc", () => ({
  trpc: { investSimulator: {
    simulate: { useMutation: () => ({ mutate: state.mutate, data: state.data, variables: state.variables, isPending: false, error: null }) },
    export: { useMutation: () => ({ mutate: state.exportMutate, isPending: false, variables: undefined, error: null }) },
    compare: { useMutation: () => ({ mutate: vi.fn(), data: undefined, variables: undefined, isPending: false, isSuccess: false, error: null }) },
    extract: { useMutation: () => ({ mutate: vi.fn(), reset: vi.fn(), data: state.extractData, isPending: false, error: null }) },
  } },
}));

afterEach(() => { cleanup(); state.extractData = undefined; state.data = undefined; state.variables = undefined; state.language = "ar"; state.mutate.mockClear(); state.exportMutate.mockClear(); });
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;

describe("DASHIO Invest page (D126-INVEST)", () => {
  it("opens on the illustrative sample, labelled so, and sends the inputs to the server on calculate", () => {
    render(<InvestSimulator />);
    expect(screen.getByText("مثال توضيحي بأرقام مختلقة، لا يبدأ التجربة.")).toBeTruthy();
    expect(field(/^سعر البيع/).value).toBe("5200");
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج" }));
    expect(state.mutate).toHaveBeenCalledWith({ data: sampleInvestInput(), cashflow: defaultCashflowOptions() });
  });

  it("refuses an impossible value beside its field and does not ask the server", () => {
    render(<InvestSimulator />);
    fireEvent.change(field(/^المساحة القابلة للبيع/), { target: { value: "99999" } });
    expect(screen.getByText("المساحة القابلة للبيع لا تتجاوز مسطح البناء.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "احسب النتائج" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج" }));
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("reads a figure typed in Arabic-Indic digits", () => {
    render(<InvestSimulator />);
    fireEvent.change(field(/^سعر البيع/), { target: { value: "\u0665\u0660\u0660\u0660" } });
    expect(screen.queryByText("مثال توضيحي بأرقام مختلقة، لا يبدأ التجربة.")).toBeNull(); // no longer the sample
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج" }));
    expect(state.mutate).toHaveBeenCalledWith({ data: { ...sampleInvestInput(), salePricePerM2: 5000 }, cashflow: defaultCashflowOptions() });
  });

  it("draws a trial result with operating profit, financing and net profit apart, and export opens only from the server", () => {
    const data = { ...sampleInvestInput(), landPrice: 18_000_000 };
    state.variables = { data };
    state.data = { kind: "result", access: { state: "trial", endsAt: "2026-12-22T14:30:00.000Z" }, preview: previewOf(simulateInvestment(data)) };
    render(<InvestSimulator />);
    fireEvent.change(field(/^ثمن الأرض/), { target: { value: "18000000" } });
    expect(screen.getByText("الربح التشغيلي")).toBeTruthy();
    expect(screen.getByText("تكلفة التمويل")).toBeTruthy();
    expect(screen.getAllByText("الربح الصافي").length).toBeGreaterThan(0);
    expect(screen.getByText(/تنتهي التجربة/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "تصدير الأرقام CSV" }));
    expect(state.exportMutate).toHaveBeenCalledWith({ data, cashflow: defaultCashflowOptions(), format: "csv" });
    fireEvent.click(screen.getByRole("button", { name: "تقرير PDF للبنك" }));
    expect(state.exportMutate).toHaveBeenLastCalledWith({ data, cashflow: defaultCashflowOptions(), format: "pdf", language: "ar" });
  });

  it("says when the figures shown are older than the inputs, and closes export until recalculated", () => {
    const data = { ...sampleInvestInput(), landPrice: 18_000_000 };
    state.variables = { data };
    state.data = { kind: "result", access: { state: "trial", endsAt: null }, preview: previewOf(simulateInvestment(data)) };
    render(<InvestSimulator />);
    expect(screen.getByText("غيّرت أرقاماً بعد الحساب. اضغط «حدّث النتائج» لترى الأرقام الجديدة.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "حدّث النتائج" })).toBeTruthy(); // the one next step names what it does
    expect(screen.queryByText(/^تم الحساب/)).toBeNull(); // no "done" over figures that are out of date
    expect((screen.getByRole("button", { name: "تصدير الأرقام CSV" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("after calculating says it was done on whose figures, above the results (owner's bar: the person sees it worked)", () => {
    state.variables = { data: sampleInvestInput() };
    state.data = { kind: "sample", preview: previewOf(simulateInvestment(sampleInvestInput())) };
    render(<InvestSimulator />);
    expect(screen.getByText("تم الحساب على المثال. النتائج أدناه.")).toBeTruthy();
    cleanup();
    const data = { ...sampleInvestInput(), landPrice: 18_000_000 };
    state.variables = { data };
    state.data = { kind: "result", access: { state: "trial", endsAt: null }, preview: previewOf(simulateInvestment(data)) };
    render(<InvestSimulator />);
    fireEvent.change(field(/^ثمن الأرض/), { target: { value: "18000000" } });
    expect(screen.getByText("تم الحساب على أرقامك. النتائج أدناه.")).toBeTruthy();
  });

  it("draws what a bank reads from the monthly cash flow, and sends the cash-flow choices with the request", () => {
    const options = { ...defaultCashflowOptions(), offPlanPercent: 40 };
    state.variables = { data: sampleInvestInput(), cashflow: options };
    state.data = { kind: "sample", preview: previewOf(simulateInvestment(sampleInvestInput()), { base: buildCashflow(sampleInvestInput(), options), stress: buildCashflow(stressedInput(sampleInvestInput()), options) }) };
    render(<InvestSimulator />);
    fireEvent.change(field(/^المبيعات على الخارطة/), { target: { value: "40" } });
    expect(screen.getByText("معدل العائد الداخلي لرأس المال")).toBeTruthy();
    expect(screen.getByText("فوق العائد المطلوب")).toBeTruthy(); // the sample beats a 10% required return
    expect(screen.getByText("الشهر 30")).toBeTruthy(); // nothing comes back before the debt is repaid at completion
    expect(screen.getByText("التدفق النقدي حسب السنة")).toBeTruthy();
    expect(screen.getByText("قراءة مبدئية: يحتاج مراجعة قبل العرض")).toBeTruthy(); // the sample loses under its own stress case
    expect(screen.getByText("سيناريو الضغط يخسر.")).toBeTruthy();
    expect(screen.getByText(/يتحمل المشروع انخفاض سعر البيع حتى/)).toBeTruthy();
    expect(screen.getByText("تم الحساب على المثال. النتائج أدناه.")).toBeTruthy(); // the 40% sent is the 40% shown: not stale
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج" }));
    expect(state.mutate).toHaveBeenCalledWith({ data: sampleInvestInput(), cashflow: options });
  });

  it("refuses construction that would start after completion, beside its field", () => {
    render(<InvestSimulator />);
    fireEvent.change(field(/^التصميم والتراخيص قبل البناء/), { target: { value: "30" } });
    expect(screen.getByText("يجب أن يكون قبل نهاية مدة التطوير.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "احسب النتائج" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows how a typed figure was read, and why calculate is off when a field is wrong", () => {
    render(<InvestSimulator />);
    fireEvent.change(field(/^سعر البيع/), { target: { value: "٥٠٠٠" } });
    expect(screen.getByText("سيُحسب: 5,000")).toBeTruthy();
    fireEvent.change(field(/^المساحة القابلة للبيع/), { target: { value: "99999" } });
    expect(screen.getByText("صحّح الحقل المعلَّم بالأحمر قبل الحساب.")).toBeTruthy();
  });

  it("an ended trial shows no figures and says nothing is charged", () => {
    state.data = { kind: "locked", access: { state: "ended", endsAt: null } };
    state.variables = { data: sampleInvestInput() };
    render(<InvestSimulator />);
    expect(screen.getByText(/لا يُخصم أي مبلغ تلقائياً/)).toBeTruthy();
    expect(screen.queryByText("الربح التشغيلي")).toBeNull();
    expect((screen.getByRole("button", { name: "تصدير الأرقام CSV" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("figures read from a study go into the form on one button, show as typed, and are what calculate sends (step 6)", () => {
    state.extractData = { proposals: [{ field: "landPrice", value: 18_500_000, label: "Land price", source: "B8", check: "ok" }, { field: "debtPercent", value: 60, label: "Debt", source: "B10", check: "converted" }], missing: [], rowsRead: 9 };
    render(<InvestSimulator />);
    expect(screen.getByText("18,500,000 ريال")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ضع الأرقام في النموذج" }));
    expect(field(/^ثمن الأرض/).value).toBe("18500000");
    expect(field(/^نسبة التمويل البنكي/).value).toBe("60");
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج" }));
    expect(state.mutate).toHaveBeenCalledWith({ data: { ...sampleInvestInput(), landPrice: 18_500_000, debtPercent: 60 }, cashflow: defaultCashflowOptions() });
  });
});
