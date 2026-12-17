import { describe, expect, it } from "vitest";
import { acceptanceOf, combinedExecutionStatus, executionStatusOfPercent, executionStatusOfStored, executionStatusOfWord, statusPercentConflict, EXECUTION_LABEL } from "./executionStatus";

describe("one execution vocabulary", () => {
  it("reads every old spelling as the same status", () => {
    for (const word of ["Done", "done", "Completed", "COMPLETE", "مكتمل", "منجز"]) expect(executionStatusOfWord(word)).toBe("DONE");
    for (const word of ["On Progress", "Onprogress", "onprogress", "On going", "In Progress", "in_progress", "جاري", "قيد التنفيذ"]) expect(executionStatusOfWord(word)).toBe("ON_PROGRESS");
    for (const word of ["Not Started", "not_started", "لم يبدأ"]) expect(executionStatusOfWord(word)).toBe("NOT_STARTED");
  });
  it("NEGATIVE: a word that is not a status is not guessed, and an empty cell is not a status", () => { expect(executionStatusOfWord("maybe")).toBeUndefined(); expect(executionStatusOfWord("")).toBeUndefined(); });
  it("stored statuses: done and waiting for review is DONE in execution, and its review is a separate fact", () => {
    expect(executionStatusOfStored("COMPLETE")).toBe("DONE"); expect(executionStatusOfStored("UNDER_REVIEW")).toBe("DONE"); expect(acceptanceOf("UNDER_REVIEW")).toBe("awaiting_review"); expect(acceptanceOf("COMPLETE")).toBe("accepted");
    expect(executionStatusOfStored("IN_PROGRESS")).toBe("ON_PROGRESS"); expect(executionStatusOfStored("NOT_STARTED")).toBe("NOT_STARTED");
    expect(executionStatusOfStored(null)).toBe("NO_DATA"); expect(executionStatusOfStored("???")).toBe("NO_DATA");
  });
  it("from a percentage: 100 Done, between On Progress, 0 Not Started, missing or invalid No data", () => {
    expect(executionStatusOfPercent(100)).toBe("DONE"); expect(executionStatusOfPercent(99.99)).toBe("ON_PROGRESS"); expect(executionStatusOfPercent(0.01)).toBe("ON_PROGRESS");
    expect(executionStatusOfPercent(0)).toBe("NOT_STARTED"); expect(executionStatusOfPercent(null)).toBe("NO_DATA"); expect(executionStatusOfPercent(140)).toBe("NO_DATA"); expect(executionStatusOfPercent(Number.NaN)).toBe("NO_DATA");
  });
  it("a recorded status that the percentage contradicts is a conflict to review; agreement and missing data are not", () => {
    expect(statusPercentConflict("IN_PROGRESS", 100)).toEqual({ recorded: "ON_PROGRESS", byPercent: "DONE" });
    expect(statusPercentConflict("COMPLETE", 100)).toBeNull(); expect(statusPercentConflict("COMPLETE", null)).toBeNull();
  });
  it("several items: Done only when all are done; one done item beside an open one is On Progress for the group, and stays DONE itself", () => {
    expect(combinedExecutionStatus(["DONE", "DONE"])).toBe("DONE"); expect(combinedExecutionStatus(["DONE", "NOT_STARTED"])).toBe("ON_PROGRESS");
    expect(combinedExecutionStatus(["NOT_STARTED", "NO_DATA"])).toBe("NOT_STARTED"); expect(combinedExecutionStatus(["NO_DATA"])).toBe("NO_DATA");
  });
  it("the words", () => { expect(EXECUTION_LABEL.en).toEqual({ DONE: "Done", ON_PROGRESS: "On Progress", NOT_STARTED: "Not Started", NO_DATA: "No data" }); expect(EXECUTION_LABEL.ar.DONE).toBe("مكتمل"); });
});
