import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// 2026-12-17: on a 390px phone the schedule screens and the daily report had buttons at 36px (the design-system Button's `size="sm"` is min-h-9,
// and its utility class beats the 44px touch rule of index.css). The strict UI audit rule is 44px (docs/UI_AUDIT.md, tests/ui/audit.mjs).
// Every small Button on these screens carries min-h-11, and no control on them is drawn with a fixed height under 44px.
const files = [
  "pages/LiveSchedule.tsx",
  "components/ScheduleActivityPlan.tsx",
  "components/ScheduleBaselineAdopt.tsx",
  "components/ScheduleStageMapping.tsx",
  "components/ScheduleFromWorks.tsx",
  "components/ScheduleCompare.tsx",
  "pages/SiteDailyReport.tsx",
  "components/dailyReport/SiteWeatherAndVoice.tsx",
  "components/dailyReport/ApprovalSections.tsx",
  "components/dailyReport/DailyRangeExport.tsx",
  "components/dailyReport/ReportCorrections.tsx",
  "components/dailyReport/ReportLayout.tsx",
  "components/dailyReport/ReportSections.tsx",
  "components/dailyReport/SectionOnlyReport.tsx",
];
const source = (file: string) => readFileSync(join(__dirname, "..", file), "utf8");
/** Each opening tag of a control: `<Button …>`, `<button …>`, `<a …>`, `<input …>`, read up to the `>` that closes it (braces counted). */
function controlTags(text: string) {
  const tags: string[] = [];
  for (const match of Array.from(text.matchAll(/<(Button|button|a|input|select)\b/g))) {
    let depth = 0; let end = match.index!;
    for (; end < text.length; end++) { const ch = text[end]; if (ch === "{") depth++; else if (ch === "}") depth--; else if (ch === ">" && depth === 0 && text[end - 1] !== "=") break; }
    tags.push(text.slice(match.index!, end + 1));
  }
  return tags;
}

describe("schedule and daily report: touch targets of 44px on a phone", () => {
  it.each(files)("%s: every size=\"sm\" Button carries min-h-11", file => {
    const small = controlTags(source(file)).filter(tag => /size="sm"/.test(tag));
    for (const tag of small) expect(tag, tag.slice(0, 160)).toMatch(/\bmin-h-11\b/);
  });
  it.each(files)("%s: no control is drawn with a fixed height or minimum under 44px", file => {
    for (const tag of controlTags(source(file))) expect(tag, tag.slice(0, 160)).not.toMatch(/\b(?:h-(?:6|7|8|9|10)|min-h-(?:6|7|8|9|10)|size-(?:6|7|8|9|10))\b(?![\w-])/);
  });
  it("the check reads the tags (negative: a size=\"sm\" Button without min-h-11 is caught)", () => {
    const tags = controlTags('<div><Button size="sm" onClick={() => go(a > b)}>x</Button><Button size="sm" className="min-h-11">y</Button></div>');
    expect(tags).toHaveLength(2);
    expect(tags.filter(tag => /size="sm"/.test(tag) && !/\bmin-h-11\b/.test(tag))).toHaveLength(1);
  });
});
