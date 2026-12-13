/** @vitest-environment jsdom */
// Q-83 (2): a PMC project's drawing, with no activity chosen, is coloured by each villa's own progress (a PMC villa has no «status in the plan»).
// Synthetic fixtures only (a made-up plan of numbered squares, 10 wide, 20 apart, in rows of 40).
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterPlanDrawing } from "./MasterPlanDrawing";

vi.setConfig({ testTimeout: 30_000 }); // these draw 200 to 1,230 shapes: 4–5 s alone, over the default 5 s when the whole suite runs at once (main's CI failed on it)
const state = vi.hoisted(() => ({ data: undefined as unknown, vector: vi.fn(), site: [] as Array<{ unitNumber: number; overallPercent: number | null }> }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: 7, name: "Planner" } }) }));
vi.mock("@/lib/raster/pdfVector", () => ({ readPdfVector: (...args: unknown[]) => state.vector(...args) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
vi.mock("@/lib/trpc", () => {
  const mutation = () => ({ useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) });
  return { trpc: {
    useUtils: () => ({ masterPlans: { drawingLayout: { fetch: vi.fn(), invalidate: vi.fn() } } }),
    directUploads: { create: mutation() },
    pmc: { qcMap: { useQuery: () => ({ data: undefined, error: null }) }, siteMap: { useQuery: () => ({ data: { activities: [{ code: "ACT-1", name: "Blockwork" }], units: state.site.map(row => ({ ...row, modelCode: "A", zoneCode: null, blockCode: "B1", status: null, currentActivity: null })) }, error: null }) } },
    masterPlans: {
      list: { useQuery: () => ({ data: state.data, isLoading: false, error: null, refetch: vi.fn() }) },
      drawingUnits: { useQuery: (input: { masterPlanVersionId: string }) => {
        const data = state.data as { entities: Array<Record<string, unknown>> };
        return { data: { source: "pmc", units: data.entities.filter(entity => entity.masterPlanVersionId === input.masterPlanVersionId).map(entity => ({ ...entity, blockCode: null, modelCode: null })) }, error: null, refetch: vi.fn() };
      } },
      drawingLayout: { useQuery: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }) },
      uploadDrawingVersion: mutation(), saveDrawing: mutation(), saveDrawingLayout: mutation(), linkDrawingUnit: mutation(), unlinkDrawingUnit: mutation(), saveDrawingCalibration: mutation(),
    },
  } };
});

const code = (n: number) => String(n);
const unit = (n: number) => ({ id: `unit-${n}`, masterPlanVersionId: "v1", code: code(n), name: code(n), entityType: "unit", status: "", progressPercent: "" });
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
afterEach(() => { try { sessionStorage.clear(); } catch { /* none */ } cleanup(); state.data = undefined; state.vector.mockReset(); state.site = []; });


const shape = (container: HTMLElement, n: number) => container.querySelector(`polygon[aria-label*=': ${n} ·']`) as SVGPolygonElement;
const counts = (container: HTMLElement) => Object.fromEntries(Array.from(container.querySelectorAll("[data-shape-key] [data-key]")).filter(li => li.querySelector("[data-count]")).map(li => [li.getAttribute("data-key"), Number(li.querySelector("[data-count]")!.textContent)]));

describe("Q-83 (2): the drawing of a PMC project coloured by each villa's progress", () => {
  it("villas under way are coloured by their step on the site map's scale; a villa with no number is «no data», not 0%; the key counts each class", async () => {
    // 40 villas: 1–10 not started (0%), 11–30 at 55%, 31–38 complete, 39–40 with no number (their model's weights do not total 100)
    state.site = Array.from({ length: 40 }, (_, i) => ({ unitNumber: i + 1, overallPercent: i < 10 ? 0 : i < 30 ? 55 : i < 38 ? 100 : null }));
    const { container } = await open(40, 40);
    expect(shape(container, 15).getAttribute("data-progress-step")).toBe("4"); // 55% is the fourth of seven steps under way
    expect(shape(container, 15).getAttribute("fill")).toBe("var(--map-progress-4)");
    expect(shape(container, 3).getAttribute("fill")).toBe("var(--map-progress-0)");
    expect(shape(container, 35).getAttribute("fill")).toBe("var(--map-progress-8)");
    expect(shape(container, 39).getAttribute("data-progress-step")).toBe("none");
    expect(shape(container, 39).getAttribute("fill")).toBe("var(--map-no-data)"); // not the not-started green
    expect(container.querySelector("[data-shape-key]")!.getAttribute("data-shape-key")).toBe("progress");
    expect(counts(container)).toEqual({ notStarted: 10, inProgress: 20, complete: 8, noData: 2 });
    expect(container.querySelector("[data-shape-scale]")).toBeTruthy();
    expect(container.querySelector("[data-nothing-started]")).toBeNull(); // 28 villas have progress: «nothing has started» would be false
    expect(document.querySelector("[data-colour-meaning]")?.textContent).toBe("Colours show: the villa's overall progress"); // the default says what the colours show
  });

  it("NEGATIVE: every villa at 0% says «nothing has started» in the key's words; one villa with no data stops it, for a villa with no number is not «not started»", async () => {
    state.site = Array.from({ length: 12 }, (_, i) => ({ unitNumber: i + 1, overallPercent: 0 }));
    let view = await open(12, 12);
    expect(view.container.querySelector("[data-nothing-started]")!.textContent).toBe("Every villa is still at no progress — their colour is «Not started» in the key, not a failed link.");
    expect(counts(view.container)).toEqual({ notStarted: 12, inProgress: 0, complete: 0, noData: 0 });
    cleanup();
    state.site = Array.from({ length: 12 }, (_, i) => ({ unitNumber: i + 1, overallPercent: i === 4 ? null : 0 }));
    view = await open(12, 12);
    expect(view.container.querySelector("[data-nothing-started]")).toBeNull();
    expect(shape(view.container, 5).getAttribute("fill")).toBe("var(--map-no-data)");
  });

  it("choosing an activity still colours by that activity's site status, as before (the progress colouring is only the default)", async () => {
    state.site = Array.from({ length: 12 }, (_, i) => ({ unitNumber: i + 1, overallPercent: 55 }));
    const { container } = await open(12, 12);
    expect(shape(container, 2).getAttribute("data-progress-step")).toBe("4");
    fireEvent.click(container.querySelector("[data-item-filter-toggle]")!);
    fireEvent.click(container.querySelector('[data-item-option="ACT-1"] input')!);
    await waitFor(() => expect(shape(container, 2).getAttribute("data-colour")).toBeTruthy());
    expect(shape(container, 2).getAttribute("data-progress-step")).toBeNull();
    expect(container.querySelector("[data-shape-key]")!.getAttribute("data-shape-key")).toBe("status");
  });
});
