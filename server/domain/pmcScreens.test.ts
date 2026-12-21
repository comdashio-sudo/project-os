import { describe, expect, it } from "vitest";
import { activitiesMatrix, approvals, filterDataset, freshnessOf, inspections, latestUpdates, pendingAtVerifier, periodReport, programme, monthWorks, phaseCards, progressBoard, siteMap, stagesView, unitCard, zones, type PmcDataset } from "./pmcScreens";

// The dataset and every expected number below are worked by hand in
// docs/PMC_PHASE_C_HAND_CHECKS.md. Four units of one model (WALLS 60, PAINT 40).
const at = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const unit = (n: number, zoneCode: string, blockCode: string) => ({ id: `u${n}`, number: n, modelCode: "A", weight: 1, zoneCode, blockCode });
const ds: PmcDataset = {
  now: new Date("2026-10-15T12:00:00.000Z"),
  factors: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 1 },
  units: [unit(1, "Z1", "B1"), unit(2, "Z1", "B1"), unit(3, "Z2", "B2"), unit(4, "Z2", "B2")],
  definitions: [
    { id: "d1", modelCode: "A", code: "WALLS", name: "Walls", weightPercent: 60, groupCode: "CIV", groupName: "Civil", stageCode: "INT", stageName: "Internal" },
    { id: "d2", modelCode: "A", code: "PAINT", name: "Paint", weightPercent: 40, groupCode: "FIN", groupName: "Finishing", stageCode: "EXT", stageName: "External" },
  ],
  cells: [
    { id: "c1", unitId: "u1", definitionId: "d1", status: "COMPLETE", verificationStatusId: "V2", assignedUserId: 10, lastChangedAt: at("2026-10-13") },
    { id: "c2", unitId: "u2", definitionId: "d1", status: "COMPLETE", verificationStatusId: "V1", assignedUserId: 10, lastChangedAt: at("2026-10-13") },
    { id: "c3", unitId: "u3", definitionId: "d1", status: "COMPLETE", verificationStatusId: "V1", assignedUserId: 11, lastChangedAt: new Date("2026-10-15T08:00:00.000Z") },
    { id: "c4", unitId: "u1", definitionId: "d2", status: "COMPLETE", verificationStatusId: "V2", assignedUserId: 11, lastChangedAt: at("2026-10-05") },
    { id: "c5", unitId: "u4", definitionId: "d2", status: "COMPLETE", verificationStatusId: null, assignedUserId: 10, lastChangedAt: at("2026-09-20") },
  ],
  history: [
    { unitId: "u1", definitionId: "d1", from: null, to: "COMPLETE", userId: 10, at: at("2026-10-13") },
    { unitId: "u2", definitionId: "d1", from: null, to: "COMPLETE", userId: 10, at: at("2026-10-13") },
    { unitId: "u3", definitionId: "d1", from: null, to: "IN_PROGRESS", userId: 11, at: at("2026-10-14") },
    { unitId: "u3", definitionId: "d1", from: "IN_PROGRESS", to: "COMPLETE", userId: 11, at: at("2026-10-15") },
    { unitId: "u1", definitionId: "d2", from: null, to: "COMPLETE", userId: 11, at: at("2026-10-05") },
    { unitId: "u4", definitionId: "d2", from: null, to: "COMPLETE", userId: 10, at: at("2026-09-20") },
  ],
  verification: [{ id: "V1", code: "PENDING", label: "Verifier pending", pending: true, sortOrder: 1 }, { id: "V2", code: "PAID", label: "Paid", pending: false, sortOrder: 2 }],
  requests: [
    { id: "r1", code: "IR-1", definitionId: "d1", contractor: "C1", consultant: "X", response: "A", requestedAt: at("2026-10-10"), unitNumbers: [1, 2], steps: [] },
    { id: "r2", code: "IR-2", definitionId: "d1", contractor: "C1", consultant: "X", response: "B", requestedAt: at("2026-10-11"), unitNumbers: [3], steps: [] },
    { id: "r3", code: "IR-3", definitionId: "d2", contractor: "C2", consultant: "Y", response: null, requestedAt: at("2026-10-12"), unitNumbers: [1], steps: [{ code: "CONFIGURATIONS", status: "complete", holder: null, order: 1 }, { code: "MANAGER_APPROVAL", status: "in_progress", holder: "Manager", order: 2 }] },
    { id: "r4", code: "IR-4", definitionId: "d2", contractor: "C2", consultant: "X", response: null, requestedAt: at("2026-10-01"), unitNumbers: [4], steps: [{ code: "WAITING_CONSULTANT", status: "in_progress", holder: "Consultant X", order: 4 }] },
  ],
  baselines: new Map([["d1", [{ at: at("2026-09-01"), percent: 50 }, { at: at("2026-10-01"), percent: 80 }, { at: at("2026-11-01"), percent: 100 }]], ["d2", [{ at: at("2026-10-01"), percent: 50 }]]]),
  people: new Map([[10, "Eng One"], [11, "Eng Two"]]),
  sources: [{ source: "cells", lastAt: new Date("2026-10-15T08:00:00.000Z") }, { source: "baseline", lastAt: null }],
};

