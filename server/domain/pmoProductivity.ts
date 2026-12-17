// Q-103 (batch 3b): the PMO board's productivity summary per project, for a period, from the #762 report (server/activityProductivity.ts →
// shared/activityProductivity.ts). Pure: no database. Formulas in docs/PMO_FORMULAS.md.
//
// Productivity is a quantity per hour in each activity's own unit (m² per worker-hour, m³ per equipment-hour…), so activities are never added
// together across a project: the summary counts them (measured, with a target, below target, with incomplete data) and names the activity furthest
// below its target, with its own figures and unit. A project with no counted daily report in the period has no figure, and says so.
import type { MeasureUnit, ProductivityRow, ResourceFigure } from "../../shared/activityProductivity";

export type PmoProductivityActivity = ProductivityRow & { name: string; nameEn: string | null };

export type ResourceSummary = {
  /** activities with a figure: a quantity and hours in the same report at least once */
  measured: number;
  /** of those, activities with a target set */
  withTarget: number;
  /** of those, activities whose actual is under the target */
  belowTarget: number;
  /** activities with at least one report that had a quantity and no hours, or hours and no quantity («بيانات غير مكتملة») */
  incomplete: number;
  /** the measured activity furthest below its target (lowest variance %); null when none is below */
  worst: { activityCode: string; name: string; nameEn: string | null; measureUnit: MeasureUnit | null; actual: number; target: number; variancePercent: number } | null;
};

export type PmoProductivitySummary = { activities: number; labour: ResourceSummary; equipment: ResourceSummary; reason: "no_reports" | null };

function summarise(rows: PmoProductivityActivity[], of: (row: ProductivityRow) => ResourceFigure): ResourceSummary {
  let measured = 0, withTarget = 0, belowTarget = 0, incomplete = 0;
  let worst: ResourceSummary["worst"] = null;
  for (const row of rows) {
    const figure = of(row);
    if (figure.reportsWithoutHours + figure.reportsWithoutQuantity > 0) incomplete += 1;
    if (figure.actual === null) continue;
    measured += 1;
    if (figure.target === null) continue;
    withTarget += 1;
    if (figure.variance === null || figure.variance >= 0 || figure.variancePercent === null) continue;
    belowTarget += 1;
    if (!worst || figure.variancePercent < worst.variancePercent || (figure.variancePercent === worst.variancePercent && row.activityCode < worst.activityCode)) {
      worst = { activityCode: row.activityCode, name: row.name, nameEn: row.nameEn, measureUnit: row.measureUnit, actual: figure.actual, target: figure.target, variancePercent: figure.variancePercent };
    }
  }
  return { measured, withTarget, belowTarget, incomplete, worst };
}

export function pmoProductivityOf(rows: PmoProductivityActivity[]): PmoProductivitySummary {
  return { activities: rows.length, labour: summarise(rows, row => row.labour), equipment: summarise(rows, row => row.equipment), reason: rows.length ? null : "no_reports" };
}
