import { describe, expect, it } from "vitest";
import { sortP6GridRows } from "./p6GridSort";

const r = (row: number, code: string, percentComplete: number, plannedStart = "", status = "TK_NotStart") => ({ row, code, name: `Synthetic ${code}`, wbsCode: "W", plannedStart, plannedFinish: "", percentComplete, status });
const rows = [r(1, "A-10", 50, "2026-03-01"), r(2, "A-2", 50, ""), r(3, "A-1", 0, "2026-01-15"), r(4, "B-1", 100, "2026-02-01")];

describe("P6 grid sort", () => {
  it("text with digits as numbers, numbers as numbers, ties by row; empty dates last both ways; no sort keeps the file's order", () => {
    expect(sortP6GridRows(rows, { key: "code", direction: "asc" }).map(x => x.code)).toEqual(["A-1", "A-2", "A-10", "B-1"]);
    expect(sortP6GridRows(rows, { key: "percentComplete", direction: "desc" }).map(x => x.row)).toEqual([4, 1, 2, 3]); // 50 and 50 keep rows 1, 2
    expect(sortP6GridRows(rows, { key: "plannedStart", direction: "asc" }).map(x => x.row)).toEqual([3, 4, 1, 2]);
    expect(sortP6GridRows(rows, { key: "plannedStart", direction: "desc" }).map(x => x.row)).toEqual([1, 4, 3, 2]);
    expect(sortP6GridRows(rows, undefined).map(x => x.row)).toEqual([1, 2, 3, 4]);
  });
});
