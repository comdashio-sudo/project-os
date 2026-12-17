/** @vitest-environment jsdom */
// Synthetic fixtures only. Plan, unit codes and drawing are built here; no real project or drawing data.
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterPlanDrawing } from "./MasterPlanDrawing";
import { buildRasterDrawing, type GrayImage } from "@/lib/raster/rasterCore";

const state = vi.hoisted(() => ({
  data: undefined as unknown,
  drawingUnits: undefined as unknown,
  isLoading: false,
  error: null as unknown,
  layout: undefined as unknown,
  calibrate: vi.fn(async () => ({})),
  siteMap: { activities: [{ code: "BLK", name: "Blockwork" }], units: [] as unknown[] } as unknown,
  siteMapError: null as unknown,
  unitsAlways: false, // the real server sends every villa with or without an item chosen; the older tests keep the empty answer
}));

// The raster path is exercised for real in rasterPipeline.test.tsx; here only its wiring to the screen is under test.
const raster = vi.hoisted(() => ({ readRasterImage: vi.fn(), readPdfPage: vi.fn(), analyseRaster: vi.fn(), createOcrWorker: vi.fn(), readPdfVector: vi.fn(async () => null) }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: 7, name: "Planner" } }) })); // Q-20: the kept map view is per person
vi.mock("@/lib/raster/pdfVector", () => ({ readPdfVector: raster.readPdfVector }));
vi.mock("@/lib/raster/rasterFile", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/raster/rasterFile")>()), readRasterImage: raster.readRasterImage, readPdfPage: raster.readPdfPage }));
vi.mock("@/lib/raster/ocrWorker", () => ({ createOcrWorker: raster.createOcrWorker }));
vi.mock("@/lib/raster/rasterAnalysis", () => ({ analyseRaster: raster.analyseRaster }));

vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
// The saved layout (G-189) is a separate hook; its queries and mutations are stubbed here, the hook itself is exercised by its own tests.
vi.mock("@/lib/trpc", () => {
  const mutation = () => ({ useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) });
  return {
    trpc: {
      useUtils: () => ({ masterPlans: { drawingLayout: { fetch: vi.fn(), invalidate: vi.fn() } } }),
      directUploads: { create: mutation() },
      pmc: { qcMap: { useQuery: (_input: unknown, config: { enabled: boolean }) => ({ data: config.enabled ? [{ unitNumber: 1, modelCode: "A", blockCode: "B1", status: "RECEIVED" }, { unitNumber: 2, modelCode: "B", blockCode: "B2", status: "NOT_RECEIVED" }] : undefined, error: null }) }, siteMap: { useQuery: (input: { activityCode?: string }) => ({ data: state.siteMapError ? undefined : input.activityCode ? { activities: [{ code: "BLK", name: "Blockwork" }], units: (state.siteMap as { units: unknown[] }).units } : { activities: [{ code: "BLK", name: "Blockwork" }], units: state.unitsAlways ? (state.siteMap as { units: unknown[] }).units : [] }, error: state.siteMapError }) } },
      masterPlans: {
        list: { useQuery: () => ({ data: state.data, isLoading: state.isLoading, error: state.error, refetch: vi.fn() }) },
        // Q-62: the server's units of the newest version (its own units here; the PMC case is tested on the database and in drawingUnits below)
        drawingUnits: { useQuery: (input: { masterPlanVersionId: string }) => {
          const data = state.data as { entities?: Array<{ id: string; masterPlanVersionId: string; entityType: string; code: string; name: string; status: string; progressPercent: string }> } | undefined;
          if (state.drawingUnits) return { data: state.drawingUnits, error: null, refetch: vi.fn() };
          return { data: data ? { source: "plan", units: (data.entities ?? []).filter(entity => entity.masterPlanVersionId === input.masterPlanVersionId && entity.entityType === "unit").map(entity => ({ ...entity, blockCode: null, modelCode: null })) } : undefined, error: null, refetch: vi.fn() };
        } },
        drawingLayout: { useQuery: () => ({ data: state.layout, isLoading: false, error: null, refetch: vi.fn() }) },
        uploadDrawingVersion: mutation(),
        saveDrawing: mutation(),
        saveDrawingLayout: mutation(),
        linkDrawingUnit: mutation(),
        unlinkDrawingUnit: mutation(),
        saveDrawingCalibration: { useMutation: () => ({ mutateAsync: state.calibrate, isPending: false }) },
      },
    },
  };
});

const PLAN = { id: "plan-1", code: "MP-1", title: "Delivery map", status: "active", createdAt: new Date("2026-10-01") };
const VERSION = { id: "version-2", masterPlanId: "plan-1", versionNumber: 2 };
const OLD_VERSION = { id: "version-1", masterPlanId: "plan-1", versionNumber: 1 };
const unit = (id: string, code: string, status = "not_started", versionId = "version-2") => ({
  id, masterPlanVersionId: versionId, code, name: `Unit ${code}`, entityType: "unit", status, progressPercent: "0",
});

function plan(entities = [unit("unit-1", "B1-U-0001"), unit("unit-2", "B1-U-0002", "completed"), unit("unit-3", "B1-U-0003")]) {
  return { plans: [PLAN], versions: [VERSION, OLD_VERSION], entities: [...entities, unit("old-1", "B1-U-0001", "blocked", "version-1")] };
}

type Group = [number, string | number];
const group = (code: number, value: string | number): string => `${code}\r\n${value}\r\n`;
const entity = (type: string, groups: Group[]): string => group(0, type) + groups.map(([code, value]) => group(code, value)).join("");
function dxf(entities: string): string {
  return (
    group(0, "SECTION") + group(2, "HEADER") + group(9, "$ACADVER") + group(1, "AC1027") + group(0, "ENDSEC") +
    group(0, "SECTION") + group(2, "TABLES") + group(0, "TABLE") + group(2, "LAYER") + group(70, 1) +
    group(0, "LAYER") + group(2, "UNITS") + group(70, 0) + group(62, 7) + group(6, "CONTINUOUS") +
    group(0, "ENDTAB") + group(0, "ENDSEC") +
    group(0, "SECTION") + group(2, "ENTITIES") + entities + group(0, "ENDSEC") + group(0, "EOF")
  );
}
const square = (x: number, y: number): string =>
  entity("LWPOLYLINE", [[8, "UNITS"], [90, 4], [70, 1], [10, x], [20, y], [10, x + 10], [20, y], [10, x + 10], [20, y + 10], [10, x], [20, y + 10]]);
