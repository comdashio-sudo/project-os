import { describe, expect, it } from "vitest";
import { completionExportColumns, completionQcLabel, type CompletionExportRow, type CompletionExportText } from "./completionExport";

// owner order 04-12 15:45 (5) د: a historical import marks an item COMPLETE and writes no QC receipt; the completion report and its Excel file must show
// both states — «Complete» (execution) and «No quality receipt» — not «—», which hid the second.
const t: CompletionExportText = { villa: "Villa", block: "Block", phase: "Phase", model: "Model", activity: "Activity", weight: "Weight", status: "Status", started: "Started", completed: "Completed", dateNote: "Date note", dateUnknown: "Execution date not available", qc: "QC", lastBy: "Last by",
  statuses: { NOT_STARTED: "Not started", IN_PROGRESS: "In progress", UNDER_REVIEW: "Under review", COMPLETE: "Complete" }, received: "Received", notReceived: "Not received", unknown: "—", noReceipt: "No quality receipt" };
const row = (status: CompletionExportRow["status"], qcReceived: boolean | null): CompletionExportRow => ({ villa: "700", blockCode: "B1", phase: "PH1", modelCode: "A", activityCode: "ACT01", activityName: "Walls", weightPercent: 10, status, startedOn: null, completedOn: status === "COMPLETE" ? "2026-11-21" : null, qcReceived, qcOn: null, lastBy: null });

describe("completion report: a complete item without a QC receipt", () => {
  it("POSITIVE: the screen label and the Excel row say both «Complete» and «No quality receipt»", () => {
    expect(completionQcLabel(t, row("COMPLETE", null))).toBe("No quality receipt");
    const cells = completionExportColumns(t).map(column => column.value(row("COMPLETE", null)));
    expect(cells).toContain("Complete"); expect(cells).toContain("No quality receipt");
  });
  it("NEGATIVE: an item not complete keeps «—»; a recorded receipt keeps its own words", () => {
    expect(completionQcLabel(t, row("IN_PROGRESS", null))).toBe("—");
    expect(completionQcLabel(t, row("NOT_STARTED", null))).toBe("—");
    expect(completionQcLabel(t, { ...row("COMPLETE", false), qcOn: null })).toBe("Not received");
    expect(completionQcLabel(t, { ...row("COMPLETE", true), qcOn: "2026-11-22" })).toBe("Received · 2026-11-22");
  });
});

describe("0071: a completion with no execution date in the file", () => {
  it("the export says «Execution date not available» beside an empty date, never an invented date; a dated one has no note", () => {
    const columns = completionExportColumns(t);
    const completed = columns.find(column => column.header === "Completed")!; const note = columns.find(column => column.header === "Date note")!;
    const unknown = { ...row("COMPLETE", null), completedOn: null, completedDateUnknown: true };
    expect(completed.value(unknown)).toBeNull();
    expect(note.value(unknown)).toBe("Execution date not available");
    expect(note.value({ ...row("COMPLETE", null), completedOn: "2026-01-31" })).toBe("");
  });
});
