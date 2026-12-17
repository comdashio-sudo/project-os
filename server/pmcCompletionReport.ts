// Q-70 (2): «تقرير الإنجاز» — one row per villa × activity of the villa's own model: block, phase, model, the activity's weight, its status now, the day it
// started (first move to IN_PROGRESS), the day it was completed (the last move to COMPLETE), the QC receipt and its day, and who moved it last. Computed from
// what the site wrote (pmc_unit_activity_progress, pmc_unit_activity_history, pmc_qc_receipts); a cell never touched is «not started» with no dates.
// Read with project.pmc.read; every table in the query is filtered by the company and the project. A whole project is 1,230 villas × 216 activities ≈ 265
// thousand rows, so the rows come in pages (at most PAGE_MAX) in a stable order, with the total, and the screen exports them page by page.
import { chosenActivityCodes } from "../shared/activityCodes";
import { getPmcActivitySummary } from "./pmcActivitySummary";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { authorize, type Scope } from "./pmcService";
import { villaKey } from "./wo22Shared";

export const COMPLETION_PAGE_MAX = 5000;
// review of #574 (C, change 1): the cell has four statuses (pmc_unit_activity_progress_status), «under review» among them
export const COMPLETION_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"] as const;
export type CompletionFilter = { blockCode?: string; phase?: string; activityCode?: string; activityCodes?: string[]; status?: (typeof COMPLETION_STATUSES)[number]; villa?: string };
/** I3 04-12 15:45 (2): the cell's latest change, when it is one villa's line of a «progress update» batch — what the row's two undo actions name. */
export type CompletionManualUpdate = { historyId: string; batchId: string; byUserId: number | null; from: (typeof COMPLETION_STATUSES)[number]; to: (typeof COMPLETION_STATUSES)[number]; batchVillas: number };
export type CompletionRow = {
  /** the ids the row's actions write with (never shown, never exported) */
  unitId: string; activityId: string; manualUpdate: CompletionManualUpdate | null;
  villa: string; blockCode: string; phase: string | null; modelCode: string; activityCode: string; activityName: string; weightPercent: number;
  status: (typeof COMPLETION_STATUSES)[number]; startedOn: string | null; completedOn: string | null; /** 0071: complete, but the file gave no execution date */ completedDateUnknown?: boolean; qcReceived: boolean | null; qcOn: string | null; lastBy: string | null; lastAt: string | null;
};

const riyadhDay = (value: unknown) => (value ? new Date(new Date(value as string).getTime() + 3 * 3_600_000).toISOString().slice(0, 10) : null);

