import { describe, expect, it } from "vitest";
import { buildSpreadsheet } from "./excelWorkbook";
import { effectCounts, parsePmcImportFile, parsePmcStatus, parseUnitList, pmcDefinitionKey, planBaseline, planBaselineDates, planCatalog, planLocations, planRequests, planStatus, type ParsedRow } from "./pmcImport";

const rows = (...cells: Array<Record<string, unknown>>): ParsedRow[] => cells.map((cell, index) => ({ rowNumber: index + 2, cells: cell }));
const codes = (errors: Array<{ code: string }>) => errors.map(error => error.code);

describe("PMC import: reading files", () => {
  const csv = (text: string) => Buffer.from(text, "utf8");

  it("accepts Arabic or English headers and maps them to fields", async () => {
    const parsed = await parsePmcImportFile({ kind: "locations", format: "csv", bytes: csv("المنطقة,البلوك,رقم الوحدة,النموذج\nZ1,B1,7,A\n") });
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toEqual([{ rowNumber: 2, cells: expect.objectContaining({ zoneCode: "Z1", blockCode: "B1", unitNumber: "7", modelCode: "A" }) }]);
  });

  it("reads an Excel file written by the platform's own spreadsheet builder", async () => {
    const bytes = await buildSpreadsheet({ sheetName: "status", headers: ["Unit", "Activity", "Status"], rows: [[1, "WALLS", "Complete"]], format: "xlsx" });
    const parsed = await parsePmcImportFile({ kind: "status", format: "xlsx", bytes });
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].cells).toMatchObject({ activityCode: "WALLS", status: "Complete" });
  });

  // #366: the spellings a villa register is often exported with (Block No. · Villa ID · نوع الفيلا with its diacritic) are read, not refused as unknown columns
  it("reads a villa list headed Block No. / Villa ID / نوع الفِيلا, and a weights table headed CSI Code / Weight (%)", async () => {
    const villas = await buildSpreadsheet({ sheetName: "Villas", headers: ["Block No.", "Villa ID", "نوع الفِيلا"], rows: [["B1", 7, "A"]], format: "xlsx" });
    const weights = await buildSpreadsheet({ sheetName: "Weights", headers: ["CSI Code", "Activity", "Weight (%)"], rows: [["03", "Walls", 100]], format: "xlsx" });
    const locations = await parsePmcImportFile({ kind: "locations", format: "xlsx", bytes: villas });
    const weighted = await parsePmcImportFile({ kind: "weights", format: "xlsx", bytes: weights });
    expect(locations.errors).toEqual([]);
    expect(locations.rows[0].cells).toMatchObject({ blockCode: "B1", unitNumber: "7", modelCode: "A" });
    expect(weighted.errors).toEqual([]);
    expect(weighted.rows[0].cells).toMatchObject({ csi: "03", activityName: "Walls" });
    const arabic = await parsePmcImportFile({ kind: "locations", format: "csv", bytes: csv("رقم البلوك,كود الفيلا,نوع الوحدة\nB2,9,B\n") });
    expect(arabic.errors).toEqual([]);
    expect(arabic.rows[0].cells).toMatchObject({ blockCode: "B2", unitNumber: "9", modelCode: "B" });
  });

  it("two columns that both name the villa (Villa No. and Villa ID) are refused with both names, never a guess", async () => {
    const parsed = await parsePmcImportFile({ kind: "locations", format: "csv", bytes: csv("Block,Villa No.,Villa ID,Model\nB1,7,8,A\n") });
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors).toEqual([expect.objectContaining({ code: "IMPORT_COLUMN_AMBIGUOUS", field: "unitNumber", detail: "Villa No. | Villa ID" })]);
  });

  it("rejects a missing required column, an unknown column and an unreadable file before any row is read", async () => {
    expect(codes((await parsePmcImportFile({ kind: "status", format: "csv", bytes: csv("Unit,Status\n1,Complete\n") })).errors)).toEqual(["IMPORT_REQUIRED_COLUMN_MISSING"]);
    // I3 04-12 17:38 (4): a status file sets an unknown column aside and names it (the report shows it before anything is written); the villa list still refuses one
    const colour = await parsePmcImportFile({ kind: "status", format: "csv", bytes: csv("Unit,Activity,Status,Colour\n1,W,Complete,red\n") });
    expect(codes(colour.errors)).toEqual([]);
    expect(colour.notes?.ignoredColumns?.map(column => column.header)).toEqual(["Colour"]);
    expect(codes((await parsePmcImportFile({ kind: "locations", format: "csv", bytes: csv("Block,Villa,Model,Colour\nB1,1,A,red\n") })).errors)).toEqual(["IMPORT_UNSUPPORTED_COLUMN"]);
    expect(codes((await parsePmcImportFile({ kind: "status", format: "xlsx", bytes: csv("not a workbook") })).errors)).toEqual(["IMPORT_WORKBOOK_INVALID"]);
  });

  it("understands status words in both languages and refuses others", () => {
    expect(["Complete", "مكتمل", "in progress", "قيد المراجعة", "NOT_STARTED"].map(parsePmcStatus)).toEqual(["COMPLETE", "COMPLETE", "IN_PROGRESS", "UNDER_REVIEW", "NOT_STARTED"]);
    expect(parsePmcStatus("done-ish")).toBeUndefined();
  });

  it("expands unit lists and refuses a reversed range instead of swapping it (rule 6)", () => {
    expect(parseUnitList("1-3, 7, 5-6")).toEqual({ units: [1, 2, 3, 5, 6, 7] });
    expect(parseUnitList("147-8")).toEqual({ units: [], error: "PMC_UNIT_RANGE_INVALID" });
    expect(parseUnitList("12, x")).toEqual({ units: [], error: "PMC_UNIT_LIST_INVALID" });
    expect(parseUnitList("")).toEqual({ units: [], error: "PMC_UNIT_LIST_INVALID" });
  });
});

