// Q-82 (the owner, I3 03-12 (3)): the site record (field_reports) in the entries table — one row per record with its figures, and «edit» on a figure, like Excel.
// A record is kept as it was entered: editing never overwrites it. It adds a correction beside it (field_report_corrections, 0065: the field, the value before and
// after, who and when), with its audit row in the same transaction. The table shows the latest corrected value of each field, marked, with what was entered beside it.
// Who: whoever holds project.manage on the project, any record; anyone else, the records they entered within the last 24 hours, with project.field.manage.
// Reading needs project.read, like the site record screen.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { auditLogs, fieldReportCorrections, fieldReports, users } from "../drizzle/schema";
import { authorize } from "./siteReports";
import { OWN_ENTRY_WINDOW_HOURS } from "./pmcEntries";

type Scope = { userId: number; tenantId: string; projectId: string };
type Status = "draft" | "submitted" | "reviewed" | "approved" | "rejected";
const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT", message: string) => new TRPCError({ code, message });
const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, input: Scope) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const EMPTY = "—";
export const SITE_RECORD_ENTRIES_MAX = 500;

/** The fields of a record that may be corrected from the table, with the kind of value and its bounds (those of the record's own form). */
export const SITE_RECORD_FIELDS = {
  workforceCount: { kind: "int", min: 0, max: 100_000 },
  shift: { kind: "choice", options: ["day", "night"] },
  weather: { kind: "text", min: 0, max: 160 },
  summary: { kind: "text", min: 5, max: 10_000 },
} as const;
export type SiteRecordField = keyof typeof SITE_RECORD_FIELDS;
export const SITE_RECORD_FIELD_KEYS = Object.keys(SITE_RECORD_FIELDS) as SiteRecordField[];

async function holds(input: Scope, permission: string) {
  try { await authorize(input, permission); return true; } catch { return false; }
}

const shown = (value: unknown) => (value === null || value === undefined || value === "" ? EMPTY : String(value));

/** The value a typed entry stands for, checked against the field's bounds; throws with a named reason. */
function parsed(field: SiteRecordField, raw: string): string {
  const rule = SITE_RECORD_FIELDS[field];
  const text = raw.trim();
  if (rule.kind === "choice") {
    if (!(rule.options as readonly string[]).includes(text)) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
    return text;
  }
  if (rule.kind === "text") {
    if (text.length < rule.min || text.length > rule.max) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
    return text || EMPTY;
  }
  if (!/^\d+$/.test(text)) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < rule.min || value > rule.max) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
  return String(value);
}

function figuresOf(record: { workforceCount: number; shift: string; weather: string | null; summary: string }): Record<SiteRecordField, string> {
  return { workforceCount: shown(record.workforceCount), shift: shown(record.shift), weather: shown(record.weather), summary: shown(record.summary) };
}

function mayChange(input: Scope, record: { createdByUserId: number; createdAt: Date }, manager: boolean, fieldManager: boolean, now: number) {
  if (manager) return true;
  return fieldManager && record.createdByUserId === input.userId && now - record.createdAt.getTime() <= OWN_ENTRY_WINDOW_HOURS * 3_600_000;
}

/** A site day (Riyadh, +03:00) as the instant it starts. */
const dayStart = (day: string) => new Date(`${day}T00:00:00+03:00`);

