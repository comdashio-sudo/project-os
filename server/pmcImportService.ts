// Import of PMC data from files, in two steps so that nothing is saved until a
// person has read the validation report: `analyze` writes nothing; `confirm`
// re-reads the same bytes (checked against the hash the person approved),
// re-checks them against the project as it is now, and applies the plan in one
// transaction. Re-importing a file the project already holds changes nothing.
import { cellsWithoutAcceptedInspection, loadTenantPolicy, ncrAcceptanceVerdict } from "./qualityGate";
import { createHash } from "node:crypto";
import { refreshStatisticsAfterBulkLoad } from "./bulkLoadStats";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { headerOverlap, headerSignature, PROFILE_MATCH } from "./domain/importProfiles";
import { syncPmcProgressToEvm } from "./pmcEvmBridge";
import { readCustomFields, readCustomValues } from "./customFieldsRead";
import {
  auditLogs,
  importSourceProfiles,
  memberships,
  pmcActivityDefinitions,
  pmcActivityGroups,
  pmcActivityStages,
  activityProductivitySettings,
  pmcBaselines,
  pmcBlocks,
  pmcInspectionRequestUnits,
  pmcInspectionRequests,
  pmcInspectionSteps,
  pmcUnitActivityHistory,
  pmcUnitActivityProgress,
  pmcUnits,
  customFieldValues,
  pmcVerificationStatuses,
  pmcZones,
  users,
  wbsItems,
} from "../drizzle/schema";
import { assertProjectWithinTenant, assertTenantFeatureAccess, ensureDefaultCommercialCatalog, getDb } from "./db";
import {
  monthStart,
  parsePmcImportFile,
  PMC_IMPORT_KINDS,
  pmcDateReading,
  pmcDefinitionKey,
  planBaseline,
  planBaselineDates,
  planCatalog,
  weightsToCatalogRows,
  planLocations,
  planRequests,
  planProductivityTargets,
  type ProductivityUnit,
  planStatus,
  type PmcImportCounts,
  type PmcImportError,
  type ParsedFile,
  type PmcImportKind,
  type PmcStatus,
  type PmcImportEdits,
  type PmcAppliedEdit,
  type PmcTotalCheck,
  effectCounts, type PmcRowEffect,
} from "./domain/pmcImport";
import { lockProjectCells, PMC_INSPECTION_STEPS } from "./pmcService";
import { reportsWithQuantityByCode } from "./activityProductivity";

export type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Scope = { userId: number; tenantId: string; projectId: string };
/** The note a status import writes on each history row: «import» (or «import (historical)»), followed by the import's id when it came through the import log. */
export const pmcImportNote = (historical: boolean, importId?: string) => `${historical ? "import (historical)" : "import"}${importId ? ` ${importId}` : ""}`;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_REPORTED_ERRORS = 200;
const CHUNK = 500;
const chunks = <T,>(items: T[], size = CHUNK) => Array.from({ length: Math.ceil(items.length / size) }, (_unused, index) => items.slice(index * size, (index + 1) * size));
const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, input: Scope) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));

export type PmcImportReport = {
  kind: PmcImportKind;
  fileHash: string;
  totalRows: number;
  errorCount: number;
  errors: PmcImportError[];
  counts: PmcImportCounts;
  details: Record<string, unknown>;
  canConfirm: boolean;
};

export type Prepared = { report: PmcImportReport; apply: ((tx: Tx) => Promise<void>) | null; /** Q-66 (6): the file's headers and the profile it was read with, for remembering a choice */ source?: { headers: string[]; rememberedId: string | null } };

/** 210-5: «historical» is a property of a status file (cells completed before the platform); any other kind asked for it is refused, never read with it dropped. */
export function assertHistoricalKind(kind: PmcImportKind, historical: boolean | undefined) {
  if (historical && kind !== "status") throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PMC_IMPORT_HISTORICAL_STATUS_ONLY" });
}

export async function authorize(input: Scope) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  await ensureDefaultCommercialCatalog(db);
  await assertTenantFeatureAccess({ userId: input.userId, tenantId: input.tenantId, product: "PROJECT", permission: "project.pmc.manage", featureCode: "PMC", scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  return db;
}

function decode(base64: string) {
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.length > MAX_BYTES) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_IMPORT_FILE_INVALID" });
  return { bytes, fileHash: createHash("sha256").update(bytes).digest("hex") };
}

const reportOf = (kind: PmcImportKind, fileHash: string, totalRows: number, errors: PmcImportError[], counts: PmcImportCounts, details: Record<string, unknown> = {}): PmcImportReport => {
  return { kind, fileHash, totalRows, errorCount: errors.length, errors: errors.slice(0, MAX_REPORTED_ERRORS), counts, details, canConfirm: errors.length === 0 && counts.create + counts.update + (counts.dateCorrected ?? 0) > 0 };
};

/** Q-96: the rows' effects for the preview — the sheet that was read, the counts, and the rows themselves (the first MAX_EFFECT_ROWS; a row that changes nothing is
 *  left out of the list once the list is long, so the rows that matter are the ones shown). */
const MAX_EFFECT_ROWS = 500;
function effectsDetail(parsed: ParsedFile, effects: PmcRowEffect[]) {
  const sheet = parsed.sheetName ?? parsed.notes?.sheets?.find(item => item.read)?.name ?? null;
  const counts = effectCounts(effects);
  const shown = effects.length > MAX_EFFECT_ROWS ? effects.filter(item => item.effect !== "unchanged").slice(0, MAX_EFFECT_ROWS) : effects;
  return { effects: { sheet, counts, total: effects.length, rows: shown, truncated: shown.length < effects.length } };
}

/**
 * Q-66 (6): the company's memory of its own files — when a person chose the columns of a PMC file (the mapping override) and the import was confirmed, that
 * choice is kept for this company and this kind under the file's header signature (import_source_profiles, kind «pmc_<kind>», never listed among the job
 * importer's templates). A later file of the same shape whose columns the reader could not settle by name alone is read with the remembered choice — said in
 * the report — and the person can still change it. A file the reader understands by itself is never read differently because of a profile.
 */
export const pmcProfileKind = (kind: PmcImportKind) => `pmc_${kind}`;
async function rememberedMapping(db: Db, tenantId: string, kind: PmcImportKind, headers: string[]): Promise<{ id: string; name: string; map: Record<string, string> } | null> {
  const mine = headerSignature(headers);
  if (!mine.length) return null;
  const profiles = await db.select({ id: importSourceProfiles.id, name: importSourceProfiles.name, headerSignature: importSourceProfiles.headerSignature, columnMapJson: importSourceProfiles.columnMapJson })
    .from(importSourceProfiles).where(and(eq(importSourceProfiles.tenantId, tenantId), eq(importSourceProfiles.kind, pmcProfileKind(kind))));
  let best: { id: string; name: string; map: Record<string, string>; score: number } | null = null;
  for (const profile of profiles) {
    let signature: string[]; let map: Record<string, string>;
    try { signature = JSON.parse(profile.headerSignature); map = JSON.parse(profile.columnMapJson); } catch { continue; }
    const score = headerOverlap(mine, signature);
    if (score >= PROFILE_MATCH && (!best || score > best.score)) best = { id: profile.id, name: profile.name, map, score };
  }
  if (!best) return null;
  // only the choices whose column this file has (a header the file lacks is not carried over)
  const offered = new Set(headers);
  const map = Object.fromEntries(Object.entries(best.map).filter(([, header]) => header === "ignore" || offered.has(header)));
  return Object.keys(map).length ? { id: best.id, name: best.name, map } : null;
}