describe("PMC import: locations", () => {
  const empty = { zones: new Map(), blocks: new Map(), units: new Map() };
  const file = rows(
    { zoneCode: "Z1", zoneName: "Zone 1", blockCode: "B1", unitNumber: "1", modelCode: "A" },
    { zoneCode: "Z1", blockCode: "B1", unitNumber: "2", modelCode: "A", saleStatus: "sold", unitWeight: "2" },
    { zoneCode: "Z2", blockCode: "B2", unitNumber: "3", modelCode: "B" },
  );

  it("plans zones, blocks and units to create, defaulting names and weights", () => {
    const plan = planLocations(file, empty);
    expect(plan.errors).toEqual([]);
    expect(plan.newZones).toEqual([{ code: "Z1", name: "Zone 1" }, { code: "Z2", name: "Z2" }]);
    expect(plan.newBlocks).toEqual([{ code: "B1", name: "B1", zoneCode: "Z1" }, { code: "B2", name: "B2", zoneCode: "Z2" }]);
    expect(plan.newUnits.map(unit => [unit.unitNumber, unit.unitWeight, unit.saleStatus])).toEqual([[1, 1, null], [2, 2, "sold"], [3, 1, null]]);
    expect(plan.counts).toEqual({ create: 3, update: 0, unchanged: 0 });
  });

  it("is a no-op when the same file is imported again, and updates only what may change", () => {
    const stored = { zones: new Map([["Z1", { id: "z1" }], ["Z2", { id: "z2" }]]), blocks: new Map([["B1", { id: "b1", zoneCode: "Z1" }], ["B2", { id: "b2", zoneCode: "Z2" }]]), units: new Map([[1, { id: "u1", blockCode: "B1", modelCode: "A", saleStatus: null, unitWeight: 1 }], [2, { id: "u2", blockCode: "B1", modelCode: "A", saleStatus: "sold", unitWeight: 2 }], [3, { id: "u3", blockCode: "B2", modelCode: "B", saleStatus: null, unitWeight: 1 }]]) };
    expect(planLocations(file, stored).counts).toEqual({ create: 0, update: 0, unchanged: 3 });
    const changed = planLocations(rows({ zoneCode: "Z1", blockCode: "B1", unitNumber: "1", modelCode: "A", saleStatus: "reserved" }), stored);
    expect(changed.updatedUnits).toEqual([{ id: "u1", unitNumber: 1, saleStatus: "reserved", unitWeight: 1, phase: null, package: null, isMockup: null }]); // Q-60: no Phase / Package / Mock-up column keeps what is stored (none here)
  });

  it("rejects duplicates, a block in two zones, a model or block change on an existing unit, and bad numbers", () => {
    const stored = { ...empty, units: new Map([[5, { id: "u5", blockCode: "B1", modelCode: "A", saleStatus: null, unitWeight: 1 }], [6, { id: "u6", blockCode: "B1", modelCode: "A", saleStatus: null, unitWeight: 1 }]]) };
    const plan = planLocations(rows(
      { zoneCode: "Z1", blockCode: "B1", unitNumber: "1", modelCode: "A" },
      { zoneCode: "Z1", blockCode: "B1", unitNumber: "1", modelCode: "A" },
      { zoneCode: "Z2", blockCode: "B1", unitNumber: "2", modelCode: "A" },
      { zoneCode: "Z1", blockCode: "B1", unitNumber: "5", modelCode: "C" },
      { zoneCode: "Z1", blockCode: "B3", unitNumber: "6", modelCode: "A" },
      { zoneCode: "Z1", blockCode: "B1", unitNumber: "x", modelCode: "A" },
      { zoneCode: "Z1", blockCode: "B1", unitNumber: "9", modelCode: "" },
    ), stored);
    expect(codes(plan.errors)).toEqual(["IMPORT_DUPLICATE_FILE_KEY", "PMC_BLOCK_ZONE_CONFLICT", "PMC_UNIT_MODEL_CHANGE_BLOCKED", "PMC_UNIT_BLOCK_CHANGE_BLOCKED", "IMPORT_INVALID_NUMBER", "IMPORT_REQUIRED_VALUE_MISSING"]);
    expect(plan.errors.map(error => error.rowNumber)).toEqual([3, 4, 5, 6, 7, 8]);
  });
});

