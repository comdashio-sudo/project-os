import { describe, expect, it } from "vitest";
import { classifyQuestion, draftForAction, emptyReply, scheduleConfidence } from "./productAgent";

describe("Q-104: classifying a question", () => {
  it("a delay, an exception and a freshness question, in Arabic and in English", () => {
    expect(classifyQuestion("ما المشاريع المتأخرة؟")).toEqual({ kind: "intent", intent: "schedule_delays" });
    expect(classifyQuestion("which projects are behind schedule")).toEqual({ kind: "intent", intent: "schedule_delays" });
    expect(classifyQuestion("ما الذي يحتاج قرارًا اليوم")).toEqual({ kind: "intent", intent: "today_exceptions" });
    expect(classifyQuestion("any critical risk today?")).toEqual({ kind: "intent", intent: "today_exceptions" });
    expect(classifyQuestion("هل بيانات الجدول قديمة؟")).toEqual({ kind: "intent", intent: "data_freshness" });
    expect(classifyQuestion("is the data stale")).toEqual({ kind: "intent", intent: "data_freshness" });
  });
  it("a request to act is an action, not a question — in either language", () => {
    expect(classifyQuestion("ارسل تقرير التأخير إلى المدير")).toEqual({ kind: "action", action: "send_message" });
    expect(classifyQuestion("send the delay report to the minister")).toEqual({ kind: "action", action: "send_message" });
    expect(classifyQuestion("اعتمد التكلفة")).toEqual({ kind: "action", action: "approve" });
    expect(classifyQuestion("can you approve the cost lines")).toEqual({ kind: "action", action: "approve" });
    expect(classifyQuestion("ادع مهندسًا جديدًا")).toEqual({ kind: "action", action: "invite" });
    expect(classifyQuestion("delete the late activities")).toEqual({ kind: "action", action: "delete" });
    expect(classifyQuestion("update the forecast finish")).toEqual({ kind: "action", action: "change_data" });
    expect(classifyQuestion("عدّل تاريخ الإنهاء")).toEqual({ kind: "action", action: "change_data" });
  });
  it("a question that merely CONTAINS an action word stays a question", () => {
    expect(classifyQuestion("when was the schedule last updated")).toEqual({ kind: "intent", intent: "data_freshness" });
    expect(classifyQuestion("ما آخر تحديث لبيانات الجدول")).toEqual({ kind: "intent", intent: "data_freshness" });
  });
  it("Q-105: the Arabic imperatives «حدّث», «غيّر» and «بدّل» are requests to change data — and only as the first word («ماذا حدث» stays a question)", () => {
    expect(classifyQuestion("حدّث تاريخ الإنهاء المتوقع")).toEqual({ kind: "action", action: "change_data" });
    expect(classifyQuestion("غيّر حالة النشاط إلى مكتمل")).toEqual({ kind: "action", action: "change_data" });
    expect(classifyQuestion("بدّل مدير المشروع")).toEqual({ kind: "action", action: "change_data" });
    expect(classifyQuestion("ماذا حدث للمشاريع المتأخرة")).toEqual({ kind: "intent", intent: "schedule_delays" });
    expect(classifyQuestion("ما المشاريع غير المحدثة")).not.toMatchObject({ kind: "action" });
  });
  it("a question it cannot place is unknown, not guessed", () => {
    expect(classifyQuestion("what is the meaning of life")).toEqual({ kind: "unknown" });
    expect(classifyQuestion("كم ثمن الإسمنت")).toEqual({ kind: "unknown" });
  });
});

describe("Q-104: confidence only goes down", () => {
  const fresh = { dataDate: "2026-12-10", dataAgeDays: 2, stale: false, hasBaseline: true };
  it("every row dated, fresh and baselined = high", () => expect(scheduleConfidence([fresh, fresh])).toEqual({ confidence: "high", reasons: [] }));
  it("some row old = medium, and the reason is named", () => expect(scheduleConfidence([fresh, { ...fresh, stale: true, dataAgeDays: 40 }])).toEqual({ confidence: "medium", reasons: ["SOME_STALE"] }));
  it("a row without a baseline or without a data date lowers it to medium and names why", () => {
    expect(scheduleConfidence([fresh, { ...fresh, hasBaseline: false }])).toEqual({ confidence: "medium", reasons: ["MISSING_BASELINE"] });
    expect(scheduleConfidence([fresh, { ...fresh, dataDate: null, dataAgeDays: null, hasBaseline: false }])).toEqual({ confidence: "medium", reasons: ["NO_DATA_DATE", "MISSING_BASELINE"] });
  });
  it("every row old, or every row undated = low", () => {
    expect(scheduleConfidence([{ ...fresh, stale: true }, { ...fresh, stale: true }]).confidence).toBe("low");
    expect(scheduleConfidence([{ ...fresh, dataDate: null, dataAgeDays: null }]).confidence).toBe("low");
  });
  it("no rows, or a failed source = low with the reason; never high", () => {
    expect(scheduleConfidence([])).toEqual({ confidence: "low", reasons: ["NO_DATA"] });
    expect(scheduleConfidence([fresh], true)).toEqual({ confidence: "low", reasons: ["SOURCE_FAILED"] });
  });
});

describe("Q-104: a draft is text to review, never an action", () => {
  it("carries the request, needs approval and records that nothing ran", () => {
    expect(draftForAction("send_message", "  send   the report \n now ")).toEqual({ action: "send_message", text: "send the report now", requiresApproval: true, executed: false });
  });
  it("is capped, and every reply says executed: false", () => {
    expect(draftForAction("delete", "x".repeat(900)).text).toHaveLength(300);
    expect(emptyReply({}).executed).toBe(false);
  });
});
