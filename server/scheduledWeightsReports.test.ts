import { describe, expect, it, vi } from "vitest";
import { createScheduledWeightsReportsHandler } from "./scheduledWeightsReports";

// The monthly weights report's own cron path (the paid plan's separate crons): the secret, the moment it is asked at, and a failure said as 500.
const SECRET = "weights-cron-secret-0123456789abcdef";
const response = () => { const res = { locals: {}, status: vi.fn(), json: vi.fn() }; res.status.mockReturnValue(res); return res; };
const result = { month: "2026-11", projects: 1, stored: 1, skipped: 0, empty: 0, failed: 0 };

describe("scheduled weights reports handler", () => {
  it("refuses a caller without the secret and runs nothing", async () => {
    const run = vi.fn(async () => result); const res = response();
    await createScheduledWeightsReportsHandler({ cronSecret: () => SECRET, run })({ headers: { authorization: "Bearer nope" } } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(403); expect(run).not.toHaveBeenCalled();
  });
  it("runs at the moment it is asked (the month is decided from it) and answers what it stored", async () => {
    const run = vi.fn(async () => result); const res = response(); const at = new Date("2026-11-30T21:00:00.000Z");
    await createScheduledWeightsReportsHandler({ cronSecret: () => SECRET, run, now: () => at })({ headers: { authorization: `Bearer ${SECRET}` } } as never, res as never);
    expect(run).toHaveBeenCalledWith(at);
    expect(res.status).toHaveBeenCalledWith(200); expect(res.json).toHaveBeenCalledWith({ code: "PROJECT_OS_WEIGHTS_REPORTS_DONE", result });
  });
  it("NEGATIVE: a project that failed makes the run a 500, so the cron log shows it", async () => {
    const res = response();
    await createScheduledWeightsReportsHandler({ cronSecret: () => SECRET, run: async () => { throw new Error("monthly weights report: 1 of 2 projects failed"); } })({ headers: { authorization: `Bearer ${SECRET}` } } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(500); expect(res.json).toHaveBeenCalledWith({ code: "PROJECT_OS_SCHEDULED_EXECUTION_FAILED" });
  });
});