describe("PMC import: catalogue and weights", () => {
  const context = { groups: new Map(), stages: new Map(), definitions: new Map(), activityCodesByModel: new Map(), wbsItems: new Map([["WBS-1", "wbs-id"]]) };
  const model = (modelCode: string, weights: number[]) => weights.map((weightPercent, index) => ({ modelCode, groupCode: "FIN", stageCode: "INT", activityCode: `ACT${index + 1}`, activityName: `Activity ${index + 1}`, weightPercent: String(weightPercent) }));

  it("accepts models whose weights total exactly 100 and plans groups, stages and activities", () => {
    const plan = planCatalog(rows(...model("A", [60, 40]), ...model("B", [33.3333, 33.3333, 33.3334])), context);
    expect(plan.errors).toEqual([]);
    expect(plan.models).toEqual([{ modelCode: "A", activities: 2, totalWeight: 100 }, { modelCode: "B", activities: 3, totalWeight: 100 }]);
    expect(plan.newGroups).toEqual([{ code: "FIN", name: "FIN", nameEn: null }]);
    expect(plan.newStages).toEqual([{ code: "INT", name: "INT", groupCode: "FIN", nameEn: null }]);
    expect(plan.counts.create).toBe(5);
  });

  it("names the model whose weights do not total 100 and plans nothing for it (rule 4)", () => {
    const plan = planCatalog(rows(...model("A", [60, 40]), ...model("B", [50, 30])), context);
    expect(plan.errors).toEqual([{ rowNumber: 0, code: "PMC_MODEL_WEIGHTS_NOT_100", field: "B", detail: "B totals 80 (missing 20)" }]);
    expect(plan.newDefinitions.map(definition => definition.modelCode)).toEqual(["A", "A"]);
  });

  it("refuses a blank group, stage or activity, duplicates, a stage under two groups and an unknown WBS (rule 5)", () => {
    const plan = planCatalog(rows(
      { modelCode: "A", groupCode: "", stageCode: "INT", activityCode: "X", activityName: "x", weightPercent: "100" },
      { modelCode: "A", groupCode: "FIN", stageCode: "INT", activityCode: "ACT1", activityName: "a", weightPercent: "50" },
      { modelCode: "A", groupCode: "FIN", stageCode: "INT", activityCode: "ACT1", activityName: "a", weightPercent: "50" },
      { modelCode: "A", groupCode: "ELEC", stageCode: "INT", activityCode: "ACT2", activityName: "b", weightPercent: "50" },
      { modelCode: "A", groupCode: "FIN", stageCode: "EXT", activityCode: "ACT3", activityName: "c", weightPercent: "50", wbsCode: "NOPE" },
      { modelCode: "A", groupCode: "FIN", stageCode: "EXT", activityCode: "ACT4", activityName: "d", weightPercent: "101" },
    ), context);
    expect(codes(plan.errors)).toEqual(["PMC_CLASSIFICATION_BLANK", "PMC_DUPLICATE_ACTIVITY", "PMC_STAGE_GROUP_CONFLICT", "PMC_WBS_REFERENCE_UNRESOLVED", "IMPORT_INVALID_NUMBER"]);
  });

  it("is a no-op when re-imported, updates changed weights, and will not silently drop an existing activity", () => {
    const stored = { ...context, groups: new Map([["FIN", { id: "g" }]]), stages: new Map([["INT", { id: "s", groupCode: "FIN" }]]), activityCodesByModel: new Map([["A", new Set(["ACT1", "ACT2"])]]), definitions: new Map([[pmcDefinitionKey("A", "ACT1"), { id: "d1", weightPercent: 60, groupCode: "FIN", stageCode: "INT", name: "Activity 1", wbsItemId: null }], [pmcDefinitionKey("A", "ACT2"), { id: "d2", weightPercent: 40, groupCode: "FIN", stageCode: "INT", name: "Activity 2", wbsItemId: null }]]) };
    expect(planCatalog(rows(...model("A", [60, 40])), stored).counts).toEqual({ create: 0, update: 0, unchanged: 2 });
    const reweighted = planCatalog(rows(...model("A", [70, 30])), stored);
    expect(reweighted.updatedDefinitions.map(definition => [definition.id, definition.weightPercent])).toEqual([["d1", 70], ["d2", 30]]);
    const dropped = planCatalog(rows(model("A", [100])[0]), stored);
    expect(codes(dropped.errors)).toEqual(["PMC_MODEL_ACTIVITY_OMITTED"]);
  });
});