/**
 * The reading of a PMC file every path shares — the analysis, the write and the review grid (Q-66 batch 1) — so the grid never shows a reading the import
 * does not use. `previewLimit`: how many rows the preview classes (the grid reads them all).
 */
async function readPmcFile(db: Db, input: Scope & { kind: PmcImportKind; format: "xlsx" | "csv"; bytes: Uint8Array; mappingOverride?: Record<string, string>; edits?: PmcImportEdits; previewLimit?: number }) {
  // Q-81 (4): the company's own unit columns, read by the locations import beside the template's
  const customFields = input.kind === "locations" ? await readCustomFields(db, input, "unit") : [];
  const read = (mappingOverride?: Record<string, string>) => parsePmcImportFile({ kind: input.kind, format: input.format, bytes: input.bytes, mappingOverride, edits: input.edits, ...(customFields.length ? { customFields } : {}), ...(input.previewLimit !== undefined ? { previewLimit: input.previewLimit } : {}) });
  let parsed = await read(input.mappingOverride);
  // Q-66 (6): columns the reader could not settle by name, in a file of a shape this company has mapped before → read with that remembered choice, when it reads better
  let remembered: { id: string; name: string; map: Record<string, string> } | null = null;
  if (!input.mappingOverride && parsed.errors.length && parsed.columns?.headers.length) {
    const found = await rememberedMapping(db, input.tenantId, input.kind, parsed.columns.headers);
    if (found) {
      const again = await read(found.map);
      if (again.errors.length < parsed.errors.length) { parsed = again; remembered = found; }
    }
  }
  return { parsed, remembered };
}

async function prepare(db: Db, input: Scope & { kind: PmcImportKind; format: "xlsx" | "csv"; mappingOverride?: Record<string, string>; edits?: PmcImportEdits; historical?: boolean; correctDates?: boolean; importId?: string } & ({ base64: string } | { bytes: Buffer })): Promise<Prepared> {
  // `bytes`: the file came through the direct-upload path (a signed URL, up to MAX_DIRECT_UPLOAD_BYTES), so it was size-checked there and is not limited to a request body.
  const { bytes, fileHash } = "bytes" in input ? { bytes: input.bytes, fileHash: createHash("sha256").update(input.bytes).digest("hex") } : decode(input.base64);
  const { parsed, remembered } = await readPmcFile(db, { ...input, bytes });
  const none: PmcImportCounts = { create: 0, update: 0, unchanged: 0 };
  // Q-31 (P0-02): the report says which column each field was read from (and whether a person chose it), so the screen can show it and offer to change it
  const columns = { ...(parsed.columns ? { columns: parsed.columns } : {}), ...(remembered ? { rememberedMapping: { name: remembered.name, fields: Object.keys(remembered.map).filter(key => key !== "__others__") } } : {}) };
  if (parsed.errors.length) return { report: reportOf(input.kind, fileHash, 0, parsed.errors, none, columns), apply: null };
  const prepared = await prepareRows(db, input, parsed, fileHash);
  // what the reader did quietly is said in the report too: totals lines skipped, sections filled down (Q-31 review of #370, Q-47)
  // Q-48: and the columns no field reads, with a few of their values, so a person sees each was seen and left aside
  const notes = parsed.notes && (parsed.notes.skippedTotals || parsed.notes.filledDown || parsed.notes.ignoredColumns?.length || parsed.notes.edits?.length || parsed.notes.replaced?.length || parsed.notes.ignoredRows?.length || parsed.notes.readRows?.length || parsed.notes.preview?.length || parsed.notes.outlineHeadings) ? parsed.notes : {};
  // Q-66 (4): how the file's numeric dates were read (day or month first), said in the report
  const dateReading = pmcDateReading(input.kind, parsed.rows);
  return { ...prepared, report: { ...prepared.report, details: { ...prepared.report.details, ...columns, ...notes, ...(dateReading ? { dateOrder: dateReading } : {}) } }, source: { headers: parsed.columns?.headers ?? parsed.headers, rememberedId: remembered?.id ?? null } };
}

