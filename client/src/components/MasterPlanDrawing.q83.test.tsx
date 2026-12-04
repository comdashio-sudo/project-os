/** @vitest-environment jsdom */
// Q-83 (1): correcting where villas sit on the drawing — move a villa to a tap, nudge it, shift a block, undo — and the «needs review» list.
// Synthetic fixtures only (a made-up plan of numbered squares, 10 wide, 20 apart, in rows of 40).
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
/** `villas` numbered squares in rows of 40 (10 wide, 20 apart), `labelled` of them carrying their number, plus one big unnumbered frame. */
function drawing(villas: number, labelled: number) {
  const polygon = (id: string, x: number, y: number, size = 10) => ({ id, layer: "PDF", points: [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }], source: "lwpolyline" as const });
  const polygons = [polygon("frame", -5, -5, 90)];
  const texts = [] as Array<{ layer: string; position: { x: number; y: number }; text: string }>;
  for (let n = 1; n <= villas; n += 1) {
    const x = ((n - 1) % 40) * 20; const y = Math.floor((n - 1) / 40) * 20;
    polygons.push(polygon(`s${n}`, x, y));
    if (n <= labelled) texts.push({ layer: "PDF", position: { x: x + 5, y: y + 5 }, text: code(n) });
  }
  return { drawing: { layers: ["PDF"], polygons, texts, warnings: [], ignoredEntities: {} }, pageCount: 1, polygonCount: polygons.length, textCount: texts.length, outlinesSetAside: 0 };
}
async function open(villas: number, labelled: number, confirmAll = true) {
  state.data = { plans: [{ id: "plan-1", code: "MP-1", title: "Plan", status: "active", createdAt: new Date("2026-10-01") }], versions: [{ id: "v1", masterPlanId: "plan-1", versionNumber: 1 }], entities: Array.from({ length: villas }, (_, i) => unit(i + 1)) };
  state.vector.mockResolvedValue(drawing(villas, labelled));
  const view = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["%PDF synthetic"], "plan.pdf")] } });
  await waitFor(() => expect(view.container.querySelector("[data-vector-note]")).toBeTruthy());
  if (confirmAll) { fireEvent.click(view.container.querySelector("[data-confirm-all]")!); await waitFor(() => expect(screen.getByText(new RegExp(`Confirmed: ${labelled} `))).toBeTruthy()); }
  return view;
}
afterEach(() => { cleanup(); state.data = undefined; state.vector.mockReset(); });

const pointsOf = (container: HTMLElement, n: number) => container.querySelector(`polygon[aria-label*='${code(n)}']`)!.getAttribute("points")!;
const centreOf = (points: string) => { const xy = points.split(" ").map(pair => pair.split(",").map(Number)); return { x: xy.reduce((s, p) => s + p[0]!, 0) / xy.length, y: xy.reduce((s, p) => s + p[1]!, 0) / xy.length }; };
/** jsdom has no screen transform: the map is given the size of its viewBox, so a client point is a point of the SVG's own coordinates. */
function clickMapAt(container: HTMLElement, svgPoint: { x: number; y: number }) {
  const svg = container.querySelector("svg[role='img']") as SVGSVGElement;
  const [bx, by, bw, bh] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: bw!, height: bh!, right: bw!, bottom: bh!, x: 0, y: 0, toJSON: () => ({}) });
  fireEvent.click(svg, { clientX: svgPoint.x - bx!, clientY: svgPoint.y - by! });
}

describe("Q-83 (1): correcting villa positions on the drawing", () => {
  it("a clean plan needs no review; a chosen villa is nudged one tenth of its side and undo puts it back", async () => {
    const { container } = await open(80, 80);
    expect(container.querySelector("[data-needs-review]")!.getAttribute("data-needs-review")).toBe("0");
    expect(container.querySelector("[data-nudge='villa-right']")!.hasAttribute("disabled")).toBe(true); // nothing chosen yet
    const before = pointsOf(container, 5);
    fireEvent.click(container.querySelector(`polygon[aria-label*='${code(5)}']`)!);
    expect(container.querySelector("[data-chosen-villa]")!.textContent).toBe(`Chosen villa: ${code(5)}`);
    fireEvent.click(container.querySelector("[data-nudge='villa-right']")!);
    expect(centreOf(pointsOf(container, 5)).x - centreOf(before).x).toBeCloseTo(1, 6); // 10-wide villa: one nudge is 1
    expect(container.querySelector("[data-undo-count]")!.getAttribute("data-undo-count")).toBe("1");
    fireEvent.click(container.querySelector("[data-undo]")!);
    expect(pointsOf(container, 5)).toBe(before);
    expect(container.querySelector("[data-undo]")!.hasAttribute("disabled")).toBe(true);
  });

  it("NEGATIVE: «move it to a tap» onto its neighbour puts both in «needs review» with «overlaps its neighbour»; the next tap goes to the tool, not to choosing another villa; undo clears it", async () => {
    const { container } = await open(80, 80);
    fireEvent.click(container.querySelector(`polygon[aria-label*='${code(5)}']`)!);
    fireEvent.click(container.querySelector("[data-shape-tool='move']")!);
    expect(screen.getByText("Tap the drawing where the villa's centre should be.")).toBeTruthy();
    const target = centreOf(pointsOf(container, 6));
    clickMapAt(container, { x: target.x - 3, y: target.y });
    const moved = centreOf(pointsOf(container, 5));
    expect(moved.x).toBeCloseTo(target.x - 3, 6); expect(moved.y).toBeCloseTo(target.y, 6);
    expect(container.querySelector("[data-chosen-villa]")!.textContent).toBe(`Chosen villa: ${code(5)}`); // still villa 5, not villa 6 under the tap
    await waitFor(() => expect(container.querySelector("[data-needs-review]")!.getAttribute("data-needs-review")).toBe("2"));
    const flaggedNames = Array.from(container.querySelectorAll("[data-review-villa]")).map(node => node.textContent);
    expect(flaggedNames).toEqual([`${code(5)}Overlaps its neighbour`, `${code(6)}Overlaps its neighbour`]);
    fireEvent.click(container.querySelector("[data-undo]")!);
    await waitFor(() => expect(container.querySelector("[data-needs-review]")!.getAttribute("data-needs-review")).toBe("0"));
  });

  it("the whole block moves with its chosen villa and the block grows about its centre; villas of another block stay", async () => {
    // rows of 40 villas 10 apart read as one block: the block is villas 1–80
    const { container } = await open(80, 80);
    fireEvent.click(container.querySelector(`polygon[aria-label*='${code(3)}']`)!);
    const before = [1, 3, 40, 80].map(n => centreOf(pointsOf(container, n)));
    fireEvent.click(container.querySelector("[data-nudge='block-up']")!);
    const after = [1, 3, 40, 80].map(n => centreOf(pointsOf(container, n)));
    after.forEach((point, i) => { expect(point.x).toBeCloseTo(before[i]!.x, 6); expect(before[i]!.y - point.y).toBeCloseTo(1, 6); }); // up on the drawing is up on the screen
    fireEvent.click(container.querySelector("[data-block-scale='grow']")!);
    const grown = [1, 40].map(n => centreOf(pointsOf(container, n)));
    expect((grown[1]!.x - grown[0]!.x) / (after[2]!.x - after[0]!.x)).toBeCloseTo(1.02, 6);
    expect(container.querySelector("[data-undo-count]")!.getAttribute("data-undo-count")).toBe("2");
  });

});