describe("Q-96 part 3: the weights file says what each row will do", () => {
  const stored = { groups: new Map([["FIN", { id: "g" }]]), stages: new Map([["INT", { id: "s", groupCode: "FIN" }]]), wbsItems: new Map<string, string>(),
    activityCodesByModel: new Map([["A", new Set(["ACT1", "ACT2"])]]),
    definitions: new Map([[pmcDefinitionKey("A", "ACT1"), { id: "d1", weightPercent: 60, groupCode: "FIN", stageCode: "INT", name: "Activity 1", wbsItemId: null }], [pmcDefinitionKey("A", "ACT2"), { id: "d2", weightPercent: 40, groupCode: "FIN", stageCode: "INT", name: "Activity 2", wbsItemId: null }]]) };
  const line = (code: string, name: string, weight: number) => ({ modelCode: "A", groupCode: "FIN", stageCode: "INT", activityCode: code, activityName: name, weightPercent: String(weight) });

  it("the same file again: every row unchanged, nothing to confirm", () => {
    const plan = planCatalog(rows(line("ACT1", "Activity 1", 60), line("ACT2", "Activity 2", 40)), stored);
    expect(effectCounts(plan.effects)).toEqual({ new: 0, modified: 0, unchanged: 2, duplicate: 0, unmatched: 0, invalid: 0 });
    expect(plan.effects.map(item => [item.row, item.key, item.effect])).toEqual([[2, "A/ACT1", "unchanged"], [3, "A/ACT2", "unchanged"]]);
  });

  it("one renamed activity is the one modified row, with its from → to", () => {
    const plan = planCatalog(rows(line("ACT1", "Activity 1", 60), line("ACT2", "Painting", 40)), stored);
    expect(effectCounts(plan.effects)).toMatchObject({ modified: 1, unchanged: 1 });
    expect(plan.effects[1]).toEqual({ row: 3, effect: "modified", key: "A/ACT2", detail: "name: Activity 2 → Painting" });
  });

  it("moved weights: each changed row says from → to; a new activity is new", () => {
    const plan = planCatalog(rows(line("ACT1", "Activity 1", 50), line("ACT2", "Activity 2", 40), line("ACT3", "Activity 3", 10)), stored);
    expect(plan.effects.map(item => [item.key, item.effect, item.detail])).toEqual([["A/ACT1", "modified", "weightPercent: 60 → 50"], ["A/ACT2", "unchanged", undefined], ["A/ACT3", "new", "weightPercent: 10"]]);
  });

  it("NEGATIVE: one weight changed alone breaks the model's 100 — every row of that model is refused with the reason, none is «modified»", () => {
    const plan = planCatalog(rows(line("ACT1", "Activity 1", 65), line("ACT2", "Activity 2", 40)), stored);
    expect(effectCounts(plan.effects)).toEqual({ new: 0, modified: 0, unchanged: 0, duplicate: 0, unmatched: 0, invalid: 2 });
    expect(plan.effects[0].detail).toBe("PMC_MODEL_WEIGHTS_NOT_100: A totals 105 (over by 5)");
  });
});

describe("Q-96 part 3: the inspection-requests file says what each row will do", () => {
  const context = { units: new Map([[1, { id: "u1", modelCode: "A" }], [2, { id: "u2", modelCode: "A" }]]), definitions: new Map([["A", new Map([["WALLS", "dA"]])]]), allActivityCodes: new Set(["WALLS"]),
    requests: new Map([["IR-1", { id: "r1", responseCode: null }], ["IR-2", { id: "r2", responseCode: "A" }]]) };
  it("a stored request is unchanged, a missing reply is the one modified row, a new request is new, a stored reply is never rewritten", () => {
    const plan = planRequests(rows(
      { requestCode: "IR-1", activityCode: "WALLS", unitNumbers: "1", requestedAt: "2026-09-01", responseCode: "B" },
      { requestCode: "IR-2", activityCode: "WALLS", unitNumbers: "1", requestedAt: "2026-09-01", responseCode: "C" },
      { requestCode: "IR-3", activityCode: "WALLS", unitNumbers: "1, 2", requestedAt: "2026-09-02" },
      { requestCode: "IR-4", activityCode: "WALLS", unitNumbers: "9", requestedAt: "2026-09-02" },
    ), context);
    expect(plan.effects.map(item => [item.row, item.key, item.effect, item.detail])).toEqual([
      [2, "IR-1", "modified", "response: — → B"],
      [3, "IR-2", "unchanged", "response kept: A (a stored reply is never rewritten)"],
      [4, "IR-3", "new", "WALLS · 2 unit(s)"],
      [5, "IR-4", "unmatched", "PMC_UNIT_NOT_FOUND: 9"],
    ]);
  });
});