describe("PMC screens, checked against the hand calculations", () => {
  it("screen 1: per engineer, updates, active days, unit range, percentage added and its split by group", () => {
    const result = latestUpdates(ds);
    expect(result.engineers.map(e => e.name)).toEqual(["Eng One", "Eng Two"]); // 3 updates each, ordered by name
    const one = result.engineers[0];
    expect(one).toMatchObject({ updates: 3, activeDays: 2, unitFrom: 1, unitTo: 4, addedProjectPercent: 40 });
    expect(one.byGroup).toEqual([{ groupCode: "CIV", groupName: "Civil", addedProjectPercent: 30, updates: 2 }, { groupCode: "FIN", groupName: "Finishing", addedProjectPercent: 10, updates: 1 }]);
    expect(result.engineers[1]).toMatchObject({ updates: 3, unitFrom: 1, unitTo: 3, addedProjectPercent: 25 });
    // 40 + 25 = 65 = the project's current progress (260 weight points over 4 units).
    expect(result.totals).toEqual({ updates: 6, addedProjectPercent: 65 });
  });

  it("screens 7 and 8: the same history by week and by month", () => {
    const weekly = periodReport(ds, "week").periods;
    expect(weekly.map(p => [p.from, p.updates, p.addedProjectPercent])).toEqual([["2026-10-12", 4, 45], ["2026-10-05", 1, 10], ["2026-09-14", 1, 10]]);
    expect(weekly[0].byStatus).toEqual([{ status: "IN_PROGRESS", updates: 1 }, { status: "COMPLETE", updates: 3 }]);
    expect(weekly[0].byGroup).toEqual([{ groupCode: "CIV", addedProjectPercent: 45 }]);
    const monthly = periodReport(ds, "month").periods;
    expect(monthly.map(p => [p.from, p.updates, p.addedProjectPercent])).toEqual([["2026-10-01", 5, 55], ["2026-09-01", 1, 10]]);
  });

  it("screen 2: replies per consultant, per day and per activity", () => {
    const result = approvals(ds);
    expect(result.byConsultant).toEqual([{ key: "X", A: 1, B: 1, C: 0, UR: 0, pending: 1, total: 3 }, { key: "Y", A: 0, B: 0, C: 0, UR: 0, pending: 1, total: 1 }]);
    expect(result.byDay.map(d => [d.key, d.total, d.pending])).toEqual([["2026-10-01", 1, 1], ["2026-10-10", 1, 0], ["2026-10-11", 1, 0], ["2026-10-12", 1, 1]]);
    expect(result.byActivity).toEqual([{ key: "PAINT", A: 0, B: 0, C: 0, UR: 0, pending: 2, total: 2 }, { key: "WALLS", A: 1, B: 1, C: 0, UR: 0, pending: 0, total: 2 }]);
    expect(result.requests[0].code).toBe("IR-3"); // newest first
    expect(filterDataset(ds, { consultant: "Y" }).requests.map(r => r.code)).toEqual(["IR-3"]);
    expect(filterDataset(ds, { contractor: "C1" }).requests.map(r => r.code)).toEqual(["IR-1", "IR-2"]);
  });

  it("screen 4: where each request stands, who holds it, and the most stalled activity", () => {
    const result = inspections(ds);
    expect(result.byStage).toEqual([{ stage: "MANAGER_APPROVAL", count: 1, percent: 25 }, { stage: "WAITING_CONSULTANT", count: 1, percent: 25 }, { stage: "ANSWERED", count: 2, percent: 50 }]);
    expect(result.heldBy).toEqual([{ holder: "Consultant X", count: 1 }, { holder: "Manager", count: 1 }]);
    expect(result.stalledActivities).toEqual([{ activityCode: "PAINT", activityName: "Paint", open: 2, oldestDays: 14 }]);
  });

  it("screen 5: group and activity against verification status, by count and weight", () => {
    const result = activitiesMatrix(ds);
    expect(result.columns.map(c => c.code)).toEqual(["PENDING", "PAID", "—"]);
    const civil = result.groups.find(g => g.groupCode === "CIV")!;
    const walls = civil.activities[0];
    expect(walls.total).toBe(4);
    expect(walls.cells.map(c => [c.count, c.weightPoints, c.sharePercent])).toEqual([[2, 120, 50], [1, 60, 25], [1, 60, 25]]);
    const paint = result.groups.find(g => g.groupCode === "FIN")!.activities[0];
    expect(paint.cells.map(c => [c.count, c.weightPoints, c.sharePercent])).toEqual([[0, 0, 0], [1, 40, 25], [3, 120, 75]]);
  });

  it("screen 6: zone and stage by engineer, with completion", () => {
    const rows = zones(ds).rows;
    expect(rows.find(r => r.zoneCode === "Z1" && r.stageCode === "INT" && r.engineer === "Eng One")).toMatchObject({ cells: 2, completeCells: 2, weightComplete: 120, completionPercent: 100 });
    expect(rows.find(r => r.zoneCode === "Z1" && r.stageCode === "EXT" && r.engineer === null)).toMatchObject({ cells: 1, completeCells: 0, completionPercent: 0 });
    expect(rows.find(r => r.zoneCode === "Z2" && r.stageCode === "EXT" && r.engineer === "Eng One")).toMatchObject({ cells: 1, completeCells: 1, weightComplete: 40 });
    expect(rows.reduce((sum, r) => sum + r.cells, 0)).toBe(8); // every unit x activity is somewhere
  });

  it("screen 9: cells waiting at the verifier, oldest first, with their age in days", () => {
    const result = pendingAtVerifier(ds);
    expect(result.total).toBe(2);
    expect(result.rows.map(r => [r.unitNumber, r.activityCode, r.ageDays])).toEqual([[2, "WALLS", 2], [3, "WALLS", 0]]);
    expect(result.buckets).toEqual([{ label: "0-7", count: 2 }, { label: "8-14", count: 0 }, { label: "15-30", count: 0 }, { label: "31+", count: 0 }]);
  });

  it("screen 11: stage against status, and the activity that is late against its baseline", () => {
    const result = stagesView(ds);
    const internal = result.stages.find(s => s.stageCode === "INT")!;
    expect(internal.byStatus.filter(s => s.count).map(s => [s.status, s.count, s.weightPoints, s.percent])).toEqual([["NOT_STARTED", 1, 60, 25], ["COMPLETE", 3, 180, 75]]);
    expect(internal.lateActivities).toEqual([{ activityCode: "WALLS", activityName: "Walls", actualPercent: 75, plannedPercent: 80 }]);
    const external = result.stages.find(s => s.stageCode === "EXT")!;
    expect(external.byStatus.filter(s => s.count).map(s => [s.status, s.count, s.percent])).toEqual([["NOT_STARTED", 2, 50], ["COMPLETE", 2, 50]]);
    expect(external.lateActivities).toEqual([]); // actual 50 against planned 50: on time
  });

  it("filters narrow every screen to the zone, and the percentages are of that scope", () => {
    const z2 = filterDataset(ds, { zone: "Z2" });
    expect(z2.units.map(u => u.number)).toEqual([3, 4]);
    // Unit weights now total 2, so completing WALLS in unit 3 adds 60 / 2 = 30 points of this scope.
    expect(latestUpdates(z2).engineers.find(e => e.name === "Eng Two")).toMatchObject({ updates: 2, addedProjectPercent: 30 });
    expect(periodReport(filterDataset(ds, { since: at("2026-10-01") }), "month").periods.map(p => p.from)).toEqual(["2026-10-01"]);
    expect(activitiesMatrix(filterDataset(ds, { group: "FIN" })).groups.map(g => g.groupCode)).toEqual(["FIN"]);
  });

  it("freshness lists each source with its age, and 'never' as null", () => {
    expect(freshnessOf(ds)).toEqual([{ source: "cells", lastAt: new Date("2026-10-15T08:00:00.000Z"), ageDays: 0 }, { source: "baseline", lastAt: null, ageDays: null }]);
  });

  it("#192-filters: the status of EACH chosen item in each villa, so «complete» can be asked about the items; an item no villa carries is null; none chosen adds nothing", () => {
    const rows = siteMap(ds, undefined, ["WALLS", "NOPE"]);
    expect(rows.map(u => u.itemStatus?.WALLS)).toEqual(["COMPLETE", "COMPLETE", "COMPLETE", "NOT_STARTED"]);
    expect(rows.every(u => u.itemStatus?.NOPE === null)).toBe(true);
    expect(siteMap(ds).every(u => u.itemStatus === undefined)).toBe(true);
  });

  it("screen 3: each unit coloured by the chosen activity, or by its overall progress", () => {
    expect(siteMap(ds, "WALLS").map(u => [u.unitNumber, u.status, u.progressPercent])).toEqual([[1, "COMPLETE", null], [2, "COMPLETE", null], [3, "COMPLETE", null], [4, "NOT_STARTED", null]]);
    // Overall: unit 1 has WALLS 60 + PAINT 40 = 100; units 2 and 3 only WALLS = 60; unit 4 only PAINT = 40.
    expect(siteMap(ds).map(u => [u.unitNumber, u.status, u.progressPercent])).toEqual([[1, null, 100], [2, null, 60], [3, null, 60], [4, null, 40]]);
    expect(siteMap(ds, "NOPE").every(u => u.status === null)).toBe(true);
  });

  it("Q-20: each unit also carries its overall progress and its current activity (the first, in order, not complete), with or without an activity chosen", () => {
    const expected = [[1, 100, null], [2, 60, "PAINT"], [3, 60, "PAINT"], [4, 40, "WALLS"]];
    for (const rows of [siteMap(ds), siteMap(ds, "WALLS")]) expect(rows.map(u => [u.unitNumber, u.overallPercent, u.currentActivity?.code ?? null])).toEqual(expected);
    // NEGATIVE: unit 4 has PAINT complete but WALLS not started; the current activity is WALLS (first in order), not the next after the last complete one
    expect(siteMap(ds)[3].currentActivity).toEqual({ code: "WALLS", name: "Walls" });
  });

  it("the unit card lists every activity of the unit's model with its status, verification and engineer", () => {
    const card = unitCard(ds, 1)!;
    expect(card).toMatchObject({ unitNumber: 1, modelCode: "A", zoneCode: "Z1", blockCode: "B1", progressPercent: 100 });
    expect(card.activities.map(a => [a.code, a.status, a.verificationStatus, a.engineer])).toEqual([["WALLS", "COMPLETE", "Paid", "Eng One"], ["PAINT", "COMPLETE", "Paid", "Eng Two"]]);
    expect(unitCard(ds, 4)!.activities.find(a => a.code === "WALLS")).toMatchObject({ status: "NOT_STARTED", verificationStatus: null, engineer: null });
    expect(unitCard(ds, 99)).toBeNull();
  });

  it("screen 10: planned against actual by month, cumulative and per month, matching docs/PMC_PHASE_D_HAND_CHECKS.md", () => {
    const result = programme(ds);
    expect(result.hasBaseline).toBe(true);
    // Planned: WALLS 50/80/100 x 60 and PAINT 50 from October x 40 -> 30, 48 + 20 = 68, 60 + 20 = 80.
    // Actual: September 10 (one PAINT cell), October 10 + 30 + 15 = 55 -> cumulative 10 and 65.
    expect(result.months).toEqual([
      { month: "2026-09-01", planned: 30, actual: 10, plannedInMonth: 30, actualInMonth: 10, variance: -20 },
      { month: "2026-10-01", planned: 68, actual: 65, plannedInMonth: 38, actualInMonth: 55, variance: -3 },
      { month: "2026-11-01", planned: 80, actual: null, plannedInMonth: 12, actualInMonth: null, variance: null },
    ]);
    expect(result).toMatchObject({ plannedToDate: 68, actualToDate: 65, progressFromCells: 65, cellsWithoutHistory: 0 });
  });

  it("screen 10: repeated imported transitions do not earn the same villa item twice", () => {
    const first = ds.history.find(h => h.unitId === "u4" && h.definitionId === "d2")!;
    const duplicate = { ...first, at: at("2026-10-01") };
    const result = programme({ ...ds, history: [duplicate, ...ds.history] });
    expect(result.actualToDate).toBe(65);
    expect(result.months[0]?.actual).toBe(10);
  });

  it("screen 10: says there is no baseline instead of drawing a flat zero line, and flags cells that have no history", () => {
    const noBaseline = programme({ ...ds, baselines: new Map() });
    expect(noBaseline.hasBaseline).toBe(false);
    expect(noBaseline.months.every(m => m.planned === null && m.variance === null)).toBe(true);
    expect(noBaseline.months.find(m => m.month === "2026-10-01")?.actual).toBe(65);
    // A cell that was set without a history row (it would not be in the cumulative actual) is counted.
    const unrecorded = programme({ ...ds, cells: [...ds.cells, { id: "c9", unitId: "u2", definitionId: "d2", status: "COMPLETE", verificationStatusId: null, assignedUserId: null, lastChangedAt: null }] });
    expect(unrecorded.cellsWithoutHistory).toBe(1);
    expect(unrecorded.actualToDate).toBe(65); // the history still says 65 ...
    expect(unrecorded.progressFromCells).toBe(75); // ... while the cells say 75: the gap is visible, not hidden
  });

  it("Q-63 progress board: actual, planned today (inside the month), variance, SPI, the month's target and the weekly pace — by hand", () => {
    const board = progressBoard(ds);
    // plan: 30 at the end of September, 68 at the end of October; on 15 Oct 12:00, 14.5 of 31 days are gone -> 30 + 38 x 14.5/31 = 47.7742
    expect(board.kpi).toEqual({ actual: 65, plannedToday: 47.7742, variance: 17.2258, spi: 1.3606, monthTarget: 68, perWeekNeeded: 1.2727, thisMonth: 55 });
    expect(board.counts.villas).toBe(4);
    expect(board.counts.done + board.counts.inProgress + board.counts.notStarted + board.counts.unknown).toBe(4);
    // what October added to each villa sums to the month's actual (unit weights are equal here)
    expect(board.units.reduce((sum, u) => sum + (u.thisMonthPercent ?? 0), 0) / 4).toBeCloseTo(55, 4);
  });

  it("Q-63 (3): each villa carries its variance to today's plan, its package, its inspection requests by reply and the NCRs open on it — by hand", () => {
    const board = progressBoard({ ...ds, units: ds.units.map(u => ({ ...u, package: u.number === 1 ? "PKG-A" : null })) }, { openNcrsByUnit: new Map([[2, ["NCR-7", "NCR-9"]]]) });
    const byNumber = Object.fromEntries(board.units.map(u => [u.unitNumber, u]));
    // requests: IR-1 (A) on villas 1 and 2, IR-2 (B) on 3, IR-3 (no reply yet) on 1, IR-4 (no reply yet) on 4
    expect(byNumber[1].approvals).toEqual({ approved: 1, rejected: 0, pending: 1 });
    expect(byNumber[2].approvals).toEqual({ approved: 1, rejected: 0, pending: 0 });
    expect(byNumber[3].approvals).toEqual({ approved: 1, rejected: 0, pending: 0 });
    expect(byNumber[4].approvals).toEqual({ approved: 0, rejected: 0, pending: 1 });
    expect(byNumber[1].package).toBe("PKG-A"); expect(byNumber[2].package).toBeNull();
    expect(byNumber[2].openNcrs).toEqual(["NCR-7", "NCR-9"]); expect(byNumber[1].openNcrs).toEqual([]);
    // the villa against ITS OWN plan today (its model's items at their baselines, #604): progress minus that plan; a villa with no plan or no number has no variance
    for (const unit of board.units) expect(unit.variancePercent).toBe(unit.progressPercent === null || unit.plannedPercent === null ? null : Math.round((unit.progressPercent - unit.plannedPercent) * 10000) / 10000);
    expect(board.units.some(unit => unit.variancePercent !== null)).toBe(true); // the fixture has plans and progress: at least one villa is compared
  });

  it("I4 (4 د): the board names its data date — the latest cell change or history row; with nothing recorded it is null, never today", () => {
    const board = progressBoard(ds);
    const latest = Math.max(...ds.cells.map(c => c.lastChangedAt?.getTime() ?? 0), ...ds.history.map(h => h.at.getTime()));
    expect(board.dataDate?.getTime()).toBe(latest);
    expect(progressBoard({ ...ds, cells: ds.cells.map(c => ({ ...c, lastChangedAt: null })), history: [] }).dataDate).toBeNull();
  });

  it("ignores future legacy execution dates in both cells and history when reporting the data date", () => {
    const now = new Date("2026-12-07T20:00:00Z");
    const valid = new Date("2026-12-06T00:00:00Z");
    const future = new Date("2029-10-17T00:00:00Z");
    const nextRiyadhDay = new Date("2026-12-07T21:00:00Z");
    const cells = ds.cells.map((cell, index) => ({ ...cell, lastChangedAt: index === 0 ? valid : future }));
    const history = ds.history.map(event => ({ ...event, at: nextRiyadhDay }));
    const result = progressBoard({ ...ds, now, cells, history });
    expect(result.dataDate).toEqual(valid);
    expect(progressBoard({ ...ds, now, cells: cells.map(cell => ({ ...cell, lastChangedAt: future })), history }).dataDate).toBeNull();
  });

  it("NEGATIVE Q-63 (3): without a baseline a villa's variance is unknown (null), never 0", () => {
    const board = progressBoard({ ...ds, baselines: new Map() });
    expect(board.units.every(u => u.variancePercent === null)).toBe(true);
  });

  it("NEGATIVE Q-63: without a baseline, planned, variance, SPI and the targets are unknown (null, shown «—»), never 0 — the actual stays", () => {
    const board = progressBoard({ ...ds, baselines: new Map() });
    expect(board.hasBaseline).toBe(false);
    expect(board.kpi).toMatchObject({ actual: 65, plannedToday: null, variance: null, spi: null, monthTarget: null, perWeekNeeded: null });
  });
  // Q-68: the «latest updates» screen is the PMC page's first tab. One engineer who has made tens of thousands of updates (a project's whole history, as the owner's will be) must not make it
  // wait: the old code copied the engineer's whole list for every update (quadratic), 95,000 updates took 52 seconds.
  it("screen 1 with 60,000 updates by one engineer answers in well under a second, with the same numbers", () => {
    const history = Array.from({ length: 60_000 }, (_unused, index) => ({ unitId: `u${(index % 4) + 1}`, definitionId: index % 2 ? "d1" : "d2", from: null, to: "COMPLETE" as const, userId: 10, at: at("2026-10-13") }));
    const started = performance.now();
    const result = latestUpdates({ ...ds, history });
    const took = performance.now() - started;
    expect(result.engineers).toHaveLength(1);
    expect(result.engineers[0]).toMatchObject({ updates: 60_000, activeDays: 1, unitFrom: 1, unitTo: 4 });
    expect(result.totals.updates).toBe(60_000);
    expect(took).toBeLessThan(2_000); // the quadratic copy took tens of seconds here; the linear one takes a few milliseconds
  }, 120_000);
});

