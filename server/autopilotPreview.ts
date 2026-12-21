// D126 (owner's order 2026-12-21): the in-product preview of DASHIO Autopilot. A signed-in person gives one file of their own (Word, Excel or CSV, at
// most 3 MB inside the request) and sees what Autopilot would write to their Google Sheet — the tabs, the alerts and the follow-up draft. It runs the
// built Code.gs itself (autopilot/google-workspace/src/preview.mjs) in an in-memory Apps Script runtime: no mailbox is linked, nothing is written to
// Google, to the database or to storage, and the file is gone when the call returns. There is no export or download here at all.
// The trial rules are the shared layer's (server/autopilotTrialGate.ts): the preview answers only while the person's trial is active or paid; the
// first successful result starts the 30 minutes; after that the answer is PROJECT_OS_TRIAL_ENDED and nothing of the file is read.
import { TRPCError } from "@trpc/server";
import { previewAutopilotFile, PREVIEW_MAX_BYTES, type AutopilotPreview } from "../autopilot/google-workspace/src/preview.mjs";
import { productTrialGate, type TrialAccess } from "./autopilotTrialGate";

export type AutopilotPreviewInput = { userId: number; fileName: string; fileBase64: string };
export type AutopilotPreviewAnswer = { preview: AutopilotPreview; trial: { state: TrialAccess["state"]; endsAt: string | null } };

const CONTENT_TYPES: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
};

export async function previewAutopilotForUser(input: AutopilotPreviewInput): Promise<AutopilotPreviewAnswer> {
  if (!input.fileBase64) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_FILE_MISSING" });
  const gate = productTrialGate();
  const before = await gate.access(input.userId, "AUTOPILOT");
  if (before.state === "expired") throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TRIAL_ENDED" });
  const bytes = new Uint8Array(Buffer.from(input.fileBase64, "base64"));
  if (bytes.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_FILE_MISSING" });
  if (bytes.length > PREVIEW_MAX_BYTES) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_FILE_TOO_LARGE" });
  const ext = (/\.([a-z0-9]+)$/i.exec(input.fileName)?.[1] ?? "").toLowerCase();
  let preview: AutopilotPreview;
  try { preview = previewAutopilotFile({ fileName: input.fileName, bytes, contentType: CONTENT_TYPES[ext] }); }
  catch { throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_AUTOPILOT_PREVIEW_FAILED" }); }
  // the 30 minutes start at the first result that read the person's own file; a file that could not be read starts nothing
  const after = preview.ok && before.state === "none" ? await gate.startOnFirstResult(input.userId, "AUTOPILOT") : before;
  if (after.state === "expired") throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TRIAL_ENDED" });
  return { preview, trial: { state: after.state, endsAt: after.endsAt ? after.endsAt.toISOString() : null } };
}
