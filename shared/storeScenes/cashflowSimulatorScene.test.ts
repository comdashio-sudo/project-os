// The Cashflow Simulator scene on its offer page shows the tool's own answer, not a picture (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { cashflowSimulatorScene, render } from "../../scripts/store-scenes/cashflow-simulator.mjs";
import { CASHFLOW_SIMULATOR_SCENE as S } from "./cashflowSimulator";

describe("the Cashflow Simulator scene's figures", () => {
  it("are what the Cashflow Simulator engine gives on its own sample, today", () => {
    expect(readFileSync("shared/storeScenes/cashflowSimulator.ts", "utf8")).toBe(render(cashflowSimulatorScene()));
  });

  it("cover the tool's 12 months, one chip per month from the planned one to the tool's own pick", () => {
    expect(S.months).toHaveLength(12);
    expect(S.options.length).toBeGreaterThanOrEqual(2);
    expect(S.options.length).toBeLessThanOrEqual(4);
    S.options.forEach((option, i) => {
      expect(option.month).toBe(S.van.planned + i);
      expect(option.closes).toHaveLength(12);
    });
    expect(S.options[S.options.length - 1].month).toBe(S.van.toolPick);
    expect(S.lever.ar).toContain(S.months[S.van.toolPick].ar);
  });

  it("state what the closes show: the lowest balance, its month, the months below zero and each chip's gain", () => {
    const planned = S.options[0];
    for (const option of S.options) {
      expect(option.lowest).toBe(Math.min(...option.closes));
      expect(option.closes[option.lowestMonth]).toBe(option.lowest);
      expect(option.below).toEqual(option.closes.flatMap((value, i) => (value < 0 ? [i] : [])));
      expect(option.gain, `month ${option.month}`).toBe(option.lowest - planned.lowest);
    }
  });

  it("tell the story the scene shows: short as planned, worse one month later by the van's VAT, nearly clear at the tool's pick", () => {
    const [planned, oneLater] = S.options;
    const pick = S.options[S.options.length - 1];
    expect(planned.lowest).toBeLessThan(0);
    expect(planned.below.length).toBeGreaterThan(1);
    expect(oneLater.gain).toBe(-S.van.vat);
    expect(pick.gain).toBe(Math.max(...S.options.map(option => option.gain)));
    expect(pick.gain).toBeGreaterThan(0);
    expect(pick.below.length).toBeLessThan(planned.below.length);
    // the van's payment, VAT included, is the whole difference in the planned month: nothing else moved
    expect(pick.closes[S.van.planned] - planned.closes[S.van.planned]).toBe(S.van.payment);
    expect(pick.closes.slice(0, S.van.planned)).toEqual(planned.closes.slice(0, S.van.planned));
    expect(S.together.lowest).toBeGreaterThanOrEqual(S.minBalance);
  });
});