describe("Q-63 (2): phase cards", () => {
  const villa = (phase: string | null, weight: number, progressPercent: number | null, thisMonthPercent: number | null = 0) => ({ phase, weight, progressPercent, thisMonthPercent });
  it("one card per phase in phase order (PH2 before PH10), each its villas' progress weighted by weight — by hand", () => {
    const cards = phaseCards([villa("PH10", 1, 100), villa("PH2", 1, 50, 10), villa("PH2", 3, 10, 2), villa("PH2", 1, 0)]);
    expect(cards.map(c => c.phase)).toEqual(["PH2", "PH10"]);
    // PH2: (1×50 + 3×10 + 1×0) / 5 = 16; this month (1×10 + 3×2 + 1×0) / 5 = 3.2
    expect(cards[0]).toEqual({ phase: "PH2", villas: 3, done: 0, inProgress: 2, notStarted: 1, unknown: 0, actual: 16, thisMonth: 3.2, planned: null, late: false }); // no plan: planned unknown, never «late»
    expect(cards[1]).toMatchObject({ phase: "PH10", villas: 1, done: 1, actual: 100 });
  });
  it("NEGATIVE: a villa whose progress is unknown is counted as unknown, never as 0; a phase of only unknowns has no actual (null), not 0", () => {
    const [card] = phaseCards([villa("PH1", 1, 80), villa("PH1", 5, null, null)]);
    expect(card).toMatchObject({ villas: 2, unknown: 1, actual: 80 });
    expect(phaseCards([villa("PH3", 1, null, null)])[0]).toMatchObject({ unknown: 1, actual: null, thisMonth: null });
  });
  it("review B on #604: a phase's plan is its villas' plans by weight, and it is late when its actual is under it — by hand", () => {
    const v = (phase: string, weight: number, progressPercent: number | null, plannedPercent: number | null) => ({ phase, weight, progressPercent, thisMonthPercent: 0, plannedPercent });
    // PH1: plan (1×60 + 1×40) / 2 = 50; actual (1×30 + 1×40) / 2 = 35 -> late. PH2: plan 20, actual 25 -> on plan
    const [ph1, ph2] = phaseCards([v("PH1", 1, 30, 60), v("PH1", 1, 40, 40), v("PH2", 1, 25, 20)]);
    expect(ph1).toMatchObject({ planned: 50, actual: 35, late: true });
    expect(ph2).toMatchObject({ planned: 20, actual: 25, late: false });
    // NEGATIVE: an unknown villa does not make its phase late (compared over the villas with a known progress), and no plan is never late
    expect(phaseCards([v("PH3", 1, 50, 40), v("PH3", 9, null, 90)])[0]).toMatchObject({ late: false });
    expect(phaseCards([v("PH4", 1, 0, null)])[0]).toMatchObject({ planned: null, late: false });
  });
  it("the board gives each villa its plan today from its model's items and the baseline — by hand", () => {
    // one rule with the KPI (domain/plannedToday, review D on #605): on 15 Oct 12:00, 14.5 of 31 days gone —
    // WALLS 50 + (80 − 50) × 14.5/31 = 64.03, PAINT 0 + 50 × 14.5/31 = 23.39 -> 0.6 × 64.03 + 0.4 × 23.39 = 47.774 for every villa of model A,
    // which is the KPI's plan today (47.7742) up to the items' rounding: the phase cards, the map and the KPI read one plan
    const board = progressBoard(ds);
    expect(board.units.every(u => u.plannedPercent === 47.774)).toBe(true);
    expect(board.units[0].plannedPercent).toBeCloseTo(board.kpi.plannedToday!, 2);
    expect(progressBoard({ ...ds, baselines: new Map() }).units.every(u => u.plannedPercent === null)).toBe(true);
  });
  it("villas with no phase are one card of their own, last, so the cards add up to the project's villas", () => {
    const cards = phaseCards([villa(null, 1, 10), villa("PH1", 1, 20), villa(null, 1, 30)]);
    expect(cards.map(c => c.phase)).toEqual(["PH1", null]);
    expect(cards.reduce((sum, c) => sum + c.villas, 0)).toBe(3);
  });
});

