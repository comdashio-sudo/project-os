import { describe, expect, it } from "vitest";
import { chosenActivityCodes } from "./activityCodes";

describe("chosenActivityCodes (Q-108)", () => {
  it("merges the single code and the list, without repeats or blanks", () => {
    expect(chosenActivityCodes({ activityCode: "A", activityCodes: ["B", "A", " "] })).toEqual(["B", "A"]);
    expect(chosenActivityCodes({})).toEqual([]);
    expect(chosenActivityCodes({ activityCodes: [], activityCode: null })).toEqual([]);
  });
});
