/** @vitest-environment jsdom */
// Q-83 (3): the drawing as a finished picture — block frames and names, numbers written along turned villas, and the whole-plan export (PNG and PDF).
// Synthetic fixtures only (a made-up oblique plan: 4 blocks of 10 villas, 10 × 14, each block turned 30°).
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterPlanDrawing } from "./MasterPlanDrawing";

vi.setConfig({ testTimeout: 30_000 }); // these draw 200 to 1,230 shapes: 4–5 s alone, over the default 5 s when the whole suite runs at once (main's CI failed on it)
const state = vi.hoisted(() => ({ data: undefined as unknown, vector: vi.fn(), exportFile: vi.fn(), site: [] as Array<{ unitNumber: number; overallPercent: number | null; blockCode: string | null }> }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: 7, name: "Planner" } }) }));
vi.mock("@/lib/raster/pdfVector", () => ({ readPdfVector: (...args: unknown[]) => state.vector(...args) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
vi.mock("@/lib/drawingExport", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/drawingExport")>()), exportDrawingFile: (...args: unknown[]) => state.exportFile(...args) }));
vi.mock("@/lib/trpc", () => {
  const mutation = () => ({ useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) });
  return { trpc: {
    useUtils: () => ({ masterPlans: { drawingLayout: { fetch: vi.fn(), invalidate: vi.fn() } } }),
    directUploads: { create: mutation() },
    pmc: { qcMap: { useQuery: () => ({ data: undefined, error: null }) }, siteMap: { useQuery: () => ({ data: { activities: [{ code: "ACT-1", name: "Blockwork" }], units: state.site.map(row => ({ modelCode: "A", ...row, zoneCode: null, status: null, currentActivity: null })) }, error: null }) } },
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
/** 4 blocks of 10 villas (two rows of 5, 10 × 14, sharing walls), each block turned 30°, 120 apart (1,500 when `wide`: at the fitted size no number can be read); each villa's number at its centre. */
function drawing(options: { wide?: boolean; lastCode?: string } = {}) {
  const polygons = [] as Array<{ id: string; layer: string; points: Array<{ x: number; y: number }>; source: "lwpolyline" }>;
  const texts = [] as Array<{ layer: string; position: { x: number; y: number }; text: string }>;
  const t = (30 * Math.PI) / 180; const cos = Math.cos(t); const sin = Math.sin(t);
  for (let n = 1; n <= 40; n += 1) {
    const b = Math.floor((n - 1) / 10); const i = (n - 1) % 10; const col = i % 5; const row = Math.floor(i / 5);
    const gap = options.wide ? 1500 : 120; const ox = (b % 2) * gap; const oy = Math.floor(b / 2) * gap;
    const local = [[col * 10, row * 14], [(col + 1) * 10, row * 14], [(col + 1) * 10, (row + 1) * 14], [col * 10, (row + 1) * 14]];
    const points = local.map(([x, y]) => ({ x: ox + x! * cos - y! * sin, y: oy + x! * sin + y! * cos }));
    polygons.push({ id: `s${n}`, layer: "PDF", points, source: "lwpolyline" });
    texts.push({ layer: "PDF", position: { x: points.reduce((s, p) => s + p.x, 0) / 4, y: points.reduce((s, p) => s + p.y, 0) / 4 }, text: n === 40 && options.lastCode ? options.lastCode : code(n) });
  }

  return { drawing: { layers: ["PDF"], polygons, texts, warnings: [], ignoredEntities: {} }, pageCount: 1, polygonCount: polygons.length, textCount: texts.length, outlinesSetAside: 0 };
}
async function open(options: { wide?: boolean; lastCode?: string } = {}) {
  state.data = { plans: [{ id: "plan-1", code: "MP-1", title: "Plan", status: "active", createdAt: new Date("2026-10-01") }], versions: [{ id: "v1", masterPlanId: "plan-1", versionNumber: 1 }], entities: Array.from({ length: 40 }, (_, i) => (i === 39 && options.lastCode ? { ...unit(40), id: "unit-40", code: options.lastCode, name: options.lastCode } : unit(i + 1))) };
  state.vector.mockResolvedValue(drawing(options));
  const view = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["%PDF synthetic"], "plan.pdf")] } });
  await waitFor(() => expect(view.container.querySelector("[data-vector-note]")).toBeTruthy());
  fireEvent.click(view.container.querySelector("[data-confirm-all]")!);
  await waitFor(() => expect(screen.getByText(/Confirmed: 40 /)).toBeTruthy());
  return view;
}
afterEach(() => { cleanup(); state.data = undefined; state.vector.mockReset(); state.exportFile.mockReset(); state.site = []; });
// villas 1–10 in block B-1 … 31–40 in B-4; villa 40 belongs to no block (its block is not known)
const site = () => Array.from({ length: 40 }, (_, i) => ({ unitNumber: i + 1, overallPercent: i % 4 === 0 ? null : 50, blockCode: i === 39 ? null : `B-${Math.floor(i / 10) + 1}` }));

describe("Q-83 (3): the drawing as a finished picture", () => {
  it("each block is framed and named; a villa with no block is in no frame", async () => {
    state.site = site();
    const { container } = await open();
    const frames = Array.from(container.querySelectorAll("polygon[data-block-frame]"));
    expect(frames.map(frame => frame.getAttribute("data-block-frame"))).toEqual(["B-1", "B-2", "B-3", "B-4"]);
    const names = Array.from(container.querySelectorAll("text[data-block-name]"));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(["B-1", "B-2", "B-3", "B-4"]).toContain(name.textContent);
    // the frame of B-4 holds villas 31–39 and not 40 (no block): its hull has the corners of 9 villas only
    const b4 = frames[3]!.getAttribute("points")!.split(" ").map(pair => pair.split(",").map(Number));
    const v40 = (container.querySelector("polygon[aria-label*=': 40']") as SVGPolygonElement).getAttribute("points")!.split(" ").map(pair => pair.split(",").map(Number));
    const xs = b4.map(p => p[0]!); const ys = b4.map(p => p[1]!);
    const inBox = (p: number[]) => p[0]! >= Math.min(...xs) && p[0]! <= Math.max(...xs) && p[1]! >= Math.min(...ys) && p[1]! <= Math.max(...ys);
    expect(v40.every(inBox)).toBe(false); // villa 40 sits beyond the frame's far corner
  });

  it("a turned villa's number is written along the villa (rotated with it), not upright across its walls", async () => {
    state.site = site();
    const { container } = await open();
    const label = container.querySelector("[data-villa-number='2'], [data-villa-detail='2']") as SVGTextElement;
    expect(label).toBeTruthy();
    // the drawing's y is flipped on screen, so a block turned 30° up reads at −30° (or along its length, 60°)
    expect(label.getAttribute("transform")).toMatch(/^rotate\((-30|60)(\.\d+)? /);
  });

  it("PNG and PDF export the whole plan with its key: the spec carries every villa, the progress classes with their counts, and the language's direction", async () => {
    state.site = site();
    state.exportFile.mockResolvedValue({ width: 4000, height: 3000, labelled: 40, names: 4 });
    const { container } = await open();
    expect(container.querySelector("[data-export='png']")).toBeTruthy();
    fireEvent.click(container.querySelector("[data-export='pdf']")!);
    await waitFor(() => expect(container.querySelector("[data-export-state='done']")).toBeTruthy());
    const [format, spec, fileName] = state.exportFile.mock.calls[0]!;
    expect(format).toBe("pdf");
    expect(fileName).toMatch(/^master-plan-progress-\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(spec.villas).toHaveLength(40);
    expect(spec.villas.filter((villa: { code: string | null }) => villa.code)).toHaveLength(40);
    expect(spec.villas.find((villa: { code: string }) => villa.code === "1").percent).toBeNull(); // no data, not 0
    expect(spec.villas.find((villa: { code: string }) => villa.code === "2").percent).toBe(50);
    expect(spec.key.map((entry: { label: string; count: number }) => [entry.label, entry.count])).toEqual([["Not started", 0], ["In progress", 30], ["Complete", 0], ["No data", 10]]);
    expect(spec.dir).toBe("ltr");
    expect(spec.title).toBe("Master plan");
    expect(container.querySelector("[data-export-state='done']")!.textContent).toContain("40 of 40 villas with their number, 4 of 4 blocks named");
  });

  it("NEGATIVE: an export that fails says so, and the buttons come back", async () => {
    state.site = site();
    state.exportFile.mockRejectedValue(new Error("canvas"));
    const { container } = await open();
    fireEvent.click(container.querySelector("[data-export='png']")!);
    await waitFor(() => expect(container.querySelector("[data-export-state='done']")!.textContent).toBe("The export failed on this device. Try again, or from another device."));
    expect((container.querySelector("[data-export='png']") as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("Q-83 (3): «zoom to where numbers show»", () => {
  it("lands where the longest number fits, not the first villa's: villa 1 comes first, villa 1040 must show its number after the jump", async () => {
    state.site = site().map(row => (row.unitNumber === 40 ? { ...row, unitNumber: 1040 } : row));
    const { container } = await open({ wide: true, lastCode: "1040" });
    expect(container.querySelector("[data-numbers-note]")).toBeTruthy();
    fireEvent.click(container.querySelector("[data-numbers-note] button")!);
    await waitFor(() => expect(container.querySelector("[data-villa-number='1040'], [data-villa-detail='1040']")).toBeTruthy());
    expect(container.querySelector("[data-villa-number='1'], [data-villa-detail='1']")).toBeTruthy();
  });
});

describe("Q-83 (3): the export's colours", () => {
  it("each distinct colour is asked of the page once, not once per villa (1,230 style passes froze the page for over 30 s)", async () => {
    const { colourResolver } = await vi.importActual<typeof import("@/lib/drawingExport")>("@/lib/drawingExport");
    const spy = vi.spyOn(window, "getComputedStyle");
    const colours = colourResolver();
    for (let i = 0; i < 1230; i += 1) colours.resolve(`var(--map-progress-${i % 9})`);
    expect(colours.resolve("#abcdef")).toBe("#abcdef"); // a plain colour is not asked at all
    expect(spy).toHaveBeenCalledTimes(9);
    colours.dispose();
    expect(document.body.querySelectorAll("span[style*='display: none']").length).toBe(0);
    spy.mockRestore();
  });
});