export async function getPmcCompletionReport(input: Scope & CompletionFilter & { offset?: number; limit?: number }) {
  if (input.status && !COMPLETION_STATUSES.includes(input.status)) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_COMPLETION_FILTER_INVALID" });
  const offset = Math.max(0, Math.trunc(input.offset ?? 0)); const limit = Math.min(Math.max(1, Math.trunc(input.limit ?? 1000)), COMPLETION_PAGE_MAX);
  const db = await authorize(input, "project.pmc.read");
  const { tenantId: t, projectId: p } = input;
  // the villa as a person writes it: the number of «Villa 700» (the same key as everywhere else)
  const villaNumber = input.villa ? Number((input.villa.match(/\d+/g) ?? []).pop()) : null;
  if (input.villa && !Number.isFinite(villaNumber)) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_COMPLETION_FILTER_INVALID" });
  const where = filterWhere(input, villaNumber);
  const from = sql`FROM pmc_units u
    JOIN pmc_blocks b ON b.id = u.block_id
    JOIN pmc_activity_definitions d ON d.model_code = u.model_code
    LEFT JOIN pmc_unit_activity_progress c ON c.unit_id = u.id AND c.activity_definition_id = d.id AND c.tenant_id = ${t} AND c.project_id = ${p}`;
  const [countResult, pageResult, optionResult] = await Promise.all([
    db.execute(sql`SELECT count(*)::int AS n ${from} WHERE ${where}`),
    db.execute(sql`SELECT u.id AS "unitId", d.id AS "activityId", recent.id AS "recentId", recent.note AS "recentNote", recent.from_status AS "recentFrom", recent.to_status AS "recentTo", recent.changed_by_user_id AS "recentBy", u.unit_number AS "unitNumber", u.villa_label AS "villaLabel", b.code AS "blockCode", u.phase, u.model_code AS "modelCode",
        d.code AS "activityCode", d.name AS "activityName", d.weight_percent AS "weightPercent", coalesce(c.status::text, 'NOT_STARTED') AS status,
        h.started_at AS "startedAt", h.completed_at AS "completedAt", h.completed_unknown AS "completedUnknown", q.received AS "qcReceived", q.received_on AS "qcOn", who.name AS "lastBy", c.last_changed_at AS "lastAt"
      ${from}
      LEFT JOIN LATERAL (
        SELECT min(x.changed_at) FILTER (WHERE x.to_status = 'IN_PROGRESS' AND NOT x.date_unknown) AS started_at, max(x.changed_at) FILTER (WHERE x.to_status = 'COMPLETE' AND NOT x.date_unknown) AS completed_at,
          coalesce(bool_or(x.date_unknown) FILTER (WHERE x.to_status = 'COMPLETE'), false) AND count(*) FILTER (WHERE x.to_status = 'COMPLETE' AND NOT x.date_unknown) = 0 AS completed_unknown
        FROM pmc_unit_activity_history x WHERE x.unit_activity_progress_id = c.id AND x.tenant_id = ${t} AND x.project_id = ${p}
      ) h ON c.id IS NOT NULL
      LEFT JOIN pmc_qc_receipts q ON q.unit_id = u.id AND q.activity_definition_id = d.id AND q.tenant_id = ${t} AND q.project_id = ${p}
      LEFT JOIN LATERAL (
        SELECT x.id, x.note, x.from_status, x.to_status, x.changed_by_user_id FROM pmc_unit_activity_history x
        WHERE x.unit_activity_progress_id = c.id AND x.tenant_id = ${t} AND x.project_id = ${p} ORDER BY x.changed_at DESC, x.id DESC LIMIT 1
      ) recent ON c.id IS NOT NULL
      LEFT JOIN users who ON who.id = c.last_changed_by_user_id
      WHERE ${where}
      ORDER BY u.unit_number, d.code, d.id
      LIMIT ${limit} OFFSET ${offset}`),
    // the lists the screen's filters choose from (the project's own blocks, phases and activities), read once with the first page
    offset === 0 ? db.execute(sql`SELECT 'block' AS kind, code AS value, NULL AS label FROM pmc_blocks WHERE tenant_id = ${t} AND project_id = ${p}
      UNION SELECT DISTINCT 'phase', phase, NULL FROM pmc_units WHERE tenant_id = ${t} AND project_id = ${p} AND phase IS NOT NULL
      UNION SELECT DISTINCT 'activity', code, min(name) FROM pmc_activity_definitions WHERE tenant_id = ${t} AND project_id = ${p} GROUP BY code`) : Promise.resolve(null),
  ]);
  const total = Number((countResult.rows[0] as { n: number } | undefined)?.n ?? 0);
  const pageRows = pageResult.rows as Array<Record<string, unknown>>;
  const batchOf = (note: unknown) => /^batch ([0-9a-f-]{36})$/i.exec(String(note ?? ""))?.[1] ?? null;
  // how many villas each batch on this page touched: the «undo the whole batch» action says it before the confirmation (one query for the page's batches)
  const batchNotes = Array.from(new Set(pageRows.map(row => batchOf(row.recentNote)).filter((id): id is string => Boolean(id)).map(id => `batch ${id}`)));
  const batchSizes = new Map<string, number>();
  if (batchNotes.length) {
    const sizes = await db.execute(sql`SELECT note, count(*)::int AS n FROM pmc_unit_activity_history WHERE tenant_id = ${t} AND project_id = ${p} AND note IN (${sql.join(batchNotes.map(note => sql`${note}`), sql`, `)}) GROUP BY note`);
    for (const size of sizes.rows as Array<{ note: string; n: number }>) batchSizes.set(size.note.slice(6), Number(size.n));
  }
  const rows: CompletionRow[] = pageRows.map(row => ({
    unitId: String(row.unitId), activityId: String(row.activityId),
    manualUpdate: batchOf(row.recentNote) ? { historyId: String(row.recentId), batchId: batchOf(row.recentNote)!, byUserId: row.recentBy == null ? null : Number(row.recentBy), from: (row.recentFrom as CompletionManualUpdate["from"] | null) ?? "NOT_STARTED", to: row.recentTo as CompletionManualUpdate["to"], batchVillas: batchSizes.get(batchOf(row.recentNote)!) ?? 1 } : null,
    villa: villaKey((row.villaLabel as string | null) ?? Number(row.unitNumber)), blockCode: String(row.blockCode), phase: (row.phase as string | null) ?? null, modelCode: String(row.modelCode),
    activityCode: String(row.activityCode), activityName: String(row.activityName), weightPercent: Number(row.weightPercent),
    status: row.status as CompletionRow["status"],
    // a COMPLETE cell completed without passing through «in progress» has no start day: «—», not a guess; and a cell back at «not started» (an undo, a
    // correction — I3 04-12 (2)) has none either: the day it once started is in the log, not a start the report still claims
    startedOn: row.status === "NOT_STARTED" ? null : riyadhDay(row.startedAt), completedOn: row.status === "COMPLETE" ? riyadhDay(row.completedAt) : null, ...(row.status === "COMPLETE" && row.completedUnknown === true ? { completedDateUnknown: true } : {}),
    qcReceived: (row.qcReceived as boolean | null) ?? null, qcOn: row.qcOn ? String(row.qcOn).slice(0, 10) : null,
    lastBy: (row.lastBy as string | null) ?? null, lastAt: row.lastAt ? new Date(row.lastAt as string).toISOString() : null,
  }));
  // I3 04-12 15:45 (5) ب / 15:55 ب: «the dashboard's number = the completion report = its Excel export, for the same filters and the same data date». The
  // report's own figure is not computed again here: it is the activity summary's (pmc.activitySummary — the same function, the same block and phase), and
  // the status counts are counted over exactly the rows the filters select, so the table, the figure and the file cannot drift apart. Read with the first page.
  const summary = offset === 0 ? await completionSummary(input, total) : null;
  const options = optionResult ? (optionResult.rows as Array<{ kind: string; value: string; label: string | null }>) : null;
  const pick = (kind: string) => (options ?? []).filter(option => option.kind === kind).sort((a, b) => a.value.localeCompare(b.value, "en", { numeric: true }));
  const filters = options ? { blocks: pick("block").map(option => option.value), phases: pick("phase").map(option => option.value), activities: pick("activity").map(option => ({ code: option.value, name: option.label ?? option.value })) } : null;
  return { total, offset, limit, rows, filters, summary, nextOffset: offset + rows.length < total ? offset + rows.length : null };
}

