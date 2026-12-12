// Q-104: the in-product analysis agent (agent.ask). Read, analyse, draft — nothing else.
//
// It reuses the PMO board's own scoped readers, so the company check, the per-assignment project scope (project.read / pmo.read / executive.read) and RLS
// are exactly the board's: the agent cannot see a project the person cannot see on the board, and a person with none of the three grants is told so
// instead of getting an empty answer. It writes nothing (no insert, no update, no audit row: a read leaves no change to audit), sends nothing, calls no
// network service and no model (LLM_ENABLED stays the owner's switch, off by default). It returns no amount of money.
import { TRPCError } from "@trpc/server";
import { getPmoDashboard } from "./db";
import { logError } from "./_core/logger";
import { getPmoSchedule, visiblePmoProjectIds } from "./pmoSchedule";
import { classifyQuestion, draftForAction, emptyReply, scheduleConfidence, type AgentItem, type AgentReply } from "../shared/productAgent";

const MAX_ITEMS = 5;
const board = (tenantId: string) => ({ href: `/pmo/${tenantId}` });
const iso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : null);

const refused = (error: unknown) => error instanceof TRPCError && (error.code === "FORBIDDEN" || error.code === "UNAUTHORIZED");

export async function askProductAgent(input: { userId: number; tenantId: string; question: string; now?: Date }): Promise<AgentReply> {
  // The same door as the PMO board, before any reply (even a refusal or a hint): not a member, no licence, or none of project.read / pmo.read /
  // executive.read at any scope = refused, so the agent never answers a person the board would turn away.
  await visiblePmoProjectIds({ userId: input.userId, tenantId: input.tenantId });
  const classified = classifyQuestion(input.question);
  if (classified.kind === "action") {
    // a draft to review: the agent has no way to send, change, approve, invite or delete, and says so in the reply (executed: false)
    return emptyReply({ kind: "refused_action", draft: draftForAction(classified.action, input.question), nextStep: "REVIEW_DRAFT", confidence: "high" });
  }
  if (classified.kind === "unknown") return emptyReply({ kind: "unknown", nextStep: "ASK_ONE_OF" });

  const { intent } = classified;
  try {
    if (intent === "today_exceptions") {
      const dashboard = await getPmoDashboard({ userId: input.userId, tenantId: input.tenantId });
      const all = dashboard.todayExceptions ?? [];
      const items: AgentItem[] = all.slice(0, MAX_ITEMS).map(exception => ({ projectId: exception.projectId, code: exception.projectCode, name: exception.projectName, kind: `${exception.severity}:${exception.label}`, value: null, asOf: iso(exception.dueAt ?? null), link: board(input.tenantId) }));
      // the exceptions are counted live from the registers on the day: dated now, with nothing stored to go stale
      return emptyReply({ kind: "answer", intent, headline: { code: all.length ? "EXCEPTIONS_FOUND" : "NO_EXCEPTIONS", count: all.length, total: all.length }, items,
        sources: [{ id: "dashboards.pmoTodayExceptions", asOf: (input.now ?? new Date()).toISOString() }], confidence: "high", nextStep: all.length ? "OPEN_PMO_BOARD" : "NONE" });
    }
    const { projects } = await getPmoSchedule({ userId: input.userId, tenantId: input.tenantId, now: input.now });
    const { confidence, reasons } = scheduleConfidence(projects.map(row => ({ dataDate: row.dataDate, dataAgeDays: row.dataAgeDays, stale: row.stale, hasBaseline: row.hasBaseline })));
    const latest = projects.map(row => row.dataDate).filter((date): date is Date => date !== null).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const sources = [{ id: "dashboards.pmoSchedule" as const, asOf: iso(latest) }];
    if (intent === "data_freshness") {
      const old = projects.filter(row => row.dataDate === null || row.stale);
      const items: AgentItem[] = old.slice(0, MAX_ITEMS).map(row => ({ projectId: row.projectId, code: row.code, name: row.name, kind: row.dataDate === null ? "no_data_date" : "stale", value: row.dataAgeDays, asOf: iso(row.dataDate), link: board(input.tenantId) }));
      return emptyReply({ kind: "answer", intent, headline: { code: old.length ? "SOME_OLD" : "ALL_FRESH", count: old.length, total: projects.length }, items, sources, confidence, confidenceReasons: reasons, nextStep: old.length ? "REFRESH_SCHEDULE" : "NONE" });
    }
    // schedule_delays: only a project whose forecast is behind its baseline; a project with no comparison is counted apart, never as «no delay»
    const delayed = projects.filter(row => (row.finish.forecastVsBaselineDays ?? 0) > 0);
    const uncompared = projects.filter(row => row.finish.forecastVsBaselineDays === null).length;
    const items: AgentItem[] = delayed.slice(0, MAX_ITEMS).map(row => ({ projectId: row.projectId, code: row.code, name: row.name, kind: "delay_days", value: row.finish.forecastVsBaselineDays, asOf: iso(row.dataDate), link: board(input.tenantId) }));
    return emptyReply({ kind: "answer", intent, headline: { code: delayed.length ? "DELAYS_FOUND" : uncompared === projects.length && projects.length ? "NOTHING_COMPARABLE" : "NO_DELAYS", count: delayed.length, total: projects.length }, items, sources, confidence, confidenceReasons: reasons, nextStep: delayed.length ? "OPEN_PMO_BOARD" : "NONE" });
  } catch (error) {
    if (refused(error)) return emptyReply({ kind: "unavailable", intent, unavailableReason: "NO_PERMISSION", nextStep: "ASK_ADMIN_ACCESS" });
    logError("product_agent.source_failed", error, { intent });
    return emptyReply({ kind: "unavailable", intent, unavailableReason: "SOURCE_FAILED", confidence: "low", confidenceReasons: ["SOURCE_FAILED"], nextStep: "RETRY_LATER" });
  }
}
