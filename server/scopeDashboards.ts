// The four levels a role works at (work order 12, item 2): company/board (every project, view only), the project portfolio, one project, one project warehouse.
// Each level answers with the same indicators, summed over exactly the projects the caller's OWN assignment covers; the server decides the scope
// (scopeAccess.ts) and a person who can see project A is refused project B, whatever id they send.
import { progressBoard } from "./domain/pmcScreens";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import {
  activities,
  consultantSubmittals,
  ncrs,
  pmcActivityDefinitions,
  pmcInspectionRequests,
  projectMaterialOverrides,
  materialMasters,
  projectWarehouses,
  projects,
  qualityInspections,
  warehouseInventoryTransactions,
} from "../drizzle/schema";
import { getDb, getTenantAccessSnapshot, inventoryMoneyVisible, projectMoneyVisible, projectProfitVisible } from "./db";
import { logError } from "./_core/logger";
import { calculateProjectProgress } from "./domain/pmc";
import { buildProfitabilityReport } from "./domain/profitabilityReport";
import { unitProgressOf } from "./domain/pmcScreens";
import { DEFAULT_EAC_METHOD, liveEvm, loadProfitabilityRows, loadProfitabilityRowsByProject, reportInputFor } from "./profitability";
import { loadPmcDataset, loadPmcDatasets } from "./pmcScreensService";
import { assertProjectInScope, resolveScopedAccess } from "./scopeAccess";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export type Unavailable = { value: null; reason: string };
export type ProjectKpis = {
  projectId: string;
  code: string;
  name: string;
  currency: string;
  /** Final profit at completion (FPAC) from the profitability engine, or why it cannot be computed. */
  expectedProfit: { value: number } | Unavailable;
  /** `measured` (owner's order 16-12): false when no progress is recorded on any WBS item, so EV (and with it CPI, SPI, EAC, VAC) has nothing behind it and is not shown as 0. */
  evm: { pv: number; ev: number; ac: number; bac: number; cpi: number | null; spi: number | null; eac: number; vac: number; measured: boolean } | Unavailable;
  /** Owner's order 16-12: the schedule indicator from the weights board (pmc.progressBoard, the same figures as the PMO board): planned to date, actual, SPI = actual ÷ planned. */
  schedule: { planned: number; actual: number; spi: number | null;
    /** the one measurement instant both figures were read at (the request's «now») */ measuredAt: string;
    /** how the weights reach EV: only weights activities linked to a WBS item feed EV (server/domain/pmcEvmBridge.ts); linked of total */ evLink: { linked: number; total: number } } | Unavailable;
  /** Weighted unit progress from the location/activity register (0–100). */
  progress: { percent: number } | Unavailable;
  /** Schedule activities past their planned finish and not completed. */
  overdueActivities: number;
  pendingConsultant: { inspectionRequests: number; submittals: number };
  pendingQuality: { inspectionsAwaitingResult: number; openNcrs: number };
  /** The stock's value is money (205-1): null for whoever may not see this project's money; the count below reorder stays. */
  stock: { value: number | null; materialsBelowReorder: number };
  /**
   * Q-102: whether each count above has data behind it. "none" = the source has no record for this project at all (no schedule, nothing sent to the
   * consultant, no inspection or NCR, no reorder level), so its 0 means "nothing to count", not "nothing late"; "failed" = the read failed and the
   * 0 is not a value. The screen shows «not available» with the reason instead of the 0 in both cases; one source failing never fails the page.
   */
  sources: Record<KpiSource, SourceState>;
};

export const KPI_SOURCES = ["schedule", "consultant", "quality", "stock"] as const;
export type KpiSource = typeof KPI_SOURCES[number];
export type SourceState = "ok" | "none" | "failed";

export type KpiTotals = {
  projectCount: number;
  /** Money is summed only when every project is in one currency; otherwise it is withheld (a sum across currencies is a number in no currency). */
  currency: string | null;
  expectedProfit: number | null;
  stockValue: number | null;
  avgProgress: number | null;
  overdueActivities: number;
  pendingConsultant: { inspectionRequests: number; submittals: number };
  pendingQuality: { inspectionsAwaitingResult: number; openNcrs: number };
  materialsBelowReorder: number;
  /** Q-102: how many projects each count covers — the average progress is a plain mean over `progress.withData` of `projectCount` projects. */
  coverage: { progress: { withData: number }; sources: Record<KpiSource, Record<SourceState, number>> };
};