/** The checks and the plan for rows that are already read (a file's rows, or the rows a unit-completion matrix was turned into). `db` may be a transaction: later kinds then see what earlier ones wrote. */
export async function prepareRows(db: Db, input: Scope & { kind: PmcImportKind; totalTolerance?: number;
  /** 210-5: a status file of work finished before the platform — its completions are not held by the quality block, and every cell it writes is marked historical */
  historical?: boolean;
  /** owner's order 06-12 10:02: re-date in place the steps an earlier import wrote (chosen on the screen; a monthly file never does this) */
  correctDates?: boolean;
  /** I3 04-12 17:38 (4): the import log's id, written into each status history row («import <id>») so the import can be undone exactly */
  importId?: string;
  /** Q-66 (grid; review of #590, B): the review grid needs every reason, not the first MAX_REPORTED_ERRORS the stored report keeps. The caller that wants them
   *  passes its own list (an explicit sink, not a store carried across awaits); each report made here adds its full list of reasons to it. */
  errorsSink?: PmcImportError[][] }, parsed: ParsedFile, fileHash: string): Promise<Prepared> {
  // every report of this preparation also hands its whole list of reasons to the caller's sink
  const report = (...args: Parameters<typeof reportOf>) => { input.errorsSink?.push(args[3]); return reportOf(...args); };
  const total = parsed.rows.length;
  const scope = input;

  // Q-98 (2): the activities' productivity targets — one setting per activity code, saved as the productivity page saves them (activity_productivity_settings)
  if (input.kind === "productivityTargets") {
    const [definitions, stored] = await Promise.all([
      db.selectDistinct({ code: pmcActivityDefinitions.code }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, scope)),
      db.select({ id: activityProductivitySettings.id, activityCode: activityProductivitySettings.activityCode, measureUnit: activityProductivitySettings.measureUnit, labourTarget: activityProductivitySettings.labourTarget, equipmentTarget: activityProductivitySettings.equipmentTarget })
        .from(activityProductivitySettings).where(mine(activityProductivitySettings, scope)),
    ]);
    const reportsWithQuantity = await reportsWithQuantityByCode(db as never, scope);
    const plan = planProductivityTargets(parsed.rows, {
      activities: new Set(definitions.map(row => row.code)), reportsWithQuantity,
      stored: new Map(stored.map(row => [row.activityCode, { id: row.id, measureUnit: row.measureUnit as ProductivityUnit, labourTarget: row.labourTarget === null ? null : Number(row.labourTarget), equipmentTarget: row.equipmentTarget === null ? null : Number(row.equipmentTarget) }])),
    });
    if (plan.errors.length) return { report: report("productivityTargets", fileHash, total, plan.errors, plan.counts, effectsDetail(parsed, plan.effects)), apply: null };
    const decimal = (value: number | null) => (value === null ? null : String(value));
    return {
      report: report("productivityTargets", fileHash, total, [], plan.counts, effectsDetail(parsed, plan.effects)),
      apply: async tx => {
        for (const batch of chunks(plan.creates)) await tx.insert(activityProductivitySettings).values(batch.map(row => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, activityCode: row.activityCode, measureUnit: row.measureUnit, labourTarget: decimal(row.labourTarget), equipmentTarget: decimal(row.equipmentTarget), updatedByUserId: input.userId })));
        for (const row of plan.updates) await tx.update(activityProductivitySettings).set({ measureUnit: row.measureUnit, labourTarget: decimal(row.labourTarget), equipmentTarget: decimal(row.equipmentTarget), updatedByUserId: input.userId }).where(and(mine(activityProductivitySettings, scope), eq(activityProductivitySettings.id, row.id)));
      },
    };
  }

  // Q-3: the owner's weights table becomes catalogue rows (every model the villas use when the table names none) and is checked and saved by the catalogue's rules
  if (input.kind === "weights") {
    const models = (await db.selectDistinct({ modelCode: pmcUnits.modelCode }).from(pmcUnits).where(mine(pmcUnits, scope))).map(row => row.modelCode).sort();
    const translated = weightsToCatalogRows(parsed.rows, models, parsed.notes?.fileTotals ?? []);
    // Q-56 (5): a file with no activity-code column names its activities by their names, and the codes made from those names are not the codes an
    // earlier file saved (the owner's original carries «WIR.3.1.1»…, his edited copy none) — so every saved activity read as «omitted» and the whole file
    // was refused. Such a row takes the saved code of the activity of the same model with the same name (only where exactly one has it): a re-import
    // updates the activities instead of dropping them. A file that writes its codes is read as written; an activity with no saved twin is new.
    if (!parsed.rows.some(row => String(row.cells.activityCode ?? "").trim())) {
      const saved = await db.select({ modelCode: pmcActivityDefinitions.modelCode, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, scope));
      const byName = new Map<string, string[]>();
      for (const definition of saved) { const key = `${definition.modelCode}\u0000${definition.name.trim()}`; byName.set(key, [...(byName.get(key) ?? []), definition.code]); }
      for (const row of translated.rows) {
        const codes = byName.get(`${String(row.cells.modelCode ?? "")}\u0000${String(row.cells.activityName ?? "").trim()}`);
        if (codes?.length === 1) row.cells.activityCode = codes[0];
      }
    }
    // Q-50 batch 5a: the file's own totals line against the sum read (said in the report, never a block: the 100% rule per model decides)
    const extra = { ignoredZeroWeight: translated.ignoredZeroWeight, scaledFromFractions: translated.scaledFromFractions, unitModels: models, ...(translated.totalChecks.length ? { totalChecks: translated.totalChecks } : {}) };
    if (translated.errors.length) return { report: report("weights", fileHash, total, translated.errors, { create: 0, update: 0, unchanged: 0 }, extra), apply: null };
    // Q-47 (owner decision 18-11): a weights total of 99.99–100.01 (rounded for display) is accepted as 100, and the report names those models
    const prepared = await prepareRows(db, { ...input, kind: "catalog", totalTolerance: 0.01 }, { headers: parsed.headers, rows: translated.rows, errors: [] }, fileHash);
    const planned = (prepared.report.details as { models?: Array<{ modelCode: string; totalWeight: number }> } | undefined)?.models ?? [];
    const roundedTotals = planned.filter(model => Math.abs(model.totalWeight - 100) > 0.0001).map(model => ({ modelCode: model.modelCode, totalWeight: model.totalWeight }));
    return { ...prepared, report: { ...prepared.report, kind: "weights", totalRows: total, details: { ...prepared.report.details, ...extra, ...(roundedTotals.length ? { roundedTotals } : {}) } } };
  }

  if (input.kind === "locations") {
    const [zones, blocks, units] = await Promise.all([
      db.select({ id: pmcZones.id, code: pmcZones.code }).from(pmcZones).where(mine(pmcZones, scope)),
      db.select({ id: pmcBlocks.id, code: pmcBlocks.code, zoneId: pmcBlocks.zoneId }).from(pmcBlocks).where(mine(pmcBlocks, scope)),
      db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, blockId: pmcUnits.blockId, modelCode: pmcUnits.modelCode, saleStatus: pmcUnits.saleStatus, unitWeight: pmcUnits.unitWeight, phase: pmcUnits.phase, package: pmcUnits.package, isMockup: pmcUnits.isMockup }).from(pmcUnits).where(mine(pmcUnits, scope)),
    ]);
    const zoneById = new Map(zones.map(zone => [zone.id, zone.code]));
    const blockById = new Map(blocks.map(block => [block.id, block.code]));
    const plan = planLocations(parsed.rows, {
      zones: new Map(zones.map(zone => [zone.code, { id: zone.id }])),
      blocks: new Map(blocks.map(block => [block.code, { id: block.id, zoneCode: zoneById.get(block.zoneId) ?? "" }])),
      units: new Map(units.map(unit => [unit.unitNumber, { id: unit.id, blockCode: blockById.get(unit.blockId) ?? "", modelCode: unit.modelCode, saleStatus: unit.saleStatus, unitWeight: Number(unit.unitWeight), phase: unit.phase, package: unit.package, isMockup: unit.isMockup }])),
    });
    // Q-81 (4): an existing unit whose own columns change in this file is a change too (otherwise a file that only fills those columns has «nothing to confirm»)
    const customRows = parsed.rows.filter(row => row.cells.__custom);
    if (customRows.length && !plan.errors.length) {
      const unitByNumber = new Map(units.map(unit => [unit.unitNumber, unit.id]));
      const updated = new Set(plan.updatedUnits.map(unit => unit.id));
      const touched = customRows.map(row => unitByNumber.get(Number(row.cells.unitNumber))).filter((id): id is string => Boolean(id) && !updated.has(id!));
      const stored = touched.length ? await readCustomValues(db, scope, Array.from(new Set(customRows.flatMap(row => Object.keys(row.cells.__custom as Record<string, string>))))) : new Map<string, Record<string, string>>();
      const changed = new Set(customRows.flatMap(row => { const id = unitByNumber.get(Number(row.cells.unitNumber)); if (!id || updated.has(id)) return []; const own = stored.get(id) ?? {}; return Object.entries(row.cells.__custom as Record<string, string>).some(([fieldId, value]) => own[fieldId] !== value) ? [id] : []; }));
      if (changed.size) plan.counts = { ...plan.counts, update: plan.counts.update + changed.size, unchanged: Math.max(0, plan.counts.unchanged - changed.size) };
    }
    // Q-81 (4) above may have turned unchanged rows into modified ones (their own columns changed): the row effects say the same
    if (customRows.length) {
      const unitByNumber = new Map(units.map(unit => [unit.unitNumber, unit.id]));
      const updated = new Set(plan.updatedUnits.map(unit => unit.id));
      const stored = await readCustomValues(db, scope, Array.from(new Set(customRows.flatMap(row => Object.keys(row.cells.__custom as Record<string, string>)))));
      for (const row of customRows) {
        const id = unitByNumber.get(Number(row.cells.unitNumber)); if (!id || updated.has(id)) continue;
        const own = stored.get(id) ?? {};
        const changed = Object.entries(row.cells.__custom as Record<string, string>).filter(([field, value]) => value !== "" && own[field] !== value);
        const effect = plan.effects.find(item => item.row === row.rowNumber);
        if (changed.length && effect?.effect === "unchanged") { effect.effect = "modified"; effect.detail = changed.map(([field, value]) => `${field}: ${own[field] ?? "—"} → ${value}`).join(" · "); }
      }
    }
    const details = { zones: plan.newZones.length, blocks: plan.newBlocks.length, ...effectsDetail(parsed, plan.effects) };
    // Q-81 (4): a unit column's value that does not fit its type is a row error, beside the plan's own (the row and the column named)
    const rowErrors = [...plan.errors, ...(parsed.customErrors ?? [])].sort((a, b) => a.rowNumber - b.rowNumber);
    if (rowErrors.length) return { report: report("locations", fileHash, total, rowErrors, plan.counts, details), apply: null };
    return {
      report: report("locations", fileHash, total, [], plan.counts, details),
      apply: async tx => {
        const zoneIds = new Map(zones.map(zone => [zone.code, zone.id]));
        const blockIds = new Map(blocks.map(block => [block.code, block.id]));
        for (const zone of plan.newZones) { const id = crypto.randomUUID(); zoneIds.set(zone.code, id); await tx.insert(pmcZones).values({ id, tenantId: input.tenantId, projectId: input.projectId, code: zone.code, name: zone.name }); }
        for (const block of plan.newBlocks) { const id = crypto.randomUUID(); blockIds.set(block.code, id); await tx.insert(pmcBlocks).values({ id, tenantId: input.tenantId, projectId: input.projectId, zoneId: zoneIds.get(block.zoneCode)!, code: block.code, name: block.name }); }
        for (const batch of chunks(plan.newUnits)) await tx.insert(pmcUnits).values(batch.map(unit => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, blockId: blockIds.get(unit.blockCode)!, unitNumber: unit.unitNumber, modelCode: unit.modelCode, saleStatus: unit.saleStatus, unitWeight: String(unit.unitWeight), phase: unit.phase, package: unit.package, isMockup: unit.isMockup })));
        for (const unit of plan.updatedUnits) await tx.update(pmcUnits).set({ saleStatus: unit.saleStatus, unitWeight: String(unit.unitWeight), phase: unit.phase, package: unit.package, isMockup: unit.isMockup }).where(and(eq(pmcUnits.id, unit.id), eq(pmcUnits.tenantId, input.tenantId), eq(pmcUnits.projectId, input.projectId)));
        // Q-81 (4): the company's own unit columns read on each row, written in this same transaction (a newer value replaces the older; an empty cell leaves it)
        const withCustom = parsed.rows.filter(row => row.cells.__custom && Number.isFinite(Number(row.cells.unitNumber)));
        if (withCustom.length) {
          const numbers = Array.from(new Set(withCustom.map(row => Number(row.cells.unitNumber))));
          const ids = new Map<number, string>();
          for (const batch of chunks(numbers)) for (const unit of await tx.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber }).from(pmcUnits).where(and(eq(pmcUnits.tenantId, input.tenantId), eq(pmcUnits.projectId, input.projectId), inArray(pmcUnits.unitNumber, batch)))) ids.set(unit.unitNumber, unit.id);
          const values = withCustom.flatMap(row => { const unitId = ids.get(Number(row.cells.unitNumber)); return unitId ? Object.entries(row.cells.__custom as Record<string, string>).map(([fieldId, value]) => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, fieldId, entityId: unitId, value })) : []; });
          for (const batch of chunks(values)) await tx.insert(customFieldValues).values(batch).onConflictDoUpdate({ target: [customFieldValues.fieldId, customFieldValues.entityId], set: { value: sql`excluded.value`, updatedAt: new Date() }, setWhere: and(eq(customFieldValues.tenantId, input.tenantId), eq(customFieldValues.projectId, input.projectId)) });
        }
      },
    };
  }

  if (input.kind === "catalog") {
    const [groups, stages, definitions, wbs] = await Promise.all([
      db.select({ id: pmcActivityGroups.id, code: pmcActivityGroups.code, nameEn: pmcActivityGroups.nameEn }).from(pmcActivityGroups).where(mine(pmcActivityGroups, scope)),
      db.select({ id: pmcActivityStages.id, code: pmcActivityStages.code, groupId: pmcActivityStages.groupId, nameEn: pmcActivityStages.nameEn }).from(pmcActivityStages).where(mine(pmcActivityStages, scope)),
      db.select({ id: pmcActivityDefinitions.id, modelCode: pmcActivityDefinitions.modelCode, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn, weightPercent: pmcActivityDefinitions.weightPercent, groupId: pmcActivityDefinitions.groupId, stageId: pmcActivityDefinitions.stageId, wbsItemId: pmcActivityDefinitions.wbsItemId, sortOrder: pmcActivityDefinitions.sortOrder }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, scope)),
      db.select({ id: wbsItems.id, code: wbsItems.code }).from(wbsItems).where(mine(wbsItems, scope)),
    ]);
    const groupCodeById = new Map(groups.map(group => [group.id, group.code]));
    const stageCodeById = new Map(stages.map(stage => [stage.id, stage.code]));
    const activityCodesByModel = new Map<string, Set<string>>();
    for (const definition of definitions) activityCodesByModel.set(definition.modelCode, (activityCodesByModel.get(definition.modelCode) ?? new Set()).add(definition.code));
    const plan = planCatalog(parsed.rows, {
      groups: new Map(groups.map(group => [group.code, { id: group.id, nameEn: group.nameEn }])),
      stages: new Map(stages.map(stage => [stage.code, { id: stage.id, groupCode: groupCodeById.get(stage.groupId) ?? "", nameEn: stage.nameEn }])),
      definitions: new Map(definitions.map(definition => [pmcDefinitionKey(definition.modelCode, definition.code), { id: definition.id, weightPercent: Number(definition.weightPercent), groupCode: groupCodeById.get(definition.groupId) ?? "", stageCode: stageCodeById.get(definition.stageId) ?? "", name: definition.name, wbsItemId: definition.wbsItemId, nameEn: definition.nameEn }])),
      activityCodesByModel,
      wbsItems: new Map(wbs.map(item => [item.code, item.id])),
      totalTolerance: input.totalTolerance,
    });
    // Q-49: names a mixed cell was split into (Arabic | English) are shown in the preview
    const details = { models: plan.models, groups: plan.newGroups.length, stages: plan.newStages.length, ...(plan.splitNames.length ? { splitNames: plan.splitNames } : {}), ...effectsDetail(parsed, plan.effects) };
    if (plan.errors.length) return { report: report("catalog", fileHash, total, plan.errors, plan.counts, details), apply: null };
    return {
      report: report("catalog", fileHash, total, [], plan.counts, details),
      apply: async tx => {
        const groupIds = new Map(groups.map(group => [group.code, group.id]));
        const stageIds = new Map(stages.map(stage => [stage.code, stage.id]));
        for (const group of plan.newGroups) { const id = crypto.randomUUID(); groupIds.set(group.code, id); await tx.insert(pmcActivityGroups).values({ id, tenantId: input.tenantId, projectId: input.projectId, code: group.code, name: group.name, nameEn: group.nameEn }); }
        for (const stage of plan.newStages) { const id = crypto.randomUUID(); stageIds.set(stage.code, id); await tx.insert(pmcActivityStages).values({ id, tenantId: input.tenantId, projectId: input.projectId, groupId: groupIds.get(stage.groupCode)!, code: stage.code, name: stage.name, nameEn: stage.nameEn }); }
        // 0078: each new item keeps its place in the file (after the items already ordered), so the monthly weights report lists them in the owner's order
        const firstOrder = definitions.reduce((max, definition) => Math.max(max, definition.sortOrder ?? -1), -1) + 1;
        const ordered = plan.newDefinitions.map((definition, index) => ({ ...definition, sortOrder: firstOrder + index }));
        for (const batch of chunks(ordered)) await tx.insert(pmcActivityDefinitions).values(batch.map(definition => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, groupId: groupIds.get(definition.groupCode)!, stageId: stageIds.get(definition.stageCode)!, wbsItemId: definition.wbsItemId, modelCode: definition.modelCode, code: definition.code, name: definition.name, nameEn: definition.nameEn, weightPercent: String(definition.weightPercent), sortOrder: definition.sortOrder })));
        // an English name the file did not give (null) keeps the stored one
        for (const definition of plan.updatedDefinitions) await tx.update(pmcActivityDefinitions).set({ name: definition.name, weightPercent: String(definition.weightPercent), groupId: groupIds.get(definition.groupCode)!, stageId: stageIds.get(definition.stageCode)!, wbsItemId: definition.wbsItemId, ...(definition.nameEn !== null ? { nameEn: definition.nameEn } : {}) }).where(and(mine(pmcActivityDefinitions, input), eq(pmcActivityDefinitions.id, definition.id)));
        for (const group of plan.updatedGroupNames) await tx.update(pmcActivityGroups).set({ nameEn: group.nameEn }).where(and(mine(pmcActivityGroups, input), eq(pmcActivityGroups.id, group.id)));
        for (const stage of plan.updatedStageNames) await tx.update(pmcActivityStages).set({ nameEn: stage.nameEn }).where(and(mine(pmcActivityStages, input), eq(pmcActivityStages.id, stage.id)));
      },
    };
  }

  // The remaining kinds all resolve units and activities.
  const [units, definitions] = await Promise.all([
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode }).from(pmcUnits).where(mine(pmcUnits, scope)),
    db.select({ id: pmcActivityDefinitions.id, modelCode: pmcActivityDefinitions.modelCode, code: pmcActivityDefinitions.code }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, scope)),
  ]);
  const unitMap = new Map(units.map(unit => [unit.unitNumber, { id: unit.id, modelCode: unit.modelCode }]));
  const byModel = new Map<string, Map<string, string>>();
  for (const definition of definitions) byModel.set(definition.modelCode, (byModel.get(definition.modelCode) ?? new Map()).set(definition.code, definition.id));
  const allActivityCodes = new Set(definitions.map(definition => definition.code));

  if (input.kind === "status") {
    const [verification, members, cells] = await Promise.all([
      db.select({ id: pmcVerificationStatuses.id, code: pmcVerificationStatuses.code }).from(pmcVerificationStatuses).where(and(mine(pmcVerificationStatuses, scope), eq(pmcVerificationStatuses.active, true))),
      db.select({ userId: users.id, email: users.email }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.tenantId, input.tenantId), eq(memberships.status, "active"))),
      db.select({ id: pmcUnitActivityProgress.id, unitId: pmcUnitActivityProgress.unitId, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status, verificationStatusId: pmcUnitActivityProgress.verificationStatusId }).from(pmcUnitActivityProgress).where(mine(pmcUnitActivityProgress, scope)),
    ]);
    // Owner's order 06-12 10:02: each cell's LATEST step, when an import wrote it and nothing changed the cell after it — the step whose date a corrected
    // file may fix in place (no new step). A cell saved on site, or by a later file, is not touched by a date correction.
    const stepRows = await db.execute(sql`SELECT DISTINCT ON (h.unit_activity_progress_id) h.unit_activity_progress_id AS "progressId", h.id AS "historyId", h.changed_at AS "changedAt", h.date_unknown AS "dateUnknown", h.note AS note, c.last_changed_at AS "cellAt"
      FROM pmc_unit_activity_history h JOIN pmc_unit_activity_progress c ON c.id = h.unit_activity_progress_id
      WHERE h.tenant_id = ${input.tenantId} AND h.project_id = ${input.projectId} AND c.tenant_id = ${input.tenantId} AND c.project_id = ${input.projectId}
      ORDER BY h.unit_activity_progress_id, h.changed_at DESC, h.id DESC`);
    const importSteps = new Map<string, { historyId: string; changedAt: Date; dateUnknown: boolean }>();
    for (const row of (stepRows as unknown as { rows: Array<{ progressId: string; historyId: string; changedAt: string | Date; dateUnknown: boolean; note: string | null; cellAt: string | Date }> }).rows ?? []) {
      const at = new Date(row.changedAt);
      if (!/^import\b/.test(row.note ?? "") || new Date(row.cellAt).getTime() !== at.getTime()) continue;
      importSteps.set(row.progressId, { historyId: row.historyId, changedAt: at, dateUnknown: row.dateUnknown === true });
    }
    const plan = planStatus(parsed.rows, {
      correctDates: input.correctDates === true,
      units: unitMap,
      definitions: byModel,
      allActivityCodes,
      verificationStatuses: new Map(verification.map(status => [status.code, status.id])),
      engineers: new Map(members.flatMap(member => (member.email ? [[member.email.toLowerCase(), member.userId] as const] : []))),
      cells: new Map(cells.map(cell => [`${cell.unitId}:${cell.activityDefinitionId}`, { id: cell.id, status: cell.status as PmcStatus, verificationStatusId: cell.verificationStatusId, importStep: importSteps.get(cell.id) }])),
    });
    // The company's quality policy (work order 12, item 7): under "block" a file cannot complete a cell that has no accepted inspection. The database holds the same rule;
    // asking here gives the reason, with the unit, before anything is written.
    // 210-5 (the owner, 2026-11-13): a historical file is the record of work done before any inspection could be filed here — the block does not hold it; the
    // report says so (historical, and how many completions it carries) and every cell it writes is marked
    if (!input.historical && !plan.errors.length && (await loadTenantPolicy(db, input.tenantId)).qcCompletionMode === "block") {
      const completing = plan.operations.filter(operation => operation.status === "COMPLETE" && operation.existing?.status !== "COMPLETE");
      const missing = await cellsWithoutAcceptedInspection(db, completing.map(operation => ({ unitId: operation.unitId, activityDefinitionId: operation.activityDefinitionId })));
      const missingKeys = new Set(missing.map(cell => `${cell.unitId}:${cell.activityDefinitionId}`));
      for (const operation of completing) if (missingKeys.has(`${operation.unitId}:${operation.activityDefinitionId}`)) plan.errors.push({ rowNumber: 0, code: "QC_NOT_ACCEPTED", field: "status", detail: `unit ${operation.unitNumber}` });
    }
    if (plan.errors.length) return { report: report("status", fileHash, total, plan.errors, plan.counts, effectsDetail(parsed, plan.effects)), apply: null };
    const day = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);
    const noDate = plan.operations.filter(operation => operation.changedAt === null).length + plan.dateCorrections.filter(fix => fix.to === null).length;
    const statusDetails = { completing: plan.operations.filter(operation => operation.status === "COMPLETE" && operation.existing?.status !== "COMPLETE").length, units: new Set(plan.operations.map(operation => operation.unitNumber)).size, ...(input.historical ? { historical: true } : {}),
      ...(noDate ? { noExecutionDate: noDate } : {}),
      ...(plan.dateCorrections.length ? { dateCorrections: plan.dateCorrections.slice(0, 200).map(fix => ({ unitNumber: fix.unitNumber, activityCode: fix.activityCode, from: day(fix.from), to: day(fix.to) })) } : {}), ...effectsDetail(parsed, plan.effects) };
    return {
      report: report("status", fileHash, total, [], plan.counts, statusDetails),
      apply: async tx => {
        const now = new Date();
        // review of #575 (C): the import is a writer of the project's cells like the site's saves, so it takes the same project lock before it locks any
        // cell row, and re-reads the cells inside the transaction — a cell another save created after the file was planned is updated, not inserted twice
        await lockProjectCells(tx, input.projectId);
        // 210-5: the database's quality guard lets a completion through only for a row marked historical AND inside this transaction's own flag (drizzle/0068)
        const historical = input.historical === true;
        // I3 04-12 17:38 (4): each history row names the import that wrote it («import <importId>»), so «delete this import» can put exactly those cells back
        const importNote = pmcImportNote(historical, input.importId);
        if (historical) await tx.execute(sql`SELECT set_config('project_os.pmc_historical_import', 'on', true)`);
        const fresh = new Map<string, { id: string; status: PmcStatus }>();
        for (const unitIds of chunks(Array.from(new Set(plan.operations.map(operation => operation.unitId))))) {
          const rows = await tx.select({ id: pmcUnitActivityProgress.id, unitId: pmcUnitActivityProgress.unitId, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status }).from(pmcUnitActivityProgress).where(and(eq(pmcUnitActivityProgress.tenantId, input.tenantId), eq(pmcUnitActivityProgress.projectId, input.projectId), inArray(pmcUnitActivityProgress.unitId, unitIds))).for("update");
          for (const row of rows) fresh.set(`${row.unitId}:${row.activityDefinitionId}`, { id: row.id, status: row.status as PmcStatus });
        }
        const operations = plan.operations.map(operation => ({ ...operation, existing: fresh.get(`${operation.unitId}:${operation.activityDefinitionId}`) ?? null }));
        const creates = operations.filter(operation => !operation.existing);
        const created = creates.map(operation => ({ operation, id: crypto.randomUUID() }));
        for (const batch of chunks(created)) {
          await tx.insert(pmcUnitActivityProgress).values(batch.map(({ operation, id }) => ({ id, tenantId: input.tenantId, projectId: input.projectId, unitId: operation.unitId, activityDefinitionId: operation.activityDefinitionId, status: operation.status, verificationStatusId: operation.verificationStatusId, assignedUserId: operation.engineerUserId, lastChangedByUserId: operation.engineerUserId ?? input.userId, lastChangedAt: operation.changedAt ?? now, dateUnknown: operation.changedAt === null, historical })));
          await tx.insert(pmcUnitActivityHistory).values(batch.map(({ operation, id }) => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, unitActivityProgressId: id, fromStatus: null, toStatus: operation.status, changedByUserId: operation.engineerUserId ?? input.userId, changedAt: operation.changedAt ?? now, dateUnknown: operation.changedAt === null, note: importNote })));
        }
        for (const operation of operations.filter(item => item.existing)) {
          const progressId = operation.existing!.id;
          await tx.update(pmcUnitActivityProgress).set({ status: operation.status, verificationStatusId: operation.verificationStatusId, ...(operation.engineerUserId ? { assignedUserId: operation.engineerUserId } : {}), lastChangedByUserId: operation.engineerUserId ?? input.userId, lastChangedAt: operation.changedAt ?? now, dateUnknown: operation.changedAt === null, historical }).where(eq(pmcUnitActivityProgress.id, progressId));
          if (operation.existing!.status !== operation.status) await tx.insert(pmcUnitActivityHistory).values({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, unitActivityProgressId: progressId, fromStatus: operation.existing!.status, toStatus: operation.status, changedByUserId: operation.engineerUserId ?? input.userId, changedAt: operation.changedAt ?? now, dateUnknown: operation.changedAt === null, note: importNote });
        }
        // Owner's order 06-12 10:02: a step's date fixed in place — the cell and its import step move together (the take-back checks compare the two), no new
        // step; a blank date marks «execution date not available» and keeps the import's own time
        for (const fix of plan.dateCorrections) {
          const at = fix.to ?? fix.from ?? now;
          const moved = await tx.update(pmcUnitActivityHistory).set({ changedAt: at, dateUnknown: fix.to === null }).where(and(eq(pmcUnitActivityHistory.id, fix.historyId), eq(pmcUnitActivityHistory.tenantId, input.tenantId), eq(pmcUnitActivityHistory.projectId, input.projectId))).returning({ id: pmcUnitActivityHistory.id });
          if (moved.length) await tx.update(pmcUnitActivityProgress).set({ lastChangedAt: at, dateUnknown: fix.to === null }).where(and(eq(pmcUnitActivityProgress.id, fix.progressId), eq(pmcUnitActivityProgress.tenantId, input.tenantId), eq(pmcUnitActivityProgress.projectId, input.projectId)));
        }
      },
    };
  }

  if (input.kind === "requests") {
    const existing = await db.select({ id: pmcInspectionRequests.id, requestCode: pmcInspectionRequests.requestCode, responseCode: pmcInspectionRequests.responseCode }).from(pmcInspectionRequests).where(mine(pmcInspectionRequests, scope));
    const plan = planRequests(parsed.rows, { units: unitMap, definitions: byModel, allActivityCodes, requests: new Map(existing.map(request => [request.requestCode, { id: request.id, responseCode: request.responseCode }])) });
    if (plan.errors.length) return { report: report("requests", fileHash, total, plan.errors, plan.counts, effectsDetail(parsed, plan.effects)), apply: null };
    // work order 14: an accepted answer is not imported while the company's NCR rule (default block) sees an open NCR on its units and activity
    const held: PmcImportError[] = [];
    for (const request of plan.creates) {
      if (!request.responseCode) continue;
      const verdict = await ncrAcceptanceVerdict(db, input.tenantId, request.unitIds, request.activityDefinitionId, request.responseCode);
      if (verdict.mode === "block" && verdict.openNcrs.length) held.push({ rowNumber: 0, code: "PMC_NCR_OPEN_BLOCKS_ACCEPTANCE", field: "responseCode", detail: `${request.requestCode}: ${verdict.openNcrs.slice(0, 5).join(",")}` });
    }
    for (const reply of plan.replies) {
      const [target] = await db.select({ activityDefinitionId: pmcInspectionRequests.activityDefinitionId }).from(pmcInspectionRequests).where(eq(pmcInspectionRequests.id, reply.id)).limit(1);
      const units = await db.select({ unitId: pmcInspectionRequestUnits.unitId }).from(pmcInspectionRequestUnits).where(eq(pmcInspectionRequestUnits.inspectionRequestId, reply.id));
      const verdict = target ? await ncrAcceptanceVerdict(db, input.tenantId, units.map(unit => unit.unitId), target.activityDefinitionId, reply.responseCode) : { mode: "off" as const, openNcrs: [] as string[] };
      if (verdict.mode === "block" && verdict.openNcrs.length) held.push({ rowNumber: 0, code: "PMC_NCR_OPEN_BLOCKS_ACCEPTANCE", field: "responseCode", detail: `${reply.requestCode}: ${verdict.openNcrs.slice(0, 5).join(",")}` });
    }
    if (held.length) return { report: report("requests", fileHash, total, held, plan.counts, effectsDetail(parsed, plan.effects)), apply: null };
    return {
      report: report("requests", fileHash, total, [], plan.counts, effectsDetail(parsed, plan.effects)),
      apply: async tx => {
        const now = new Date();
        for (const request of plan.creates) {
          const id = crypto.randomUUID();
          await tx.insert(pmcInspectionRequests).values({ id, tenantId: input.tenantId, projectId: input.projectId, requestCode: request.requestCode, activityDefinitionId: request.activityDefinitionId, contractorLabel: request.contractorLabel, consultantLabel: request.consultantLabel, responseCode: request.responseCode, requestedAt: request.requestedAt, notes: request.notes });
          for (const batch of chunks(request.unitIds)) await tx.insert(pmcInspectionRequestUnits).values(batch.map(unitId => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, inspectionRequestId: id, unitId })));
          // A request that already has its reply has been through every step; one without is at the first.
          await tx.insert(pmcInspectionSteps).values(PMC_INSPECTION_STEPS.map((stepCode, index) => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, inspectionRequestId: id, stepCode, stepOrder: index + 1, status: request.responseCode ? ("complete" as const) : index === 0 ? ("in_progress" as const) : ("pending" as const), completedAt: request.responseCode ? now : null })));
        }
        for (const reply of plan.replies) {
          await tx.update(pmcInspectionRequests).set({ responseCode: reply.responseCode }).where(eq(pmcInspectionRequests.id, reply.id));
          await tx.update(pmcInspectionSteps).set({ status: "complete", completedAt: now }).where(eq(pmcInspectionSteps.inspectionRequestId, reply.id));
        }
      },
    };
  }

  // baseline
  const stored = await db.select({ id: pmcBaselines.id, activityDefinitionId: pmcBaselines.activityDefinitionId, periodAt: pmcBaselines.periodAt, plannedPercent: pmcBaselines.plannedPercent }).from(pmcBaselines).where(mine(pmcBaselines, scope));
  const storedByDefinition = new Map<string, Map<string, { id: string; plannedPercent: number }>>();
  for (const row of stored) storedByDefinition.set(row.activityDefinitionId, (storedByDefinition.get(row.activityDefinitionId) ?? new Map()).set(monthStart(row.periodAt).toISOString(), { id: row.id, plannedPercent: Number(row.plannedPercent) }));
  const plan = (input.kind === "baselineDates" ? planBaselineDates : planBaseline)(parsed.rows, { definitions: new Map(definitions.map(definition => [pmcDefinitionKey(definition.modelCode, definition.code), definition.id])), stored: storedByDefinition });
  if (plan.errors.length) return { report: report(input.kind, fileHash, total, plan.errors, plan.counts, effectsDetail(parsed, plan.effects)), apply: null };
  return {
    report: report(input.kind, fileHash, total, [], plan.counts, effectsDetail(parsed, plan.effects)),
    apply: async tx => {
      for (const batch of chunks(plan.creates)) await tx.insert(pmcBaselines).values(batch.map(row => ({ id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, activityDefinitionId: row.activityDefinitionId, periodAt: row.periodAt, plannedPercent: String(row.plannedPercent) })));
      for (const row of plan.updates) await tx.update(pmcBaselines).set({ plannedPercent: String(row.plannedPercent) }).where(eq(pmcBaselines.id, row.id));
    },
  };
}

