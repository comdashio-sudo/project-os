/** @vitest-environment jsdom */
// Q-74 part 1: a drawing with no numbers in it. The owner's PDF showed a grey plan with no numbers and asked whether the link worked. Synthetic fixtures only (a made-up plan of numbered squares).
import React from "react";
import { cleanup, configure, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterPlanDrawing } from "./MasterPlanDrawing";

configure({ asyncUtilTimeout: 8000 }); // 1,230-shape redraws are slow when the whole suite runs at once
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
        return { data: { source: "pmc", units: data.entities.filter(entity => entity.masterPlanVersionId === input.masterPlanVersionId) }, error: null, refetch: vi.fn() };
      } },
      drawingLayout: { useQuery: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }) },
      uploadDrawingVersion: mutation(), saveDrawing: mutation(), saveDrawingLayout: mutation(), linkDrawingUnit: mutation(), unlinkDrawingUnit: mutation(), saveDrawingCalibration: mutation(),
    },
  } };
});


type Villa = { id: string; masterPlanVersionId: string; code: string; name: string; entityType: string; status: string; progressPercent: string; blockCode: string; modelCode: string };
const BLOCKS = [{ code: "BLK 01", size: 4 }, { code: "BLK 02", size: 6 }, { code: "BLK 03", size: 6 }];
function setup() {
  const villas: Villa[] = []; const polygons: Array<{ id: string; layer: string; points: Array<{ x: number; y: number }>; source: "lwpolyline" }> = [];
  const sq = (id: string, x: number, y: number) => ({ id, layer: "PDF", points: [{ x, y }, { x: x + 10, y }, { x: x + 10, y: y + 10 }, { x, y: y + 10 }], source: "lwpolyline" as const });
  let next = 1; let shape = 0; // blocks are drawn in the order 6, 4, 6 (slots [1, 0, 2]), not the project order 4, 6, 6
  BLOCKS.forEach((block, b) => {
    for (let i = 0; i < block.size; i += 1) villas.push({ id: `v${next + i}`, masterPlanVersionId: "v1", code: String(next + i), name: String(next + i), entityType: "unit", status: "not_started", progressPercent: "0", blockCode: block.code, modelCode: "A" });
    for (let k = 0; k < block.size / 2; k += 1) { polygons.push(sq(`s${shape++}`, [1, 0, 2][b]! * 200 + k * 11, 11)); polygons.push(sq(`s${shape++}`, [1, 0, 2][b]! * 200 + k * 11, 0)); }
    next += block.size;
  });
  polygons.push({ id: "frame", layer: "PDF", points: [{ x: -50, y: -50 }, { x: 900, y: -50 }, { x: 900, y: 300 }, { x: -50, y: 300 }], source: "lwpolyline" });
  state.data = { plans: [{ id: "plan-1", code: "MP-1", title: "Plan", status: "active", createdAt: new Date("2026-10-01") }], versions: [{ id: "v1", masterPlanId: "plan-1", versionNumber: 1 }], entities: villas };
  state.vector.mockResolvedValue({ drawing: { layers: ["PDF"], polygons, texts: [], warnings: [], ignoredEntities: {} }, pageCount: 1, polygonCount: polygons.length, textCount: 0, outlinesSetAside: 0 });
}
async function openPlan() {
  setup();
  const view = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
  fireEvent.change(view.container.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(["%PDF synthetic"], "plan.pdf")] } });
  await waitFor(() => expect(view.container.querySelector("[data-structure-panel]")).toBeTruthy());
  return view;
}
afterEach(() => { cleanup(); state.data = undefined; state.vector.mockReset(); });

describe("Q-74 part 1: linking a drawing that has no numbers in it, by its structure", () => {
  it("says how many blocks are sure, proposes only those, and leaves the rest for one choice each — nothing is confirmed by itself", async () => {
    const { container } = await openPlan();
    expect(container.querySelector("[data-structure-confidence]")!.textContent).toBe("High confidence 1 of 3 blocks");
    expect(container.querySelector("[data-structure-set-aside]")!.textContent).toMatch(/^1 large shapes/);
    expect(container.querySelector("[data-structure-honest]")!.textContent).toBe("Can propose 4 of 16 villas · 2 blocks need a click"); // honest: the villas not yet proposable are counted out
    expect(Array.from(container.querySelectorAll("[data-needs-group]")).map(node => node.textContent)).toEqual(["1", "3"]); // the two blocks that need a click, by number
    expect(container.querySelector("[data-confirm-all]")).toBeNull(); // the generic «confirm all» is not offered on structure proposals
    expect(container.querySelectorAll("[data-verdict='ready']").length).toBe(1);
    expect(container.querySelectorAll("[data-verdict='choose']").length).toBe(2);
    fireEvent.click(container.querySelector("[data-propose-all]")!);
    await waitFor(() => expect(screen.getByText(/Confirmed: 0 · Proposed: 4/)).toBeTruthy());
  });

  it("one choice for each block of an equal count, then every villa is proposed, and «confirm every ready block» confirms them: 16 of 16", async () => {
    const { container } = await openPlan();
    const groups = Array.from(container.querySelectorAll("[data-verdict='choose']"));
    fireEvent.change(groups[0]!.querySelector("select")!, { target: { value: "BLK 02" } });
    // The first choice must have re-rendered before the second is read: otherwise, on a loaded runner, «the first block still to choose» is the same select
    // again and the second choice overwrites the first (main CI 6df61e9 saw 2 of 3 ready).
    await waitFor(() => expect(container.querySelectorAll("[data-verdict='choose']").length).toBe(1));
    fireEvent.change(container.querySelectorAll("[data-verdict='choose'] select")[0]!, { target: { value: "BLK 03" } });
    await waitFor(() => expect(container.querySelectorAll("[data-verdict='ready']").length).toBe(3));
    expect(container.querySelector("[data-structure-confidence]")!.textContent).toBe("High confidence 3 of 3 blocks");
    fireEvent.click(container.querySelector("[data-propose-all]")!);
    await waitFor(() => expect(screen.getByText(/Confirmed: 0 · Proposed: 16/)).toBeTruthy());
    fireEvent.click(container.querySelector("[data-confirm-ready]")!);
    await waitFor(() => expect(screen.getByText(/Confirmed: 16 · Proposed: 0/)).toBeTruthy());
    expect(container.querySelector("[data-link-sentence]")!.textContent).toBe("Linked 16 of 16 villas");
    expect(container.querySelectorAll("[data-group-proposed]").length).toBe(0); // confirmed groups are no longer «proposed»
  });

  it("mirroring one block changes which villa sits where, and re-proposes it", async () => {
    const { container } = await openPlan();
    fireEvent.click(container.querySelector("[data-propose-all]")!);
    await waitFor(() => screen.getByText(/Proposed: 4/));
    const before = Array.from(container.querySelectorAll("polygon[data-look='proposed']")).map(node => node.getAttribute("aria-label"));
    // under load the block's buttons can still be settling after the proposals land: click the mirror once it is there and enabled (a click on a
    // disabled or replaced button was lost, and the wait timed out on a loaded runner)
    const mirror = await waitFor(() => { const button = container.querySelector<HTMLButtonElement>("[data-verdict='ready'] button:nth-of-type(3)"); expect(button && !button.disabled).toBe(true); return button!; });
    fireEvent.click(mirror);
    await waitFor(() => expect(Array.from(container.querySelectorAll("polygon[data-look='proposed']")).map(node => node.getAttribute("aria-label"))).not.toEqual(before), { timeout: 8000 });
    expect(container.querySelectorAll("polygon[data-look='proposed']").length).toBe(4);
  });
});