describe("Q-63 (2): this month's works and the S-curve", () => {
  it("one row per item the plan puts in October or the site moved in October — by hand", () => {
    // WALLS: 3 of 4 villas complete = 75; plan 80 at the end of October (the 1 Oct point), 50 at its start: 30 this month; 3 completed in October; behind
    // PAINT: 2 of 4 = 50; plan 50 at the end of October, nothing before: 50 this month; 1 completed in October (the other in September); not behind
    expect(monthWorks(ds)).toEqual([
      { id: "d2", code: "PAINT", name: "Paint", model: "A", villas: 4, actual: 50, planned: 50, plannedInMonth: 50, completedThisMonth: 1, behind: false },
      { id: "d1", code: "WALLS", name: "Walls", model: "A", villas: 4, actual: 75, planned: 80, plannedInMonth: 30, completedThisMonth: 3, behind: true },
    ]);
  });
  it("NEGATIVE: an item with no baseline has no plan (null), never 0, and is never «behind»; listed only when the site moved it this month", () => {
    const rows = monthWorks({ ...ds, baselines: new Map() });
    expect(rows.map(r => [r.code, r.planned, r.plannedInMonth, r.behind])).toEqual([["PAINT", null, null, false], ["WALLS", null, null, false]]);
    expect(monthWorks({ ...ds, baselines: new Map(), history: [] })).toEqual([]);
  });
  it("the board carries the S-curve: the programme's months, planned against actual", () => {
    const board = progressBoard(ds);
    expect(board.curve.length).toBeGreaterThan(0);
    expect(board.curve.at(-1)).toMatchObject({ month: expect.stringMatching(/^\d{4}-\d{2}-01$/) });
    expect(board.curve.find(m => m.month === "2026-10-01")).toMatchObject({ planned: 68 });
  });
});
