/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/trpc", () => ({ trpc: {} }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/components/MasterPlanColourPanel", () => ({ exportDrawingPng: vi.fn(async () => undefined) }));
import { MasterPlanSiteMapView } from "./MasterPlanSiteMap";
import { exportDrawingPng } from "@/components/MasterPlanColourPanel";
import { NO_DATA_FILL, PROGRESS_FILL, siteVillas } from "@/lib/masterPlanSiteMap";
import { syntheticSite } from "@/lib/masterPlanSiteMap.fixture";

// Q-76 batch 1: the site map as drawn — block frames with «Block N · X villas», numbers inside the villas when they fit, the green scale, a tap that says the
// villa in words, the key with counts and the total, and a PNG export. Synthetic data only (1,230 villas in 58 blocks).
afterEach(() => cleanup());
const villas = siteVillas(syntheticSite());

describe("MasterPlanSiteMap (Q-76 batch 1)", () => {
  it("POSITIVE: 58 frames with their labels, 1,230 villas, each in its step's green; the numbers drawn at a readable scale", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    expect(document.querySelectorAll("[data-block-frame]")).toHaveLength(58);
    expect(document.querySelector('[data-block-label="1"]')!.textContent).toBe("Block 1 · 22 villas");
    expect(document.querySelectorAll("[data-villa]")).toHaveLength(1230);
    const first = document.querySelector('[data-villa="1001"]')!;
    const step = Number(first.getAttribute("data-step"));
    expect(first.querySelector("polygon")!.getAttribute("fill")).toBe(PROGRESS_FILL[step]);
    // 1,280 pixels over the map's width: a 10-unit villa is ≥ 11 pixels, so every number is drawn
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(1230);
    const empty = document.querySelector('[data-villa][data-step="none"]')!;
    expect(empty.querySelector("polygon")!.getAttribute("fill")).toBe(NO_DATA_FILL);
    expect(empty.querySelector("title")!.textContent).toContain("progress No data");
  });

  it("the key: four classes with their counts adding to 1,230, the nine-step scale, and «1230 villas · overall progress X%»", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    const counts = Array.from(document.querySelectorAll("[data-key-class]")).map(item => Number(item.querySelector("bdi")!.textContent));
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(1230);
    expect(document.querySelector("[data-site-map-scale]")!.querySelectorAll("span span")).toHaveLength(9);
    expect(document.querySelector("[data-site-map-total]")!.textContent).toMatch(/^1230 villas · overall progress \d+(\.\d)?%$/);
  });

  it("a tapped villa is said in words (a touch screen has no hover), and the PNG export takes the drawn map", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    fireEvent.click(document.querySelector('[data-villa="1001"]')!);
    expect(document.querySelector("[data-site-map-chosen]")!.textContent).toMatch(/^Villa 1001 · Block 1 · model [A-Z0-9+-]+ · progress (\d+%|No data)$/);
    fireEvent.click(document.querySelector("[data-site-map-png]")!);
    expect(exportDrawingPng).toHaveBeenCalledWith(document.querySelector("[data-site-map-svg]"), expect.stringMatching(/^progress-map-\d{4}-\d{2}-\d{2}\.png$/));
  });

  it("NEGATIVE: on a narrow screen the numbers that would be under 11 pixels are not drawn (the tooltip and the tap still say them); no villa, no map", () => {
    render(<MasterPlanSiteMapView villas={villas} language="ar" fallbackWidth={390} />);
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(0);
    expect(document.querySelector('[data-villa="1001"] title')!.textContent).toContain("فيلا 1001");
    expect(document.querySelector('[data-block-label="1"]')!.textContent).toBe("بلوك \u20681\u2069 · 22 فيلا"); // the code isolated: «BLK 01» keeps its order in Arabic
    cleanup();
    const { container } = render(<MasterPlanSiteMapView villas={[]} language="en" />);
    expect(container.innerHTML).toBe("");
  });
});
