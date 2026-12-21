import { describe, expect, it } from "vitest";
import { directionRuns, layoutLine } from "./rtlText";
import { optionWord } from "./dailyReportModel";

// Owner 2026-12-21: the Arabic PDF printed «Boom truck» as «truck Boom» and the project «Taraf 1» as «1 Taraf». A line's tokens carry their VISUAL x; read left to
// right they must keep a Latin phrase in its own order, inside a right-to-left line.
const measure = (value: string) => value.length * 5;
const visual = (text: string, direction: "rtl" | "ltr" = "rtl") => [...layoutLine(text, measure, direction).tokens].sort((a, b) => a.x - b.x).map(token => token.text).join(" ");

describe("the PDF line layout keeps a Latin phrase in its order (owner 2026-12-21)", () => {
  it("a Latin phrase alone, or inside Arabic, reads left to right in its own order", () => {
    expect(visual("Boom truck")).toBe("Boom truck");
    expect(visual("Taraf 1")).toBe("Taraf 1");
    expect(visual("Sie Fence · Install Concrete barriers of fence ongoing")).toBe("Sie Fence · Install Concrete barriers of fence ongoing");
    // inside Arabic: the Arabic words take the right-to-left order around the phrase, the phrase keeps its own
    const mixed = visual("مشروع Taraf 1 الجديد");
    expect(mixed).toContain("Taraf 1");
    expect(mixed.indexOf("Taraf")).toBeLessThan(mixed.indexOf("1"));
    // the tokens are still written in logical order (a reader that extracts the text reads it as written)
    expect(layoutLine("Boom truck", measure).tokens.map(token => token.text)).toEqual(["Boom", "truck"]);
  });

  it("NEGATIVE: two phrases split by Arabic stay two runs (Arabic between them is not swallowed), and numbers with separators stay one run", () => {
    const line = visual("رافعة Boom truck و Mobile crane");
    expect(line).toContain("Boom truck"); expect(line).toContain("Mobile crane");
    expect(line.indexOf("Mobile")).toBeLessThan(line.indexOf("Boom")); // right to left: the first phrase is on the right
    expect(visual("التاريخ 2026-12-21")).toContain("2026-12-21");
    expect(visual("Boom truck", "ltr")).toBe("Boom truck");
  });

  it("the Word writer's runs: Latin phrases are their own left-to-right runs, the rest is marked right-to-left", () => {
    expect(directionRuns("رافعة Boom truck اليوم")).toEqual([{ text: "رافعة ", ltr: false }, { text: "Boom truck", ltr: true }, { text: " اليوم", ltr: false }]);
    expect(directionRuns("Taraf 1")).toEqual([{ text: "Taraf 1", ltr: true }]);
    expect(directionRuns("معتدلة")).toEqual([{ text: "معتدلة", ltr: false }]);
  });

  it("an option stored as its key is written in the report's words; a value that is no option is written as is; nothing stays empty", () => {
    expect(optionWord({ moderate: "معتدلة" }, "moderate")).toBe("معتدلة");
    expect(optionWord({ moderate: "معتدلة" }, "شمالية 15")).toBe("شمالية 15");
    expect(optionWord({ moderate: "معتدلة" }, null)).toBe("");
  });
});
