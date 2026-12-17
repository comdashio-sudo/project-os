/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-104: the analysis assistant's panel. Every answer must show its source and data date, its confidence (lowered, with the reason), a next step the
// person takes themselves, and a request to ACT must show a draft that says nothing was done. No money, no execute button. Three languages.
const h = vi.hoisted(() => ({ language: "en" as "ar" | "en" | "ur", reply: undefined as unknown, error: null as unknown, fetching: false, inputs: [] as Array<{ tenantId: string; question: string }> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en", setLanguage: () => undefined }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: (error: { message: string }) => `localized:${error.message}` }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: { agent: { ask: { useQuery: (input: { tenantId: string; question: string }, options: { enabled: boolean }) => { h.inputs.push(input); return { data: options.enabled ? h.reply : undefined, error: options.enabled ? h.error : null, isFetching: h.fetching, refetch: () => undefined }; } } } } }));
import { ProductAgentPanel } from "./ProductAgentPanel";

const base = { kind: "answer", intent: "schedule_delays", headline: { code: "DELAYS_FOUND", count: 1, total: 2 }, items: [{ projectId: "p1", code: "P-01", name: "Synthetic villas", kind: "delay_days", value: 10, asOf: "2026-12-09T00:00:00.000Z", link: { href: "/pmo/t1" } }],
  sources: [{ id: "dashboards.pmoSchedule", asOf: "2026-12-09T00:00:00.000Z" }], confidence: "medium", confidenceReasons: ["NO_DATA_DATE", "MISSING_BASELINE"], nextStep: "OPEN_PMO_BOARD", unavailableReason: null, draft: null, executed: false };
const ask = (question: string) => {
  const view = render(<ProductAgentPanel tenantId="t1" />);
  fireEvent.change(view.container.querySelector("input")!, { target: { value: question } });
  fireEvent.submit(view.container.querySelector("form")!);
  return view;
};
beforeEach(() => { h.language = "en"; h.reply = base; h.error = null; h.fetching = false; h.inputs = []; });
afterEach(() => cleanup());

describe("ProductAgentPanel", () => {
  it("asks nothing until a question is asked, then asks exactly that question for this company", () => {
    const view = render(<ProductAgentPanel tenantId="t1" />);
    expect(view.container.querySelector("[data-agent-reply]")).toBeNull();
    fireEvent.change(view.container.querySelector("input")!, { target: { value: "Which projects are late?" } });
    fireEvent.submit(view.container.querySelector("form")!);
    expect(h.inputs.at(-1)).toEqual({ tenantId: "t1", question: "Which projects are late?" });
  });
  it("an answer shows its count, the project, the days, the source with its data date, the confidence with the reasons, and the next step", () => {
    ask("late");
    const text = document.querySelector("[data-product-agent]")!.textContent!;
    expect(text).toContain("1 / 2"); expect(text).toContain("P-01"); expect(text).toContain("behind the baseline by 10 days");
    expect(document.querySelector("[data-agent-sources]")!.textContent).toContain("Schedule comparison (PMO)");
    expect(document.querySelector("[data-agent-sources]")!.textContent).toMatch(/2026/);
    expect(document.querySelector("[data-agent-confidence='medium']")!.textContent).toContain("some projects have no data date");
    expect(text).toContain("Review these projects on the PMO board");
    expect(document.querySelector("a[href='/pmo/t1']")).not.toBeNull();
  });
  it("Q-105: the confidence reasons are joined with the language's own comma — «, » in English, «، » in Arabic", () => {
    ask("late");
    const english = document.querySelector("[data-agent-confidence]")!.textContent!;
    expect(english).toMatch(/no data date, some projects/); expect(english).not.toContain("،");
    cleanup(); h.language = "ar"; ask("late");
    expect(document.querySelector("[data-agent-confidence]")!.textContent).toContain("، ");
  });
  it("a request to act shows a draft that says nothing was done, and the panel offers no way to execute", () => {
    h.reply = { ...base, kind: "refused_action", intent: null, items: [], sources: [], draft: { action: "send_message", text: "send the report to the minister", requiresApproval: true, executed: false }, nextStep: "REVIEW_DRAFT" };
    ask("send the report to the minister");
    const draft = document.querySelector("[data-agent-draft]")!.textContent!;
    expect(draft).toContain("Draft for review — nothing was done"); expect(draft).toContain("send the report to the minister");
    expect(draft).toContain("I cannot send, change, approve, invite or delete");
    const labels = Array.from(document.querySelectorAll("button")).map(button => button.textContent);
    expect(labels.some(label => /send|approve|confirm|execute|delete|invite/i.test(label ?? ""))).toBe(false);
  });
  it("an unavailable source says «not available» and why — it never shows a count", () => {
    h.reply = { ...base, kind: "unavailable", items: [], sources: [], headline: { code: "NONE", count: 0, total: 0 }, confidence: "low", confidenceReasons: ["SOURCE_FAILED"], unavailableReason: "SOURCE_FAILED", nextStep: "RETRY_LATER" };
    ask("late");
    const text = document.querySelector("[data-product-agent]")!.textContent!;
    expect(text).toContain("Not available: the source could not be read now"); expect(text).toContain("Low"); expect(text).toContain("the source could not be read");
    expect(document.querySelector("[data-agent-reply] ul")).toBeNull();
  });
  it("no permission is told plainly with whom to ask", () => {
    h.reply = { ...base, kind: "unavailable", items: [], sources: [], confidence: "low", confidenceReasons: [], unavailableReason: "NO_PERMISSION", nextStep: "ASK_ADMIN_ACCESS" };
    ask("late");
    expect(document.querySelector("[data-product-agent]")!.textContent).toContain("you do not have access to this data");
    expect(document.querySelector("[data-product-agent]")!.textContent).toContain("Ask the company admin");
  });
  it("an exception answer words the project's exception in the person's language, never a raw code", () => {
    h.reply = { ...base, intent: "today_exceptions", headline: { code: "EXCEPTIONS_FOUND", count: 1, total: 1 }, items: [{ projectId: "p1", code: "P-01", name: "Synthetic villas", kind: "critical:high_risk", value: null, asOf: null, link: { href: "/pmo/t1" } }], sources: [{ id: "dashboards.pmoTodayExceptions", asOf: "2026-12-12T10:00:00.000Z" }], confidence: "high", confidenceReasons: [] };
    ask("exceptions today");
    const text = document.querySelector("[data-product-agent]")!.textContent!;
    expect(text).toContain("high risk"); expect(text).not.toContain("critical:high_risk"); expect(text).not.toContain("high_risk");
  });
  it("a source with no data date says so instead of a date", () => {
    h.reply = { ...base, sources: [{ id: "dashboards.pmoSchedule", asOf: null }] };
    ask("late");
    expect(document.querySelector("[data-agent-sources]")!.textContent).toContain("no data date");
  });
  it("a failing request shows the localized error with a retry, not a blank panel", () => {
    h.reply = undefined; h.error = new Error("PROJECT_OS_REQUEST_FAILED");
    ask("late");
    expect(document.querySelector("[role='alert']")!.textContent).toContain("localized:PROJECT_OS_REQUEST_FAILED");
  });
  it("Arabic and Urdu: the title, the confidence word and the draft notice are in the language, RTL text intact", () => {
    h.language = "ar"; ask("ما المتأخر");
    let text = document.querySelector("[data-product-agent]")!.textContent!;
    expect(text).toContain("مساعد التحليل"); expect(text).toContain("متوسطة"); expect(text).toContain("بلا تاريخ بيانات");
    cleanup(); h.language = "ur"; h.reply = { ...base, kind: "refused_action", items: [], sources: [], draft: { action: "delete", text: "x", requiresApproval: true, executed: false }, nextStep: "REVIEW_DRAFT" }; ask("حذف");
    text = document.querySelector("[data-product-agent]")!.textContent!;
    expect(text).toContain("تجزیاتی معاون"); expect(text).toContain("کچھ نہیں کیا گیا");
  });
  it("the three suggested questions ask themselves, in the person's language", () => {
    h.language = "ar"; const view = render(<ProductAgentPanel tenantId="t1" />);
    fireEvent.click(Array.from(view.container.querySelectorAll("button")).find(button => button.textContent === "ما المشاريع المتأخرة؟")!);
    expect(h.inputs.at(-1)!.question).toBe("ما المشاريع المتأخرة؟");
  });
});
