// Q-81 (4), batch 5: the project's units in one sheet — zone, block, unit number, model, sale status, weight, phase, package, mock-up — and after them the
// company's own unit columns with their values. The headers are names the PMC locations import reads, so the same file, edited, goes back through the
// locations import (the differences shown before anything is written) with its own columns read too. Money (area, price) is not in it.
// Read with the PMC importer's own permission (the person who will edit and upload it), by tenant and project; the export is audited like every export.
import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { auditLogs, pmcBlocks, pmcUnits, pmcZones } from "../drizzle/schema";
import { readCustomFields, readCustomValues } from "./customFieldsRead";
import { buildSpreadsheet } from "./domain/excelWorkbook";
import { authorize } from "./pmcImportService";

type Scope = { userId: number; tenantId: string; projectId: string };
/** Each header is one of the locations import's own names for that column (server/domain/pmcImport.ts FIELDS.locations). */
const HEADERS = {
  ar: ["رمز المنطقة", "اسم المنطقة", "رمز البلوك", "اسم البلوك", "رقم الوحدة", "النموذج", "حالة البيع", "وزن الوحدة", "المرحلة", "الباقة", "فيلا نموذجية"],
  en: ["Zone code", "Zone name", "Block code", "Block name", "Unit number", "Model", "Sale status", "Unit weight", "Phase", "Package", "Mock-up villa"],
} as const;

export async function exportPmcUnits(input: Scope & { locale: "ar" | "en" | "ur" }) {
  const db = await authorize(input);
  const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
  const units = await db.select({ id: pmcUnits.id, zoneCode: pmcZones.code, zoneName: pmcZones.name, blockCode: pmcBlocks.code, blockName: pmcBlocks.name, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, saleStatus: pmcUnits.saleStatus, unitWeight: pmcUnits.unitWeight, phase: pmcUnits.phase, package: pmcUnits.package, isMockup: pmcUnits.isMockup })
    .from(pmcUnits).innerJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId))).innerJoin(pmcZones, and(eq(pmcZones.id, pmcBlocks.zoneId), eq(pmcZones.tenantId, pmcBlocks.tenantId)))
    .where(mine(pmcUnits)).orderBy(asc(pmcUnits.unitNumber));
  const fields = await readCustomFields(db, input, "unit");
  const values = await readCustomValues(db, input, fields.map(field => field.id));
  const english = input.locale === "en";
  const mockup = (value: boolean | null) => (value === null ? "" : value ? (english ? "Yes" : "نعم") : (english ? "No" : "لا"));
  const rows = units.map(unit => {
    const own = values.get(unit.id) ?? {};
    return [unit.zoneCode, unit.zoneName, unit.blockCode, unit.blockName, unit.unitNumber, unit.modelCode, unit.saleStatus ?? "", Number(unit.unitWeight), unit.phase ?? "", unit.package ?? "", mockup(unit.isMockup),
      ...fields.map(field => (field.dataType === "number" && own[field.id] ? Number(own[field.id]) : own[field.id] ?? ""))];
  });
  const bytes = await buildSpreadsheet({ sheetName: english ? "Units" : "الوحدات", headers: [...HEADERS[english ? "en" : "ar"], ...fields.map(field => field.label)], rows, format: "xlsx" });
  await db.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "data_export_generated", entityType: "project", entityId: input.projectId, metadata: JSON.stringify({ export: "pmc_units", rows: rows.length, customColumns: fields.length }) });
  return { fileName: "pmc-units.xlsx", base64: Buffer.from(bytes).toString("base64"), rows: rows.length };
}