describe("Q-96 part 3: the plan files say what each row will do", () => {
  const sept = new Date(Date.UTC(2026, 8, 1)).toISOString();
  const context = { definitions: new Map([[pmcDefinitionKey("A", "WALLS"), "dW"], [pmcDefinitionKey("A", "TILES"), "dT"]]), stored: new Map([["dW", new Map([[sept, { id: "b1", plannedPercent: 40 }]])]]) };
  it("monthly file: unchanged, modified from → to, new; a month that would plan less is refused with the reason", () => {
    const plan = planBaseline(rows(
      { modelCode: "A", activityCode: "WALLS", period: "2026-09-15", plannedPercent: "40" },
      { modelCode: "A", activityCode: "WALLS", period: "2026-10-01", plannedPercent: "70" },
      { modelCode: "A", activityCode: "TILES", period: "2026-10-01", plannedPercent: "20" },
    ), context);
    expect(plan.effects.map(item => [item.row, item.key, item.effect, item.detail])).toEqual([
      [2, "A/WALLS 2026-09", "unchanged", undefined], [3, "A/WALLS 2026-10", "new", "planned: 70%"], [4, "A/TILES 2026-10", "new", "planned: 20%"]]);
    const changed = planBaseline(rows({ modelCode: "A", activityCode: "WALLS", period: "2026-09-01", plannedPercent: "45" }), context);
    expect(changed.effects[0]).toEqual({ row: 2, effect: "modified", key: "A/WALLS 2026-09", detail: "planned: 40% → 45%" });
    const falling = planBaseline(rows({ modelCode: "A", activityCode: "WALLS", period: "2026-10-01", plannedPercent: "30" }), context);
    expect(falling.effects[0].effect).toBe("invalid");
  });
  it("start/end file: one line per activity — new with its months, and the same row again unchanged", () => {
    const empty = { definitions: context.definitions, stored: new Map() };
    const first = planBaselineDates(rows({ modelCode: "A", activityCode: "TILES", startDate: "2026-09-01", endDate: "2026-11-30" }), empty);
    expect(first.effects).toEqual([{ row: 2, effect: "new", key: "A/TILES", detail: "3 month(s) planned" }]);
    const stored = new Map([["dT", new Map(first.creates.map((point, index) => [point.periodAt.toISOString(), { id: `s${index}`, plannedPercent: point.plannedPercent }]))]]);
    const again = planBaselineDates(rows({ modelCode: "A", activityCode: "TILES", startDate: "2026-09-01", endDate: "2026-11-30" }), { definitions: context.definitions, stored });
    expect(again.effects).toEqual([{ row: 2, effect: "unchanged", key: "A/TILES" }]);
    const moved = planBaselineDates(rows({ modelCode: "A", activityCode: "TILES", startDate: "2026-09-01", endDate: "2026-12-31" }), { definitions: context.definitions, stored });
    expect(moved.effects[0]).toMatchObject({ effect: "modified", key: "A/TILES" });
  });
});

describe("PMC import: status of each unit-activity cell", () => {
  const context = {
    units: new Map([[1, { id: "u1", modelCode: "A" }], [2, { id: "u2", modelCode: "B" }]]),
    definitions: new Map([["A", new Map([["WALLS", "dA"]])], ["B", new Map([["TILES", "dB"]])]]),
    allActivityCodes: new Set(["WALLS", "TILES"]),
    verificationStatuses: new Map([["PAID", "v-paid"]]),
    engineers: new Map([["eng@example.test", 7]]),
    cells: new Map<string, { id: string; status: "NOT_STARTED" | "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETE"; verificationStatusId: string | null }>(),
  };

  it("plans a new cell, reading Arabic status words, engineer and date", () => {
    const plan = planStatus(rows({ unitNumber: "1", activityCode: "WALLS", status: "مكتمل", verificationStatus: "PAID", engineerEmail: "ENG@example.test", changedAt: "2026-09-01" }), context);
    expect(plan.errors).toEqual([]);
    expect(plan.operations).toEqual([{ unitId: "u1", unitNumber: 1, activityDefinitionId: "dA", status: "COMPLETE", verificationStatusId: "v-paid", engineerUserId: 7, changedAt: new Date("2026-09-01T00:00:00.000Z"), existing: null }]);
  });

  it("is a no-op for an unchanged cell, keeps a stored verification status when the column is blank, updates on change", () => {
    const stored = { ...context, cells: new Map([["u1:dA", { id: "p1", status: "IN_PROGRESS" as const, verificationStatusId: "v-paid" }]]) };
    expect(planStatus(rows({ unitNumber: "1", activityCode: "WALLS", status: "IN_PROGRESS" }), stored).counts).toEqual({ create: 0, update: 0, unchanged: 1 });
    const moved = planStatus(rows({ unitNumber: "1", activityCode: "WALLS", status: "COMPLETE" }), stored);
    expect(moved.operations).toEqual([expect.objectContaining({ status: "COMPLETE", verificationStatusId: "v-paid", existing: { id: "p1", status: "IN_PROGRESS" } })]);
  });

  it("rejects each kind of bad row with its own reason", () => {
    const plan = planStatus(rows(
      { unitNumber: "99", activityCode: "WALLS", status: "Complete" },
      { unitNumber: "1", activityCode: "TILES", status: "Complete" },
      { unitNumber: "1", activityCode: "NOPE", status: "Complete" },
      { unitNumber: "1", activityCode: "WALLS", status: "finished-ish" },
      { unitNumber: "1", activityCode: "WALLS", status: "Complete", verificationStatus: "UNKNOWN" },
      { unitNumber: "1", activityCode: "WALLS", status: "Complete", engineerEmail: "stranger@example.test" },
      { unitNumber: "1", activityCode: "WALLS", status: "Complete", changedAt: "yesterday-ish" },
      { unitNumber: "1", activityCode: "WALLS", status: "Complete" },
      { unitNumber: "1", activityCode: "WALLS", status: "In Progress" },
    ), context);
    expect(codes(plan.errors)).toEqual(["PMC_UNIT_NOT_FOUND", "PMC_ACTIVITY_NOT_IN_UNIT_MODEL", "PMC_ACTIVITY_NOT_FOUND", "PMC_STATUS_INVALID", "PMC_VERIFICATION_STATUS_UNKNOWN", "PMC_ENGINEER_NOT_A_MEMBER", "PMC_DATE_INVALID", "IMPORT_DUPLICATE_FILE_KEY"]);
    expect(plan.operations).toHaveLength(1);
  });
});

