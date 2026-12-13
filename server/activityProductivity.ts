// Productivity of labour and equipment per activity (owner's order 10-12 09:34): read from the daily reports the figures count (reportCounting.ts), linked by
// the activity of each report — the work lines' executed quantity, and the labour and equipment lines (count × hours) recorded «for this activity».
// The arithmetic is shared/activityProductivity.ts. Read with project.pmc.read, the unit and targets set with project.pmc.manage, both through pmcGate
// (the PMC licence, the permission at project scope, the project inside the company); every query by company and project.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { activityProductivitySettings, auditLogs, pmcActivityDefinitions, pmcBlocks, pmcUnits, siteDailyReportLines, siteDailyReports } from "../drizzle/schema";
import { MEASURE_UNITS, productivityRows, type MeasureUnit, type ProductivityPair } from "../shared/activityProductivity";
import { mine } from "./pmcService";
import { countedReportCondition } from "./reportCounting";
import { pmcGate, type Scope } from "./wo22Shared";

const number = (value: string | number | null) => (value === null ? null : Number(value));

export async function getActivityProductivityReport(input: Scope & { from: string; to: string; blockCode?: string; activityCode?: string; activityCodes?: string[] }) {
  const db = await pmcGate(input, "project.pmc.read");
  if (input.from > input.to) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PRODUCTIVITY_PERIOD_INVALID" });
  const counted = await countedReportCondition(db, input.tenantId);
  const inPeriod = and(mine(siteDailyReports, input), counted, sql`${siteDailyReports.reportDate} >= ${input.from}`, sql`${siteDailyReports.reportDate} <= ${input.to}`);
  const [lines, definitions, blocks, settings] = await Promise.all([
    db.select({ reportId: siteDailyReportLines.reportId, date: sql<string>`${siteDailyReports.reportDate}::text`, lineType: siteDailyReportLines.lineType, activityCode: pmcActivityDefinitions.code,
      quantity: siteDailyReportLines.quantity, hours: siteDailyReportLines.hours, actualQuantity: siteDailyReportLines.actualQuantity, blockCode: pmcBlocks.code })
      .from(siteDailyReportLines)
      .innerJoin(siteDailyReports, eq(siteDailyReports.id, siteDailyReportLines.reportId))
      .innerJoin(pmcActivityDefinitions, and(eq(pmcActivityDefinitions.id, siteDailyReportLines.pmcActivityDefinitionId), mine(pmcActivityDefinitions, input)))
      .leftJoin(pmcUnits, and(eq(pmcUnits.id, siteDailyReportLines.pmcUnitId), mine(pmcUnits, input)))
      .leftJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), mine(pmcBlocks, input)))
      .where(and(inPeriod, mine(siteDailyReportLines, input))),
    db.select({ code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, input)).orderBy(asc(pmcActivityDefinitions.code)),
    db.select({ code: pmcBlocks.code }).from(pmcBlocks).where(mine(pmcBlocks, input)).orderBy(asc(pmcBlocks.code)),
    db.select({ activityCode: activityProductivitySettings.activityCode, measureUnit: activityProductivitySettings.measureUnit, labourTarget: activityProductivitySettings.labourTarget, equipmentTarget: activityProductivitySettings.equipmentTarget })
      .from(activityProductivitySettings).where(mine(activityProductivitySettings, input)),
  ]);
  // one pair per (report, activity code): the quantity of its work lines, and count × hours of its labour and equipment lines
  const pairs = new Map<string, ProductivityPair>();
  for (const line of lines) {
    const key = `${line.reportId}|${line.activityCode}`;
    const pair = pairs.get(key) ?? { reportId: line.reportId, date: line.date, activityCode: line.activityCode, quantity: null, labourHours: null, equipmentHours: null, blocks: [] };
    pairs.set(key, pair);
    if (line.lineType === "work") {
      const quantity = number(line.actualQuantity);
      if (quantity !== null) { pair.quantity = (pair.quantity ?? 0) + quantity; if (line.blockCode && !pair.blocks.includes(line.blockCode)) pair.blocks.push(line.blockCode); }
    } else {
      const count = number(line.quantity), hours = number(line.hours);
      if (count !== null && hours !== null) { if (line.lineType === "labour") pair.labourHours = (pair.labourHours ?? 0) + count * hours; else pair.equipmentHours = (pair.equipmentHours ?? 0) + count * hours; }
    }
  }
  // a code is one activity across the villa models: the first name for it is the one shown
  const names = new Map<string, { code: string; name: string; nameEn: string | null }>();
  for (const definition of definitions) if (!names.has(definition.code)) names.set(definition.code, definition);
  const settingRows = settings.map(row => ({ activityCode: row.activityCode, measureUnit: row.measureUnit as MeasureUnit, labourTarget: number(row.labourTarget), equipmentTarget: number(row.equipmentTarget) }));
  const rows = productivityRows(Array.from(pairs.values()), settingRows, { blockCode: input.blockCode, activityCode: input.activityCode, activityCodes: input.activityCodes });
  return {
    from: input.from, to: input.to, blockCode: input.blockCode ?? null, activityCode: input.activityCode ?? null, activityCodes: input.activityCodes ?? null,
    rows: rows.map(row => ({ ...row, name: names.get(row.activityCode)?.name ?? row.activityCode, nameEn: names.get(row.activityCode)?.nameEn ?? null })),
    activities: Array.from(names.values()), blocks: blocks.map(block => block.code), settings: settingRows,
  };
}

