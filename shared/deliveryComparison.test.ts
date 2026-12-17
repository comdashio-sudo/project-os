import { describe, expect, it } from "vitest";
import { deliveryByItem, deliveryRows, filterDeliveryRows } from "./deliveryComparison";

// a synthetic project: two villas of model A, three items; item C has no consultant column (no link)
const input = {
  units: [{ id: "u1", villa: "101", block: "B1", modelCode: "A" }, { id: "u2", villa: "102", block: "B1", modelCode: "A" }, { id: "u3", villa: "201", block: "B2", modelCode: "B" }],
  items: [
    { id: "dA1", code: "ITM-01", name: "Footings", modelCode: "A", wirCode: "W-01" }, { id: "dA2", code: "ITM-02", name: "Walls", modelCode: "A", wirCode: "W-02" },
    { id: "dA3", code: "ITM-03", name: "Roof", modelCode: "A", wirCode: null }, { id: "dB1", code: "ITM-01", name: "Footings", modelCode: "B", wirCode: "W-01" },
  ],
  execution: new Map([["u1|dA1", "COMPLETE"], ["u1|dA2", "COMPLETE"], ["u1|dA3", "COMPLETE"], ["u2|dA1", "IN_PROGRESS"], ["u3|dB1", "COMPLETE"]]),
  columnsFor: new Map([["ITM-01", [{ id: "c1", wirCode: "W-01" }]], ["ITM-02", [{ id: "c2", wirCode: "W-02" }]]]),
  received: new Map([["u1|c1", { status: "RECEIVED", firstReceivedOn: "2026-11-02", statusOn: "2026-11-09" }], ["u1|c2", { status: "NOT_RECEIVED", firstReceivedOn: null, statusOn: "2026-11-09" }],
    ["u2|c1", { status: "RECEIVED", firstReceivedOn: "2026-11-09", statusOn: "2026-11-09" }]]),
};

describe("delivery comparison («ناهض»)", () => {
  const rows = deliveryRows(input);
  it("one row per villa × item of its model, delivery kept apart from execution", () => {
    expect(rows.map(r => `${r.villa}:${r.itemCode}:${r.execution}:${r.delivery}`)).toEqual([
      "101:ITM-01:DONE:delivered", "101:ITM-02:DONE:not_delivered", "101:ITM-03:DONE:no_link", "102:ITM-01:ON_PROGRESS:delivered", "102:ITM-02:NOT_STARTED:no_proof", "102:ITM-03:NOT_STARTED:no_link", "201:ITM-01:DONE:no_proof",
    ]);
  });
  it("a Done item not yet delivered remains owed; delivered carries its date and proof; delivered without execution is a conflict, not taken back", () => {
    const walls = rows.find(r => r.villa === "101" && r.itemCode === "ITM-02")!;
    expect(walls).toMatchObject({ execution: "DONE", delivered: 0, remaining: 1, proof: "WIR W-02" });
    expect(rows.find(r => r.villa === "101" && r.itemCode === "ITM-01")).toMatchObject({ delivered: 1, remaining: 0, deliveredOn: "2026-11-02", proof: "WIR W-01", conflict: null });
    expect(rows.find(r => r.villa === "102" && r.itemCode === "ITM-01")).toMatchObject({ delivered: 1, conflict: "delivered_not_executed" });
  });
  it("the same item across villas: owed 3, delivered 2, remaining 1, and «no proof» is not counted as «not delivered»", () => {
    expect(deliveryByItem(rows).find(i => i.itemCode === "ITM-01")).toMatchObject({ required: 3, delivered: 2, remaining: 1, notDelivered: 0, noProofOrLink: 1, deliveredNotExecuted: 1 });
    expect(deliveryByItem(rows).find(i => i.itemCode === "ITM-02")).toMatchObject({ required: 2, delivered: 0, remaining: 2, notDelivered: 1, noProofOrLink: 1, doneNotDelivered: 1 });
  });
  it("filters: villa, block, item (code or a word of its name), remaining only", () => {
    expect(filterDeliveryRows(rows, { villa: "101", remainingOnly: true }).map(r => r.itemCode)).toEqual(["ITM-02", "ITM-03"]);
    expect(filterDeliveryRows(rows, { block: "B2" })).toHaveLength(1);
    expect(filterDeliveryRows(rows, { item: "wall" }).map(r => r.villa)).toEqual(["101", "102"]);
  });
  it("NEGATIVE: a rejection (code C) is shown as rejected and never counted as delivered", () => {
    const rejected = deliveryRows({ ...input, received: new Map([...input.received, ["u1|c2", { status: "CODE_C", firstReceivedOn: "2026-11-09", statusOn: "2026-11-09" }]]) });
    expect(rejected.find(r => r.villa === "101" && r.itemCode === "ITM-02")).toMatchObject({ delivery: "rejected", delivered: 0, remaining: 1 });
  });
  it("NEGATIVE: no quantity is invented — every row owes exactly one delivery", () => { expect(rows.every(r => r.required === 1 && r.delivered + r.remaining === 1)).toBe(true); });
  it("against the previous file: a cell received only in the latest file is «delivered this month»; without a previous file there is no comparison", () => {
    const now = deliveryRows({ ...input, hasPrevious: true, changeOf: new Map([["u2|c1", { from: "NOT_RECEIVED", to: "RECEIVED" }]]) });
    expect(now.find(r => r.villa === "102" && r.itemCode === "ITM-01")!.sincePrevious).toBe("newly_delivered");
    expect(now.find(r => r.villa === "101" && r.itemCode === "ITM-01")!.sincePrevious).toBe("unchanged");
    expect(deliveryRows(input).every(r => r.sincePrevious === null)).toBe(true);
    const back = deliveryRows({ ...input, hasPrevious: true, changeOf: new Map([["u1|c1", { from: "RECEIVED", to: "NOT_RECEIVED" }]]), received: new Map([...input.received, ["u1|c1", { status: "NOT_RECEIVED", firstReceivedOn: null, statusOn: "2026-11-16" }]]) });
    expect(back.find(r => r.villa === "101" && r.itemCode === "ITM-01")).toMatchObject({ sincePrevious: "no_longer_delivered", delivered: 0 });
  });
});