/** One count per project with how many records the source holds for it (`all`), so "no record" is told from "0 matching". */
type Counted = { n: Map<string, number>; any: Set<string>; failed: boolean };
export async function countWithPresence(name: string, tenantId: string, ids: string[], run: (ids: string[]) => Promise<Array<{ projectId: string; n: number; all: number }>>): Promise<Counted> {
  const out: Counted = { n: new Map(), any: new Set(), failed: false };
  if (!ids.length) return out;
  try {
    for (const row of await run(ids)) { out.n.set(row.projectId, Number(row.n)); if (Number(row.all) > 0) out.any.add(row.projectId); }
  } catch (error) {
    // Q-102: one source failing marks its counts "failed" and leaves the rest of the page standing — logged, never swallowed
    logError("levels.source_failed", error, { tenantId, source: name });
    out.failed = true;
  }
  return out;
}
export const stateOf = (projectId: string, ...parts: Counted[]): SourceState => parts.some(part => part.failed) ? "failed" : parts.some(part => part.any.has(projectId)) ? "ok" : "none";

/** `seesMoney` decides per project whether its amounts (EVM, stock value) are returned (Q-39 review on #385, 205-1); `seesProfit` whether its expected profit is (Q-53). */
type Visibility = { seesMoney: (projectId: string) => boolean; seesProfit: (projectId: string) => boolean };
async function kpisFor(db: Db, tenantId: string, projectIds: string[], now: Date, { seesMoney, seesProfit }: Visibility): Promise<ProjectKpis[]> {
  if (!projectIds.length) return [];
  const rows = await db.select({ id: projects.id, code: projects.code, name: projects.name, currency: projects.currency }).from(projects).where(and(isNull(projects.removedAt), eq(projects.tenantId, tenantId), inArray(projects.id, projectIds)));

  const filtered = (condition: ReturnType<typeof sql>) => sql<number>`(count(*) filter (where ${condition}))::int`;
  const all = sql<number>`count(*)::int`;
  const overdue = await countWithPresence("schedule", tenantId, projectIds, ids => db.select({ projectId: activities.projectId, n: filtered(sql`${activities.status} <> 'completed' and ${activities.plannedFinishAt} is not null and ${activities.plannedFinishAt} < ${now}`), all }).from(activities)
    .where(and(eq(activities.tenantId, tenantId), inArray(activities.projectId, ids))).groupBy(activities.projectId));
  const waitingRequests = await countWithPresence("consultant.requests", tenantId, projectIds, ids => db.select({ projectId: pmcInspectionRequests.projectId, n: filtered(sql`${pmcInspectionRequests.responseCode} is null`), all }).from(pmcInspectionRequests)
    .where(and(eq(pmcInspectionRequests.tenantId, tenantId), inArray(pmcInspectionRequests.projectId, ids))).groupBy(pmcInspectionRequests.projectId));
  const waitingSubmittals = await countWithPresence("consultant.submittals", tenantId, projectIds, ids => db.select({ projectId: consultantSubmittals.projectId, n: filtered(sql`${consultantSubmittals.status} = 'sent'`), all }).from(consultantSubmittals)
    .where(and(eq(consultantSubmittals.tenantId, tenantId), inArray(consultantSubmittals.projectId, ids))).groupBy(consultantSubmittals.projectId));
  const waitingInspections = await countWithPresence("quality.inspections", tenantId, projectIds, ids => db.select({ projectId: qualityInspections.projectId, n: filtered(sql`${qualityInspections.status} = 'submitted'`), all }).from(qualityInspections)
    .where(and(eq(qualityInspections.tenantId, tenantId), inArray(qualityInspections.projectId, ids))).groupBy(qualityInspections.projectId));
  const openNcrs = await countWithPresence("quality.ncrs", tenantId, projectIds, ids => db.select({ projectId: ncrs.projectId, n: filtered(sql`${ncrs.status} not in ('closed', 'cancelled')`), all }).from(ncrs)
    .where(and(eq(ncrs.tenantId, tenantId), inArray(ncrs.projectId, ids))).groupBy(ncrs.projectId));
  const stockValue = new Map<string, number>();
  let stockValueFailed = false;
  try {
    for (const row of await db.select({ projectId: warehouseInventoryTransactions.projectId, value: sql<string>`COALESCE(SUM(${warehouseInventoryTransactions.valueDelta}), 0)` }).from(warehouseInventoryTransactions)
      .where(and(eq(warehouseInventoryTransactions.tenantId, tenantId), inArray(warehouseInventoryTransactions.projectId, projectIds))).groupBy(warehouseInventoryTransactions.projectId)) stockValue.set(row.projectId, Math.max(0, Number(row.value)));
  } catch (error) { stockValueFailed = true; logError("levels.source_failed", error, { tenantId, source: "stock.value" }); }
  const below = await countWithPresence("stock", tenantId, projectIds, async ids => {
    const counts = await materialsBelowReorder(db, tenantId, ids);
    const levels = await db.select({ projectId: projectMaterialOverrides.projectId, all: sql<number>`count(*)::int` }).from(projectMaterialOverrides)
      .where(and(eq(projectMaterialOverrides.tenantId, tenantId), inArray(projectMaterialOverrides.projectId, ids), isNotNull(projectMaterialOverrides.reorderLevel))).groupBy(projectMaterialOverrides.projectId);
    return levels.map(row => ({ projectId: row.projectId, all: Number(row.all), n: counts.get(row.projectId) ?? 0 }));
  });
  if (stockValueFailed) below.failed = true;
  // D-23 (delivery 3.5): the profitability and PMC inputs of every project in one round of statements, not one round per project. If a batch
  // read fails, each project falls back to its own read below, so one bad project still never blanks the rest.
  const profitabilityBatch = await loadProfitabilityRowsByProject(db, tenantId, projectIds).catch(error => { logError("levels.profitability_batch_failed", error, { tenantId }); return null; });
  const pmcBatch = await loadPmcDatasets(db, tenantId, projectIds, now).catch(error => { logError("levels.pmc_batch_failed", error, { tenantId }); return null; });

  return Promise.all(rows.map(async (project): Promise<ProjectKpis> => {
    const unavailable = (reason: string): Unavailable => ({ value: null, reason });
    let expectedProfit: ProjectKpis["expectedProfit"] = unavailable("PROFITABILITY_UNAVAILABLE");
    let evm: ProjectKpis["evm"] = unavailable("EVM_UNAVAILABLE");
    try {
      const loaded = profitabilityBatch?.get(project.id) ?? await loadProfitabilityRows(db, { tenantId, projectId: project.id });
      const live = liveEvm(loaded, now, DEFAULT_EAC_METHOD);
      if ("error" in live) evm = unavailable(live.error);
      else {
        // owner's order 16-12: EV is the planned value of the WBS items × their latest submitted progress; with none submitted it is 0 by construction, not a measured 0
        const measured = loaded.progressRows.some(row => row.status === "submitted" && row.wbsItemId && row.measuredAt <= now);
        evm = { pv: round2(live.pv), ev: round2(live.ev), ac: round2(live.ac), bac: round2(live.bac), cpi: live.cpi, spi: live.spi, eac: round2(live.eac), vac: round2(live.vac), measured };
      }
      const report = buildProfitabilityReport(reportInputFor(loaded, now, DEFAULT_EAC_METHOD));
      expectedProfit = report.headline.status === "ok" ? { value: report.headline.data.fpac } : unavailable(report.headline.reason);
    } catch (error) {
      // both stay "unavailable": one project failing never blanks the rest — but the failure is logged, never swallowed (D-23, delivery 3.6)
      logError("levels.project_profitability_failed", error, { tenantId, projectId: project.id });
    }
    let progress: ProjectKpis["progress"] = unavailable("NO_UNITS");
    let schedule: ProjectKpis["schedule"] = unavailable("NO_UNITS");
    try {
      const dataset = pmcBatch?.get(project.id) ?? await loadPmcDataset(db, { userId: 0, tenantId, projectId: project.id }, now);
      const unitRows = dataset.units.flatMap(unit => { const percent = unitProgressOf(dataset, unit); return percent === null ? [] : [{ progressPercent: percent, unitWeight: unit.weight }]; });
      if (unitRows.length) progress = { percent: calculateProjectProgress(unitRows) };
      if (dataset.units.length) {
        const kpi = progressBoard(dataset).kpi;
        const [link] = await db.select({ total: sql<number>`count(*)::int`, linked: sql<number>`count(${pmcActivityDefinitions.wbsItemId})::int` }).from(pmcActivityDefinitions)
          .where(and(eq(pmcActivityDefinitions.tenantId, tenantId), eq(pmcActivityDefinitions.projectId, project.id)));
        schedule = kpi.plannedToday === null ? unavailable("NO_PLANNED_VALUE")
          : { planned: kpi.plannedToday, actual: kpi.actual, spi: kpi.spi, measuredAt: now.toISOString(), evLink: { linked: Number(link?.linked ?? 0), total: Number(link?.total ?? 0) } };
      }
    } catch (error) { progress = unavailable("PROGRESS_UNAVAILABLE"); schedule = unavailable("PROGRESS_UNAVAILABLE"); logError("levels.project_progress_failed", error, { tenantId, projectId: project.id }); }
    // Q-39 review (#385): the levels opened with pmo.read or project.read carry no amounts for whoever may not see this project's money (205-1)
    const money = seesMoney(project.id);
    if (!money) { expectedProfit = unavailable("MONEY_HIDDEN"); evm = unavailable("MONEY_HIDDEN"); }
    // Q-53: cash flow and cost without profitability (the operations manager) — the EVM stays, the expected profit does not
    else if (!seesProfit(project.id)) expectedProfit = unavailable("MONEY_HIDDEN");
    return {
      projectId: project.id, code: project.code, name: project.name, currency: project.currency,
      expectedProfit, evm, progress, schedule,
      overdueActivities: overdue.n.get(project.id) ?? 0,
      pendingConsultant: { inspectionRequests: waitingRequests.n.get(project.id) ?? 0, submittals: waitingSubmittals.n.get(project.id) ?? 0 },
      pendingQuality: { inspectionsAwaitingResult: waitingInspections.n.get(project.id) ?? 0, openNcrs: openNcrs.n.get(project.id) ?? 0 },
      stock: { value: money && !stockValueFailed ? round2(stockValue.get(project.id) ?? 0) : null, materialsBelowReorder: below.n.get(project.id) ?? 0 },
      sources: { schedule: stateOf(project.id, overdue), consultant: stateOf(project.id, waitingRequests, waitingSubmittals), quality: stateOf(project.id, waitingInspections, openNcrs), stock: stateOf(project.id, below) },
    };
  }));
}

