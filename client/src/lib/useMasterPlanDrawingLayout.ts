import { projectErrorCode } from "./errorCode";
// The server side of the saved Master Plan drawing (G-189): load the layout of the drawing of the newest version, and save it when the person confirms.
// Saving stores the drawing file as a new version when a new file was picked, replaces the polygons, then brings the confirmed links to what is on
// screen (unlinks first, so a unit can move to another shape). Only confirmed links are sent; the automatic proposals never leave the browser.
import { useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useDirectUpload } from "@/lib/useDirectUpload";
import type { ProjectUnit } from "./dxf/dxfMatch";
import type { DxfDrawing } from "./dxf/dxfReader";
import type { ReviewItem } from "./dxf/dxfReview";
import { layoutToReview, linkChanges, polygonsToSave } from "./masterPlanDrawingLayout";
import type { DrawingBackground, DrawingCalibration } from "@shared/masterPlanCalibration";

const LINK_BATCH_SIZE = 6;

const NO_VERSION = "00000000-0000-4000-8000-000000000000";

export type SaveOutcome = { ok: true } | { ok: false; code: string };

// unitSource (Q-62): where the drawing's units come from — the plan version's own units, or the project's PMC villas — so a link names the right one
export function useMasterPlanDrawingLayout(input: { tenantId: string; projectId: string; masterPlanVersionId: string | null; units: ProjectUnit[]; unitSource: "plan" | "pmc" }) {
  const { tenantId, projectId } = input;
  const masterPlanVersionId = input.masterPlanVersionId ?? NO_VERSION;
  const scope = { tenantId, projectId, masterPlanVersionId };
  const utils = trpc.useUtils();
  const layoutQuery = trpc.masterPlans.drawingLayout.useQuery(scope, { enabled: input.masterPlanVersionId !== null });
  const upload = useDirectUpload({ tenantId, projectId, purpose: "masterPlanDrawing" });
  const uploadVersion = trpc.masterPlans.uploadDrawingVersion.useMutation();
  const saveLayout = trpc.masterPlans.saveDrawingLayout.useMutation();
  const linkUnit = trpc.masterPlans.linkDrawingUnit.useMutation();
  const unlinkUnit = trpc.masterPlans.unlinkDrawingUnit.useMutation();
  const calibrate = trpc.masterPlans.saveDrawingCalibration.useMutation();

  const saveInProgress = useRef(false);
  const [saving, setSaving] = useState(false);
  const uploadedFile = useRef<{ file: File; versionId: string } | null>(null);
  const layout = layoutQuery.data;
  // The saved layout as the review editor shows it; null when nothing is saved yet, so the screen keeps what the person loaded.
  const savedReview = useMemo(() => (layout && layout.polygons.length > 0 ? layoutToReview(layout, input.units) : null), [layout, input.units]);

  async function save(args: { file: File | null; drawing: DxfDrawing; items: ReviewItem[]; background?: DrawingBackground | null }): Promise<SaveOutcome> {
    if (saveInProgress.current) return { ok: false, code: "PROJECT_OS_MASTER_PLAN_SAVE_IN_PROGRESS" };
    saveInProgress.current = true;
    setSaving(true);
    try {
      if (args.file && (uploadedFile.current?.file !== args.file || uploadedFile.current.versionId !== masterPlanVersionId)) {
        const uploadKey = await upload.upload(args.file, args.file.type || "application/octet-stream");
        await uploadVersion.mutateAsync({ ...scope, uploadKey, fileName: args.file.name });
        uploadedFile.current = { file: args.file, versionId: masterPlanVersionId };
      }
      const current = await utils.masterPlans.drawingLayout.fetch(scope);
      const idByRef = new Map(current.polygons.map(polygon => [polygon.ref, polygon.id]));
      const refByPolygonId = new Map(current.polygons.map(polygon => [polygon.id, polygon.ref]));
      // a shape that leaves the drawing (a new file, a removed hand-drawn shape) may still carry a saved link, and the server will not delete a linked
      // shape: its link is taken away first, then the shapes are replaced (found when a second upload after linking failed to save)
      const keptRefs = new Set(args.drawing.polygons.map(polygon => polygon.id));
      const leaving = current.links.filter(link => !keptRefs.has(refByPolygonId.get(link.polygonId) ?? ""));
      for (const link of leaving) await unlinkUnit.mutateAsync({ ...scope, polygonId: link.polygonId });
      const leavingIds = new Set(leaving.map(link => link.polygonId));
      const remainingLinks = current.links.filter(link => !leavingIds.has(link.polygonId));
      const saved = await saveLayout.mutateAsync({ ...scope, polygons: polygonsToSave(args.drawing, idByRef), ...(args.background !== undefined ? { background: args.background } : {}) });
      const savedIdByRef = new Map(saved.polygons.map(polygon => [polygon.ref, polygon.id]));
      const changes = linkChanges(args.items, refByPolygonId, remainingLinks, savedIdByRef);
      for (const polygonId of changes.unlink) await unlinkUnit.mutateAsync({ ...scope, polygonId });
      for (let offset = 0; offset < changes.link.length; offset += LINK_BATCH_SIZE) {
        const results = await Promise.allSettled(changes.link.slice(offset, offset + LINK_BATCH_SIZE).map(link =>
          linkUnit.mutateAsync({ ...scope, polygonId: link.polygonId, ...(input.unitSource === "pmc" ? { pmcUnitId: link.unitId } : { entityId: link.unitId }) }),
        ));
        const failed = results.find(result => result.status === "rejected");
        if (failed?.status === "rejected") throw failed.reason;
      }
      await utils.masterPlans.drawingLayout.invalidate(scope);
      uploadedFile.current = null;
      return { ok: true };
    } catch (error) {
      await utils.masterPlans.drawingLayout.invalidate(scope).catch(() => undefined);
      return { ok: false, code: projectErrorCode(error) ?? (error instanceof Error ? error.message : "UNKNOWN") };
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  async function saveCalibration(calibration: DrawingCalibration): Promise<SaveOutcome> {
    try {
      await calibrate.mutateAsync({ ...scope, calibration });
      await utils.masterPlans.drawingLayout.invalidate(scope);
      return { ok: true };
    } catch (error) {
      return { ok: false, code: projectErrorCode(error) ?? (error instanceof Error ? error.message : "UNKNOWN") };
    }
  }

  return {
    layout,
    saveCalibration,
    savedReview,
    loading: layoutQuery.isLoading,
    error: layoutQuery.error,
    refetch: () => layoutQuery.refetch(),
    save,
    busy: saving || upload.busy || uploadVersion.isPending || saveLayout.isPending || linkUnit.isPending || unlinkUnit.isPending || calibrate.isPending,
  };
}
