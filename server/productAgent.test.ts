import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Q-104: the agent's behaviour when a source fails or refuses, and proof that an action request never reaches a source — no database here.
const schedule = vi.fn(); const dashboard = vi.fn(); const logged = vi.fn(); const door = vi.fn();
vi.mock("./pmoSchedule", () => ({ getPmoSchedule: (...args: unknown[]) => schedule(...args), visiblePmoProjectIds: (...args: unknown[]) => door(...args) }));
vi.mock("./db", () => ({ getPmoDashboard: (...args: unknown[]) => dashboard(...args) }));
vi.mock("./_core/logger", () => ({ logError: (...args: unknown[]) => logged(...args) }));
import { askProductAgent } from "./productAgent";

const ask = (question: string) => askProductAgent({ userId: 1, tenantId: "00000000-0000-4000-8000-000000000001", question, now: new Date("2026-12-12T10:00:00Z") });

describe("Q-104: the agent over its sources", () => {
  beforeEach(() => { schedule.mockReset(); dashboard.mockReset(); logged.mockReset(); door.mockReset(); door.mockResolvedValue(["p1"]); });

  it("THE DOOR: a person the board turns away is refused before any reply — even for an action request or an unknown question", async () => {
    door.mockRejectedValue(new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TENANT_ACCESS_DENIED" }));
    for (const q of ["which projects are late", "send an email to the team", "hello"]) await expect(ask(q)).rejects.toThrow("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(schedule).not.toHaveBeenCalled(); expect(dashboard).not.toHaveBeenCalled();
  });

  it("SOURCE FAILURE: a failing source gives «unavailable» with low confidence and is logged — never an empty answer shown as «no delays»", async () => {
    schedule.mockRejectedValue(new Error("connection reset"));
    const reply = await ask("which projects are late");
    expect(reply).toMatchObject({ kind: "unavailable", unavailableReason: "SOURCE_FAILED", confidence: "low", confidenceReasons: ["SOURCE_FAILED"], nextStep: "RETRY_LATER", items: [] });
    expect(logged).toHaveBeenCalledTimes(1);
    dashboard.mockRejectedValue(new Error("timeout"));
    expect((await ask("any exception today")).unavailableReason).toBe("SOURCE_FAILED");
  });

  it("NO PERMISSION: a refusal from the board's scope is reported as such, not logged as a failure", async () => {
    schedule.mockRejectedValue(new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_PERMISSION_DENIED" }));
    expect(await ask("which projects are late")).toMatchObject({ kind: "unavailable", unavailableReason: "NO_PERMISSION", nextStep: "ASK_ADMIN_ACCESS" });
    expect(logged).not.toHaveBeenCalled();
  });

  it("NO PROJECTS: an empty board is «nothing comparable», with low confidence — not «no delays»", async () => {
    schedule.mockResolvedValue({ projects: [] });
    const reply = await ask("which projects are late");
    expect(reply).toMatchObject({ kind: "answer", confidence: "low", confidenceReasons: ["NO_DATA"], headline: { count: 0, total: 0 } });
  });

  it("CONFLICTING/UNCOMPARED: projects with no baseline comparison are never counted as on time", async () => {
    const row = (projectId: string, days: number | null) => ({ projectId, code: projectId.toUpperCase(), name: projectId, dataDate: new Date("2026-12-10T00:00:00Z"), dataAgeDays: 2, stale: false, hasBaseline: days !== null, finish: { forecastVsBaselineDays: days } });
    schedule.mockResolvedValue({ projects: [row("p1", null), row("p2", null)] });
    expect((await ask("which projects are late")).headline).toEqual({ code: "NOTHING_COMPARABLE", count: 0, total: 2 });
    schedule.mockResolvedValue({ projects: [row("p1", 5), row("p2", null), row("p3", 0)] });
    const reply = await ask("which projects are late");
    expect(reply.headline).toEqual({ code: "DELAYS_FOUND", count: 1, total: 3 });
    expect(reply.confidenceReasons).toContain("MISSING_BASELINE");
  });

  it("ACTIONS NEVER REACH A SOURCE: no read, no write, no network for a request to act", async () => {
    const reply = await ask("send the report to the minister");
    expect(reply).toMatchObject({ kind: "refused_action", executed: false });
    expect(schedule).not.toHaveBeenCalled(); expect(dashboard).not.toHaveBeenCalled();
  });
});