describe("Q-96: what each row will do, before saving — new, modified, unchanged, duplicate, unmatched, invalid, by row number", () => {
  const context = {
    units: new Map([[1, { id: "u1", modelCode: "A" }], [2, { id: "u2", modelCode: "A" }], [3, { id: "u3", modelCode: "A" }]]),
    definitions: new Map([["A", new Map([["WALLS", "dA"], ["TILES", "dT"]])]]),
    allActivityCodes: new Set(["WALLS", "TILES"]),
    verificationStatuses: new Map<string, string>(),
    engineers: new Map<string, number>(),
    cells: new Map<string, { id: string; status: "NOT_STARTED" | "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETE"; verificationStatusId: string | null }>([
      ["u1:dA", { id: "p1", status: "COMPLETE", verificationStatusId: null }], ["u2:dA", { id: "p2", status: "IN_PROGRESS", verificationStatusId: null }], ["u3:dA", { id: "p3", status: "NOT_STARTED", verificationStatusId: null }],
    ]),
  };
  const file = [{ unitNumber: "1", activityCode: "WALLS", status: "COMPLETE" }, { unitNumber: "2", activityCode: "WALLS", status: "IN_PROGRESS" }, { unitNumber: "3", activityCode: "WALLS", status: "NOT_STARTED" }];

  it("the same file again: every row unchanged, nothing new, nothing to confirm", () => {
    const plan = planStatus(rows(...file), context);
    expect(effectCounts(plan.effects)).toEqual({ new: 0, modified: 0, unchanged: 3, duplicate: 0, unmatched: 0, invalid: 0 });
    expect(plan.operations).toHaveLength(0);
  });

  it("one row changed: exactly that row is modified (from → to), named by its row number; the others stay unchanged", () => {
    const changed = file.map((row, i) => (i === 1 ? { ...row, status: "COMPLETE" } : row));
    const plan = planStatus(rows(...changed), context);
    expect(plan.effects.filter(item => item.effect !== "unchanged")).toEqual([{ row: 3, effect: "modified", key: "2 · WALLS", detail: "IN_PROGRESS → COMPLETE" }]);
    expect(plan.operations).toEqual([expect.objectContaining({ unitNumber: 2, existing: { id: "p2", status: "IN_PROGRESS" } })]);
  });

  it("a new cell, a duplicate row, a villa the project does not have and a bad status are each classed apart", () => {
    const plan = planStatus(rows(...file, { unitNumber: "1", activityCode: "TILES", status: "IN_PROGRESS" }, { unitNumber: "1", activityCode: "TILES", status: "COMPLETE" }, { unitNumber: "77", activityCode: "WALLS", status: "COMPLETE" }, { unitNumber: "2", activityCode: "TILES", status: "half" }), context);
    expect(plan.effects.slice(3).map(item => [item.row, item.effect, item.key])).toEqual([[5, "new", "1 · TILES"], [6, "duplicate", "1 · TILES"], [7, "unmatched", "77 · WALLS"], [8, "invalid", "2 · TILES"]]);
    expect(effectCounts(plan.effects)).toEqual({ new: 1, modified: 0, unchanged: 3, duplicate: 1, unmatched: 1, invalid: 1 });
  });

  it("the villa register: re-upload is unchanged; a changed weight is one modified row with its from → to; a new villa is new", () => {
    const stored = { zones: new Map([["Z1", { id: "z1" }]]), blocks: new Map([["B1", { id: "b1", zoneCode: "Z1" }]]), units: new Map([[1, { id: "u1", blockCode: "B1", modelCode: "A", saleStatus: null, unitWeight: 1 }], [2, { id: "u2", blockCode: "B1", modelCode: "A", saleStatus: null, unitWeight: 1 }]]) };
    const register = [{ zoneCode: "Z1", blockCode: "B1", unitNumber: "1", modelCode: "A" }, { zoneCode: "Z1", blockCode: "B1", unitNumber: "2", modelCode: "A" }];
    expect(effectCounts(planLocations(rows(...register), stored).effects)).toMatchObject({ new: 0, modified: 0, unchanged: 2 });
    const plan = planLocations(rows(register[0]!, { ...register[1]!, unitWeight: "2" }, { zoneCode: "Z1", blockCode: "B1", unitNumber: "3", modelCode: "A" }, { zoneCode: "Z1", blockCode: "B1", unitNumber: "3", modelCode: "A" }, { zoneCode: "Z1", blockCode: "B1", unitNumber: "1", modelCode: "B" }), stored);
    expect(plan.effects.map(item => [item.row, item.effect])).toEqual([[2, "unchanged"], [3, "modified"], [4, "new"], [5, "duplicate"], [6, "duplicate"]]);
    expect(plan.effects[1]!.detail).toBe("unitWeight: 1 → 2");
  });
});

