// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultCashflowOptions } from "@shared/investCashflow";
import { sampleInvestInput } from "@shared/investFeasibility";
import { monitorStudy, plannedActuals } from "@shared/investMonitor";
import { InvestFollowUp } from "./InvestFollowUp";

// DASHIO Invest, step 7 on screen: the facts so far, one button to read the study on them, the plan beside the facts with what moved and what to watch,
// a kept study opened back into the form, a follow-up recorded on it, and delete asked first. The server's answers are stood in for, computed by the real
// engine (shared/investMonitor.ts). Synthetic figures only.
const plan = sampleInvestInput();
const cash = defaultCashflowOptions();
const facts = { ...plannedActuals(plan), asOfMonth: 8, soldArea: 7_650, soldValue: 7_650 * 4_680 };
const engine = monitorStudy(plan, cash, facts);
const summary = { plan: engine.plan, now: engine.now, change: engine.change, drivers: engine.drivers, sales: engine.sales, spend: engine.spend, warnings: engine.warnings, revised: { salePricePerM2: engine.revised.salePricePerM2, constructionCostPerM2: engine.revised.constructionCostPerM2, durationMonths: engine.revised.durationMonths } };
const studyId = "11111111-1111-4111-8111-111111111111";

const state = vi.hoisted(() => ({
  language: "ar" as "ar" | "en",
  list: [] as unknown[], monitor: { data: undefined as unknown, variables: undefined as unknown, isSuccess: false, mutate: vi.fn(), reset: vi.fn() },
  save: { data: undefined as unknown, mutate: vi.fn() }, record: { data: undefined as unknown, mutate: vi.fn() }, remove: { mutate: vi.fn() },
  weekly: { data: undefined as unknown, variables: undefined as unknown, mutate: vi.fn() },
  fetchStudy: vi.fn(), invalidate: vi.fn(),
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ investSimulator: { listStudies: { invalidate: state.invalidate }, getStudy: { fetch: state.fetchStudy } } }),
  investSimulator: {
    listStudies: { useQuery: () => ({ data: state.list, isError: false, error: null }) },
    monitor: { useMutation: () => ({ ...state.monitor, isPending: false, error: null }) },
    saveStudy: { useMutation: () => ({ ...state.save, isPending: false, error: null }) },
    addStudyCheck: { useMutation: () => ({ ...state.record, isPending: false, error: null }) },
    deleteStudy: { useMutation: () => ({ ...state.remove, isPending: false, error: null }) },
    setWeeklySummary: { useMutation: () => ({ ...state.weekly, isPending: false, isError: false, error: null }) },
  },
} }));
afterEach(() => {
  cleanup(); state.language = "ar"; state.list = [];
  state.monitor.data = undefined; state.monitor.variables = undefined; state.monitor.isSuccess = false; state.monitor.mutate.mockClear();
  state.save.data = undefined; state.save.mutate.mockClear(); state.record.data = undefined; state.record.mutate.mockClear(); state.remove.mutate.mockClear(); state.fetchStudy.mockReset();
  state.weekly.data = undefined; state.weekly.variables = undefined; state.weekly.mutate.mockClear();
});
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("DASHIO Invest: following the project (step 7)", () => {
  it("sends the facts typed, with the plan, on one button; a fact that cannot be true is refused beside its field", () => {
    const onOpen = vi.fn();
    render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={onOpen} />);
    type(/^الشهر الذي وصلت إليه/, "8"); type(/^المساحة المباعة/, "7650"); type(/^قيمة عقود البيع/, String(7_650 * 4_680));
    fireEvent.click(screen.getByRole("button", { name: "اقرأ الدراسة على الواقع" }));
    expect(state.monitor.mutate).toHaveBeenCalledWith({ data: plan, cashflow: cash, actuals: facts });
    type(/^المساحة المباعة/, "99999");
    expect(screen.getByText("المساحة المباعة أكبر من المساحة القابلة للبيع في الدراسة.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "اقرأ الدراسة على الواقع" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows that it was read, the plan beside the facts, what moved the profit and what to watch", () => {
    state.monitor.data = { kind: "result", access: { state: "trial", endsAt: null }, monitor: summary };
    state.monitor.variables = { data: plan, cashflow: cash, actuals: plannedActuals(plan) }; // what the screen holds before typing
    state.monitor.isSuccess = true;
    render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={vi.fn()} />);
    expect(screen.getByText("تمت القراءة على الواقع. النتيجة أدناه.")).toBeTruthy();
    // the signed figure is isolated left to right, so in Arabic its minus stays in front of the digits (investFormat.ts)
    expect(screen.getByText("تغيّر الربح الصافي عن الخطة: \u2066−3,978,000\u2069 ريال.")).toBeTruthy();
    expect(screen.getByText("البيع المحقق 4,680 ريال للمتر، والخطة 5,200.")).toBeTruthy();
    expect(screen.getByText(/سعر البيع المحقق/)).toBeTruthy();
    expect(screen.getByText(/المباع 50% من المساحة بقيمة عقوده/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /سجّل المتابعة/ })).toBeNull(); // nothing kept is open, so there is nothing to record on
  });

  it("opens a kept study into the form with its last facts, then records a follow-up on it", async () => {
    state.list = [{ id: studyId, name: "North plot", updatedAt: "2026-12-22T08:00:00Z", plan: { verdict: "review", netProfit: 1, equityIrrPercent: 12 }, latest: { checkedAt: "2026-12-22T08:00:00Z", asOfMonth: 8, verdict: "no", netProfitChange: -1, warnings: 2 } }];
    state.fetchStudy.mockResolvedValue({ id: studyId, name: "North plot", input: plan, cashflow: cash, checks: [{ actuals: facts }] });
    const onOpen = vi.fn();
    render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={onOpen} />);
    expect(screen.getByText("تنبيهان")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "افتح" }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(plan, cash));
    expect((screen.getByLabelText(/^المساحة المباعة/) as HTMLInputElement).value).toBe("7650");
    expect(screen.getByRole("button", { name: "احفظ التعديل على الدراسة" })).toBeTruthy();
    cleanup();
    state.monitor.data = { kind: "result", access: { state: "paid", endsAt: null }, monitor: summary };
    state.monitor.variables = { data: plan, cashflow: cash, actuals: facts };
    render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "افتح" }));
    const recordButton = await screen.findByRole("button", { name: "سجّل المتابعة على «North plot»" });
    fireEvent.click(recordButton);
    expect(state.record.mutate).toHaveBeenCalledWith({ studyId, actuals: facts, note: undefined });
  });

  it("keeping says plainly when it is locked; delete asks first and names the study; English reads the same", () => {
    state.save.data = { kind: "locked", access: { state: "trial", endsAt: null } };
    state.list = [{ id: studyId, name: "North plot", updatedAt: "2026-12-22T08:00:00Z", plan: { verdict: "go", netProfit: 1, equityIrrPercent: 12 }, latest: null }];
    render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={vi.fn()} />);
    expect(screen.getByText(/الحفظ والمتابعة الدورية يفتحان بعد تأكيد الشراء من الخادم/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "احذف" }));
    expect(screen.getByText("حذف «North plot»؟")).toBeTruthy();
    expect(state.remove.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "احذف" }).at(-1)!);
    expect(state.remove.mutate).toHaveBeenCalledWith({ studyId });
    cleanup(); state.language = "en";
    render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Read the study on the facts" })).toBeTruthy();
    expect(screen.getByText("My saved studies")).toBeTruthy();
  });

  it("switches the weekly e-mail of a kept study on its own row, and says what will happen, including when the platform sends no mail yet", () => {
    state.list = [{ id: studyId, name: "North plot", updatedAt: "2026-12-22T08:00:00Z", weeklySummary: false, plan: { verdict: "go", netProfit: 1, equityIrrPercent: 12 }, latest: null }];
    const { rerender } = render(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={() => undefined} />);
    const box = screen.getByRole("checkbox", { name: "ملخص أسبوعي بالبريد" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    expect(state.weekly.mutate).toHaveBeenCalledWith({ studyId, on: true });
    state.weekly.variables = { studyId, on: true };
    state.weekly.data = { kind: "saved", weeklySummary: true, mailOn: false };
    rerender(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={() => undefined} />);
    expect(screen.getByText("سيصلك كل أسبوع على بريدك ملخص «North plot»: قراءته الآن مقابل الخطة. أطفئه من هنا متى شئت. البريد لم يُشغَّل في المنصة بعد، فلن يُرسل شيء حتى يُشغَّل. اختيارك محفوظ.")).toBeTruthy();
    state.weekly.data = { kind: "saved", weeklySummary: false, mailOn: true };
    rerender(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={() => undefined} />);
    expect(screen.getByText("أوقفنا الملخص الأسبوعي لـ«North plot». لن يصلك عنه بريد.")).toBeTruthy();
    state.weekly.data = { kind: "locked", access: { state: "trial", endsAt: null } };
    rerender(<InvestFollowUp input={plan} cash={cash} disabled={false} onOpenStudy={() => undefined} />);
    expect(screen.queryByText(/سيصلك كل أسبوع/)).toBeNull();
  });
});
