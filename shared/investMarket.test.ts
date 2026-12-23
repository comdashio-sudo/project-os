import { describe, expect, it } from "vitest";
import { compareToMarket, findMarketFigure, marketCities, marketDistricts, marketKinds, marketRegions, settlePick, MARKET_QUARTER } from "./investMarket";
import { INVEST_MARKET_ROWS, INVEST_MARKET_SOURCES, type InvestMarketRow } from "./investMarketData";

// Synthetic rows for the logic; the bundled REGA table is only checked for its shape.
const rows: InvestMarketRow[] = [
  ["الرياض", "الرياض", "حي ب", "شقة", "سكني", 10, 5000, 4000, 6000],
  ["الرياض", "الرياض", "حي ب", "أرض", "تجاري", 8, 9000, 7000, 12000],
  ["الرياض", "الرياض", "حي ب", "أرض", "سكني", 20, 3000, 2000, 4500],
  ["الرياض", "الرياض", "أخرى", "شقة", "سكني", 6, 4000, 3000, 5000],
  ["الرياض", "الرياض", "حي أ", "فيلا", "سكني", 7, 4500, 3500, 6500],
  ["الرياض", "الخرج", "حي ج", "أرض", "سكني", 9, 800, 500, 1200],
  ["الشرقية", "الدمام", "حي د", "شقة", "سكني", 12, 4200, 3600, 5100],
];

describe("DASHIO Invest: market prices by district (step 8)", () => {
  it("lists regions, cities and districts in order, with REGA's «أخرى» last", () => {
    expect(marketRegions(rows)).toEqual(["الرياض", "الشرقية"]);
    expect(marketCities("الرياض", rows)).toEqual(["الخرج", "الرياض"]);
    expect(marketDistricts("الرياض", "الرياض", rows)).toEqual(["حي أ", "حي ب", "أخرى"]);
  });

  it("lists a district's kinds residential first and finds the exact figure", () => {
    expect(marketKinds("الرياض", "الرياض", "حي ب", rows)).toEqual([{ type: "أرض", use: "سكني" }, { type: "شقة", use: "سكني" }, { type: "أرض", use: "تجاري" }]);
    expect(findMarketFigure({ region: "الرياض", city: "الرياض", district: "حي ب", type: "أرض", use: "تجاري" }, rows)).toMatchObject({ average: 9000, lowest: 7000, highest: 12000, deeds: 8 });
    expect(findMarketFigure({ region: "الرياض", city: "الرياض", district: "حي أ", type: "شقة", use: "سكني" }, rows)).toBeNull();
  });

  it("settles a pick that no longer exists instead of showing nothing", () => {
    expect(settlePick({ region: "الرياض", city: "الرياض", district: "حي أ", type: "شقة", use: "سكني" }, rows)).toEqual({ region: "الرياض", city: "الرياض", district: "حي أ", type: "فيلا", use: "سكني" });
    expect(settlePick({ region: "الرياض", city: "الرياض", district: "حي ب", type: "أرض" }, rows)).toMatchObject({ type: "أرض", use: "سكني" });
    expect(settlePick({ region: "تبوك" }, rows)).toMatchObject({ region: "الرياض", city: "الخرج", district: "حي ج" });
    expect(settlePick({}, [])).toBeNull();
  });

  it("places the buyer's price under, inside or over the district's range, with the gap to the average", () => {
    const f = findMarketFigure({ region: "الرياض", city: "الرياض", district: "حي ب", type: "شقة", use: "سكني" }, rows)!;
    expect(compareToMarket(3000, f)).toEqual({ position: "below", fromAverage: -0.4 });
    expect(compareToMarket(5500, f)).toEqual({ position: "within", fromAverage: 0.1 });
    expect(compareToMarket(6000, f)?.position).toBe("within"); // the highest itself is inside
    expect(compareToMarket(7500, f)).toEqual({ position: "above", fromAverage: 0.5 });
    expect(compareToMarket(0, f)).toBeNull();
    expect(compareToMarket(Number.NaN, f)).toBeNull();
  });

  it("bundles REGA's table whole: every average inside its own range, each row once, sources named with their checksum", () => {
    expect(MARKET_QUARTER).toMatch(/^\d{4}-Q[1-4]$/);
    expect(INVEST_MARKET_ROWS.length).toBe(INVEST_MARKET_SOURCES.reduce((n, s) => n + s.kept, 0));
    expect(INVEST_MARKET_SOURCES.every(s => /^[0-9a-f]{64}$/.test(s.sha256))).toBe(true);
    const keys = new Set(INVEST_MARKET_ROWS.map(r => r.slice(0, 5).join("|")));
    expect(keys.size).toBe(INVEST_MARKET_ROWS.length);
    for (const r of INVEST_MARKET_ROWS) { expect(r[7]).toBeLessThanOrEqual(r[6]); expect(r[6]).toBeLessThanOrEqual(r[8]); expect(r[5]).toBeGreaterThan(0); }
    expect(marketRegions()).toEqual(expect.arrayContaining(["الرياض", "مكة المكرمة", "الشرقية"]));
    expect(settlePick({ region: "الرياض", city: "الرياض", type: "شقة", use: "سكني" })).not.toBeNull();
  });
});
