import { describe, expect, it } from "vitest";
import { itemsClass } from "@/lib/siteMapFilters";

describe("itemsClass: the status filter about the chosen items", () => {
  it("complete only when every chosen item is complete", () => { expect(itemsClass(["COMPLETE", "COMPLETE"])).toBe("complete"); expect(itemsClass(["COMPLETE"])).toBe("complete"); });
  it("not started only when none has started", () => { expect(itemsClass(["NOT_STARTED", "NOT_STARTED"])).toBe("notStarted"); });
  it("in progress in between, and for under review", () => {
    expect(itemsClass(["COMPLETE", "NOT_STARTED"])).toBe("inProgress");
    expect(itemsClass(["IN_PROGRESS"])).toBe("inProgress");
    expect(itemsClass(["UNDER_REVIEW", "COMPLETE"])).toBe("inProgress");
  });
  it("NEGATIVE: an item the model does not carry has no status; with none known the villa has no data", () => {
    expect(itemsClass([null])).toBe("noData");
    expect(itemsClass([undefined, "COMPLETE"])).toBe("complete");
    expect(itemsClass([])).toBe("noData");
  });
});
