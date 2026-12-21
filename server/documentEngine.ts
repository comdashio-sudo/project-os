import type { Request, Response } from "express";
import { z } from "zod";
import { isAuthorizedScheduledRequest } from "./scheduledLicenseExpiry";
import { readConstructionFile, ZERO_DATA_ENTRY_MAX_BYTES } from "./zeroDataEntry";
import { logError } from "./_core/logger";

// The document employee's one engine (owner's yes 2026-12-21 19:54 Riyadh: files from the Autopilot may pass through DASHIO's server). The Autopilot
// (Google Apps Script in the customer's Google account) posts each arriving file here and files what comes back. The file is read in memory and
// nothing is kept: no database row, no storage object, no log line with the file's name or content. With DOCUMENT_ENGINE_SECRET unset (or shorter
// than 16 characters) every request is refused, so a deployment without the secret is closed, not open.
const earlier = z.object({ kind: z.enum(["dailyReport", "inspectionRequest", "invoice", "paymentClaim"]), ref: z.string().max(200).optional(), fields: z.record(z.string().max(60), z.union([z.string().max(500), z.number(), z.null()])) }).strict();
const body = z.object({ fileName: z.string().trim().min(1).max(255), fileBase64: z.string().min(1).max(4_200_000), history: z.array(earlier).max(500).default([]) }).strict();

/** The engine's version: the Autopilot writes it beside every row, so a register says which reading produced it. */
export const DOCUMENT_ENGINE_VERSION = "1.0.0";

export function createDocumentEngineHandler(secret: () => string | undefined) {
  return async function documentEngineHandler(req: Request, res: Response) {
    res.setHeader("Cache-Control", "no-store");
    if (!isAuthorizedScheduledRequest(req.headers?.authorization, secret())) return res.status(403).json({ code: "PROJECT_OS_ENGINE_UNAUTHORIZED" });
    const parsed = body.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ code: "PROJECT_OS_ENGINE_BAD_REQUEST" });
    const bytes = Buffer.from(parsed.data.fileBase64, "base64");
    if (bytes.length === 0) return res.status(400).json({ code: "PROJECT_OS_ZDE_FILE_EMPTY" });
    if (bytes.length > ZERO_DATA_ENTRY_MAX_BYTES) return res.status(413).json({ code: "PROJECT_OS_ZDE_FILE_TOO_LARGE" });
    try {
      const result = await readConstructionFile(bytes, parsed.data.fileName, parsed.data.history);
      return res.status(200).json({ code: "PROJECT_OS_ENGINE_READ", engine: DOCUMENT_ENGINE_VERSION, ...result });
    } catch (error) {
      // the file's name and content never reach the log
      logError("engine.read_failed", error, { requestId: res.locals?.requestId });
      return res.status(500).json({ code: "PROJECT_OS_ENGINE_FAILED" });
    }
  };
}

export const documentEngineHandler = createDocumentEngineHandler(() => process.env.DOCUMENT_ENGINE_SECRET);
