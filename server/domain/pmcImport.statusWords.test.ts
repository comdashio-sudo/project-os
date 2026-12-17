import { describe, expect, it } from "vitest";
import { parsePmcStatus } from "./pmcImport";
import { trackerStatusOf } from "./smartImport/tracker";

describe("owner's order 14-12: the status reader takes Done / On Progress / Onprogress / Not Started beside the old words", () => {
  it("the status file", () => {
    for (const word of ["Done", "done", "DONE", "Complete", "Completed", "مكتمل"]) expect(parsePmcStatus(word)).toBe("COMPLETE");
    for (const word of ["On Progress", "Onprogress", "onprogress", "On going", "In Progress", "in_progress", "قيد التنفيذ", "جاري"]) expect(parsePmcStatus(word)).toBe("IN_PROGRESS");
    for (const word of ["Not Started", "not_started", "NOT STARTED", "لم يبدأ"]) expect(parsePmcStatus(word)).toBe("NOT_STARTED");
    expect(parsePmcStatus("Under review")).toBe("UNDER_REVIEW"); // the platform's own word is kept
  });
  it("NEGATIVE: a word that is not a status is still refused, never guessed", () => { expect(parsePmcStatus("maybe")).toBeUndefined(); expect(parsePmcStatus("")).toBeUndefined(); });
  it("the tracker's cells", () => {
    expect(trackerStatusOf("Done")).toBe("COMPLETE"); expect(trackerStatusOf("Onprogress")).toBe("IN_PROGRESS"); expect(trackerStatusOf("On Progress")).toBe("IN_PROGRESS");
    expect(trackerStatusOf("")).toBeNull(); expect(trackerStatusOf("maybe")).toBeUndefined();
  });
});