/** Materials whose on-hand quantity (all the project's warehouses) is under their reorder level. */
export async function materialsBelowReorder(db: Db, tenantId: string, projectIds: string[]) {
  const out = new Map<string, number>();
  if (!projectIds.length) return out;
  const rows = await db.select({ projectId: projectMaterialOverrides.projectId, n: sql<number>`count(*)::int` }).from(projectMaterialOverrides)
    .where(and(eq(projectMaterialOverrides.tenantId, tenantId), inArray(projectMaterialOverrides.projectId, projectIds), isNotNull(projectMaterialOverrides.reorderLevel),
      sql`COALESCE((SELECT SUM(t.quantity_delta) FROM warehouse_inventory_transactions t WHERE t.project_id = ${projectMaterialOverrides.projectId} AND t.material_id = ${projectMaterialOverrides.materialId}), 0) < ${projectMaterialOverrides.reorderLevel}`))
    .groupBy(projectMaterialOverrides.projectId);
  for (const row of rows) out.set(row.projectId, Number(row.n));
  return out;
}

function totalsOf(items: ProjectKpis[]): KpiTotals {
  const currencies = new Set(items.map(item => item.currency));
  const single = currencies.size <= 1;
  const profits = items.flatMap(item => ("value" in item.expectedProfit && item.expectedProfit.value !== null ? [item.expectedProfit.value] : []));
  const progresses = items.flatMap(item => ("percent" in item.progress ? [item.progress.percent] : []));
  return {
    projectCount: items.length,
    currency: single ? items[0]?.currency ?? null : null,
    expectedProfit: single && profits.length ? round2(profits.reduce((total, value) => total + value, 0)) : null,
    stockValue: single && items.every(item => item.stock.value !== null) ? round2(items.reduce((total, item) => total + (item.stock.value ?? 0), 0)) : null,
    avgProgress: progresses.length ? round2(progresses.reduce((total, value) => total + value, 0) / progresses.length) : null,
    overdueActivities: items.reduce((total, item) => total + item.overdueActivities, 0),
    pendingConsultant: { inspectionRequests: items.reduce((t, i) => t + i.pendingConsultant.inspectionRequests, 0), submittals: items.reduce((t, i) => t + i.pendingConsultant.submittals, 0) },
    pendingQuality: { inspectionsAwaitingResult: items.reduce((t, i) => t + i.pendingQuality.inspectionsAwaitingResult, 0), openNcrs: items.reduce((t, i) => t + i.pendingQuality.openNcrs, 0) },
    materialsBelowReorder: items.reduce((t, i) => t + i.stock.materialsBelowReorder, 0),
    coverage: {
      progress: { withData: progresses.length },
      sources: Object.fromEntries(KPI_SOURCES.map(source => [source, { ok: items.filter(i => i.sources[source] === "ok").length, none: items.filter(i => i.sources[source] === "none").length, failed: items.filter(i => i.sources[source] === "failed").length }])) as KpiTotals["coverage"]["sources"],
    },
  };
}

