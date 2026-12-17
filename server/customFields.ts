// Q-81 (4) (I3 02-12): «add a column» — a column a company adds to its activities: a name and a type (text, number, date). It is shown as its own column in
// the activities export, and the next schedule import reads a column with that name beside the template's own columns (it never replaces one: a name
// the template already uses, in any of its languages, is refused). Its values are kept per activity, after their type is checked.
//
// Reading the columns takes project.read; adding or deleting one takes the permission to import that entity (activities: the schedule import's; units:
// project.pmc.manage), in the
// caller's company and project only. Every change writes its audit row in the same transaction. Deleting a column deletes its values with it, after the
// screen has shown how many there are; the audit row keeps that count. Units are a later batch (the table allows the entity already).
import { TRPCError } from "@trpc/server";
import { and, count, eq, inArray } from "drizzle-orm";
import { auditLogs, customFieldValues, customFields } from "../drizzle/schema";
import { readCustomFields } from "./customFieldsRead";
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot } from "./db";
import { assertTenantAccess } from "./domain/authorization";
import { importTemplateNames } from "./domain/dataImport";
import { pmcTemplateNames } from "./domain/pmcImport";
import { RESERVED_EXPORT_HEADERS } from "./domain/importCycle";
import { importPermissionFor } from "@shared/importPermissions";
import { CUSTOM_FIELD_TYPES, customValueProblem, type CustomFieldType } from "@shared/customFields";

type Scope = { userId: number; tenantId: string; projectId: string };
export type { CustomEntity, CustomField } from "./customFieldsRead";
import type { CustomEntity } from "./customFieldsRead";
export const MAX_CUSTOM_FIELDS = 20;

const normalize = (value: string) => value.replace(/^﻿/, "").trim().toLowerCase().replace(/[_\s-]+/g, " ");

/** Who may add or delete a column: whoever may import that entity (activities: the schedule import's permission; units: the PMC import's). */
const MANAGE_PERMISSION: Record<CustomEntity, readonly string[]> = { activity: importPermissionFor("schedule"), unit: ["project.pmc.manage"] };
/** The template names a column of that entity may not take (any of its names, in any language), with the export's id and version columns. */
const TEMPLATE_NAMES: Record<CustomEntity, () => string[]> = { activity: () => importTemplateNames("schedule"), unit: () => pmcTemplateNames("locations") };

async function authorize(input: Scope, permission: "read" | CustomEntity) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  if (!snapshot) throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TENANT_ACCESS_DENIED" });
  assertTenantAccess(snapshot, { tenantId: input.tenantId, product: "PROJECT", permission: permission === "read" ? "project.read" : MANAGE_PERMISSION[permission], scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  return db;
}
const mine = (input: { tenantId: string; projectId: string }) => and(eq(customFields.tenantId, input.tenantId), eq(customFields.projectId, input.projectId));

export async function listCustomFields(input: Scope & { entity: CustomEntity }) {
  const db = await authorize(input, "read");
  const fields = await readCustomFields(db, input, input.entity);
  const counts = fields.length ? await db.select({ fieldId: customFieldValues.fieldId, values: count() }).from(customFieldValues)
    .where(and(eq(customFieldValues.tenantId, input.tenantId), eq(customFieldValues.projectId, input.projectId), inArray(customFieldValues.fieldId, fields.map(field => field.id)))).groupBy(customFieldValues.fieldId) : [];
  return fields.map(field => ({ ...field, values: Number(counts.find(row => row.fieldId === field.id)?.values ?? 0) }));
}

export async function createCustomField(input: Scope & { entity: CustomEntity; label: string; dataType: CustomFieldType }) {
  const db = await authorize(input, input.entity);
  const label = input.label.trim().replace(/\s+/g, " ");
  if (!label || label.length > 80 || !CUSTOM_FIELD_TYPES.includes(input.dataType)) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_CUSTOM_FIELD_INVALID" });
  // never one of the template's own columns (any of its names, in any language) nor the export's id and version columns: the base columns stay as they are
  const taken = new Set([...TEMPLATE_NAMES[input.entity](), ...RESERVED_EXPORT_HEADERS].map(normalize));
  if (taken.has(normalize(label))) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_CUSTOM_FIELD_RESERVED" });
  const existing = await readCustomFields(db, input, input.entity);
  if (existing.some(field => normalize(field.label) === normalize(label))) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_CUSTOM_FIELD_DUPLICATE" });
  if (existing.length >= MAX_CUSTOM_FIELDS) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_CUSTOM_FIELD_LIMIT" });
  const id = crypto.randomUUID();
  await db.transaction(async tx => {
    await tx.insert(customFields).values({ id, tenantId: input.tenantId, projectId: input.projectId, entity: input.entity, label, dataType: input.dataType, createdByUserId: input.userId });
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "custom_field_created", entityType: "custom_field", entityId: id, metadata: JSON.stringify({ projectId: input.projectId, entity: input.entity, label, dataType: input.dataType }) });
  });
  return { id, label, dataType: input.dataType };
}

export async function deleteCustomField(input: Scope & { fieldId: string }) {
  // the column's entity decides who may delete it: read it first (in this company and project only), then check that entity's permission
  const reader = await authorize(input, "read");
  const [found] = await reader.select({ entity: customFields.entity }).from(customFields).where(and(mine(input), eq(customFields.id, input.fieldId))).limit(1);
  if (!found) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_CUSTOM_FIELD_NOT_FOUND" });
  const db = await authorize(input, found.entity as CustomEntity);
  return db.transaction(async tx => {
    const [field] = await tx.select({ id: customFields.id, label: customFields.label, entity: customFields.entity }).from(customFields).where(and(mine(input), eq(customFields.id, input.fieldId))).limit(1).for("update");
    // another company's column, or one already deleted, is not found (rows = 0 is never taken for success)
    if (!field) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_CUSTOM_FIELD_NOT_FOUND" });
    const values = await tx.delete(customFieldValues).where(and(eq(customFieldValues.tenantId, input.tenantId), eq(customFieldValues.projectId, input.projectId), eq(customFieldValues.fieldId, field.id))).returning({ id: customFieldValues.id });
    await tx.delete(customFields).where(and(mine(input), eq(customFields.id, field.id)));
    await tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "custom_field_deleted", entityType: "custom_field", entityId: field.id, metadata: JSON.stringify({ projectId: input.projectId, entity: field.entity, label: field.label, valuesDeleted: values.length }) });
    return { id: field.id, valuesDeleted: values.length };
  });
}

/** A custom column's value as it is stored: trimmed; a number without thousands separators; a date as YYYY-MM-DD (from a date cell or text). */
export function storedCustomValue(type: CustomFieldType, raw: unknown): string {
  if (raw instanceof Date) return type === "date" ? raw.toISOString().slice(0, 10) : raw.toISOString();
  const text = String(raw ?? "").trim();
  return type === "number" ? text.replace(/,/g, "") : text;
}
export { customValueProblem };
