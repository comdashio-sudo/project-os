// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PmcRowEffects, type RowEffects } from "./PmcRowEffects";

afterEach(cleanup);
const effects = (over: Partial<RowEffects> = {}): RowEffects => ({ sheet: "Progress (synthetic)", total: 4, truncated: false,
  counts: { new: 1, modified: 1, unchanged: 1, duplicate: 1, unmatched: 0, invalid: 0 },
  rows: [{ row: 2, effect: "unchanged", key: "1 · A100" }, { row: 3, effect: "modified", key: "2 · A100", detail: "COMPLETE → IN_PROGRESS" }, { row: 4, effect: "new", key: "3 · A101", detail: "COMPLETE" }, { row: 5, effect: "duplicate", key: "3 · A101", detail: "IMPORT_DUPLICATE_FILE_KEY: 3/A101" }], ...over });

describe("PmcRowEffects (Q-96): what each row will do, by sheet and row number, before saving", () => {
  it("names the sheet, opens on the first kind that changes something, and each chip shows only its rows with their row numbers", () => {
    render(<PmcRowEffects effects={effects()} language="ar" />);
    expect(document.querySelector("[data-row-effects] h3")?.textContent).toContain("Progress (synthetic)");
    expect(Array.from(document.querySelectorAll("[data-row-effect]")).map(row => [row.getAttribute("data-row-number"), row.getAttribute("data-row-effect")])).toEqual([["4", "new"]]);
    fireEvent.click(document.querySelector<HTMLElement>('[data-row-effect-chip="duplicate"]')!);
    expect(Array.from(document.querySelectorAll("[data-row-effect]")).map(row => row.getAttribute("data-row-number"))).toEqual(["5"]);
    expect(document.querySelector<HTMLButtonElement>('[data-row-effect-chip="unmatched"]')!.disabled).toBe(true); // NEGATIVE: an empty kind cannot be chosen
  });
  it("the same file again says so: nothing new, nothing modified", () => {
    render(<PmcRowEffects effects={effects({ total: 3, counts: { new: 0, modified: 0, unchanged: 3, duplicate: 0, unmatched: 0, invalid: 0 }, rows: [{ row: 2, effect: "unchanged", key: "1 · A100" }] })} language="en" />);
    expect(document.querySelector("[data-row-effects-same]")?.textContent).toMatch(/nothing new/);
    cleanup(); render(<PmcRowEffects effects={effects()} language="en" />);
    expect(document.querySelector("[data-row-effects-same]")).toBeNull(); // NEGATIVE: not said when something changes
  });
});
