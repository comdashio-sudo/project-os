import { describe, expect, it } from "vitest";
import { effectiveEnd, mergedPeriods } from "./ownFilePause";
import { OWN_FILE_CLOSED, OWN_FILE_CLOSED_PERIODS } from "./storeCatalog";
import { TOOL_CODES, trialEnd } from "../server/productTrials";

// The coordinator's approved design (2026-12-24): while a tool is closed to buyers' own files, the days of a try-out running at the closing stand still,
// worked out from the stored end and the closed periods, with nothing written to the database.
const DAY = 86_400_000;
const at = (day: number) => new Date(Date.UTC(2027, 0, 1) + day * DAY);
const iso = (day: number) => at(day).toISOString();
const later = at(100).getTime();

describe("the days of a try-out stand still while its tool is closed", () => {
  it("no closing: the stored end", () => {
    expect(effectiveEnd(at(0), at(7), [], later)).toEqual(at(7));
  });
  it("a closing inside the week adds its own length: 3 days closed from day 4 moves the end from day 7 to day 10", () => {
    expect(effectiveEnd(at(0), at(7), [{ from: iso(4), to: iso(7) }], later)).toEqual(at(10));
  });
  it("two closings in one week add up, also when the second falls after the stored end but before the moved one", () => {
    // closed days 2-4 (end moves to day 9), then days 8-9 (end moves to day 10)
    expect(effectiveEnd(at(0), at(7), [{ from: iso(2), to: iso(4) }, { from: iso(8), to: iso(9) }], later)).toEqual(at(10));
  });
  it("NEGATIVE: overlapping or repeated periods count once", () => {
    const periods = [{ from: iso(2), to: iso(5) }, { from: iso(3), to: iso(6) }, { from: iso(3), to: iso(6) }];
    expect(mergedPeriods(periods, later)).toEqual([[at(2).getTime(), at(6).getTime()]]);
    expect(effectiveEnd(at(0), at(7), periods, later)).toEqual(at(11));
  });
  it("NEGATIVE: a closing after the week ended adds nothing, and one before it started counts only from the start", () => {
    expect(effectiveEnd(at(0), at(7), [{ from: iso(8), to: iso(20) }], later)).toEqual(at(7));
    expect(effectiveEnd(at(5), at(12), [{ from: iso(2), to: iso(6) }], later)).toEqual(at(13));
  });
  it("while a closing is still open the time left stands still, and it runs again from where it stopped once the tool opens", () => {
    const open = [{ from: iso(4) }];
    const left = (now: number) => effectiveEnd(at(0), at(7), open, now).getTime() - now;
    expect(left(at(5).getTime())).toBe(3 * DAY);
    expect(left(at(30).getTime())).toBe(3 * DAY);
    const reopened = [{ from: iso(4), to: iso(30) }];
    expect(effectiveEnd(at(0), at(7), reopened, at(31).getTime()).getTime() - at(31).getTime()).toBe(2 * DAY);
  });
  it("the server's try-out end goes through the same periods, for the tool's own list only", () => {
    const periods = { ZERO_DATA_ENTRY: [{ from: iso(4), to: iso(7) }] };
    expect(trialEnd("ZERO_DATA_ENTRY", at(0), at(7), later, periods)).toEqual(at(10));
    expect(trialEnd("COLLECTIONS", at(0), at(7), later, periods)).toEqual(at(7));
  });
  it("whoever tried Collections while its try-out lasted 30 minutes gets the week its page promises, from the first result, and the closed days on top", () => {
    const half = (start: Date) => new Date(start.getTime() + 30 * 60_000);
    expect(trialEnd("COLLECTIONS", at(0), half(at(0)), later, {})).toEqual(at(7));
    expect(trialEnd("COLLECTIONS", at(0), half(at(0)), later, { COLLECTIONS: [{ from: iso(1), to: iso(3) }] })).toEqual(at(9));
    // the real periods: first tried on 23 December, closed 24 to 25 December, so it runs past 30 December
    const end = trialEnd("COLLECTIONS", new Date("2026-12-23T12:00:00Z"), new Date("2026-12-23T12:30:00Z"), new Date("2026-12-25T19:00:00Z").getTime());
    expect(end.toISOString()).toBe("2026-12-31T21:23:19.000Z");
  });
  it("NEGATIVE: that week is Collections' own; a tool of 30 minutes, and Zero Data Entry's earlier 30 minutes, end where they were stored", () => {
    const half = new Date(at(0).getTime() + 30 * 60_000);
    for (const code of ["ZERO_DATA_ENTRY", "INVEST"] as const) expect(trialEnd(code, at(0), half, later, {}), code).toEqual(half);
  });
  it("every tool with a try-out that is closed to buyers' own files has its closed period recorded, so the promise of paused days is kept", () => {
    const closedWithTrials = TOOL_CODES.filter(code => OWN_FILE_CLOSED.includes(code));
    expect(closedWithTrials.length).toBeGreaterThan(0);
    for (const code of closedWithTrials) {
      const periods = OWN_FILE_CLOSED_PERIODS[code] ?? [];
      expect(periods.some(period => !period.to && Number.isFinite(Date.parse(period.from))), `${code} has an open closed period`).toBe(true);
    }
  });
  it("NEGATIVE: a tool open to buyers' own files has no closed period left running, or its trial weeks would never end", () => {
    for (const code of TOOL_CODES.filter(id => !OWN_FILE_CLOSED.includes(id))) expect((OWN_FILE_CLOSED_PERIODS[code] ?? []).filter(period => !period.to), code).toEqual([]);
  });
  it("NEGATIVE (coordinator, 2026-12-24): a try-out that ended before the real closing gets no extra days, however long the tools stay closed", () => {
    const trialEndForTest = (start: string, end: string, now: string) => effectiveEnd(new Date(start), new Date(end), OWN_FILE_CLOSED_PERIODS.ZERO_DATA_ENTRY ?? [], new Date(now).getTime()).toISOString();
    const closing = OWN_FILE_CLOSED_PERIODS.ZERO_DATA_ENTRY![0]!.from;
    expect(closing).toBe("2026-12-24T06:36:41Z");
    // a week that ended a second before the closing, and one that ended days before it
    expect(trialEndForTest("2026-12-17T06:36:40Z", "2026-12-24T06:36:40Z", "2027-02-01T00:00:00Z")).toBe("2026-12-24T06:36:40.000Z");
    expect(trialEndForTest("2026-12-10T09:00:00Z", "2026-12-17T09:00:00Z", "2027-02-01T00:00:00Z")).toBe("2026-12-17T09:00:00.000Z");
    // and one still running at the closing stands still from that moment
    const running = trialEndForTest("2026-12-20T06:36:41Z", "2026-12-27T06:36:41Z", "2027-02-01T00:00:00Z");
    expect(new Date(running).getTime()).toBeGreaterThan(new Date("2026-12-27T06:36:41Z").getTime());
  });
});
