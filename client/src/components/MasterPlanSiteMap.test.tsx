/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    const sizes = Array.from(document.querySelectorAll("[data-villa-number]"), label => label.getAttribute("font-size"));
    expect(new Set(sizes).size).toBe(1);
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

  it("Q-76 batch 2 POSITIVE: on a phone the hint says to zoom; zooming in with the button brings the numbers, «fit to screen» takes them back", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={390} />);
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(0);
    expect(document.querySelector("[data-site-map-zoom-hint]")!.textContent).toBe("Zoom in to see the villa numbers");
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    for (let i = 0; i < 12 && !document.querySelectorAll("[data-villa-number]").length; i += 1) fireEvent.click(zoomIn);
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(1230);
    expect(document.querySelector("[data-site-map-zoom-hint]")).toBeNull();
    expect(Number(document.querySelector("[data-site-map-svg]")!.getAttribute("data-zoom"))).toBeGreaterThan(100);
    fireEvent.click(screen.getByRole("button", { name: "Fit to screen" }));
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(0);
  });

  it("NEGATIVE: where every number already fits there is no zoom hint", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    expect(document.querySelector("[data-site-map-zoom-hint]")).toBeNull();
  });

  it("Q-76 batch 2 (4): model badges on the villas big enough for them, hidden on request; none on a villa too small", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={390} />);
    expect(document.querySelectorAll("[data-villa-badge]")).toHaveLength(0); // 390: villas far under 26 pixels
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    for (let i = 0; i < 40 && !document.querySelectorAll("[data-villa-badge]").length; i += 1) fireEvent.click(zoomIn); // the zoom grows by a quarter a click, up to 800%
    const badge = document.querySelector('[data-villa="1001"] [data-villa-badge]')!;
    expect(badge.getAttribute("data-villa-badge")).toBe(villas.find(villa => villa.number === "1001")!.model);
    expect(document.querySelectorAll("[data-villa-badge]")).toHaveLength(1230);
    fireEvent.click(document.querySelector("[data-site-map-badges-toggle]")!);
    expect(document.querySelectorAll("[data-villa-badge]")).toHaveLength(0);
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(1230); // the numbers stay
  });

  it("Q-76 batch 2 (6): «view only» fills the screen with the map alone (Escape or «close» leaves it), and «print» prints it", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    expect(document.querySelector("[data-site-map-clean]")).toBeNull();
    expect(document.querySelector("[data-site-map-print]")).toBeNull();
    fireEvent.click(document.querySelector("[data-site-map-open-clean]")!);
    const clean = document.querySelector("[data-site-map-clean]")!;
    expect(clean.getAttribute("role")).toBe("dialog");
    expect(clean.className).toContain("fixed inset-0");
    fireEvent.click(document.querySelector("[data-site-map-print]")!);
    expect(print).toHaveBeenCalledTimes(1);
    expect(clean.querySelectorAll("[data-print-hide]").length).toBeGreaterThanOrEqual(2); // the buttons and the zoom are left off the paper
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.querySelector("[data-site-map-clean]")).toBeNull();
    fireEvent.click(document.querySelector("[data-site-map-open-clean]")!);
    fireEvent.click(document.querySelector("[data-site-map-close]")!);
    expect(document.querySelector("[data-site-map-clean]")).toBeNull();
    print.mockRestore();
  });

  it("Q-76 batch 3: a late villa is outlined in amber and says by how much; the key has «Behind its plan» with its count — or says it is not known without a plan", () => {
    const site = syntheticSite();
    const late = siteVillas({ ...site, plan: site.progress.map(row => ({ unitNumber: row.unitNumber, variancePercent: row.unitNumber === 1002 ? -12.5 : 2 })) });
    const villa = late.find(item => item.number === "1002")!;
    render(<MasterPlanSiteMapView villas={late} language="en" fallbackWidth={1280} />);
    const outline = document.querySelector('[data-villa="1002"] polygon')!;
    if (villa.percent === 100) { expect(outline.hasAttribute("data-late")).toBe(false); return; }
    expect(outline.hasAttribute("data-late")).toBe(true);
    expect(outline.getAttribute("stroke")).toBe("var(--map-late)");
    expect(document.querySelector('[data-villa="1002"] title')!.textContent).toContain("behind its plan by 12.5 points");
    expect(document.querySelector("[data-key-late]")!.textContent).toBe("Behind its plan1");
    expect(document.querySelectorAll("[data-late]")).toHaveLength(1);
    cleanup();
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    expect(document.querySelector("[data-key-late]")).toBeNull(); // the plan not read yet: the key says nothing about late villas
    cleanup();
    render(<MasterPlanSiteMapView villas={siteVillas({ ...site, plan: [] })} language="en" fallbackWidth={1280} />);
    expect(document.querySelector("[data-key-late]")!.getAttribute("data-key-late")).toBe("none");
    expect(document.querySelector("[data-key-late]")!.textContent).toBe("No baseline yet: late villas are not known");
    expect(document.querySelectorAll("[data-late]")).toHaveLength(0);
  });
});
