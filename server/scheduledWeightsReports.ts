import type { Request, Response } from "express";
import { logError } from "./_core/logger";
import { runMonthlyWeightsReports } from "./pmcWeightsReport";
import { isAuthorizedScheduledRequest } from "./scheduledLicenseExpiry";

// Owner's order 2026-12-20: the monthly weights report on its own path, for the paid plan's separate crons (the free plan runs it inside /api/scheduled/daily).
// Safe every day: the month that has just ended in Riyadh is stored once per project; a day that finds it stored does nothing.
type Dependencies = { cronSecret: () => string | undefined; run: (now: Date) => ReturnType<typeof runMonthlyWeightsReports>; now?: () => Date };

export function createScheduledWeightsReportsHandler(dependencies: Dependencies) {
  return async function scheduledWeightsReportsHandler(req: Request, res: Response) {
    if (!isAuthorizedScheduledRequest(req.headers?.authorization, dependencies.cronSecret())) return res.status(403).json({ code: "PROJECT_OS_SCHEDULED_UNAUTHORIZED" });
    try {
      return res.status(200).json({ code: "PROJECT_OS_WEIGHTS_REPORTS_DONE", result: await dependencies.run(dependencies.now?.() ?? new Date()) });
    } catch (error) {
      logError("scheduled.weights_reports_failed", error, { requestId: res.locals?.requestId });
      return res.status(500).json({ code: "PROJECT_OS_SCHEDULED_EXECUTION_FAILED" });
    }
  };
}

export const scheduledWeightsReportsHandler = createScheduledWeightsReportsHandler({ cronSecret: () => process.env.CRON_SECRET, run: now => runMonthlyWeightsReports(now) });