describe("PMC import: inspection requests", () => {
  const context = {
    units: new Map([[1, { id: "u1", modelCode: "A" }], [2, { id: "u2", modelCode: "A" }], [3, { id: "u3", modelCode: "B" }]]),
    definitions: new Map([["A", new Map([["WALLS", "dA"]])], ["B", new Map([["WALLS", "dB"]])]]),
    allActivityCodes: new Set(["WALLS"]),
    requests: new Map([["IR-OLD", { id: "r-old", responseCode: null as string | null }], ["IR-DONE", { id: "r-done", responseCode: "A" }]]),
  };
  const base = { activityCode: "WALLS", requestedAt: "2026-10-01" };

  it("creates a request over a unit range with its reply, and resolves the activity in the units' model", () => {
    const plan = planRequests(rows({ ...base, requestCode: "IR-1", unitNumbers: "1-2", consultant: "Consultant X", responseCode: "b" }), context);
    expect(plan.errors).toEqual([]);
    expect(plan.creates).toEqual([expect.objectContaining({ requestCode: "IR-1", activityDefinitionId: "dA", unitIds: ["u1", "u2"], consultantLabel: "Consultant X", responseCode: "B" })]);
  });

  it("never rewrites a stored request: it only supplies a reply that was still missing", () => {
    const plan = planRequests(rows({ ...base, requestCode: "IR-OLD", unitNumbers: "1", responseCode: "C" }, { ...base, requestCode: "IR-DONE", unitNumbers: "1", responseCode: "B" }), context);
    expect(plan.replies).toEqual([{ id: "r-old", requestCode: "IR-OLD", responseCode: "C" }]);
    expect(plan.counts).toEqual({ create: 0, update: 1, unchanged: 1 });
  });

  it("rejects mixed models, unknown units, a reversed range, a bad reply and duplicate request codes", () => {
    const plan = planRequests(rows(
      { ...base, requestCode: "IR-2", unitNumbers: "1, 3" },
      { ...base, requestCode: "IR-3", unitNumbers: "1, 77" },
      { ...base, requestCode: "IR-4", unitNumbers: "9-1" },
      { ...base, requestCode: "IR-5", unitNumbers: "1", responseCode: "Z" },
      { ...base, requestCode: "IR-6", unitNumbers: "1" },
      { ...base, requestCode: "IR-6", unitNumbers: "2" },
      { ...base, requestCode: "IR-7", unitNumbers: "1", requestedAt: "soon" },
    ), context);
    expect(codes(plan.errors)).toEqual(["PMC_REQUEST_MIXED_MODELS", "PMC_UNIT_NOT_FOUND", "PMC_UNIT_RANGE_INVALID", "PMC_RESPONSE_CODE_INVALID", "IMPORT_DUPLICATE_FILE_KEY", "PMC_DATE_INVALID"]);
    expect(plan.creates.map(create => create.requestCode)).toEqual(["IR-6"]);
  });
});

describe("PMC import: baseline", () => {
  const context = { definitions: new Map([[pmcDefinitionKey("A", "WALLS"), "dA"]]), stored: new Map([["dA", new Map([["2026-01-01T00:00:00.000Z", { id: "b1", plannedPercent: 10 }]])]]) };

  it("plans new months, normalises each date to its month, and leaves an unchanged month alone", () => {
    const plan = planBaseline(rows({ modelCode: "A", activityCode: "WALLS", period: "2026-01-15", plannedPercent: "10" }, { modelCode: "A", activityCode: "WALLS", period: "2026-02-20", plannedPercent: "30%" }), context);
    expect(plan.errors).toEqual([]);
    expect(plan.creates).toEqual([{ activityDefinitionId: "dA", periodAt: new Date("2026-02-01T00:00:00.000Z"), plannedPercent: 30 }]);
    expect(plan.counts).toEqual({ create: 1, update: 0, unchanged: 1 });
  });

  it("requires the plan to be cumulative, including against months already stored", () => {
    const plan = planBaseline(rows({ modelCode: "A", activityCode: "WALLS", period: "2026-02-01", plannedPercent: "5" }), context);
    expect(codes(plan.errors)).toEqual(["PMC_BASELINE_NOT_CUMULATIVE"]);
    expect(plan.creates).toEqual([]);
  });

  it("rejects an unknown activity, a percentage above 100, an unreadable month and a repeated month", () => {
    const plan = planBaseline(rows(
      { modelCode: "A", activityCode: "NOPE", period: "2026-03-01", plannedPercent: "50" },
      { modelCode: "A", activityCode: "WALLS", period: "2026-03-01", plannedPercent: "150" },
      { modelCode: "A", activityCode: "WALLS", period: "later", plannedPercent: "50" },
      { modelCode: "A", activityCode: "WALLS", period: "2026-04-01", plannedPercent: "50" },
      { modelCode: "A", activityCode: "WALLS", period: "2026-04-20", plannedPercent: "60" },
    ), context);
    expect(codes(plan.errors)).toEqual(["PMC_ACTIVITY_NOT_FOUND", "IMPORT_INVALID_NUMBER", "PMC_DATE_INVALID", "IMPORT_DUPLICATE_FILE_KEY"]);
  });
});

