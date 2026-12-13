/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/trpc", () => ({ trpc: {} }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/components/MasterPlanColourPanel", () => ({ exportDrawingPng: vi.fn(async () => undefined) }));
import { keepMapReturn, takeMapReturn, MasterPlanSiteMapView } from "./MasterPlanSiteMap";
import { exportDrawingPng } from "@/components/MasterPlanColourPanel";
import { NO_DATA_FILL, PROGRESS_FILL, siteVillas } from "@/lib/masterPlanSiteMap";
import { syntheticSite } from "@/lib/masterPlanSiteMap.fixture";

// Q-76 batch 1: the site map as drawn — block frames with «Block N · X villas», numbers inside the villas when they fit, the green scale, a tap that says the
// villa in words, the key with counts and the total, and a PNG export. Synthetic data only (1,230 villas in 58 blocks).
afterEach(() => cleanup());
const villas = siteVillas(syntheticSite());

describe("MasterPlanSiteMap (Q-76 batch 1)", () => {
  it("POSITIVE: in progress colouring, 58 frames with their labels, 1,230 villas, each in its step's green; every number drawn at a shared size", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} initialModelColors={false} />);
    expect(document.querySelectorAll("[data-block-frame]")).toHaveLength(58);
    expect(document.querySelector('[data-block-label="1"]')!.textContent).toBe("Block 1 · 22 villas");
    expect(document.querySelectorAll("[data-villa]")).toHaveLength(1230);
    const first = document.querySelector('[data-villa="1001"]')!;
    const step = Number(first.getAttribute("data-step"));
    expect(first.querySelector("polygon")!.getAttribute("fill")).toBe(PROGRESS_FILL[step]);
    // All numbers share a size that fits the villa outlines.
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(1230);
    const sizes = Array.from(document.querySelectorAll("[data-villa-number]"), label => Number(label.getAttribute("font-size")));
    expect(sizes.every(size => Number.isFinite(size) && size > 0)).toBe(true);
    expect(new Set(sizes).size).toBe(1);
    const empty = document.querySelector('[data-villa][data-step="none"]')!;
    expect(empty.querySelector("polygon")!.getAttribute("fill")).toBe(NO_DATA_FILL);
    expect(empty.querySelector("title")!.textContent).toContain("progress No data");
  });

  it("POSITIVE: by default the villas are coloured by model (not by progress), the key lists the models and the block frames are not drawn; NEGATIVE: no progress classes in the key", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    expect(document.querySelectorAll("[data-villa]")).toHaveLength(1230);
    expect(document.querySelectorAll("[data-block-frame]")).toHaveLength(0);
    const fill = document.querySelector('[data-villa="1001"] polygon')!.getAttribute("fill")!;
    expect(PROGRESS_FILL).not.toContain(fill);
    expect(fill).not.toBe(NO_DATA_FILL);
    expect(document.querySelector("[data-site-map-key] ul")!.textContent).toContain(villas.find(villa => villa.number === "1001")!.model!);
    expect(document.querySelectorAll("[data-key-class]")).toHaveLength(0);
  });

  it("the key: four classes with their counts adding to 1,230, the nine-step scale, and «1230 villas · overall progress X%»", () => {
    // Q-83 (2): the board's weights read (each villa weighs 1), so the overall is said
    const site = syntheticSite();
    render(<MasterPlanSiteMapView villas={siteVillas({ ...site, plan: site.progress.map(row => ({ unitNumber: row.unitNumber, variancePercent: null, weight: 1 })) })} language="en" fallbackWidth={1280} initialModelColors={false} />);
    const counts = Array.from(document.querySelectorAll("[data-key-class]")).map(item => Number(item.querySelector("bdi")!.textContent));
    expect(counts).toHaveLength(4);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(1230);
    expect(document.querySelector("[data-site-map-scale]")!.querySelectorAll("span span")).toHaveLength(9);
    expect(document.querySelector("[data-site-map-total]")!.textContent).toMatch(/^1230 villas · overall progress \d+(\.\d)?%$/);
  });

  it("owner's order 07-12 20:30: the villa's panel opens its log; the active lens is the identity's filled indigo, the others are not", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} initialModelColors={false} logHref={number => `/log?villa=${number}`} />);
    fireEvent.click(document.querySelector('[data-villa="1001"]')!);
    expect(document.querySelector("[data-villa-card-log]")!.getAttribute("href")).toBe("/log?villa=1001");
    const active = document.querySelector('[data-lens][aria-pressed="true"]')!;
    expect(active.className).toMatch(/\bbg-primary\b/);
    expect(Array.from(document.querySelectorAll('[data-lens][aria-pressed="false"]')).every(lens => !/\bbg-primary\b/.test(lens.className))).toBe(true);
    cleanup();
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    fireEvent.click(document.querySelector('[data-villa="1001"]')!);
    expect(document.querySelector("[data-villa-card-log]")).toBeNull(); // NEGATIVE: no log address given, no link
  });

  it("owner's order 07-12 22:54: the find box takes a block (its code or the number ending it): the block is chosen and the map zooms on it; the address does the same", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} initialModelColors={false} />);
    const zoom = () => Number(document.querySelector("[data-site-map-svg]")!.getAttribute("data-zoom"));
    const before = zoom();
    fireEvent.change(screen.getByLabelText("Villa or block number"), { target: { value: "7" } });
    fireEvent.submit(screen.getByLabelText("Villa or block number").closest("form")!);
    expect(document.querySelector("[data-site-map-block]")?.getAttribute("data-site-map-block")).toBe("7");
    expect(document.querySelectorAll("[data-block-chosen]").length).toBe(1);
    expect(zoom()).toBeGreaterThan(before); // zoomed on the block
    fireEvent.click(document.querySelector("[data-site-map-block-clear]")!);
    expect(document.querySelector("[data-block-chosen]")).toBeNull();
    // NEGATIVE: a number that is neither a linked villa nor a block says so
    fireEvent.change(screen.getByLabelText("Villa or block number"), { target: { value: "999" } });
    fireEvent.submit(screen.getByLabelText("Villa or block number").closest("form")!);
    expect(screen.getByText("No linked villa or block has that number.")).toBeTruthy();
    cleanup();
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} initialModelColors={false} initialBlock="12" />);
    expect(document.querySelector("[data-site-map-block]")?.getAttribute("data-site-map-block")).toBe("12");
  });

  it("Q-108: the exported picture carries the filters' words (the note the page gives), and nothing when none is given", () => {
    vi.mocked(exportDrawingPng).mockClear();
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} exportNote={["Matching villas: 3 / 9", "Item: Footings", "Block: 1"]} />);
    fireEvent.click(document.querySelector("[data-site-map-png]")!);
    expect(exportDrawingPng).toHaveBeenCalledWith(document.querySelector("[data-site-map-svg]"), expect.any(String), ["Matching villas: 3 / 9", "Item: Footings", "Block: 1"]);
  });

  it("Q-108: going back from a villa's details restores the villa, the lens and every chosen filter (read once); NEGATIVE: a second read finds nothing, another project finds nothing", () => {
    const filters = { items: ["ACT01", "ACT02"], model: "", block: "12", phase: "", workPackage: "", approval: "", ncr: "", schedule: "", status: "", completion: "", villaStatus: "inProgress" } as const;
    keepMapReturn("t", "p", { villa: "1001", lens: "progress" as never, filters: { ...filters, items: [...filters.items] } });
    expect(takeMapReturn("t", "other")).toBeNull();
    const back = takeMapReturn("t", "p");
    expect(back).toMatchObject({ villa: "1001", filters: { items: ["ACT01", "ACT02"], block: "12", villaStatus: "inProgress" } });
    expect(takeMapReturn("t", "p")).toBeNull();
  });

  it("a tapped villa is said in words (a touch screen has no hover), and the PNG export takes the drawn map", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    fireEvent.click(document.querySelector('[data-villa="1001"]')!);
    // owner's order 07-12: the tap opens the villa's card over the map — its words (aria-label) as before, and its status, progress and last update
    const card = document.querySelector("[data-site-map-chosen]")!;
    expect(card.getAttribute("aria-label")).toMatch(/^Villa 1001 · Block 1 · model [A-Z0-9+-]+ · progress (\d+%|No data)$/);
    expect(card.querySelector("[data-villa-card-status]")!.textContent).toMatch(/^(Not started|In progress|Complete|No data)$/);
    expect(card.querySelector("[data-villa-card-percent]")!.textContent).toMatch(/^(\d+%|No data)$/);
    expect(card.querySelector("[data-villa-card-last]")).not.toBeNull();
    fireEvent.click(document.querySelector("[data-site-map-png]")!);
    expect(exportDrawingPng).toHaveBeenCalledWith(document.querySelector("[data-site-map-svg]"), expect.stringMatching(/^progress-map-\d{4}-\d{2}-\d{2}\.png$/), undefined);
  });

  it("NEGATIVE: on a narrow screen the tooltip and the tap still say the villa in Arabic, and the block label keeps its order; no villa, no map", () => {
    render(<MasterPlanSiteMapView villas={villas} language="ar" fallbackWidth={390} initialModelColors={false} />);
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(1230);
    expect(document.querySelector('[data-villa="1001"] title')!.textContent).toContain("فيلا 1001");
    expect(document.querySelector('[data-block-label="1"]')!.textContent).toBe("بلوك \u20681\u2069 · 22 فيلا"); // the code isolated: «BLK 01» keeps its order in Arabic
    cleanup();
    const { container } = render(<MasterPlanSiteMapView villas={[]} language="en" />);
    expect(container.innerHTML).toBe("");
  });

  it("Q-76 batch 2 POSITIVE: zooming in with the button grows the map's zoom, and «fit to screen» takes it back to 100%", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={390} />);
    const svg = () => document.querySelector("[data-site-map-svg]")!;
    expect(Number(svg().getAttribute("data-zoom"))).toBe(100);
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });
    for (let i = 0; i < 4; i += 1) fireEvent.click(zoomIn);
    expect(Number(svg().getAttribute("data-zoom"))).toBeGreaterThan(100);
    expect(document.querySelectorAll("[data-villa-number]")).toHaveLength(1230);
    fireEvent.click(screen.getByRole("button", { name: "Fit to screen" }));
    expect(Number(svg().getAttribute("data-zoom"))).toBe(100);
  });

  it("NEGATIVE: where every number already fits there is no zoom hint", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={1280} />);
    expect(document.querySelector("[data-site-map-zoom-hint]")).toBeNull();
  });

  it("Q-76 batch 2 (4), now the «villa type» lens (owner's order 07-12): by default the villas wear their model colour; the progress lens shows the greens with frames and classes; the numbers stay", () => {
    render(<MasterPlanSiteMapView villas={villas} language="en" fallbackWidth={390} />);
    expect(document.querySelector('[data-lens="type"]')!.getAttribute("aria-pressed")).toBe("true");
    const modelFill = document.querySelector('[data-villa="1001"] polygon')!.getAttribute("fill");
    expect(PROGRESS_FILL).not.toContain(modelFill);
    expect(document.querySelectorAll("[data-block-frame]")).toHaveLength(0);
    fireEvent.click(document.querySelector('[data-lens="progress"]')!);
    expect(document.querySelector('[data-lens="progress"]')!.getAttribute("aria-pressed")).toBe("true");
    const step = Number(document.querySelector('[data-villa="1001"]')!.getAttribute("data-step"));
    expect(document.querySelector('[data-villa="1001"] polygon')!.getAttribute("fill")).toBe(PROGRESS_FILL[step]);
    expect(document.querySelectorAll("[data-block-frame]")).toHaveLength(58);
    expect(document.querySelectorAll("[data-key-class]")).toHaveLength(4);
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