const sortByCode = (items: ProjectKpis[]) => items.slice().sort((a, b) => a.code.localeCompare(b.code));

/** Level 1 — the company / board: every project, view only. A narrower assignment is refused, not narrowed. */
export async function getCompanyLevel(input: { userId: number; tenantId: string; now?: Date }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const access = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: "EXECUTIVE", permissions: ["executive.read"], requireCompanyScope: true });
  // the board level is executive.read at company scope, which reads the company's money by design (ROLE_MATRIX «الربح»)
  const items = sortByCode(await kpisFor(db, input.tenantId, Array.from(access.projectIds), input.now ?? new Date(), { seesMoney: () => true, seesProfit: () => true }));
  return { level: "company" as const, readOnly: true as const, totals: totalsOf(items), projects: items };
}

/** Level 2 — project management: the portfolio the caller's PMO assignment covers (company, portfolio, program or single projects). */
export async function getPortfolioLevel(input: { userId: number; tenantId: string; now?: Date }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const access = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: "PMO", permissions: ["pmo.read"] });
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  const items = sortByCode(await kpisFor(db, input.tenantId, Array.from(access.projectIds), input.now ?? new Date(), { seesMoney: projectId => Boolean(snapshot && projectMoneyVisible(snapshot, projectId)), seesProfit: projectId => Boolean(snapshot && projectProfitVisible(snapshot, projectId)) }));
  return { level: "portfolio" as const, totals: totalsOf(items), projects: items };
}