// Hand calculation (docs/PMC_BASELINE_DATES_HAND_CHECKS.md): 16 Sep to 15 Nov 2026 is 15 + 31 + 15 = 61 days, both ends included.
describe("PMC import: baseline given as start and end dates (G-042)", () => {
  const context = { definitions: new Map([[pmcDefinitionKey("A", "WALLS"), "d1"], [pmcDefinitionKey("A", "PAINT"), "d2"]]), stored: new Map() };
  const dated = (activityCode: string, startDate: string, endDate: string) => ({ modelCode: "A", activityCode, startDate, endDate });

  it("expands one activity into the planned completion by the end of each month, by calendar days", () => {
    const plan = planBaselineDates(rows(dated("WALLS", "2026-09-16", "2026-11-15")), context);
    expect(plan.errors).toEqual([]);
    // by 30 Sep: 15 of 61 days; by 31 Oct: 46 of 61; by the end: all 61
    expect(plan.creates.map(row => [row.periodAt.toISOString().slice(0, 7), row.plannedPercent])).toEqual([["2026-09", 24.5902], ["2026-10", 75.4098], ["2026-11", 100]]);
    expect(plan.counts).toEqual({ create: 3, update: 0, unchanged: 0 });
  });

  it("an activity inside one month is 100% for that month, and a one-day activity too", () => {
    const plan = planBaselineDates(rows(dated("WALLS", "2026-10-05", "2026-10-20"), dated("PAINT", "2026-10-31", "2026-10-31")), context);
    expect(plan.creates.map(row => [row.activityDefinitionId, row.periodAt.toISOString().slice(0, 7), row.plannedPercent])).toEqual([["d1", "2026-10", 100], ["d2", "2026-10", 100]]);
  });

  it("is cumulative by construction and ends at exactly 100 across a year end", () => {
    const plan = planBaselineDates(rows(dated("WALLS", "2026-12-20", "2027-01-10")), context);
    const values = plan.creates.map(row => row.plannedPercent);
    expect(values).toEqual([54.5455, 100]); // 12 of 22 days by 31 Dec (12 to 31 Dec, 10 in January)
    expect(values.every((value, index) => index === 0 || value >= values[index - 1])).toBe(true);
  });

  it("re-importing the same dates changes nothing, and moving the end date updates only the months that move", () => {
    const first = planBaselineDates(rows(dated("WALLS", "2026-09-16", "2026-11-15")), context);
    const stored = new Map([["d1", new Map(first.creates.map((row, index) => [row.periodAt.toISOString(), { id: `s${index}`, plannedPercent: row.plannedPercent }]))]]);
    expect(planBaselineDates(rows(dated("WALLS", "2026-09-16", "2026-11-15")), { ...context, stored }).counts).toEqual({ create: 0, update: 0, unchanged: 3 });
    // ends 30 Nov instead: 76 days; Sep 15/76 = 19.7368 and Oct 46/76 = 60.5263 move, Nov is 100 either way
    const moved = planBaselineDates(rows(dated("WALLS", "2026-09-16", "2026-11-30")), { ...context, stored });
    expect(moved.counts).toEqual({ create: 0, update: 2, unchanged: 1 });
    expect(moved.updates.map(row => row.plannedPercent)).toEqual([19.7368, 60.5263]);
  });

  it("refuses an end before the start, a bad date and a repeated activity (every later repeat), each with its row", () => {
    const plan = planBaselineDates(rows(dated("WALLS", "2026-10-10", "2026-10-01"), dated("PAINT", "soon", "2026-10-01"), dated("GHOST", "2026-10-01", "2026-10-02"), dated("WALLS", "2026-10-01", "2026-10-02"), dated("WALLS", "2026-10-03", "2026-10-04")), context);
    expect(plan.errors.map(error => [error.rowNumber, error.code, error.field])).toEqual([[2, "PMC_BASELINE_END_BEFORE_START", "endDate"], [3, "PMC_DATE_INVALID", "startDate"], [5, "IMPORT_DUPLICATE_FILE_KEY", "activityCode"], [6, "IMPORT_DUPLICATE_FILE_KEY", "activityCode"]]);
    expect(plan.creates).toEqual([]);
  });

  it("an unknown activity is reported once the file itself is sound", () => {
    expect(codes(planBaselineDates(rows(dated("GHOST", "2026-10-01", "2026-10-02")), context).errors)).toEqual(["PMC_ACTIVITY_NOT_FOUND"]);
  });

  it("reads Arabic headers", async () => {
    const parsed = await parsePmcImportFile({ kind: "baselineDates", format: "csv", bytes: Buffer.from("النموذج,النشاط,تاريخ البداية,تاريخ النهاية\nA,WALLS,2026-09-16,2026-11-15\n", "utf8") });
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].cells).toMatchObject({ modelCode: "A", activityCode: "WALLS", startDate: "2026-09-16", endDate: "2026-11-15" });
  });
});
