/** @vitest-environment jsdom */
// Synthetic layout only. 15:45 (3): a drawing is saved in ONE request — the new file, the shapes and the confirmed links — that the server writes in one
// transaction (before: upload, unlinks, shapes and links were separate requests, and a failure between them left the new file over the old shapes).
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmedLinks } from "./masterPlanDrawingLayout";
import { useMasterPlanDrawingLayout } from "./useMasterPlanDrawingLayout";

const calls: Array<{ name: string; input: unknown }> = [];
let failSave: Error | null = null;
const uploadFile = vi.fn(async () => "tenants/t/uploads/masterPlanDrawing/u1/plan.dxf");
vi.mock("@/lib/useDirectUpload", () => ({ useDirectUpload: () => ({ upload: uploadFile, busy: false }) }));
vi.mock("@/lib/trpc", () => {
  const mutation = (name: string) => ({ useMutation: () => ({ mutateAsync: vi.fn(async (input: unknown) => { calls.push({ name, input }); if (name === "saveDrawing" && failSave) throw failSave; return {}; }), isPending: false }) });
  return { trpc: {
    useUtils: () => ({ masterPlans: { drawingLayout: { fetch: vi.fn(), invalidate: vi.fn(async () => undefined) } } }),
    masterPlans: {
      drawingLayout: { useQuery: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }) },
      saveDrawing: mutation("saveDrawing"),
      uploadDrawingVersion: mutation("upload"),
      saveDrawingLayout: mutation("saveLayout"),
      linkDrawingUnit: mutation("link"),
      unlinkDrawingUnit: mutation("unlink"),
      saveDrawingCalibration: mutation("calibrate"),
    },
  } };
});

const scope = { tenantId: "00000000-0000-4000-8000-000000000001", projectId: "00000000-0000-4000-8000-000000000002", masterPlanVersionId: "00000000-0000-4000-8000-000000000003" };
const square = (x: number) => [{ x, y: 0 }, { x: x + 1, y: 0 }, { x: x + 1, y: 1 }];
const drawing = { layers: ["UNITS"], polygons: [{ id: "P1", layer: "UNITS", points: square(0), source: "lwpolyline" as const }, { id: "P2", layer: "UNITS", points: square(2), source: "lwpolyline" as const }], texts: [], warnings: [], ignoredEntities: {} };
const items = [
  { polygonId: "P1", layer: "UNITS", unitId: "unit-1", unitCode: "V-01", state: "confirmed" as const, reason: null, candidateUnitIds: [] },
  { polygonId: "P2", layer: "UNITS", unitId: "unit-2", unitCode: "V-02", state: "proposed" as const, reason: null, candidateUnitIds: [] },
];
const hook = () => renderHook(() => useMasterPlanDrawingLayout({ ...scope, units: [{ id: "unit-1", code: "V-01" }, { id: "unit-2", code: "V-02" }], unitSource: "pmc" })).result;

describe("saving a drawing is one request (15:45 (3))", () => {
  beforeEach(() => { calls.length = 0; failSave = null; uploadFile.mockClear(); });

  it("POSITIVE: a new file, its shapes and only the confirmed links go in ONE saveDrawing call — no separate upload, unlink, layout or link request", async () => {
    const file = new File(["0\nSECTION\n"], "plan-v2.dxf", { type: "application/dxf" });
    expect(await hook().current.save({ file, drawing, items, background: null })).toEqual({ ok: true });
    expect(calls.map(call => call.name)).toEqual(["saveDrawing"]);
    expect(calls[0].input).toEqual({ ...scope, uploadKey: "tenants/t/uploads/masterPlanDrawing/u1/plan.dxf", fileName: "plan-v2.dxf", background: null,
      polygons: [{ ref: "P1", label: "UNITS", points: square(0) }, { ref: "P2", label: "UNITS", points: square(2) }], links: [{ ref: "P1", unitId: "unit-1" }] });
  });

  it("NEGATIVE: a save the server refuses says why, and nothing else was sent before it (nothing half-written by the screen)", async () => {
    failSave = Object.assign(new Error("PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND"), { data: { code: "NOT_FOUND" } });
    const outcome = await hook().current.save({ file: null, drawing, items });
    expect(outcome.ok).toBe(false);
    expect(calls.map(call => call.name)).toEqual(["saveDrawing"]);
    expect(uploadFile).not.toHaveBeenCalled(); // no new file: nothing uploaded, and the stored file is kept (no uploadKey)
    expect(calls[0].input).not.toHaveProperty("uploadKey");
  });

  it("confirmedLinks keeps a confirmed link once per shape, and only for a shape that is on the drawing", () => {
    expect(confirmedLinks([...items, { ...items[0], unitId: "unit-9" }, { ...items[0], polygonId: "GONE" }], new Set(["P1", "P2"]))).toEqual([{ ref: "P1", unitId: "unit-1" }]);
  });
});