/**
 * Q-66 (6) (I3 28-11): the company's remembered PMC column choices, to see and to forget — the kind, the field ← column map, how often each was used and when it
 * last changed. Whoever imports PMC files (project.pmc.manage) sees and deletes them; the company's own only (tenant filter). A deleted choice is simply not
 * remembered any more: the next file of that shape asks for its columns again. Deleting writes its audit row in the same transaction; a choice that is gone
 * (another person deleted it) is refused by name, never taken for success.
 */
export async function listPmcColumnProfiles(input: Scope) {
  const db = await authorize(input);
  const rows = await db.select({ id: importSourceProfiles.id, kind: importSourceProfiles.kind, columnMapJson: importSourceProfiles.columnMapJson, headerSignature: importSourceProfiles.headerSignature, timesUsed: importSourceProfiles.timesUsed, updatedAt: importSourceProfiles.updatedAt })
    .from(importSourceProfiles).where(and(eq(importSourceProfiles.tenantId, input.tenantId), inArray(importSourceProfiles.kind, PMC_IMPORT_KINDS.map(pmcProfileKind))));
  const parse = <T,>(text: string, fallback: T): T => { try { return JSON.parse(text) as T; } catch { return fallback; } };
  return rows.map(row => ({ id: row.id, kind: row.kind.replace(/^pmc_/, "") as PmcImportKind, mapping: parse<Record<string, string>>(row.columnMapJson, {}), headers: parse<string[]>(row.headerSignature, []).length, timesUsed: row.timesUsed, updatedAt: row.updatedAt }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function deletePmcColumnProfile(input: Scope & { profileId: string }) {
  const db = await authorize(input);
  return db.transaction(async tx => {
    const [gone] = await tx.delete(importSourceProfiles).where(and(eq(importSourceProfiles.id, input.profileId), eq(importSourceProfiles.tenantId, input.tenantId), inArray(importSourceProfiles.kind, PMC_IMPORT_KINDS.map(pmcProfileKind))))
      .returning({ id: importSourceProfiles.id, kind: importSourceProfiles.kind });
    if (!gone) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_IMPORT_TEMPLATE_NOT_FOUND" });
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.column_profile_deleted", entityType: "import_source_profile", entityId: gone.id, metadata: JSON.stringify({ projectId: input.projectId, kind: gone.kind }) });
    return { id: gone.id };
  });
}

/** Keeps (or counts) the column choice of a confirmed PMC import. A choice is saved only when a person made one (the mapping override). */
async function rememberMapping(tx: Tx, input: Scope & { kind: PmcImportKind; userId: number; mappingOverride?: Record<string, string> }, source: { headers: string[]; rememberedId: string | null } | null): Promise<{ id: string; saved: boolean } | null> {
  const chosen = Object.fromEntries(Object.entries(input.mappingOverride ?? {}).filter(([, header]) => typeof header === "string" && header.trim() !== ""));
  if (Object.keys(chosen).length && source?.headers.length) {
    const signature = headerSignature(source.headers);
    // one profile per company, kind and file shape: its name is made from the signature, so the same shape chosen again replaces the earlier choice
    const name = `PMC ${input.kind} ${createHash("sha256").update(JSON.stringify(signature)).digest("hex").slice(0, 10)}`;
    const [row] = await tx.insert(importSourceProfiles).values({ id: crypto.randomUUID(), tenantId: input.tenantId, name, kind: pmcProfileKind(input.kind), headerSignature: JSON.stringify(signature), columnMapJson: JSON.stringify(chosen), timesUsed: 1, createdByUserId: input.userId })
      .onConflictDoUpdate({ target: [importSourceProfiles.tenantId, importSourceProfiles.name], set: { columnMapJson: JSON.stringify(chosen), headerSignature: JSON.stringify(signature), timesUsed: sql`${importSourceProfiles.timesUsed} + 1`, updatedAt: sql`now()` }, setWhere: eq(importSourceProfiles.kind, pmcProfileKind(input.kind)) })
      .returning({ id: importSourceProfiles.id });
    // a name another kind took (it cannot: the kind is in the name) would be left untouched, and nothing is remembered
    return row ? { id: row.id, saved: true } : null;
  }
  if (source?.rememberedId) {
    // a profile deleted since the analysis counts nothing: the audit row then names no profile instead of one that is gone (rows = 0 is never taken for success)
    const [counted] = await tx.update(importSourceProfiles).set({ timesUsed: sql`${importSourceProfiles.timesUsed} + 1`, updatedAt: sql`now()` }).where(and(eq(importSourceProfiles.id, source.rememberedId), eq(importSourceProfiles.tenantId, input.tenantId))).returning({ id: importSourceProfiles.id });
    return counted ? { id: counted.id, saved: false } : null;
  }
  return null;
}

/** Q-50 batch 4: the corrections a report carries (each with the file's value and the one used), for the audit row of the write. */
const correctionsOf = (report: PmcImportReport) => {
  const details = report.details as { edits?: PmcAppliedEdit[]; replaced?: unknown[]; ignoredRows?: number[]; readRows?: number[] };
  return { ...(details.edits?.length ? { edits: details.edits } : {}), ...(details.replaced?.length ? { replaced: details.replaced } : {}), ...(details.ignoredRows?.length ? { ignoredRows: details.ignoredRows } : {}), ...(details.readRows?.length ? { readRows: details.readRows } : {}) };
};

/**
 * Q-66 batch 1 (adviser's I68): the review grid of a stored PMC file — every row read by the importer's own reader with the same columns and corrections,
 * each cell with what the reader did and each reason on its cell, through the same checks as the analysis. Reads only: nothing is written, and the
 * report the person confirms is still the analysis's.
 */
export async function gridOfPmcImport(input: Scope & { kind: PmcImportKind; format: "xlsx" | "csv"; bytes: Buffer; mappingOverride?: Record<string, string>; edits?: PmcImportEdits }) {
  const db = await authorize(input);
  const fileHash = createHash("sha256").update(input.bytes).digest("hex");
  const { parsed } = await readPmcFile(db, { ...input, previewLimit: Number.MAX_SAFE_INTEGER });
  // Q-81 (4): the company's own unit columns are columns of the grid too, after the template's; a value's problem is reported on the file's header and shown on that cell
  const custom = (parsed.customColumns ?? []).map(column => ({ key: column.key, header: column.header, required: false }));
  const keyOfHeader = new Map(custom.map(column => [column.header, column.key]));
  const onCell = (errors: PmcImportError[]) => (custom.length ? errors.map(error => (error.field && keyOfHeader.has(error.field) && error.rowNumber > 0 ? { ...error, field: keyOfHeader.get(error.field)! } : error)) : errors);
  const fields = [...(parsed.columns?.fields ?? []).filter(field => field.header).map(field => ({ key: field.key, header: field.header!, required: field.required })), ...custom];
  const sheets = parsed.notes?.sheets ?? [];
  // Q-66 (review of #590, B): a column problem (missing, ambiguous, unknown) — the file is refused, but the grid shows its rows as written with every field
  // (the one with no column too, so it can be chosen from its header) and the reasons; `blocked` says nothing here can be confirmed yet
  if (parsed.errors.length) return {
    fields: [...(parsed.columns?.fields ?? []).map(field => ({ key: field.key, header: field.header ?? "", required: field.required })), ...custom],
    preview: parsed.notes?.preview ?? [], errors: onCell(parsed.errors), edits: [] as PmcAppliedEdit[], scaledFromFractions: false,
    ignoredColumns: (parsed.notes?.ignoredColumns ?? []).map(column => column.header), sheets, totalChecks: [] as PmcTotalCheck[], blocked: true,
  };
  const collected: PmcImportError[][] = [];
  const prepared = await prepareRows(db, { ...input, errorsSink: collected }, parsed, fileHash);
  const details = prepared.report.details as { scaledFromFractions?: boolean; totalChecks?: PmcTotalCheck[] };
  return {
    fields, preview: parsed.notes?.preview ?? [], errors: onCell(collected.at(-1) ?? prepared.report.errors), edits: parsed.notes?.edits ?? [], scaledFromFractions: Boolean(details.scaledFromFractions),
    ignoredColumns: (parsed.notes?.ignoredColumns ?? []).map(column => column.header), sheets,
    // Q-66 (I68 (3)): the file's totals lines against what was read, so the grid marks the one that differs (orange) where it sits
    totalChecks: details.totalChecks ?? [], blocked: false,
  };
}

/** Reads and checks a file; writes nothing. */
/** `bytes` instead of `base64`: the file came through the direct-upload path (read from Storage by the background job). */
export async function analyzePmcImport(input: Scope & { kind: PmcImportKind; format: "xlsx" | "csv"; mappingOverride?: Record<string, string>; edits?: PmcImportEdits; historical?: boolean; correctDates?: boolean } & ({ base64: string } | { bytes: Buffer })): Promise<PmcImportReport> {
  assertHistoricalKind(input.kind, input.historical);
  const db = await authorize(input);
  return (await prepare(db, input)).report;
}

/**
 * Applies a file the person has seen analysed. `approvedHash` is the hash from
 * that report: if the bytes differ, or the project changed so that the file no
 * longer passes, nothing is saved.
 */
export async function confirmPmcImport(input: Scope & { kind: PmcImportKind; format: "xlsx" | "csv"; approvedHash: string; mappingOverride?: Record<string, string>; edits?: PmcImportEdits; historical?: boolean; correctDates?: boolean; importId?: string } & ({ base64: string } | { bytes: Buffer })) {
  assertHistoricalKind(input.kind, input.historical);
  const db = await authorize(input);
  const prepared = await prepare(db, input);
  if (prepared.report.fileHash !== input.approvedHash) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PMC_IMPORT_FILE_CHANGED" });
  if (prepared.report.errorCount > 0 || !prepared.apply) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_IMPORT_VALIDATION_FAILED" });
  const apply = prepared.apply;
  await db.transaction(async tx => {
    await apply(tx);
    // Statuses, catalog weights/links and the unit list all move PMC progress; the other kinds do not.
    if (input.kind === "status" || input.kind === "catalog" || input.kind === "weights" || input.kind === "locations") await syncPmcProgressToEvm(tx, input, new Date());
    // Q-66 (6): the columns a person chose are remembered for this company's next file of this shape (same transaction: no import, no memory); a file read
    // with a remembered choice counts one more use of it
    const remembered = await rememberMapping(tx, input, prepared.source ?? null);
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.import_confirmed", entityType: "project", entityId: input.projectId, metadata: JSON.stringify({ ...(remembered ? { columnProfile: remembered } : {}), kind: input.kind, fileHash: prepared.report.fileHash, counts: prepared.report.counts, totalRows: prepared.report.totalRows, ...(input.historical ? { historical: true } : {}), ...correctionsOf(prepared.report) }) });
  });
  void refreshStatisticsAfterBulkLoad(db, ["pmc_*"], prepared.report.totalRows); // never blocks (bulkLoadStats.ts)
  return { kind: input.kind, counts: prepared.report.counts, totalRows: prepared.report.totalRows, fileHash: prepared.report.fileHash };
}

