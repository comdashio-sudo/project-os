// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { VillaBlockTable } from "./VillaBlockTable";
import { classOf, type SiteVilla } from "@/lib/masterPlanSiteMap";

const villa = (number: string, block: string | null, percent: number | null, extra: Partial<SiteVilla> = {}): SiteVilla =>
  ({ polygonId: `p${number}`, points: [], box: { x: 0, y: 0, width: 1, height: 1 }, number, block, model: "A", percent, ...extra } as SiteVilla);
const props = { statusOf: classOf, fillOf: () => "red", hrefFor: (n: string) => `/u/${n}`, language: "ar" };

describe("VillaBlockTable", () => {
  afterEach(cleanup);
  it("groups villas by block, in natural block order, with a mean per block and a link per villa", () => {
    render(<VillaBlockTable {...props} villas={[villa("10", "BLK 10", 50), villa("2", "BLK 2", 100), villa("1", "BLK 2", 0), villa("3", null, null)]} />);
    const sections = Array.from(document.querySelectorAll("[data-block-section]")).map(node => node.getAttribute("data-block-section"));
    expect(sections).toEqual(["BLK 2", "BLK 10", "none"]);
    const second = document.querySelector('[data-block-section="BLK 2"]') as HTMLElement;
    expect(within(second).getAllByRole("row").slice(1).map(row => row.getAttribute("data-villa-row"))).toEqual(["1", "2"]);
    expect(second.textContent).toContain("50%");
    expect(within(second).getByRole("link", { name: "2" }).getAttribute("href")).toBe("/u/2");
    expect(document.querySelector('[data-villa-row="3"]')?.getAttribute("data-villa-state")).toBe("noData");
  });
  it("says so when no villa matches, and draws no table", () => {
    render(<VillaBlockTable {...props} villas={[]} />);
    expect(screen.getByRole("status").textContent).toContain("لا فلل");
    expect(document.querySelector("table")).toBeNull();
  });
});
