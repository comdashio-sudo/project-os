import { describe, expect, it } from "vitest";
import { itemsClass } from "@/lib/siteMapFilters";

describe("itemsClass: the status filter about the chosen items", () => {
  it("complete only when every chosen item is complete", () => { expect(itemsClass(["COMPLETE", "COMPLETE"])).toBe("complete"); expect(itemsClass(["COMPLETE"])).toBe("complete"); });
  it("not started only when none has started", () => { expect(itemsClass(["NOT_STARTED", "NOT_STARTED"])).toBe("notStarted"); });
  it("in progress in between, and for under review", () => {
    expect(itemsClass(["COMPLETE", "NOT_STARTED"])).toBe("inProgress");
    expect(itemsClass(["IN_PROGRESS"])).toBe("inProgress");
    expect(itemsClass(["UNDER_REVIEW", "COMPLETE"])).toBe("complete");
  });
  it("NEGATIVE: an item the model does not carry has no status; with none known the villa has no data", () => {
    expect(itemsClass([null])).toBe("noData");
    expect(itemsClass([undefined, "COMPLETE"])).toBe("complete");
    expect(itemsClass([])).toBe("noData");
  });
});

import { classOf } from "@/lib/masterPlanSiteMap";
describe("owner's order 14-12: a done item stays Done inside a villa still under way", () => {
  it("the item's own status is complete while the villa as a whole is in progress, and the map's class follows the item when it is the scope", () => {
    const villa = { percent: 42, state: "inProgress" as const };
    expect(classOf(villa)).toBe("inProgress"); // the villa as a whole
    expect(itemsClass(["COMPLETE"])).toBe("complete"); // the chosen item
    expect(classOf({ ...villa, scope: itemsClass(["COMPLETE"]) })).toBe("complete"); // the map, scoped to that item
  });
  it("done and waiting for review is Done in execution; two items, one open, are On Progress together while each keeps its own", () => {
    expect(itemsClass(["UNDER_REVIEW"])).toBe("complete");
    expect(itemsClass(["COMPLETE", "IN_PROGRESS"])).toBe("inProgress");
    expect([itemsClass(["COMPLETE"]), itemsClass(["IN_PROGRESS"])]).toEqual(["complete", "inProgress"]);
  });
});
