import { describe, expect, it } from "vitest";
import { investWeeklyEmail, summaryDue, WEEKLY_SUMMARY_GAP_MS } from "./investWeeklySummary";

// The weekly e-mail of a kept Dashio Invest study: Arabic then English, one line per study, nothing when no study is in it, and at most one in seven days.
describe("Dashio Invest weekly summary e-mail", () => {
  const north = { name: "North plot", planVerdict: "go" as const, nowVerdict: "review" as const, netProfitChange: -3_978_000, warnings: 2, asOfMonth: 8 };

  it("says, in both languages, how the latest follow-up reads beside the plan, how far the profit moved and how many warnings stand", () => {
    const mail = investWeeklyEmail({ studies: [north], link: "https://app.example.test/invest" })!;
    expect(mail.subject).toBe("ملخص Dashio Invest الأسبوعي (1) | Dashio Invest weekly summary (1)");
    expect(mail.text).toContain("• North plot (حتى الشهر 8): الآن تحتاج مراجعة والخطة مجدية · الربح المتوقع أقل من الخطة بـ 3,978,000 ريال · تنبيهان.");
    expect(mail.text).toContain("• North plot (to month 8): now needs a review, the plan viable · expected profit SAR 3,978,000 below the plan · 2 warnings.");
    expect(mail.text.indexOf("ملخصك الأسبوعي")).toBeLessThan(mail.text.indexOf("Your weekly"));
    expect(mail.text).toContain("فتح Dashio Invest: https://app.example.test/invest");
    expect(mail.text).toContain("لإيقاف هذا الملخص");
    expect(mail.text).toContain("To stop this summary");
    expect(mail.html).toContain('dir="rtl"');
    expect(mail.html).toContain('dir="ltr"');
  });

  it("names a study with no follow-up yet, an unchanged profit, one warning, and escapes what the person typed", () => {
    const mail = investWeeklyEmail({ studies: [
      { name: "<b>Plot</b>", planVerdict: "no", nowVerdict: null, netProfitChange: null, warnings: 0, asOfMonth: null },
      { ...north, name: "South", netProfitChange: 0.4, warnings: 1 },
    ], link: null })!;
    expect(mail.text).toContain("• <b>Plot</b>: لا متابعة مسجّلة بعد. الخطة غير مجدية.");
    expect(mail.text).toContain("• <b>Plot</b>: no follow-up recorded yet. The plan is not viable.");
    expect(mail.text).toContain("الربح المتوقع كما في الخطة · تنبيه واحد");
    expect(mail.text).toContain("expected profit as planned · 1 warning.");
    expect(mail.html).not.toContain("<b>Plot</b>");
    expect(mail.html).toContain("&lt;b&gt;Plot&lt;/b&gt;");
    expect(mail.text).not.toContain("فتح Dashio Invest");
  });

  it("is nothing when no study is in it", () => {
    expect(investWeeklyEmail({ studies: [], link: null })).toBeNull();
  });

  it("is due only when switched on and none was sent in the last seven days", () => {
    const now = new Date("2026-12-22T04:00:00Z");
    expect(summaryDue({ weeklySummary: false, lastSummaryAt: null }, now)).toBe(false);
    expect(summaryDue({ weeklySummary: true, lastSummaryAt: null }, now)).toBe(true);
    expect(summaryDue({ weeklySummary: true, lastSummaryAt: new Date(now.getTime() - WEEKLY_SUMMARY_GAP_MS + 60_000) }, now)).toBe(false);
    expect(summaryDue({ weeklySummary: true, lastSummaryAt: new Date(now.getTime() - WEEKLY_SUMMARY_GAP_MS) }, now)).toBe(true);
  });
});
