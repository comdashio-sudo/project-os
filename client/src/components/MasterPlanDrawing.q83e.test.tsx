/** @vitest-environment jsdom */
// Q-83 (5): merging two shapes into one villa and splitting one in two, on the drawing, with undo and the villa list kept in step.
// Synthetic fixtures only (a made-up plan of numbered squares, plus shapes drawn touching on purpose).
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterPlanDrawing } from "./MasterPlanDrawing";

vi.setConfig({ testTimeout: 30_000 }); // these draw 200 to 1,230 shapes: 4–5 s alone, over the default 5 s when the whole suite runs at once (main's CI failed on it)
const state = vi.hoisted(() => ({ data: undefined as unknown, vector: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: 7, name: "Planner" } }) }));
vi.mock("@/lib/raster/pdfVector", () => ({ readPdfVector: (...args: unknown[]) => state.vector(...args) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
vi.mock("@/lib/trpc", () => {
  const mutation = () => ({ useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) });
  return { trpc: {
    useUtils: () => ({ masterPlans: { drawingLayout: { fetch: vi.fn(), invalidate: vi.fn() } } }),
    directUploads: { create: mutation() },
    pmc: { qcMap: { useQuery: () => ({ data: undefined, error: null }) }, siteMap: { useQuery: () => ({ data: { activities: [], units: [] }, error: null }) } },
    masterPlans: {
      list: { useQuery: () => ({ data: state.data, isLoading: false, error: null, refetch: vi.fn() }) },
      drawingUnits: { useQuery: (input: { masterPlanVersionId: string }) => {
        const data = state.data as { entities: Array<Record<string, unknown>> };
        return { data: { source: "plan", units: data.entities.filter(entity => entity.masterPlanVersionId === input.masterPlanVersionId).map(entity => ({ ...entity, blockCode: null, modelCode: null })) }, error: null, refetch: vi.fn() };
      } },
      drawingLayout: { useQuery: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }) },
      uploadDrawingVersion: mutation(), saveDrawing: mutation(), saveDrawingLayout: mutation(), linkDrawingUnit: mutation(), unlinkDrawingUnit: mutation(), saveDrawingCalibration: mutation(),
    },
  } };
});

const code = (n: number) => `B1-U-${String(n).padStart(4, "0")}`;
const unit = (n: number) => ({ id: `unit-${n}`, masterPlanVersionId: "v1", code: code(n), name: code(n), entityType: "unit", status: "not_started", progressPercent: "0" });
const square = (id: string, x: number, y: number, w = 10, h = 10) => ({ id, layer: "PDF", points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], source: "lwpolyline" as const });
/**
 * 40 numbered villas 10 wide in a row 20 apart, and on purpose: «half» (no number) against villa 1's right wall — villa 1 read as two shapes;
 * villas 2 and 3 drawn wall to wall (both numbered); villa 4 drawn 24 wide — a villa and its neighbour read as one shape.
 */
function drawing() {
  const polygons = [square("frame", -5, -5, 900, 60)];
  const texts = [] as Array<{ layer: string; position: { x: number; y: number }; text: string }>;
  const place = (n: number, x: number, w = 10) => { polygons.push(square(`s${n}`, x, 0, w)); texts.push({ layer: "PDF", position: { x: x + 3, y: 5 }, text: code(n) }); };
  place(1, 0); polygons.push(square("half", 10, 0));
  place(2, 40); place(3, 50);
  place(4, 80, 24);
  for (let n = 5; n <= 40; n += 1) place(n, 100 + n * 20);
  return { drawing: { layers: ["PDF"], polygons, texts, warnings: [], ignoredEntities: {} }, pageCount: 1, polygonCount: polygons.length, textCount: texts.length, outlinesSetAside: 0 };
}
async function open() {
  state.data = { plans: [{ id: "plan-1", code: "MP-1", title: "Plan", status: "active", createdAt: new Date("2026-10-01") }], versions: [{ id: "v1", masterPlanId: "plan-1", versionNumber: 1 }], entities: Array.from({ length: 40 }, (_, i) => unit(i + 1)) };
  state.vector.mockResolvedValue(drawing());
  const view = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["%PDF synthetic"], "plan.pdf")] } });
  await waitFor(() => expect(view.container.querySelector("[data-vector-note]")).toBeTruthy());
  fireEvent.click(view.container.querySelector("[data-confirm-all]")!);
  await waitFor(() => expect(screen.getByText(/Confirmed: 40 /)).toBeTruthy());
  return view;
}
afterEach(() => { cleanup(); state.data = undefined; state.vector.mockReset(); });