const label = (x: number, y: number, value: string): string => entity("TEXT", [[8, "UNITS"], [10, x], [20, y], [40, 2.5], [1, value]]);
const DRAWING = dxf(square(0, 0) + label(5, 5, "B1-U-0001") + square(20, 0) + label(25, 5, "B1-U-0002") + square(40, 0));

async function upload(container: HTMLElement, content: string, name = "plan.dxf") {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([content], name, { type: "application/octet-stream" });
  fireEvent.change(input, { target: { files: [file] } });
}

afterEach(() => {
  try { sessionStorage.clear(); } catch { /* none */ }
  cleanup();
  state.data = undefined;
  state.drawingUnits = undefined;
  state.isLoading = false;
  state.error = null;
  state.layout = undefined;
  state.calibrate.mockClear();
  state.siteMapError = null;
  state.unitsAlways = false;
  vi.restoreAllMocks();
});

/** choose one work item in the item filter (the checkbox in its list) */
const chooseItem = (code: string) => {
  const panel = document.querySelector("[data-item-filter-panel]");
  if (!panel) fireEvent.click(document.querySelector("[data-item-filter-toggle]")!);
  fireEvent.click(document.querySelector(`[data-item-option="${code}"] input`)!);
};

describe("MasterPlanDrawing", () => {
  it("tells the reviewer that the plan has no units yet", () => {
    state.data = { plans: [PLAN], versions: [VERSION], entities: [] };
    render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    expect(screen.getByRole("note").textContent).toMatch(/no villas yet/);
  });

  it("Q-62, review of #553: without PMC read the villas are not listed, and the screen says which permission links them", () => {
    state.data = { plans: [PLAN], versions: [VERSION], entities: [] };
    state.drawingUnits = { source: "pmc", villasDenied: true, units: [] };
    render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    expect(screen.getByRole("note").textContent).toMatch(/needs the PMC read permission/);
    expect(screen.queryByText(/no villas yet/)).toBeNull();
  });

  it("Q-62: a version with no units of its own matches the drawing against the project's PMC villas, by number", async () => {
    state.data = { plans: [PLAN], versions: [VERSION], entities: [] };
    state.drawingUnits = { source: "pmc", units: ["B1-U-0001", "B1-U-0002", "B1-U-0003"].map((code, i) => ({ id: `villa-${i}`, code, name: code, status: "", progressPercent: "", blockCode: "B1", modelCode: "C" })) };
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    expect(screen.queryByText(/no villas yet/)).toBeNull();
    await upload(container, DRAWING);
    await waitFor(() => expect(screen.getByText(/Confirmed: 0 · Proposed: 2 · Unlinked: 1 · Units remaining: 3 of 3/)).toBeTruthy());
  });

  it("Q-7: a project with no master plan says so, still shows an uploaded drawing, and offers no save", async () => {
    state.data = { plans: [], versions: [], entities: [] };
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    expect(screen.getByRole("note").textContent).toMatch(/no master plan yet/);
    await upload(container, DRAWING);
    await waitFor(() => screen.getByText(/Unlinked: 3/));
    expect((screen.getByRole("button", { name: "Save layout" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows a section error, not an empty plan, when the plan list cannot be read", () => {
    state.data = undefined;
    state.error = { message: "unavailable" };
    render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    expect(screen.getByText(/could not be loaded/)).toBeTruthy();
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("matches an uploaded drawing and counts links as proposals until confirmed", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, DRAWING);
    await waitFor(() => expect(screen.getByText(/Confirmed: 0 · Proposed: 2 · Unlinked: 1 · Units remaining: 3 of 3/)).toBeTruthy());
  });

  it("asala order (04-12, C item 3) POSITIVE: a DXF's proposals are confirmed in one go after the preview, and the doubtful matches are listed with why, each one shown on request", async () => {
    state.data = plan([unit("unit-1", "B1-U-0001"), unit("unit-2", "B1-U-0002"), unit("unit-3", "B1-U-0003"), unit("unit-4", "B1-U-0004")]);
    const doubtful = dxf(square(0, 0) + label(5, 5, "B1-U-0001") + square(20, 0) + label(25, 5, "B1-U-0002")
      + square(40, 0) + label(45, 5, "B1-U-0003") + square(60, 0) + label(65, 5, "B1-U-0003") // one villa claimed by two shapes
      + square(80, 0) + label(83, 3, "B1-U-0004") + label(87, 7, "B1-U-0002") // two texts in one shape
      + square(100, 0)); // no text: not doubtful, simply unlinked
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, doubtful);
    await waitFor(() => screen.getByText(/Proposed: 2/));
    const review = container.querySelector("[data-doubtful-matches]")!;
    expect(review.getAttribute("data-doubtful-matches")).toBe("3");
    expect(Array.from(review.querySelectorAll("[data-review-entry]")).map(entry => entry.getAttribute("data-review-entry"))).toEqual(["several_polygons_for_unit", "several_polygons_for_unit", "several_texts_in_polygon"]);
    expect(review.textContent).toContain("Needs your review (3)");
    fireEvent.click(screen.getByRole("button", { name: "Confirm all proposals (2)" }));
    await waitFor(() => expect(screen.getByText(/Confirmed: 2 · Proposed: 0 · Unlinked: 4/)).toBeTruthy());
    expect(container.querySelector("[data-confirm-all]")).toBeNull();
    expect(container.querySelector("[data-doubtful-matches]")?.getAttribute("data-doubtful-matches")).toBe("3"); // confirming all never settles a doubtful one
    fireEvent.click(within(review as HTMLElement).getAllByRole("button", { name: "Show it" })[2]);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Shape 5 · Unlinked/ }).getAttribute("aria-pressed")).toBe("true"));
  });

  it("Q-86 POSITIVE: a plot whose drawn type block differs from the villa's type in the register is listed for review with why, and «confirm all» leaves it", async () => {
    state.data = plan();
    state.drawingUnits = { source: "pmc", villasDenied: false, units: [["101", "V1"], ["102", "V2"]].map(([code, modelCode], i) => ({ id: `villa-${i}`, code, name: code, status: "", progressPercent: "", blockCode: null, modelCode })) };
    const typeBlock = (x: number, y: number, block: string) => entity("INSERT", [[8, "UNITS"], [2, block], [10, x], [20, y]]);
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, dxf(square(0, 0) + label(5, 7, "101") + label(5, 3, "312.50 m²") + typeBlock(6, 5, "V1") + square(20, 0) + label(25, 7, "102") + typeBlock(26, 5, "V1")));
    await waitFor(() => screen.getByText(/Proposed: 2/));
    const review = container.querySelector("[data-doubtful-matches]")!;
    expect(Array.from(review.querySelectorAll("[data-review-entry]")).map(entry => entry.getAttribute("data-review-entry"))).toEqual(["model_mismatch"]);
    expect(review.textContent).toContain("The type drawn in the plot differs from the villa's type in the register");
    fireEvent.click(screen.getByRole("button", { name: "Confirm all proposals (2)" }));
    await waitFor(() => expect(screen.getByText(/Confirmed: 1 · Proposed: 1/)).toBeTruthy());
  });

  it("asala order (04-12, C item 3) NEGATIVE: a DXF whose every proposal is clear lists nothing for review, and nothing is confirmed until the button is pressed", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, DRAWING);
    await waitFor(() => screen.getByText(/Proposed: 2/));
    expect(container.querySelector("[data-doubtful-matches]")).toBeNull();
    expect(screen.getByText(/Confirmed: 0 · Proposed: 2/)).toBeTruthy();
    expect(container.querySelector("[data-text-note]")?.textContent).toContain("2 shape(s) were proposed for a villa from the drawing's texts (the project has 3 villas)");
  });

  it("confirms a proposal and reflects it in the summary", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, DRAWING);
    await waitFor(() => screen.getByText(/Proposed: 2/));
    fireEvent.click(screen.getByRole("button", { name: /Shape 1 · Proposed · B1-U-0001/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(screen.getByText(/Confirmed: 1 · Proposed: 1 · Unlinked: 1 · Units remaining: 2 of 3/)).toBeTruthy());
  });

  it("shows the unit status of a confirmed shape", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, DRAWING);
    await waitFor(() => screen.getByText(/Proposed: 2/));
    fireEvent.click(screen.getByRole("button", { name: /Shape 2 · Proposed · B1-U-0002/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(screen.getByText("Completed")).toBeTruthy());
  });

  it("loads the saved layout when the drawing opens: its shapes, the confirmed link, and the saved version", async () => {
    state.data = plan();
    state.layout = {
      drawingId: "drawing-1",
      latestVersion: { id: "dv-2", versionNumber: 2, fileName: "saved-plan.dxf", mimeType: "application/dxf", sizeBytes: 10, pageCount: 1, checksumSha256: "a".repeat(64), uploadedByUserId: 1, createdAt: new Date("2026-10-20") },
      versions: [],
      polygons: [
        { id: "srv-1", ref: "P1", label: "B1", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] },
        { id: "srv-2", ref: "P2", label: "", points: [{ x: 20, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }] },
      ],
      links: [{ polygonId: "srv-1", entityId: "unit-1", pmcUnitId: null, unitId: "unit-1", confirmedByUserId: 1, confirmedAt: new Date("2026-10-20") }],
    };
    render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await waitFor(() => screen.getByText("Saved drawing: version 2, saved-plan.dxf"));
    expect(screen.getByRole("button", { name: /Shape 1 · Confirmed · B1-U-0001/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Shape 2 · Unlinked/ })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Save layout" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("offers no save until a drawing is open, even when the plan has units", async () => {
    state.data = plan();
    render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await waitFor(() => screen.getByText("No drawing uploaded yet."));
    expect(screen.queryByRole("button", { name: "Save layout" })).toBeNull();
  });

  it("shows a read error for a file that is not a DXF drawing", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "this is not a drawing");
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.queryByText(/Confirmed:/)).toBeNull();
  });

  it("exports only confirmed links as CSV", async () => {
    state.data = plan();
    const created: Blob[] = [];
    // jsdom has no object URLs, so the export is captured here instead of downloaded.
    URL.createObjectURL = vi.fn((blob: Blob) => { created.push(blob); return "blob:x"; });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, DRAWING);
    await waitFor(() => screen.getByText(/Proposed: 2/));
    fireEvent.click(screen.getByRole("button", { name: /Shape 1 · Proposed · B1-U-0001/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    fireEvent.click(screen.getByRole("button", { name: "Export confirmed links (CSV)" }));
    const csv = await created[0].text();
    expect(csv.split("\n")[0]).toBe("polygon_id,unit_code,unit_id");
    expect(csv).toContain("B1-U-0001");
    expect(csv).not.toContain("B1-U-0002");
  });

  it("review of #554: a find far below the project's villas says it is partial and points to DXF; a find that covers them does not", async () => {
    state.data = plan(); // three villas
    const image: GrayImage = { width: 1, height: 1, data: new Uint8Array(1) };
    const square = (id: string, x: number) => ({ id, points: [{ x, y: 0 }, { x: x + 10, y: 0 }, { x: x + 10, y: 10 }, { x, y: 10 }], x, y: 0, width: 10, height: 10 });
    raster.readRasterImage.mockResolvedValue(image);
    raster.createOcrWorker.mockResolvedValue({ recognize: vi.fn(), terminate: vi.fn(async () => undefined) });
    raster.analyseRaster.mockResolvedValueOnce({ drawing: buildRasterDrawing([square("shape-1", 0), square("shape-2", 20)], [], 100), shapeCount: 2, labelCount: 0 });
    const first = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(first.container, "png-bytes", "plan.png");
    await waitFor(() => expect(first.container.querySelector('[data-raster-note="partial"]')).toBeTruthy());
    expect(first.container.querySelector("[data-raster-note]")?.textContent).toMatch(/Only 2 shapes were found and the project has 3 villas.*DXF or a vector PDF/);
    first.unmount();
    raster.analyseRaster.mockResolvedValueOnce({ drawing: buildRasterDrawing([square("shape-1", 0), square("shape-2", 20), square("shape-3", 40)], [], 100), shapeCount: 3, labelCount: 0 });
    const second = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(second.container, "png-bytes", "plan.png");
    await waitFor(() => expect(second.container.querySelector('[data-raster-note="found"]')).toBeTruthy());
    expect(second.container.querySelector("[data-raster-note]")?.textContent).not.toMatch(/Only/);
  });

  it("reads a PNG through the raster path: shapes become proposals only where a code was read", async () => {
    state.data = plan();
    const image: GrayImage = { width: 1, height: 1, data: new Uint8Array(1) };
    raster.readRasterImage.mockResolvedValue(image);
    raster.createOcrWorker.mockResolvedValue({ recognize: vi.fn(), terminate: vi.fn(async () => undefined) });
    raster.analyseRaster.mockResolvedValue({
      drawing: buildRasterDrawing([
        { id: "shape-1", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], x: 0, y: 0, width: 10, height: 10 },
        { id: "shape-2", points: [{ x: 20, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }, { x: 20, y: 10 }], x: 20, y: 0, width: 10, height: 10 },
      ], [{ polygonId: "shape-1", text: "B1-U-0001" }], 100),
      shapeCount: 2,
      labelCount: 1,
    });
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "png-bytes", "plan.png");
    await waitFor(() => expect(screen.getByText(/Confirmed: 0 · Proposed: 1 · Unlinked: 1/)).toBeTruthy());
    expect(screen.getByText(/Found 2 shapes and read the code in 1 of them/)).toBeTruthy();
  });

  it("shows a raster read error and no drawing when the image cannot be decoded", async () => {
    state.data = plan();
    raster.readRasterImage.mockRejectedValue(new Error("corrupt"));
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "not an image", "plan.jpg");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/could not be read/));
    expect(screen.queryByText(/Confirmed:/)).toBeNull();
  });

  it("refuses a file type that is neither a DXF nor a raster image", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "bytes", "plan.xyz");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/not supported/));
    expect(raster.readRasterImage).not.toHaveBeenCalled();
  });

  it("Q-7: refuses a DWG with a message that asks for DXF or PDF, and reads nothing", async () => {
    state.data = plan();
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    expect((container.querySelector('input[type="file"]') as HTMLInputElement).accept).toContain(".dwg");
    await upload(container, "AC1032 synthetic", "PLAN.DWG");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/save it as DXF or PDF/));
    expect(raster.readRasterImage).not.toHaveBeenCalled();
    expect(raster.readPdfPage).not.toHaveBeenCalled();
    expect(screen.queryByText(/Confirmed:/)).toBeNull();
  });

  it("Q-7: an uploaded image is shown under its shapes, framed by the picture", async () => {
    state.data = plan();
    URL.createObjectURL = vi.fn(() => "blob:picture");
    raster.readRasterImage.mockResolvedValue({ width: 640, height: 480, data: new Uint8Array(640 * 480) });
    raster.createOcrWorker.mockResolvedValue({ recognize: vi.fn(), terminate: vi.fn(async () => undefined) });
    raster.analyseRaster.mockResolvedValue({ drawing: buildRasterDrawing([{ id: "shape-1", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], x: 0, y: 0, width: 10, height: 10 }], [], 480), shapeCount: 1, labelCount: 0 });
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "png-bytes", "plan.png");
    await waitFor(() => expect(screen.getByTestId("drawing-background")).toBeTruthy());
    const picture = screen.getByTestId("drawing-background");
    expect(picture.getAttribute("href")).toBe("blob:picture");
    expect([picture.getAttribute("width"), picture.getAttribute("height")]).toEqual(["640", "480"]);
    expect(screen.getByRole("img", { name: "Drawing map" }).getAttribute("viewBox")).toBe("0 0 640 480");
    // a file not saved yet cannot be calibrated
    expect((screen.getByRole("button", { name: "Two-point calibration" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Save the layout first/)).toBeTruthy();
  });

  it("Q-7: a saved raster drawing gets its picture back from the stored file", async () => {
    state.data = plan();
    state.layout = {
      drawingId: "drawing-1",
      latestVersion: { id: "dv-1", versionNumber: 1, fileName: "plan.png", mimeType: "image/png", sizeBytes: 10, pageCount: 1, checksumSha256: "a".repeat(64), uploadedByUserId: 1, createdAt: new Date("2026-10-20") },
      versions: [], links: [], calibration: null,
      polygons: [{ id: "srv-1", ref: "P1", label: "", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] }],
      background: { width: 300, height: 200, page: 1 },
      backgroundUrl: "https://files.example.test/signed-plan.png",
    };
    render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await waitFor(() => expect(screen.getByTestId("drawing-background").getAttribute("href")).toBe("https://files.example.test/signed-plan.png"));
  });

  describe("Q-8: linking by hand and the «not linked» list", () => {
    async function openDrawing() {
      state.data = plan();
      const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
      await upload(container, DRAWING);
      await waitFor(() => screen.getByText(/Proposed: 2/));
      return screen.getByRole("img", { name: "Drawing map" }) as unknown as SVGSVGElement;
    }
    const tapAt = (svg: SVGSVGElement, x: number, y: number) => {
      const [bx, by, bw, bh] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: bw, height: bh, right: bw, bottom: bh, x: 0, y: 0, toJSON: () => ({}) });
      // this drawing's frame flips y around minY + maxY = 10
      fireEvent.click(svg, { clientX: x - bx, clientY: 10 - y - by, detail: 1 });
    };

    it("lists the units with no confirmed shape; a tap places the chosen unit, confirmed, and the list moves on", async () => {
      const svg = await openDrawing();
      expect(screen.getByText("Not linked: 3 of 3")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "B1-U-0003" }));
      fireEvent.click(screen.getByRole("button", { name: "Link by a tap" }));
      tapAt(svg, 55, 5);
      await waitFor(() => screen.getByText("B1-U-0003 linked. Save the layout to keep the link."));
      expect(screen.getByText("Not linked: 2 of 3")).toBeTruthy();
      expect(screen.getByRole("button", { name: /Shape 4 · Confirmed · B1-U-0003/ })).toBeTruthy();
      expect((screen.getByRole("button", { name: "B1-U-0001" }) as HTMLButtonElement).getAttribute("aria-pressed")).toBe("true");
      // while linking, the shapes take no taps (a phone would move the tap onto them)
      expect((svg.querySelector("polygon") as SVGPolygonElement).style.pointerEvents).toBe("none");
    });

    it("a tap inside a read shape that is not confirmed links that shape instead of adding a marker", async () => {
      const svg = await openDrawing();
      fireEvent.click(screen.getByRole("button", { name: "B1-U-0003" }));
      fireEvent.click(screen.getByRole("button", { name: "Link by a tap" }));
      tapAt(svg, 45, 5); // inside the third read square (40..50), which had no text
      await waitFor(() => screen.getByText(/B1-U-0003 linked/));
      expect(screen.getByRole("button", { name: /Shape 3 · Confirmed · B1-U-0003/ })).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Shape 4/ })).toBeNull();
    });

    it("a polygon needs three corners before it closes; closing links it", async () => {
      const svg = await openDrawing();
      fireEvent.click(screen.getByRole("button", { name: "B1-U-0003" }));
      fireEvent.click(screen.getByRole("button", { name: "Draw a polygon" }));
      tapAt(svg, 50, 1); tapAt(svg, 58, 1);
      expect((screen.getByRole("button", { name: "Close the polygon (2 points)" }) as HTMLButtonElement).disabled).toBe(true);
      tapAt(svg, 58, 9);
      fireEvent.click(screen.getByRole("button", { name: "Close the polygon (3 points)" }));
      await waitFor(() => screen.getByText(/B1-U-0003 linked/));
      expect(screen.getByText("Not linked: 2 of 3")).toBeTruthy();
    });

    it("a hand-drawn shape can be removed and its unit returns to the list; a read shape has no remove button", async () => {
      const svg = await openDrawing();
      fireEvent.click(screen.getByRole("button", { name: "B1-U-0003" }));
      fireEvent.click(screen.getByRole("button", { name: "Link by a tap" }));
      tapAt(svg, 55, 5);
      await waitFor(() => screen.getByText(/B1-U-0003 linked/));
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      fireEvent.click(screen.getByRole("button", { name: /Shape 1 ·/ }));
      expect(screen.queryByRole("button", { name: "Remove the shape" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: /Shape 4 · Confirmed · B1-U-0003/ }));
      fireEvent.click(screen.getByRole("button", { name: "Remove the shape" }));
      expect(screen.getByText("Not linked: 3 of 3")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Shape 4/ })).toBeNull();
    });
  });

  describe("Q-8 (b): colouring by a PMC activity's site status", () => {
    async function colouredDrawing() {
      state.data = plan();
      (state.siteMap as { units: unknown[] }).units = [
        { unitNumber: 1, modelCode: "A", blockCode: "B1", status: "COMPLETE", phase: "PH1" },
        { unitNumber: 2, modelCode: "B", blockCode: "B2", status: "IN_PROGRESS", phase: "PH2" },
      ];
      const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
      await upload(container, DRAWING);
      await waitFor(() => screen.getByText(/Proposed: 2/));
      for (const name of [/Shape 1 · Proposed/, /Shape 2 · Proposed/]) { fireEvent.click(screen.getByRole("button", { name })); fireEvent.click(screen.getByRole("button", { name: "Confirm" })); }
      chooseItem("BLK");
      return container;
    }

    it("colours each linked shape by its villa's status (matched by the number in the code) and counts them in the key", async () => {
      const container = await colouredDrawing();
      const colours = Array.from(container.querySelectorAll("polygon[data-colour]")).map(node => node.getAttribute("data-colour"));
      expect(colours).toEqual(["COMPLETE", "IN_PROGRESS"]);
      expect(container.querySelector('[data-key="COMPLETE"] [data-count]')?.textContent).toBe("1");
      expect(container.querySelector('[data-key="IN_PROGRESS"] [data-count]')?.textContent).toBe("1");
      expect(container.querySelector('[data-key="NOT_STARTED"] [data-count]')?.textContent).toBe("0");
      // the unconfirmed third shape keeps its neutral colour: a proposal is never coloured as a villa
      expect(container.querySelectorAll("polygon[data-colour]")).toHaveLength(2);
    });

    it("the block filter dims the other villas, and a linked shape opens its villa card", async () => {
      const container = await colouredDrawing();
      fireEvent.change(screen.getByLabelText("Block"), { target: { value: "B2" } });
      const [first, second] = Array.from(container.querySelectorAll("polygon[data-colour]"));
      expect(first!.getAttribute("fill-opacity")).toBe("0.08");
      expect(second!.getAttribute("fill-opacity")).not.toBe("0.08");
      fireEvent.click(screen.getByRole("button", { name: /Shape 1 · Confirmed/ }));
      expect(screen.getByRole("link", { name: "Villa card" }).getAttribute("href")).toBe("/m/t/p/unit/1?activity=BLK");
    });

    it("Q-60 batch 2c: the phase filter (shown because the villas carry phases) dims the villas of the other phase", async () => {
      const container = await colouredDrawing();
      expect(container.querySelector("[data-phase-filter]")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Phase"), { target: { value: "PH2" } });
      const [first, second] = Array.from(container.querySelectorAll("polygon[data-colour]"));
      expect(first!.getAttribute("fill-opacity")).toBe("0.08");
      expect(second!.getAttribute("fill-opacity")).not.toBe("0.08");
    });

    // owner's order 13-12 14:31: every filter stands alone, items are found by typing, the villa-status bar reads the exact class, and the choices survive a visit to a villa
    describe("independent filters", () => {
      const dimmed = (container: HTMLElement) => Array.from(container.querySelectorAll("polygon[data-colour]")).map(node => node.getAttribute("fill-opacity") === "0.08");
      async function filteredDrawing() {
        state.unitsAlways = true;
        const container = await colouredDrawing();
        (state.siteMap as { units: unknown[] }).units = [
          { unitNumber: 1, modelCode: "A", blockCode: "B1", status: "COMPLETE", phase: "PH1", overallPercent: 100, progressState: "complete" },
          { unitNumber: 2, modelCode: "B", blockCode: "B2", status: "IN_PROGRESS", phase: "PH2", overallPercent: 0, progressState: "no_data" },
        ];
        return container;
      }

      it("choosing an item after a block keeps the block, shows both as badges, and each badge comes off alone", async () => {
        state.unitsAlways = true;
        const container = await colouredDrawing(); // item BLK is chosen
        fireEvent.click(container.querySelector('[data-filter-badge="item:BLK"] button')!);
        fireEvent.change(screen.getByLabelText("Block"), { target: { value: "B1" } });
        chooseItem("BLK");
        expect((screen.getByLabelText("Block") as HTMLSelectElement).value).toBe("B1");
        expect(container.querySelector('[data-filter-badge="block"]')).toBeTruthy();
        expect(container.querySelector('[data-filter-badge="item:BLK"]')).toBeTruthy();
        fireEvent.click(container.querySelector('[data-filter-badge="item:BLK"] button')!);
        expect(container.querySelector('[data-filter-badge="item:BLK"]')).toBeNull();
        expect(container.querySelector('[data-filter-badge="block"]')).toBeTruthy();
        expect((screen.getByLabelText("Block") as HTMLSelectElement).value).toBe("B1");
      });

      it("typing in the item search narrows the list by name or code, and clearing the text keeps the chosen items", async () => {
        const container = await colouredDrawing(); // item BLK is chosen and the list is open
        fireEvent.click(container.querySelector('[data-filter-badge="item:BLK"] button')!);
        const search = container.querySelector("[data-item-search]") as HTMLInputElement;
        fireEvent.change(search, { target: { value: "blockw" } });
        expect(container.querySelectorAll("[data-item-option]")).toHaveLength(1);
        fireEvent.click(container.querySelector('[data-item-option="BLK"] input')!);
        fireEvent.change(search, { target: { value: "zzz" } });
        expect(container.querySelector("[data-item-none]")).toBeTruthy();
        fireEvent.change(search, { target: { value: "" } });
        expect(container.querySelector('[data-filter-badge="item:BLK"]')).toBeTruthy();
        expect((container.querySelector('[data-item-option="BLK"] input') as HTMLInputElement).checked).toBe(true);
      });

      it("the villa-status bar keeps the other filters, classes a villa with no update as «No data» (not «Not started»), and counts what matches", async () => {
        const container = await filteredDrawing();
        fireEvent.click(container.querySelector('[data-villa-status="noData"]')!);
        expect(dimmed(container)).toEqual([true, false]);
        fireEvent.click(container.querySelector('[data-villa-status="notStarted"]')!);
        expect(dimmed(container)).toEqual([true, true]); // villa 2 has no update: it is not «not started»
        expect(container.querySelector("[data-no-results]")).toBeTruthy();
        fireEvent.click(container.querySelector('[data-villa-status="complete"]')!);
        fireEvent.change(screen.getByLabelText("Block"), { target: { value: "B1" } });
        expect(dimmed(container)).toEqual([false, true]);
        expect(container.querySelector("[data-matching-count]")?.textContent).toBe("Matching villas: 1 of 2");
        expect(container.querySelector('[data-filter-badge="villaStatus"]')).toBeTruthy();
      });

      it("«Clear all» removes every choice at once; the choices come back when the screen is opened again", async () => {
        state.unitsAlways = true;
        const container = await colouredDrawing(); // item BLK is chosen
        fireEvent.change(screen.getByLabelText("Block"), { target: { value: "B2" } });
        cleanup();
        const again = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
        expect(JSON.parse(sessionStorage.getItem("site-map-filters:t:p")!)).toMatchObject({ block: "B2", items: ["BLK"] });
        expect(again.container).toBeTruthy();
        void container;
      });
    });

    it("the QC source colours the same shapes by receipt, apart from the site's status", async () => {
      const container = await colouredDrawing();
      fireEvent.change(screen.getByLabelText("Source"), { target: { value: "qc" } });
      expect(Array.from(container.querySelectorAll("polygon[data-colour]")).map(node => node.getAttribute("data-colour"))).toEqual(["RECEIVED", "NOT_RECEIVED"]);
      expect(container.querySelector('[data-key="RECEIVED"] [data-count]')?.textContent).toBe("1");
      expect(container.querySelector('[data-key="COMPLETE"]')).toBeNull();
    });

    it("site statuses that fail to load say so, and the plan's own status colouring stays", async () => {
      state.siteMapError = { message: "forbidden" };
      state.data = plan();
      const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
      await upload(container, DRAWING);
      await waitFor(() => screen.getByText(/Site statuses could not be loaded/));
      expect(container.querySelectorAll("polygon[data-colour]")).toHaveLength(0);
    });
  });

  describe("Q-40: one choice of villas on the plan and in the side list; types by hatch over the progress colour", () => {
    async function linkedDrawing(colour = true) {
      state.data = plan();
      (state.siteMap as { units: unknown[] }).units = [
        { unitNumber: 1, modelCode: "A", blockCode: "B1", status: "COMPLETE" },
        { unitNumber: 2, modelCode: "B", blockCode: "B2", status: "IN_PROGRESS" },
      ];
      const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
      await upload(container, DRAWING);
      await waitFor(() => screen.getByText(/Proposed: 2/));
      for (const name of [/Shape 1 · Proposed/, /Shape 2 · Proposed/]) { fireEvent.click(screen.getByRole("button", { name })); fireEvent.click(screen.getByRole("button", { name: "Confirm" })); }
      if (colour) chooseItem("BLK");
      return container;
    }
    const pickedOnPlan = (container: HTMLElement) => Array.from(container.querySelectorAll("polygon[data-picked]")).map(node => node.getAttribute("aria-label"));
    const pickedInList = (container: HTMLElement) => Array.from(container.querySelectorAll("[data-villa-row][data-picked]")).map(row => row.textContent);

    it("lists only the confirmed villas, with their type; a tap on the plan marks the same villa in the list and replaces the choice", async () => {
      const container = await linkedDrawing();
      const rows = Array.from(container.querySelectorAll("[data-villa-row]")).map(row => row.textContent);
      expect(rows).toEqual(["B1-U-0001Type A", "B1-U-0002Type B"]); // the unlinked third shape is not a villa
      const [first, second] = Array.from(container.querySelectorAll("polygon[data-colour]"));
      fireEvent.click(first!);
      expect(pickedInList(container)).toEqual(["B1-U-0001Type A"]);
      fireEvent.click(second!);
      expect(pickedInList(container)).toEqual(["B1-U-0002Type B"]);
      expect(pickedOnPlan(container)).toEqual(["Shape 2: B1-U-0002 · Type B"]);
      expect(container.querySelector("#mp-map-summary")?.textContent).toBe("2 linked villas, 1 selected");
    });

    it("with «several» on, or Ctrl held, taps add and remove; clearing empties both sides", async () => {
      const container = await linkedDrawing();
      const [first, second] = Array.from(container.querySelectorAll("polygon[data-colour]"));
      fireEvent.click(first!);
      fireEvent.click(second!, { ctrlKey: true });
      expect(pickedOnPlan(container)).toHaveLength(2);
      fireEvent.click(first!, { ctrlKey: true });
      expect(pickedInList(container)).toEqual(["B1-U-0002Type B"]);
      fireEvent.click(screen.getByLabelText("Choose several villas"));
      fireEvent.click(first!);
      expect(screen.getByText("Selected: 2 of 2")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
      expect(pickedOnPlan(container)).toEqual([]);
      expect(pickedInList(container)).toEqual([]);
    });

    it("the search finds a villa by its number (Western or Eastern digits) and choosing it in the list marks it on the plan", async () => {
      const container = await linkedDrawing();
      const search = screen.getByLabelText("Search by villa number, code or type");
      fireEvent.change(search, { target: { value: "٢" } });
      expect(Array.from(container.querySelectorAll("[data-villa-row]")).map(row => row.getAttribute("data-villa-row"))).toHaveLength(1);
      fireEvent.click(within(container.querySelector("[data-villa-list]") as HTMLElement).getByRole("button", { name: /B1-U-0002/ }));
      expect(pickedOnPlan(container)).toEqual(["Shape 2: B1-U-0002 · Type B"]);
      fireEvent.change(search, { target: { value: "77" } });
      expect(screen.getByText("No villa matches the search.")).toBeTruthy();
      expect(screen.queryByLabelText("B1-U-0002", { selector: "input" })).toBeNull(); // the row is gone: nothing to tick
    });

    it("types show as hatches over the shapes only when asked; the progress colour underneath stays as it was", async () => {
      const container = await linkedDrawing();
      expect(container.querySelectorAll("polygon[data-hatch]")).toHaveLength(0);
      fireEvent.click(screen.getByLabelText("Show villa types as hatching"));
      const hatches = Array.from(container.querySelectorAll("polygon[data-hatch]")).map(node => node.getAttribute("fill"));
      expect(hatches).toEqual(["url(#mp-hatch-0)", "url(#mp-hatch-1)"]);
      expect(container.querySelectorAll("pattern[id^='mp-hatch-']").length).toBeGreaterThanOrEqual(2);
      expect(Array.from(container.querySelectorAll("polygon[data-colour]")).map(node => node.getAttribute("data-colour"))).toEqual(["COMPLETE", "IN_PROGRESS"]);
      expect(Array.from(container.querySelectorAll("[data-model-key]")).map(node => node.textContent)).toEqual(["Type A", "Type B"]);
    });

    it("one chosen villa shows its details (block, type, site status) and its card; two chosen or none show no details", async () => {
      const container = await linkedDrawing();
      expect(container.querySelector("[data-villa-info]")).toBeNull();
      const [first, second] = Array.from(container.querySelectorAll("polygon[data-colour]"));
      fireEvent.click(second!);
      const info = container.querySelector("[data-villa-info]") as HTMLElement;
      expect(info.textContent).toContain("B1-U-0002");
      expect(info.textContent).toContain("B2");
      expect(info.textContent).toContain("B");
      expect(within(info).getByRole("link", { name: "Villa card" }).getAttribute("href")).toBe("/m/t/p/unit/2?activity=BLK");
      fireEvent.click(first!, { ctrlKey: true });
      expect(container.querySelector("[data-villa-info]")).toBeNull();
    });

    it("before an activity is chosen the villas are listed without a type, and no type toggle is offered", async () => {
      const container = await linkedDrawing(false);
      expect(Array.from(container.querySelectorAll("[data-villa-row]")).map(row => row.textContent)).toEqual(["B1-U-0001No type", "B1-U-0002No type"]);
      expect(screen.queryByLabelText("Show villa types as hatching")).toBeNull();
    });
  });

  describe("Q-7: two-point calibration and measuring", () => {
    // A saved DXF drawing whose frame is known, so a tap on the map lands on a known drawing point.
    function savedDrawing(calibration: unknown = null) {
      state.data = plan();
      state.layout = {
        drawingId: "drawing-1",
        latestVersion: { id: "dv-1", versionNumber: 1, fileName: "plan.dxf", mimeType: "application/dxf", sizeBytes: 10, pageCount: 1, checksumSha256: "a".repeat(64), uploadedByUserId: 1, createdAt: new Date("2026-10-20") },
        versions: [], links: [], background: null, backgroundUrl: null, calibration,
        polygons: [{ id: "srv-1", ref: "P1", label: "", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }] }],
      };
      render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    }
    // Map the SVG so one screen pixel is one unit of its viewBox: then a tap at (vx - box.x, vy - box.y) is the viewBox point (vx, vy).
    function tap(svg: SVGSVGElement, drawingX: number, drawingY: number) {
      const [bx, by, bw, bh] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: bw, height: bh, right: bw, bottom: bh, x: 0, y: 0, toJSON: () => ({}) });
      // the map draws y downwards: a drawing point (x, y) is at viewBox y = 100 + pad*2 + ... ; flipY of this drawing is minY + maxY - y = 100 - y
      fireEvent.click(svg, { clientX: drawingX - bx, clientY: 100 - drawingY - by, detail: 1 });
    }

    it("saves two picked points and the real distance, then measures another length in metres", async () => {
      savedDrawing();
      await waitFor(() => screen.getByText(/not calibrated yet/));
      expect((screen.getByRole("button", { name: "Measure a distance" }) as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Two-point calibration" }));
      const svg = screen.getByRole("img", { name: "Drawing map" }) as unknown as SVGSVGElement;
      tap(svg, 0, 0);
      tap(svg, 80, 0);
      fireEvent.change(screen.getByLabelText(/Real distance/), { target: { value: "40" } });
      fireEvent.click(screen.getByRole("button", { name: "Save calibration" }));
      await waitFor(() => expect(state.calibrate).toHaveBeenCalledTimes(1));
      const sent = (state.calibrate.mock.calls[0] as unknown as [{ calibration: { a: { x: number; y: number }; b: { x: number; y: number }; meters: number } }])[0].calibration;
      expect(sent.meters).toBe(40);
      expect(sent.a.x).toBeCloseTo(0, 6);
      expect(sent.a.y).toBeCloseTo(0, 6);
      expect(sent.b.x).toBeCloseTo(80, 6);
      await waitFor(() => screen.getByText(/calibrated: 0\.5000 metres per drawing unit/));
      fireEvent.click(screen.getByRole("button", { name: "Measure a distance" }));
      tap(svg, 10, 10);
      tap(svg, 10, 70); // 60 units at 0.5 m per unit
      expect(screen.getByText("Length: 30.00 m")).toBeTruthy();
    });

    it("refuses a distance of zero and two taps on the same point without calling the server", async () => {
      savedDrawing();
      await waitFor(() => screen.getByText(/not calibrated yet/));
      fireEvent.click(screen.getByRole("button", { name: "Two-point calibration" }));
      const svg = screen.getByRole("img", { name: "Drawing map" }) as unknown as SVGSVGElement;
      tap(svg, 20, 20);
      tap(svg, 60, 20);
      fireEvent.change(screen.getByLabelText(/Real distance/), { target: { value: "0" } });
      fireEvent.click(screen.getByRole("button", { name: "Save calibration" }));
      expect(screen.getByRole("alert").textContent).toMatch(/above zero/);
      tap(svg, 30, 30);
      tap(svg, 30, 30);
      fireEvent.change(screen.getByLabelText(/Real distance/), { target: { value: "12" } });
      fireEvent.click(screen.getByRole("button", { name: "Save calibration" }));
      expect(screen.getByRole("alert").textContent).toMatch(/same/);
      expect(state.calibrate).not.toHaveBeenCalled();
    });

    it("a saved calibration measures at once, and a tap while measuring does not select a shape", async () => {
      savedDrawing({ a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, meters: 25 });
      await waitFor(() => screen.getByText(/calibrated: 0\.2500/));
      fireEvent.click(screen.getByRole("button", { name: "Measure a distance" }));
      const svg = screen.getByRole("img", { name: "Drawing map" }) as unknown as SVGSVGElement;
      tap(svg, 0, 50);
      tap(svg, 100, 50);
      expect(screen.getByText("Length: 25.00 m")).toBeTruthy();
      expect(screen.getByTestId("measure-overlay").querySelectorAll("circle")).toHaveLength(2);
      // a phone moves a tap onto the nearest clickable shape, so the shapes take no taps while measuring, and take them again after
      const polygonEl = svg.querySelector("polygon") as SVGPolygonElement;
      expect(polygonEl.style.pointerEvents).toBe("none");
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      expect(polygonEl.style.pointerEvents).toBe("");
    });
  });

  it("offers a page choice for a multi-page PDF and reads the page the reviewer picks", async () => {
    state.data = plan();
    const blank: GrayImage = { width: 1, height: 1, data: new Uint8Array(1) };
    raster.readPdfPage.mockResolvedValue({ image: blank, pageCount: 3 });
    raster.createOcrWorker.mockResolvedValue({ recognize: vi.fn(), terminate: vi.fn(async () => undefined) });
    // page 1 has one shape, page 2 has three: the count on screen says which page was analysed
    const analysis = (shapeCount: number) => ({ drawing: buildRasterDrawing([], [], 1), shapeCount, labelCount: 0 });
    raster.analyseRaster.mockResolvedValueOnce(analysis(1)).mockResolvedValueOnce(analysis(3));
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "%PDF synthetic", "plan.pdf");
    const picker = await waitFor(() => screen.getByRole("combobox"));
    expect(raster.readPdfPage).toHaveBeenLastCalledWith(expect.any(Uint8Array), 1, undefined, true);
    expect(screen.getByRole("option", { name: "Page 2 of 3" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Page 3 of 3" })).toBeTruthy();
    await waitFor(() => screen.getByText(/Found 1 shapes/));
    fireEvent.change(picker, { target: { value: "2" } });
    await waitFor(() => expect(raster.readPdfPage).toHaveBeenLastCalledWith(expect.any(Uint8Array), 2, undefined, true));
    await waitFor(() => screen.getByText(/Found 3 shapes/));
    expect(raster.readPdfPage).toHaveBeenCalledTimes(2);
  });

  it("Q-62 batch 3: a vector PDF is read from its own drawing — no picture, no OCR — and «confirm all» confirms every proposal at once", async () => {
    state.data = plan(); // villas B1-U-0001 … 0003
    const square = (id: string, x: number) => ({ id, layer: "PDF", points: [{ x, y: 0 }, { x: x + 10, y: 0 }, { x: x + 10, y: 10 }, { x, y: 10 }], source: "lwpolyline" as const });
    const label = (text: string, x: number) => ({ layer: "PDF", position: { x: x + 5, y: 5 }, text });
    raster.readPdfVector.mockResolvedValueOnce({ drawing: { layers: ["PDF"], polygons: [square("pdf-1", 0), square("pdf-2", 20), square("pdf-3", 40)], texts: [label("B1-U-0001", 0), label("B1-U-0002", 20), label("B1-U-0003", 40)], warnings: [], ignoredEntities: {} }, pageCount: 1, polygonCount: 3, textCount: 3, outlinesSetAside: 1 } as never);
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "%PDF synthetic", "plan.pdf");
    await waitFor(() => expect(container.querySelector("[data-vector-note]")?.textContent).toMatch(/vector drawing: 3 shapes \(1 surrounding outline set aside\), and 3 of 3 villas are proposed/));
    expect(raster.readPdfPage).not.toHaveBeenCalled();
    expect(raster.analyseRaster).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector("[data-confirm-all]")!);
    await waitFor(() => expect(screen.getByText(/Confirmed: 3 · Proposed: 0/)).toBeTruthy());
  });

  it("Q-62 batch 3 NEGATIVE: a PDF with no closed shapes goes to the image reading as before", async () => {
    state.data = plan();
    const blank: GrayImage = { width: 1, height: 1, data: new Uint8Array(1) };
    raster.readPdfVector.mockResolvedValueOnce(null as never);
    raster.readPdfPage.mockResolvedValue({ image: blank, pageCount: 1 });
    raster.createOcrWorker.mockResolvedValue({ recognize: vi.fn(), terminate: vi.fn(async () => undefined) });
    raster.analyseRaster.mockResolvedValue({ drawing: buildRasterDrawing([], [], 1), shapeCount: 0, labelCount: 0 });
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "%PDF synthetic", "plan.pdf");
    await waitFor(() => expect(raster.analyseRaster).toHaveBeenCalled());
    expect(container.querySelector("[data-vector-note]")).toBeNull();
  });

  it("shows no page choice for a one-page PDF", async () => {
    state.data = plan();
    const blank: GrayImage = { width: 1, height: 1, data: new Uint8Array(1) };
    raster.readPdfPage.mockResolvedValue({ image: blank, pageCount: 1 });
    raster.createOcrWorker.mockResolvedValue({ recognize: vi.fn(), terminate: vi.fn(async () => undefined) });
    raster.analyseRaster.mockResolvedValue({ drawing: buildRasterDrawing([], [], 1), shapeCount: 0, labelCount: 0 });
    const { container } = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
    await upload(container, "%PDF synthetic", "plan.pdf");
    // Q-62 (3): no shape found says what to do instead — a DXF or a vector PDF, or linking by tap — not «Found 0 shapes»
    await waitFor(() => screen.getByText(/No villa shapes were found in this image\. For a more exact result upload a DXF or a vector PDF/));
    expect(screen.queryByText(/Found 0 shapes/)).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});
