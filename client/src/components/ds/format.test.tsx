import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDate, formatDateTime, formatNumber, formatPercent } from "./format";

// Owner's note 2026-12-21 (speed): a formatter is built once per locale and options and kept; the text written is unchanged.
afterEach(() => vi.restoreAllMocks());

describe("format — kept formatters", () => {
  it("writes the same text as a fresh formatter, in every language, Western digits", () => {
    expect(formatNumber(1234567.891, 2)).toBe("1,234,567.89");
    expect(formatPercent(62)).toBe("62.00%");
    expect(formatDate("2026-10-25T00:00:00Z", "en")).toBe("Oct 25, 2026");
    expect(formatDate("2026-10-25T00:00:00Z", "ar")).toMatch(/25/);
    expect(formatDate("2026-10-25T00:00:00Z", "ar")).not.toMatch(/[\u0660-\u0669]/);
    expect(formatDateTime("2026-10-25T09:05:00Z", "ur")).toBe(new Intl.DateTimeFormat("ur-u-nu-latn", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date("2026-10-25T09:05:00Z")));
  });

  it("builds a number or date formatter once for many values; different options are kept apart", () => {
    const numbers = vi.spyOn(Intl, "NumberFormat");
    for (let i = 0; i < 100; i++) formatNumber(i, 3);
    expect(numbers.mock.calls.length).toBeLessThanOrEqual(1);
    expect(formatNumber(2.5, 4)).toBe("2.5000");
    expect(formatNumber(2.5, 0)).toBe("3");
    const dates = vi.spyOn(Intl, "DateTimeFormat");
    for (let i = 0; i < 100; i++) formatDateTime(new Date(Date.UTC(2026, 11, 1 + (i % 28))), "ar");
    expect(dates.mock.calls.length).toBeLessThanOrEqual(1);
  });
});