/** The project's site records, newest first, with their fields as entered, the corrected ones, and whether the caller may correct each. */
export async function listSiteRecordEntries(input: Scope & { from?: string; to?: string; status?: Status }) {
  for (const day of [input.from, input.to]) if (day !== undefined && !DAY.test(day)) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_DATE_INVALID");
  const db = await authorize(input, "project.read");
  const manager = await holds(input, "project.manage");
  const fieldManager = manager || await holds(input, "project.field.manage");
  const records = await db.select().from(fieldReports)
    .where(and(mine(fieldReports, input), input.status ? eq(fieldReports.status, input.status) : undefined,
      input.from ? gte(fieldReports.reportedAt, dayStart(input.from)) : undefined, input.to ? lt(fieldReports.reportedAt, new Date(dayStart(input.to).getTime() + 86_400_000)) : undefined))
    .orderBy(desc(fieldReports.reportedAt), desc(fieldReports.createdAt)).limit(SITE_RECORD_ENTRIES_MAX + 1);
  const listed = records.slice(0, SITE_RECORD_ENTRIES_MAX);
  const ids = listed.map(record => record.id);
  const corrections = ids.length
    ? await db.select({ reportId: fieldReportCorrections.reportId, field: fieldReportCorrections.field, toValue: fieldReportCorrections.toValue }).from(fieldReportCorrections)
      .where(and(mine(fieldReportCorrections, input), inArray(fieldReportCorrections.reportId, ids))).orderBy(asc(fieldReportCorrections.createdAt), asc(fieldReportCorrections.id))
    : [];
  const correctedOf = new Map<string, Partial<Record<SiteRecordField, string>>>();
  const countOf = new Map<string, number>();
  for (const row of corrections) {
    correctedOf.set(row.reportId, { ...(correctedOf.get(row.reportId) ?? {}), [row.field]: row.toValue });
    countOf.set(row.reportId, (countOf.get(row.reportId) ?? 0) + 1);
  }
  const authorIds = Array.from(new Set(listed.map(record => record.createdByUserId)));
  const names = authorIds.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, authorIds)) : [];
  const nameOf = new Map(names.map(row => [row.id, row.name]));
  const now = Date.now();
  return {
    records: listed.map(record => ({
      id: record.id, reportNumber: record.reportNumber, reportType: record.reportType, reportedAt: record.reportedAt, status: record.status,
      createdByUserId: record.createdByUserId, createdByName: nameOf.get(record.createdByUserId) ?? null,
      figures: figuresOf(record), corrected: correctedOf.get(record.id) ?? {}, corrections: countOf.get(record.id) ?? 0,
      canCorrect: mayChange(input, record, manager, fieldManager, now),
    })),
    truncated: records.length > SITE_RECORD_ENTRIES_MAX,
    manager,
    fields: SITE_RECORD_FIELD_KEYS,
  };
}

/** «Edit» a field of a site record: a correction beside it (field, before, after), with its audit row. The record keeps what was entered. */
export async function correctSiteRecordField(input: Scope & { reportId: string; field: SiteRecordField; value: string }) {
  if (!(input.field in SITE_RECORD_FIELDS)) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_FIELD_INVALID");
  const value = parsed(input.field, input.value);
  const db = await authorize(input, "project.read");
  const manager = await holds(input, "project.manage");
  if (!manager) await authorize(input, "project.field.manage");
  return db.transaction(async tx => {
    const [record] = await tx.select().from(fieldReports).where(and(mine(fieldReports, input), eq(fieldReports.id, input.reportId))).limit(1).for("update");
    if (!record) throw refuse("NOT_FOUND", "PROJECT_OS_FIELD_REPORT_NOT_FOUND"); // another company's or project's record is not found here
    if (!mayChange(input, record, manager, true, Date.now())) throw refuse("FORBIDDEN", "PROJECT_OS_ENTRY_NOT_YOURS");
    const [last] = await tx.select({ toValue: fieldReportCorrections.toValue }).from(fieldReportCorrections)
      .where(and(mine(fieldReportCorrections, input), eq(fieldReportCorrections.reportId, record.id), eq(fieldReportCorrections.field, input.field)))
      .orderBy(desc(fieldReportCorrections.createdAt), desc(fieldReportCorrections.id)).limit(1);
    const before = last?.toValue ?? figuresOf(record)[input.field];
    if (before === value) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_SAME_VALUE");
    const id = randomUUID();
    const [saved] = await tx.insert(fieldReportCorrections).values({ id, tenantId: input.tenantId, projectId: input.projectId, reportId: record.id, field: input.field, fromValue: before, toValue: value, createdByUserId: input.userId })
      .returning({ id: fieldReportCorrections.id, createdAt: fieldReportCorrections.createdAt });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "field_report.field_corrected", entityType: "field_report", entityId: record.id,
      metadata: JSON.stringify({ projectId: input.projectId, correctionId: id, field: input.field, from: before, to: value, asManager: manager }) });
    return { id: saved.id, reportId: record.id, field: input.field, from: before, to: value };
  });
}
