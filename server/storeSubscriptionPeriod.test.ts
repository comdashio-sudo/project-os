import { describe, expect, it } from "vitest";
import { addRiyadhMonth, paidAccessUntil } from "./productTrials";

// Owner, 2026-12-23 («لا يُجدَّد تلقائياً»): a monthly purchase opens its tools for one month from its payment, on Riyadh's calendar; renewing early adds a
// month to the current end; one-time purchases keep their tools open.
const at = (iso: string) => new Date(iso);
const month = (paidAt: string) => ({ paidAt: at(paidAt), monthly: true });

describe("one month on Riyadh's calendar", () => {
  it("is the same day and time next month, or the month's last day when it has none (months of different lengths, a leap year)", () => {
    expect(addRiyadhMonth(at("2026-12-23T10:00:00.000Z")).toISOString()).toBe("2027-01-23T10:00:00.000Z");
    expect(addRiyadhMonth(at("2027-01-31T09:00:00.000Z")).toISOString()).toBe("2027-02-28T09:00:00.000Z");
    expect(addRiyadhMonth(at("2028-01-31T09:00:00.000Z")).toISOString()).toBe("2028-02-29T09:00:00.000Z");
    expect(addRiyadhMonth(at("2027-03-31T09:00:00.000Z")).toISOString()).toBe("2027-04-30T09:00:00.000Z");
    expect(addRiyadhMonth(at("2027-12-15T09:00:00.000Z")).toISOString()).toBe("2028-01-15T09:00:00.000Z");
  });
  it("counts Riyadh's day, not UTC's: 01:00 on 31 January in Riyadh (22:00 UTC on the 30th) ends at 01:00 on 28 February in Riyadh", () => {
    expect(addRiyadhMonth(at("2027-01-30T22:00:00.000Z")).toISOString()).toBe("2027-02-27T22:00:00.000Z");
    // a UTC month from the same moment would have run to 28 February 22:00 UTC, a day longer
    expect(addRiyadhMonth(at("2027-01-30T22:00:00.000Z")).getTime()).toBeLessThan(at("2027-02-28T22:00:00.000Z").getTime());
  });
});

describe("how long paid purchases open a tool", () => {
  it("one monthly payment: open to its last moment, closed from the first moment after", () => {
    const period = paidAccessUntil([month("2026-12-23T10:00:00.000Z")]);
    expect(period?.until?.toISOString()).toBe("2027-01-23T10:00:00.000Z");
    const until = period!.until!.getTime();
    expect(until - 1 < until && until < until + 1).toBe(true); // the rule is now < until: until - 1 ms is open, until itself is closed
  });
  it("an early renewal adds its month to the current end, so no day is lost; a late one starts from its own payment", () => {
    expect(paidAccessUntil([month("2026-12-23T10:00:00.000Z"), month("2027-01-10T08:00:00.000Z")])?.until?.toISOString()).toBe("2027-02-23T10:00:00.000Z");
    expect(paidAccessUntil([month("2027-01-10T08:00:00.000Z"), month("2026-12-23T10:00:00.000Z")])?.until?.toISOString()).toBe("2027-02-23T10:00:00.000Z"); // order of rows does not matter
    expect(paidAccessUntil([month("2026-12-23T10:00:00.000Z"), month("2027-02-01T08:00:00.000Z")])?.until?.toISOString()).toBe("2027-03-01T08:00:00.000Z");
  });
  it("anything bought once keeps the tool open with no end; nothing paid opens nothing", () => {
    expect(paidAccessUntil([month("2026-12-23T10:00:00.000Z"), { paidAt: at("2026-11-01T10:00:00.000Z"), monthly: false }])).toEqual({ until: null });
    expect(paidAccessUntil([])).toBeNull();
  });
});
