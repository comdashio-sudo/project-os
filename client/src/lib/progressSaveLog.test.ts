// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildExportLayout } from "./excelExport";
import { progressSaveColumns, type ProgressSave } from "./progressSaveLog";

const copy = { at: "Saved at", actor: "Updated by", activity: "Activity", code: "Activity code", date: "Work date", changed: "Villas changed", villas: "Villas selected" };
const saves: ProgressSave[] = [
  { at: "2026-11-16T10:30:00Z", actor: "Site engineer (synthetic)", activity: "FOOT", activityName: "Footings", date: "2026-11-15", changed: 2, villas: 3 },
  { at: "2026-11-16T08:00:00Z", actor: "Planner (synthetic)", activity: "WALL", activityName: "Walls", date: "2026-11-14", changed: 0, villas: 5 },
];
const meta = { title: "Recent saves", company: "Synthetic", project: "Synthetic", exportedAt: new Date("2026-11-16T12:00:00Z"), locale: "en" as const };

describe("progress save log export", () => {
  it("one Excel row per shown save, in the shown order, with every field: who, when, work date, name and code, villas chosen and changed", () => {
    const layout = buildExportLayout(progressSaveColumns(copy, "en"), saves, meta);
    expect(layout.headerRow).toEqual(["Saved at", "Updated by", "Activity", "Activity code", "Work date", "Villas selected", "Villas changed"]);
    expect(layout.rows.map(row => row.slice(1).map(cell => cell.value))).toEqual([
      ["Site engineer (synthetic)", "Footings", "FOOT", "2026-11-15", 3, 2],
      ["Planner (synthetic)", "Walls", "WALL", "2026-11-14", 5, 0],
    ]);
    expect(layout.rows[0][0].value).toMatch(/2026/);
    expect(layout.rows[0][5].kind).toBe("number");
  });

  it("NEGATIVE: an empty log exports no data row", () => {
    expect(buildExportLayout(progressSaveColumns(copy, "en"), [], meta).rows).toEqual([]);
  });
});