/**
 * Q-98 (3): the counted daily reports that hold a quantity of each activity code (any date). Their quantities were written in the activity's unit of the
 * time, so changing that unit is confirmed (the page) or refused (an import), never silent. `db` may be a transaction.
 */
export async function reportsWithQuantityByCode(db: Awaited<ReturnType<typeof pmcGate>>, input: { tenantId: string; projectId: string }, codes?: string[]): Promise<Map<string, number>> {
  if (codes && codes.length === 0) return new Map();
  const counted = await countedReportCondition(db, input.tenantId);
  const rows = await db.select({ code: pmcActivityDefinitions.code, reports: sql<number>`count(distinct ${siteDailyReports.id})::int` })
    .from(siteDailyReportLines)
    .innerJoin(siteDailyReports, eq(siteDailyReports.id, siteDailyReportLines.reportId))
    .innerJoin(pmcActivityDefinitions, and(eq(pmcActivityDefinitions.id, siteDailyReportLines.pmcActivityDefinitionId), mine(pmcActivityDefinitions, input)))
    .where(and(mine(siteDailyReports, input), counted, mine(siteDailyReportLines, input), eq(siteDailyReportLines.lineType, "work"), sql`${siteDailyReportLines.actualQuantity} IS NOT NULL`,
      ...(codes ? [inArray(pmcActivityDefinitions.code, codes)] : [])))
    .groupBy(pmcActivityDefinitions.code);
  return new Map(rows.map(row => [row.code, Number(row.reports)]));
}

/**
 * The unit an activity's quantity is measured in and its targets per labour hour and per equipment hour. One row per activity code; audited. Q-98 (3): changing
 * the unit of an activity that already has quantities in counted daily reports needs `confirmUnitChange` (refused with the code otherwise); the audit row
 * then says the unit it changed from and how many reports were written in it.
 */
export async function saveActivityProductivitySetting(input: Scope & { activityCode: string; measureUnit: MeasureUnit; labourTarget: number | null; equipmentTarget: number | null; confirmUnitChange?: boolean }) {
  const db = await pmcGate(input, "project.pmc.manage");
  const valid = (target: number | null) => target === null || (Number.isFinite(target) && target > 0);
  if (!MEASURE_UNITS.includes(input.measureUnit) || !valid(input.labourTarget) || !valid(input.equipmentTarget)) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PRODUCTIVITY_SETTING_INVALID" });
  const [definition] = await db.select({ id: pmcActivityDefinitions.id }).from(pmcActivityDefinitions).where(and(mine(pmcActivityDefinitions, input), eq(pmcActivityDefinitions.code, input.activityCode))).limit(1);
  if (!definition) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PRODUCTIVITY_ACTIVITY_NOT_FOUND" });
  const values = { measureUnit: input.measureUnit, labourTarget: input.labourTarget === null ? null : String(input.labourTarget), equipmentTarget: input.equipmentTarget === null ? null : String(input.equipmentTarget), updatedByUserId: input.userId };
  return db.transaction(async tx => {
    const [existing] = await tx.select({ id: activityProductivitySettings.id, measureUnit: activityProductivitySettings.measureUnit }).from(activityProductivitySettings).where(and(mine(activityProductivitySettings, input), eq(activityProductivitySettings.activityCode, input.activityCode))).for("update");
    const unitChange = existing && existing.measureUnit !== input.measureUnit ? { from: existing.measureUnit, reports: (await reportsWithQuantityByCode(tx as never, input, [input.activityCode])).get(input.activityCode) ?? 0 } : null;
    if (unitChange && unitChange.reports > 0 && !input.confirmUnitChange) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PRODUCTIVITY_UNIT_CHANGE_NEEDS_CONFIRM" });
    const id = existing?.id ?? randomUUID();
    if (existing) await tx.update(activityProductivitySettings).set(values).where(and(mine(activityProductivitySettings, input), eq(activityProductivitySettings.id, id)));
    else await tx.insert(activityProductivitySettings).values({ id, tenantId: input.tenantId, projectId: input.projectId, activityCode: input.activityCode, ...values });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.productivity_setting_saved", entityType: "activity_productivity_setting", entityId: id,
      metadata: JSON.stringify({ projectId: input.projectId, activityCode: input.activityCode, measureUnit: input.measureUnit, labourTarget: input.labourTarget, equipmentTarget: input.equipmentTarget, ...(unitChange ? { unitChangedFrom: unitChange.from, reportsInPreviousUnit: unitChange.reports } : {}) }) });
    return { id, activityCode: input.activityCode, measureUnit: input.measureUnit, labourTarget: input.labourTarget, equipmentTarget: input.equipmentTarget };
  });
}