/** Level 3 — one project. */
export async function getProjectLevel(input: { userId: number; tenantId: string; projectId: string; now?: Date }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const access = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: "PROJECT", permissions: ["project.read", "project.manage"] });
  assertProjectInScope(access, input.projectId);
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  const [item] = await kpisFor(db, input.tenantId, [input.projectId], input.now ?? new Date(), { seesMoney: projectId => Boolean(snapshot && projectMoneyVisible(snapshot, projectId)), seesProfit: projectId => Boolean(snapshot && projectProfitVisible(snapshot, projectId)) });
  if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" });
  return { level: "project" as const, project: item, totals: totalsOf([item]) };
}

/** Level 4 — one project warehouse: stock by material (quantity, value, reorder level) and the latest movements. */
export async function getWarehouseLevel(input: { userId: number; tenantId: string; projectId: string; warehouseId: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const access = await resolveScopedAccess({ userId: input.userId, tenantId: input.tenantId, product: "PROJECT", permissions: ["project.inventory.manage", "project.read", "project.manage"] });
  assertProjectInScope(access, input.projectId);
  const [warehouse] = await db.select({ id: projectWarehouses.id, code: projectWarehouses.code, name: projectWarehouses.name, active: projectWarehouses.active }).from(projectWarehouses)
    .where(and(eq(projectWarehouses.id, input.warehouseId), eq(projectWarehouses.tenantId, input.tenantId), eq(projectWarehouses.projectId, input.projectId))).limit(1);
  if (!warehouse) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_WAREHOUSE_NOT_FOUND" });
  const stock = await db.select({
    materialId: warehouseInventoryTransactions.materialId, code: materialMasters.code, description: materialMasters.description, unit: materialMasters.unitOfMeasure,
    quantity: sql<string>`COALESCE(SUM(${warehouseInventoryTransactions.quantityDelta}), 0)`, value: sql<string>`COALESCE(SUM(${warehouseInventoryTransactions.valueDelta}), 0)`,
  }).from(warehouseInventoryTransactions).innerJoin(materialMasters, eq(materialMasters.id, warehouseInventoryTransactions.materialId))
    .where(and(eq(warehouseInventoryTransactions.tenantId, input.tenantId), eq(warehouseInventoryTransactions.projectId, input.projectId), eq(warehouseInventoryTransactions.warehouseId, input.warehouseId)))
    .groupBy(warehouseInventoryTransactions.materialId, materialMasters.code, materialMasters.description, materialMasters.unitOfMeasure).orderBy(materialMasters.code);
  const reorder = new Map((await db.select({ materialId: projectMaterialOverrides.materialId, level: projectMaterialOverrides.reorderLevel }).from(projectMaterialOverrides)
    .where(and(eq(projectMaterialOverrides.tenantId, input.tenantId), eq(projectMaterialOverrides.projectId, input.projectId)))).map(row => [row.materialId, row.level === null ? null : Number(row.level)]));
  const lines = stock.map(row => { const quantity = Number(row.quantity); const level = reorder.get(row.materialId) ?? null; return { materialId: row.materialId, code: row.code, description: row.description, unit: row.unit, quantity, value: round2(Math.max(0, Number(row.value))), reorderLevel: level, belowReorder: level !== null && quantity < level }; });
  const movements = await db.select({ id: warehouseInventoryTransactions.id, materialId: warehouseInventoryTransactions.materialId, transactionType: warehouseInventoryTransactions.transactionType, quantityDelta: warehouseInventoryTransactions.quantityDelta, valueDelta: warehouseInventoryTransactions.valueDelta, occurredAt: warehouseInventoryTransactions.occurredAt, referenceNumber: warehouseInventoryTransactions.referenceNumber })
    .from(warehouseInventoryTransactions).where(and(eq(warehouseInventoryTransactions.tenantId, input.tenantId), eq(warehouseInventoryTransactions.projectId, input.projectId), eq(warehouseInventoryTransactions.warehouseId, input.warehouseId)))
    .orderBy(sql`${warehouseInventoryTransactions.occurredAt} DESC`).limit(20);
  // Q-32 (adviser 18-11): the warehouse keeper sees quantities; the value is for the project-money readers.
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  const seesMoney = snapshot ? inventoryMoneyVisible(snapshot, input.projectId) : false;
  return {
    level: "warehouse" as const, warehouse, moneyVisible: seesMoney,
    totals: { materials: lines.length, stockValue: seesMoney ? round2(lines.reduce((total, line) => total + line.value, 0)) : null, materialsBelowReorder: lines.filter(line => line.belowReorder).length },
    stock: lines.map(line => ({ ...line, value: seesMoney ? line.value : null })), recentMovements: movements.map(item => ({ ...item, quantityDelta: Number(item.quantityDelta), valueDelta: seesMoney && item.valueDelta !== null ? Number(item.valueDelta) : null })),
  };
}
