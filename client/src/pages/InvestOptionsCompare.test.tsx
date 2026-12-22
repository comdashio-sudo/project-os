// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compareOptions } from "@shared/investOptions";
import { defaultCashflowOptions } from "@shared/investCashflow";
import { sampleInvestInput } from "@shared/investFeasibility";
import { InvestOptionsCompare } from "./InvestOptionsCompare";

// DASHIO Invest, step 3 on screen: three options with the project's figures as placeholders, one Compare button, the best named with its reason,
// an impossible option shown with why, and the comparison marked out of date when anything changes. The server's answer is stood in for. Synthetic figures only.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en", data: undefined as unknown, variables: undefined as unknown, isSuccess: false, mutate: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { investSimulator: { compare: { useMutation: () => ({ mutate: state.mutate, data: state.data, variables: state.variables, isPending: false, isSuccess: state.isSuccess, error: null }) } } } }));
afterEach(() => { cleanup(); state.data = undefined; state.variables = undefined; state.isSuccess = false; state.language = "ar"; state.mutate.mockClear(); });

const input = sampleInvestInput();
const cash = defaultCashflowOptions();
const defaults = [{ name: "كما أدخلته", changes: {} }, { name: "أرض أرخص 15%", changes: { landPrice: 18_700_000 } }, { name: "بيع 40% على الخارطة", changes: { offPlanPercent: 40 } }];

describe("DASHIO Invest: compare options (step 3)", () => {
  it("opens on three useful options and sends them with the project on one button", () => {
    render(<InvestOptionsCompare input={input} cash={cash} disabled={false} />);
    expect(screen.getByDisplayValue("أرض أرخص 15%")).toBeTruthy();
    expect(screen.getAllByText("فارغ = 5,200").length).toBe(3); // an empty field says which figure it takes
    fireEvent.click(screen.getByRole("button", { name: "قارن الخيارات" }));
    expect(state.mutate).toHaveBeenCalledWith({ data: input, cashflow: cash, options: defaults });
  });

  it("names the best option with its reason, marks it in the table, and says when the highest rate is elsewhere", () => {
    const options = [{ name: "big", changes: {} }, { name: "fast", changes: { durationMonths: 12, landPrice: 21_000_000, salePricePerM2: 4_500 } }];
    state.variables = { data: input, cashflow: cash, options: defaults };
    state.data = { kind: "sample", comparison: compareOptions(input, cash, options) };
    render(<InvestOptionsCompare input={input} cash={cash} disabled={false} />);
    expect(screen.getByText("تمت المقارنة. النتائج أدناه.")).toBeTruthy();
    expect(screen.getByText(/الأفضل: «big»، لأنه يعطي أعلى صافي قيمة حالية/)).toBeTruthy();
    expect(screen.getByText(/أعلى معدل عائد عند «fast»/)).toBeTruthy();
    const head = screen.getByRole("columnheader", { name: /big/ });
    expect(within(head).getByText("الأفضل")).toBeTruthy();
  });

  it("shows why an option is impossible, and that a changed figure makes the comparison out of date", () => {
    state.variables = { data: input, cashflow: cash, options: defaults };
    state.data = { kind: "sample", comparison: compareOptions(input, cash, [{ name: "bad", changes: { debtPercent: 140 } }]) };
    render(<InvestOptionsCompare input={input} cash={cash} disabled={false} />);
    expect(screen.getByText("نسبة التمويل البنكي القيمة خارج المدى الممكن.")).toBeTruthy();
    expect(screen.getByText("لا خيار رابح بهذه الأرقام.")).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(/^سعر البيع/)[0], { target: { value: "6000" } });
    expect(screen.getByText("غيّرت أرقاماً بعد المقارنة. اضغط «حدّث المقارنة» لترى الأرقام الجديدة.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "حدّث المقارنة" })).toBeTruthy();
  });

  it("is off while the project's own figures are wrong, and works in English", () => {
    state.language = "en";
    render(<InvestOptionsCompare input={input} cash={cash} disabled={true} />);
    expect((screen.getByRole("button", { name: "Compare options" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Fix the project's figures above first.")).toBeTruthy();
    expect(screen.getByDisplayValue("Land 15% cheaper")).toBeTruthy();
  });
});
