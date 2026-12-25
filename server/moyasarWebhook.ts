import type { Request, Response } from "express";
import { createHash } from "node:crypto";
import { logError, logInfo } from "./_core/logger";
import { recordMoyasarEvent } from "./storeCommerce";
import { sendServiceOrderPaidNotice, sendStoreReceipt } from "./storeInvoices";
import { mailerFromEnv } from "./emailNotifications";
import { decideMoyasarWebhook, moyasarStoreConfig, storeBaseUrl, type MoyasarWebhookPayload } from "./storeMoyasar";

/**
 * POST /api/payments/moyasar/webhook — Moyasar's notice of a payment (owner's P0 order 2026-12-22, «المسار المجاني»). Public: its authority is the shared
 * secret_token set in Moyasar's dashboard (MOYASAR_WEBHOOK_SECRET), compared in constant time, and the live flag equal to this server's mode. With Moyasar not
 * set up here it answers 404. A verified notice is recorded by server/storeCommerce.ts recordMoyasarEvent; a failure answers 500 so Moyasar sends it again.
 * The answer never says why a notice was refused beyond a short code, and nothing of the payload is logged except its hash and the outcome.
 */
export async function moyasarWebhookHandler(req: Request, res: Response) {
  const cfg = moyasarStoreConfig();
  if (!cfg) { res.status(404).json({ code: "PROJECT_OS_NOT_FOUND" }); return; }
  const payload = (req.body ?? {}) as MoyasarWebhookPayload;
  const decision = decideMoyasarWebhook(payload, cfg);
  const digest = createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
  if (decision.kind === "reject") { res.status(401).json({ code: decision.reason }); return; }
  if (decision.kind === "ignore") { res.status(200).json({ ok: true, ignored: decision.reason }); return; }
  try {
    const result = await recordMoyasarEvent(decision, cfg);
    logInfo("payments.moyasar_webhook", { digest, kind: decision.kind, outcome: result.outcome, reason: result.reason ?? "-" });
    // the receipt mail, after the sale is recorded (a serverless function may stop once it has answered, so it is sent before the answer); it never throws,
    // and a repeated notice is a duplicate that sends nothing again
    if (result.outcome === "paid") {
      const mailer = mailerFromEnv();
      await sendStoreReceipt(decision.intentId, { mailer, baseUrl: storeBaseUrl() || null });
      // a paid done-for-you service also tells the owner, so the work starts (nothing is sent for a tool)
      await sendServiceOrderPaidNotice(decision.intentId, { mailer, ownerEmail: process.env.OWNER_EMAIL?.trim() || null });
    }
    res.status(200).json({ ok: true, outcome: result.outcome });
  } catch (error) {
    logError("payments.moyasar_webhook_failed", error, { digest });
    res.status(500).json({ code: "PROJECT_OS_MOYASAR_RECORD_FAILED" });
  }
}