const villa = (container: HTMLElement, n: number) => container.querySelector(`polygon[aria-label*='${code(n)}']`)!;
const shapeCount = (container: HTMLElement) => container.querySelectorAll("svg[role='img'] polygon[data-look]").length;
const widthOf = (points: string) => { const xs = points.split(" ").map(pair => Number(pair.split(",")[0])); return Math.max(...xs) - Math.min(...xs); };
function clickMapAt(container: HTMLElement, svgPoint: { x: number; y: number }) {
  const svg = container.querySelector("svg[role='img']") as SVGSVGElement;
  const [bx, by, bw, bh] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: bw!, height: bh!, right: bw!, bottom: bh!, x: 0, y: 0, toJSON: () => ({}) });
  fireEvent.click(svg, { clientX: svgPoint.x - bx!, clientY: svgPoint.y - by! });
}
/** a point of the drawing (y up) on the SVG (y down), from a villa drawn at y 0–10: the SVG flips y about the drawing's box */
const svgPointOf = (container: HTMLElement, x: number, n = 1) => { const ys = villa(container, n).getAttribute("points")!.split(" ").map(pair => Number(pair.split(",")[1])); const xs = villa(container, n).getAttribute("points")!.split(" ").map(pair => Number(pair.split(",")[0])); return { x: Math.min(...xs) + x, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; };
const notice = (container: HTMLElement) => container.querySelector("[data-topology-notice]")?.getAttribute("data-topology-notice");

describe("Q-83 (5): merging and splitting villa shapes", () => {
  it("villa 1 merged with the unnumbered half against its wall: one shape twice as wide, still villa 1; undo brings the half back", async () => {
    const { container } = await open();
    const shapes = shapeCount(container);
    expect(widthOf(villa(container, 1).getAttribute("points")!)).toBeCloseTo(10, 6);
    fireEvent.click(villa(container, 1));
    fireEvent.click(container.querySelector("[data-shape-tool='merge']")!);
    expect(screen.getByText("Tap the shape to merge with it. The link of whichever is linked stays.")).toBeTruthy();
    clickMapAt(container, svgPointOf(container, 15)); // inside «half»
    expect(notice(container)).toBe("merged");
    expect(widthOf(villa(container, 1).getAttribute("points")!)).toBeCloseTo(20, 6);
    expect(villa(container, 1).getAttribute("points")!.split(" ")).toHaveLength(4); // the shared wall is gone
    expect(shapeCount(container)).toBe(shapes - 1);
    expect(container.querySelector("[data-chosen-villa]")!.textContent).toBe(`Chosen villa: ${code(1)}`);
    expect(screen.getByText(/Confirmed: 40 /)).toBeTruthy(); // no link lost
    fireEvent.click(container.querySelector("[data-undo]")!);
    expect(widthOf(villa(container, 1).getAttribute("points")!)).toBeCloseTo(10, 6);
    expect(shapeCount(container)).toBe(shapes);
  });

  it("NEGATIVE: villas 2 and 3 (both linked) are not merged and nothing changes; a shape apart is not merged either", async () => {
    const { container } = await open();
    const before = villa(container, 2).getAttribute("points");
    const shapes = shapeCount(container);
    fireEvent.click(villa(container, 2));
    fireEvent.click(container.querySelector("[data-shape-tool='merge']")!);
    clickMapAt(container, svgPointOf(container, 5, 3));
    expect(notice(container)).toBe("BOTH_LINKED");
    expect(screen.getByText("Both shapes are linked to different villas: unlink one first, then merge.")).toBeTruthy();
    clickMapAt(container, svgPointOf(container, 15)); // «half» (unlinked), 20 away from villa 2
    expect(notice(container)).toBe("NOT_TOUCHING");
    expect(villa(container, 2).getAttribute("points")).toBe(before);
    expect(shapeCount(container)).toBe(shapes);
    expect(container.querySelector("[data-undo-count]")!.getAttribute("data-undo-count")).toBe("0");
  });

  it("villa 4 drawn 24 wide is split at a tap: villa 4 keeps the larger piece and its link, the smaller is a new unlinked shape in the list; undo joins them", async () => {
    const { container } = await open();
    const shapes = shapeCount(container);
    fireEvent.click(villa(container, 4));
    fireEvent.click(container.querySelector("[data-shape-tool='split']")!);
    clickMapAt(container, svgPointOf(container, 14, 4));
    expect(notice(container)).toBe("split");
    expect(widthOf(villa(container, 4).getAttribute("points")!)).toBeCloseTo(14, 6);
    expect(shapeCount(container)).toBe(shapes + 1);
    expect(screen.getByText(/Confirmed: 40 /)).toBeTruthy();
    expect(screen.getByText("The villa is split in two; the new shape is unlinked in the list. «Undo» brings it back.")).toBeTruthy();
    fireEvent.click(container.querySelector("[data-undo]")!);
    expect(widthOf(villa(container, 4).getAttribute("points")!)).toBeCloseTo(24, 6);
    expect(shapeCount(container)).toBe(shapes);
  });

  it("NEGATIVE: a split tap on the villa's very end leaves a sliver and is refused; nothing changes", async () => {
    const { container } = await open();
    const before = villa(container, 4).getAttribute("points");
    fireEvent.click(villa(container, 4));
    fireEvent.click(container.querySelector("[data-shape-tool='split']")!);
    clickMapAt(container, svgPointOf(container, 0.4, 4));
    expect(notice(container)).toBe("CUT_TOO_THIN");
    expect(villa(container, 4).getAttribute("points")).toBe(before);
  });
});
