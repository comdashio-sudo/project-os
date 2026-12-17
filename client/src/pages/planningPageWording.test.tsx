/** @vitest-environment node */
// Q-64 (d): the planning page's remaining texts and amounts. Fails on the old code: the cash-flow summary and the latest EVM printed raw numbers (no currency,
// no thousands separators), and two notes spoke the team's internal language («this batch», «the aggregation engine», «explicit zero values»).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatPlanningAmount } from "@/lib/planningControl";

const source = readFileSync(join(__dirname, "ProjectControls.tsx"), "utf8");

describe("planning page wording and amounts (Q-64 (d))", () => {
  it("every amount of the cash-flow summary and the latest EVM goes through the project's currency format", () => {
    for (const field of ["plannedBudget", "actualCost", "committedAmount", "remainingBudget"]) {
      expect(source, field).toContain(`{money(data.cashFlow.${field})}`);
      expect(source, field).not.toMatch(new RegExp(`\\{data\\.cashFlow\\.${field}\\}`));
    }
    for (const field of ["eac", "vac"]) expect(source, field).toContain(`{money(data.latestEvm.${field})}`);
    expect(formatPlanningAmount(294155558.44, "", "ar")).not.toMatch(/\.44/);
    expect(formatPlanningAmount(294155558.44, "", "en")).toContain("294,155,558");
  });
  it("NEGATIVE: none of the internal phrases is left on the page, in any of the three languages", () => {
    for (const phrase of ["في هذه الدفعة", "محرك التجميع", "بقيم صفرية معلنة", "لا تدّعي الواجهة", "in this batch", "aggregation engine", "explicit zero values", "does not claim", "اس مرحلے میں", "انجن مکمل", "واضح صفر", "فجوات البيانات", "الناقص: لقطة", "قراءة مشتقة"]) expect(source, phrase).not.toContain(phrase);
  });
});