/** The one WHERE of the report's rows: the table, its count and its figure select exactly the same villa × activity rows (tenant and project on every table). */
function filterWhere(input: Scope & CompletionFilter, villaNumber: number | null) {
  const { tenantId: t, projectId: p } = input; const codes = chosenActivityCodes(input);
  return sql`u.tenant_id = ${t} AND u.project_id = ${p} AND d.tenant_id = ${t} AND d.project_id = ${p} AND b.tenant_id = ${t} AND b.project_id = ${p}
    ${input.blockCode ? sql`AND b.code = ${input.blockCode}` : sql``}
    ${input.phase ? sql`AND upper(u.phase) = upper(${input.phase})` : sql``}
    ${codes.length ? sql`AND d.code IN (${sql.join(codes.map(code => sql`${code}`), sql`, `)})` : sql``}
    ${input.status ? sql`AND coalesce(c.status::text, 'NOT_STARTED') = ${input.status}` : sql``}
    ${villaNumber !== null && Number.isFinite(villaNumber) ? sql`AND u.unit_number = ${villaNumber}` : sql``}`;
}

/** The report's figure for its filters (see getPmcCompletionReport): the data date, the weighted progress, the activity's tally, the rows by status. */
export async function completionSummary(input: Scope & CompletionFilter, total: number) {
  const db = await authorize(input, "project.pmc.read");
  const { tenantId: t, projectId: p } = input;
  const villaNumber = input.villa ? Number((input.villa.match(/\d+/g) ?? []).pop()) : null;
  const where = filterWhere(input, villaNumber);
  const [counts, latest, activity] = await Promise.all([
    db.execute(sql`SELECT coalesce(c.status::text, 'NOT_STARTED') AS status, count(*)::int AS n FROM pmc_units u JOIN pmc_blocks b ON b.id = u.block_id JOIN pmc_activity_definitions d ON d.model_code = u.model_code
      LEFT JOIN pmc_unit_activity_progress c ON c.unit_id = u.id AND c.activity_definition_id = d.id AND c.tenant_id = ${t} AND c.project_id = ${p} WHERE ${where} GROUP BY 1`),
    // the data date: the project's last recorded change of a cell (a save, an import, an approval, an undo) — the same for the dashboard and the report
    db.execute(sql`SELECT max(last_changed_at) AS at FROM pmc_unit_activity_progress WHERE tenant_id = ${t} AND project_id = ${p}`),
    getPmcActivitySummary({ userId: input.userId, tenantId: t, projectId: p, ...(input.blockCode ? { blockCode: input.blockCode } : {}), ...(input.phase ? { phase: input.phase } : {}) }),
  ]);
  const byStatus = Object.fromEntries(COMPLETION_STATUSES.map(status => [status, 0])) as Record<(typeof COMPLETION_STATUSES)[number], number>;
  for (const row of counts.rows as Array<{ status: string; n: number }>) byStatus[row.status as (typeof COMPLETION_STATUSES)[number]] = Number(row.n);
  const at = (latest.rows[0] as { at: unknown } | undefined)?.at;
  // a weighted figure is one of villas over ALL their activities: with an activity, a status or a villa filter it is not that figure, so none is given (no guess)
  const codes = chosenActivityCodes(input);
  const whole = !codes.length && !input.status && !input.villa;
  const tally = codes.length === 1 ? activity.activities.find(item => item.code === codes[0]) ?? null : null;
  return {
    dataAsOf: at ? new Date(at as string).toISOString() : null,
    progressPercent: whole ? activity.project.progressPercent : null,
    villas: whole ? activity.project.villas : null,
    activity: tally && !input.status && !input.villa ? { code: tally.code, villas: tally.villas, complete: tally.complete, completionPercent: tally.completionPercent, earnedPercent: tally.earnedPercent } : null,
    byStatus, rows: total,
  };
}
