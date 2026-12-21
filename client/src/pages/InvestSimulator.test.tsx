// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { previewOf } from "../../../server/investSimulatorService";
import { sampleInvestInput, simulateInvestment } from "@shared/investFeasibility";
import InvestSimulator from "./InvestSimulator";

// D126-INVEST: the DASHIO Invest page. The server's answer is stood in for (the gates themselves are tested in server/investSimulatorService.test.ts);
// here: the page opens on the labelled sample, refuses impossible values beside the field without asking the server, reads Arabic-Indic digits,
// draws operating profit, financing and net profit apart, says when the figures on screen are older than the inputs, and keeps export closed
// for the sample and for a locked trial. Synthetic figures only.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", data: undefined as unknown, variables: undefined as unknown, mutate: vi.fn(), exportMutate: vi.fn() }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("./ProjectBaselineCashFlow", () => ({ saveBase64File: vi.fn() }));
vi.mock("@/lib/trpc", () => ({
  trpc: { investSimulator: {
    simulate: { useMutation: () => ({ mutate: state.mutate, data: state.data, variables: state.variables, isPending: false, error: null }) },
    export: { useMutation: () => ({ mutate: state.exportMutate, isPending: false, error: null }) },
  } },
}));

afterEach(() => { cleanup(); state.data = undefined; state.variables = undefined; state.language = "ar"; state.mutate.mockClear(); state.exportMutate.mockClear(); });
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;

describe("DASHIO Invest page (D126-INVEST)", () => {
  it("opens on the illustrative sample, labelled so, and sends the inputs to the server on calculate", () => {
    render(<InvestSimulator />);
    expect(screen.getByText("مثال توضيحي بأرقام مختلقة، لا يبدأ التجربة.")).toBeTruthy();
    expect(field(/^سعر البيع/).value).toBe("5200");
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج" }));
    expect(state.mutate).toHaveBeenCalledWith({ data: sampleInvestInput() });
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
    expect(state.mutate).toHaveBeenCalledWith({ data: { ...sampleInvestInput(), salePricePerM2: 5000 } });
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
    fireEvent.click(screen.getByRole("button", { name: "تصدير النتائج" }));
    expect(state.exportMutate).toHaveBeenCalledWith({ data });
  });

  it("says when the figures shown are older than the inputs, and closes export until recalculated", () => {
    const data = { ...sampleInvestInput(), landPrice: 18_000_000 };
    state.variables = { data };
    state.data = { kind: "result", access: { state: "trial", endsAt: null }, preview: previewOf(simulateInvestment(data)) };
    render(<InvestSimulator />);
    expect(screen.getByText("غيّرت أرقاماً بعد الحساب. اضغط «حدّث النتائج» لترى الأرقام الجديدة.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "حدّث النتائج" })).toBeTruthy(); // the one next step names what it does
    expect(screen.queryByText(/^تم الحساب/)).toBeNull(); // no "done" over figures that are out of date
    expect((screen.getByRole("button", { name: "تصدير النتائج" }) as HTMLButtonElement).disabled).toBe(true);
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
    expect((screen.getByRole("button", { name: "تصدير النتائج" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
