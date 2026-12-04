import { projectErrorCode } from "./errorCode";
// The server side of the saved Master Plan drawing (G-189): load the layout of the drawing of the newest version, and save it when the person confirms.
// Saving sends, in one request that the server writes in one transaction, the drawing file (when a new one was picked), the shapes and the confirmed links;
// the server writes only what differs. Only confirmed links are sent; the automatic proposals never leave the browser.
import { useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useDirectUpload } from "@/lib/useDirectUpload";
import type { ProjectUnit } from "./dxf/dxfMatch";
import type { DxfDrawing } from "./dxf/dxfReader";
import type { ReviewItem } from "./dxf/dxfReview";
import { confirmedLinks, layoutToReview, polygonsToSave } from "./masterPlanDrawingLayout";
import type { DrawingBackground, DrawingCalibration } from "@shared/masterPlanCalibration";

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
  const saveDrawing = trpc.masterPlans.saveDrawing.useMutation();
  const calibrate = trpc.masterPlans.saveDrawingCalibration.useMutation();

  const saveInProgress = useRef(false);
  const [saving, setSaving] = useState(false);
  const layout = layoutQuery.data;
  // The saved layout as the review editor shows it; null when nothing is saved yet, so the screen keeps what the person loaded.
  const savedReview = useMemo(() => (layout && layout.polygons.length > 0 ? layoutToReview(layout, input.units) : null), [layout, input.units]);

  async function save(args: { file: File | null; drawing: DxfDrawing; items: ReviewItem[]; background?: DrawingBackground | null }): Promise<SaveOutcome> {
    if (saveInProgress.current) return { ok: false, code: "PROJECT_OS_MASTER_PLAN_SAVE_IN_PROGRESS" };
    saveInProgress.current = true;
    setSaving(true);
    try {
      // 15:45 (3): ONE request, ONE transaction on the server — the new file (if any), the shapes and the confirmed links. A save that fails leaves the
      // drawing as it was (before: the file, the unlinks, the shapes and the links were separate requests, and a failure in between left the new file over
      // the old shapes with links already taken away)
      const uploadKey = args.file ? await upload.upload(args.file, args.file.type || "application/octet-stream") : undefined;
      await saveDrawing.mutateAsync({
        ...scope,
        ...(args.file && uploadKey ? { uploadKey, fileName: args.file.name } : {}),
        polygons: polygonsToSave(args.drawing, new Map()).map(({ ref, label, points }) => ({ ref, label, points })),
        ...(args.background !== undefined ? { background: args.background } : {}),
        links: confirmedLinks(args.items, new Set(args.drawing.polygons.map(polygon => polygon.id))),
      });
      await utils.masterPlans.drawingLayout.invalidate(scope);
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
    busy: saving || upload.busy || saveDrawing.isPending || calibrate.isPending,
  };
}
