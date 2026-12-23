// D126 (owner's order 2026-12-21): the in-product preview of DASHIO Autopilot. A signed-in person gives one file of their own (Word, Excel or CSV, at
// most 3 MB inside the request) and sees what Autopilot would write to their Google Sheet — the tabs, the alerts and the follow-up draft. It runs the
// built Code.gs itself (autopilot/google-workspace/src/preview.mjs) in an in-memory Apps Script runtime: no mailbox is linked, nothing is written to
// Google, to the database or to storage, and the file is gone when the call returns. There is no export or download here at all.
// One product, two entry points (owner, 2026-12-21): Autopilot is Zero Data Entry's automatic entry point (files that arrive by email), so the preview
// reads the SAME trial through the same seam (server/zeroDataEntry.ts, readProductAccess / startProductTrial, product "zero-data-entry"): one trial
// per person, 30 minutes from the first successful result on either screen; after that PROJECT_OS_ZDE_TRIAL_ENDED and nothing of the file is read.
import { TRPCError } from "@trpc/server";
import { previewAutopilotFile, PREVIEW_MAX_BYTES, type AutopilotPreview } from "../autopilot/google-workspace/src/preview.mjs";
import { readProductAccess, recordPaidUse, startProductTrial, ZERO_DATA_ENTRY_PRODUCT, type ProductAccess } from "./zeroDataEntry";

/** language: the language the person reads the screen in; the sheet, the alerts and the draft come out in it (Arabic unless "en"). */
export type AutopilotPreviewInput = { userId: number; fileName: string; fileBase64: string; language?: "ar" | "en" };
export type AutopilotPreviewAnswer = { preview: AutopilotPreview; trial: { state: "none" | "active" | "paid"; endsAt: string | null } };

const CONTENT_TYPES: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
};

const ended = () => new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_ZDE_TRIAL_ENDED" });
const trialOut = (access: ProductAccess): AutopilotPreviewAnswer["trial"] => ({ state: access.state === "paid" ? "paid" : access.state === "trial_running" ? "active" : "none", endsAt: access.state === "trial_running" && access.trialEndsAt ? access.trialEndsAt.toISOString() : null });

export async function previewAutopilotForUser(input: AutopilotPreviewInput & { now?: Date }): Promise<AutopilotPreviewAnswer> {
  if (!input.fileBase64) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_FILE_MISSING" });
  const now = input.now ?? new Date(Date.now());
  const before = await readProductAccess(input.userId, ZERO_DATA_ENTRY_PRODUCT, now);
  if (before.state === "trial_ended") throw ended();
  const bytes = new Uint8Array(Buffer.from(input.fileBase64, "base64"));
  if (bytes.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_FILE_MISSING" });
  if (bytes.length > PREVIEW_MAX_BYTES) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_FILE_TOO_LARGE" });
  const ext = (/\.([a-z0-9]+)$/i.exec(input.fileName)?.[1] ?? "").toLowerCase();
  let preview: AutopilotPreview;
  try { preview = previewAutopilotFile({ fileName: input.fileName, bytes, contentType: CONTENT_TYPES[ext], lang: input.language === "en" ? "en" : "ar" }); }
  catch { throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_PREVIEW_FAILED" }); }
  // the 30 minutes start at the first result that read the person's own file; a file that could not be read starts nothing
  const after = preview.ok && before.state === "none" ? await startProductTrial(input.userId, ZERO_DATA_ENTRY_PRODUCT, now) : before;
  if (preview.ok && before.state === "paid") await recordPaidUse(input.userId, ZERO_DATA_ENTRY_PRODUCT, now);
  if (after.state === "trial_ended") throw ended();
  return { preview, trial: trialOut(after) };
}
