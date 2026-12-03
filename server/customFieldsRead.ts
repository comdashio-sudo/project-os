// Q-81 (4): reading a project's custom columns and their values — no access check here: each caller (an import, an export, the list) checks first.
// Kept apart from server/customFields.ts so the importer and the export (server/db.ts) can read them without importing the module that imports db.ts.
import { and, eq, inArray } from "drizzle-orm";
import { customFieldValues, customFields } from "../drizzle/schema";
import type { CustomFieldType } from "@shared/customFields";
import type { getDb } from "./_core/database";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
export type CustomEntity = "activity" | "unit";
export type CustomField = { id: string; label: string; dataType: CustomFieldType };
const mine = (input: { tenantId: string; projectId: string }) => and(eq(customFields.tenantId, input.tenantId), eq(customFields.projectId, input.projectId));

/** The project's custom columns of one entity, in the order they were added. Called after the caller's own access check (an import or an export). */
export async function readCustomFields(db: Pick<Db, "select">, input: { tenantId: string; projectId: string }, entity: CustomEntity = "activity"): Promise<CustomField[]> {
  const rows = await db.select({ id: customFields.id, label: customFields.label, dataType: customFields.dataType }).from(customFields).where(and(mine(input), eq(customFields.entity, entity))).orderBy(customFields.createdAt, customFields.label);
  return rows.map(row => ({ ...row, dataType: row.dataType as CustomFieldType }));
}

/** The values of these columns for these rows, by row id then column id. */
export async function readCustomValues(db: Pick<Db, "select">, input: { tenantId: string; projectId: string }, fieldIds: string[]) {
  const byEntity = new Map<string, Record<string, string>>();
  if (!fieldIds.length) return byEntity;
  const rows = await db.select({ fieldId: customFieldValues.fieldId, entityId: customFieldValues.entityId, value: customFieldValues.value }).from(customFieldValues)
    .where(and(eq(customFieldValues.tenantId, input.tenantId), eq(customFieldValues.projectId, input.projectId), inArray(customFieldValues.fieldId, fieldIds)));
  for (const row of rows) byEntity.set(row.entityId, { ...(byEntity.get(row.entityId) ?? {}), [row.fieldId]: row.value });
  return byEntity;
}

/** The custom columns an import of this module reads (the schedule's activities), or none. */
export async function importCustomFields(db: Pick<Db, "select">, input: { tenantId: string; projectId: string }, moduleCode: string): Promise<CustomField[] | undefined> {
  return moduleCode === "schedule" ? readCustomFields(db, input, "activity") : undefined;
}
