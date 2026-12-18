import { describe, expect, it } from "vitest";
import { derivedWbsParentCode, planWbsParents, wbsCodePrefixes } from "./wbsHierarchy";

// Synthetic WBS codes only (shaped like a P6 code with a dash inside a level).
describe("WBS tree of the general import: the parent from the code's «.» levels", () => {
  it("prefixes are cut at «.» only, longest first; a dash stays inside its level", () => {
    expect(wbsCodePrefixes("PT.24014-9.003.01")).toEqual(["PT.24014-9.003", "PT.24014-9", "PT"]);
    expect(wbsCodePrefixes("A-1-2")).toEqual([]);
    expect(wbsCodePrefixes("ROOT")).toEqual([]);
  });

  it("POSITIVE: the longest known prefix is the parent; a level missing in between is skipped to the next known one", () => {
    const known = new Set(["PT", "PT.24014-9", "PT.24014-9.003"]);
    expect(derivedWbsParentCode("PT.24014-9.003.01", code => known.has(code))).toBe("PT.24014-9.003");
    expect(derivedWbsParentCode("PT.24014-9.007.01", code => known.has(code))).toBe("PT.24014-9"); // «PT.24014-9.007» is not a code
    expect(derivedWbsParentCode("PT", code => known.has(code))).toBeNull();
    // NEGATIVE: a code that only shares characters is no parent («PT.2» is not a level of «PT.24014-9»), nor is «A-1» of «A-1-2»
    expect(derivedWbsParentCode("PT.24014-9", code => code === "PT.2")).toBeNull();
    expect(derivedWbsParentCode("A-1-2", code => code === "A-1")).toBeNull();
  });

  const ids = new Map([["PT", "id-pt"], ["PT.24014-9", "id-9"], ["PT.24014-9.003", "id-003"], ["PT.24014-9.003.01", "id-01"], ["X", "id-x"]]);
  const idOf = (code: string) => ids.get(code);

  it("a file of flat rows becomes a tree; an explicit parent wins; a stored parent is kept", () => {
    const plan = planWbsParents({
      rows: [{ code: "PT" }, { code: "PT.24014-9" }, { code: "PT.24014-9.003" }, { code: "PT.24014-9.003.01" }, { code: "X", parentCode: "PT.24014-9" }],
      stored: [], idOf,
    });
    if (!plan.ok) throw new Error(plan.error);
    expect(Object.fromEntries(plan.parentIdByCode)).toEqual({ "PT.24014-9": "id-pt", "PT.24014-9.003": "id-9", "PT.24014-9.003.01": "id-003", X: "id-9" });
    expect(plan).toMatchObject({ derived: 3, explicit: 1 });
    // re-import: the stored item already under another parent is left there (never overwritten by a guess); one stored as a root gets its derived parent
    const again = planWbsParents({ rows: [{ code: "PT.24014-9.003" }, { code: "PT.24014-9.003.01" }], stored: [{ id: "id-003", code: "PT.24014-9.003", parentId: "id-x" }, { id: "id-01", code: "PT.24014-9.003.01", parentId: null }, { id: "id-pt", code: "PT", parentId: null }, { id: "id-9", code: "PT.24014-9", parentId: "id-pt" }, { id: "id-x", code: "X", parentId: null }], idOf });
    if (!again.ok) throw new Error(again.error);
    expect(Object.fromEntries(again.parentIdByCode)).toEqual({ "PT.24014-9.003.01": "id-003" });
  });

  it("NEGATIVE: an explicit parent that is not a code of the file or the project, or the row itself, refuses the whole tree; so does a cycle", () => {
    expect(planWbsParents({ rows: [{ code: "PT" }, { code: "X", parentCode: "NOPE" }], stored: [], idOf })).toEqual({ ok: false, error: "WBS_PARENT_UNRESOLVED", codes: ["X"] });
    expect(planWbsParents({ rows: [{ code: "X", parentCode: "X" }], stored: [], idOf })).toMatchObject({ ok: false, error: "WBS_PARENT_UNRESOLVED" });
    // PT is stored under X; the file puts X under PT.24014-9, which hangs under PT → X → PT.24014-9 → PT → X
    const cycle = planWbsParents({ rows: [{ code: "X", parentCode: "PT.24014-9" }], stored: [{ id: "id-pt", code: "PT", parentId: "id-x" }, { id: "id-9", code: "PT.24014-9", parentId: "id-pt" }, { id: "id-x", code: "X", parentId: null }], idOf });
    expect(cycle).toMatchObject({ ok: false, error: "WBS_PARENT_CYCLE" });
    expect((cycle as { codes: string[] }).codes).toEqual(["PT", "PT.24014-9", "X"]);
  });
});
