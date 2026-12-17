import { describe, expect, it } from "vitest";
import { kpiReasons, kpiValues, levelBelow, levelHref } from "./levels";
import { PROJECT_A, PROJECT_B, TENANT } from "@/test/levelFixtures";

describe("the chain of levels", () => {
  it("goes one level down at a time and ends at the warehouse", () => {
    expect(levelBelow("company")).toBe("portfolio");
    expect(levelBelow("portfolio")).toBe("project");
    expect(levelBelow("project")).toBe("warehouse");
    expect(levelBelow("warehouse")).toBeNull();
  });

  it("builds the four routes from the tenant, the project and the level", () => {
    expect(levelHref(TENANT, "company")).toBe(`/levels/${TENANT}/company`);
    expect(levelHref(TENANT, "portfolio")).toBe(`/levels/${TENANT}/portfolio`);
    expect(levelHref(TENANT, "project", "p-a")).toBe(`/levels/${TENANT}/projects/p-a`);
    expect(levelHref(TENANT, "warehouse", "p-a")).toBe(`/levels/${TENANT}/projects/p-a/warehouse`);
  });
});

describe("kpiValues: an unavailable figure is null, never zero", () => {
  it("reads the figures a project has", () => {
    expect(kpiValues(PROJECT_A)).toEqual({ profit: 120000, cpi: 0.94, spi: 0.9, spiSource: "evm", vac: -57446.81, progress: 50 });
  });

  it("keeps the figures the server could not compute as null", () => {
    expect(kpiValues(PROJECT_B)).toEqual({ profit: null, cpi: null, spi: null, spiSource: null, vac: null, progress: null });
  });
});

describe("kpiReasons (Q-102): every null figure has a reason, every value has none", () => {
  it("gives no reason for the figures a project has", () => {
    expect(kpiReasons(PROJECT_A)).toEqual({ profit: null, cpi: null, spi: null, vac: null, progress: null });
  });
  it("carries the server's reason when the EVM, the profit or the progress could not be computed", () => {
    expect(kpiReasons(PROJECT_B)).toEqual({ profit: "PROFITABILITY_UNAVAILABLE", cpi: "EVM_UNAVAILABLE", spi: "EVM_UNAVAILABLE", vac: "EVM_UNAVAILABLE", progress: "NO_UNITS" });
  });
  it("tells a missing CPI (no actual cost) from a missing SPI (nothing planned yet) when the EVM itself is computed", () => {
    const onlyCost = { ...PROJECT_A, evm: { pv: 100, ev: 50, ac: 0, bac: 900, cpi: null, spi: 0.5, eac: 900, vac: 0, measured: true } };
    expect(kpiReasons(onlyCost)).toMatchObject({ cpi: "NO_ACTUAL_COST", spi: null, vac: null });
    const onlyPlan = { ...PROJECT_A, evm: { pv: 0, ev: 0, ac: 10, bac: 900, cpi: 0, spi: null, eac: 900, vac: 0, measured: true } };
    expect(kpiReasons(onlyPlan)).toMatchObject({ cpi: null, spi: "NO_PLANNED_VALUE" });
  });
  it("owner's order 16-12: with no progress on any WBS item, EV is not a measured 0 — CPI and VAC say why, and SPI comes from the weights board", () => {
    const unmeasured = { ...PROJECT_A, evm: { pv: 4120000, ev: 0, ac: 0, bac: 5000000, cpi: null, spi: 0, eac: 5000000, vac: 0, measured: false }, schedule: { planned: 82.4, actual: 72.5, spi: 0.8799, measuredAt: "2026-12-15T13:34:00.000Z", evLink: { linked: 0, total: 3 } } };
    expect(kpiValues(unmeasured)).toMatchObject({ cpi: null, vac: null, spi: 0.8799, spiSource: "weights" });
    expect(kpiReasons(unmeasured)).toMatchObject({ cpi: "NO_WBS_PROGRESS", vac: "NO_WBS_PROGRESS", spi: null });
    const noPlan = { ...unmeasured, schedule: { value: null, reason: "NO_PLANNED_VALUE" } };
    expect(kpiValues(noPlan)).toMatchObject({ spi: null, spiSource: null });
    expect(kpiReasons(noPlan).spi).toBe("NO_PLANNED_VALUE");
  });
  it("a measured EV keeps its own SPI (EV ÷ PV) even when the board has one", () => {
    expect(kpiValues(PROJECT_A)).toMatchObject({ spi: 0.9, spiSource: "evm", cpi: 0.94 });
  });
});
