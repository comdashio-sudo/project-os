// Q-82 batch 2 (the owner, 02-12): the daily reports in the entries table — one row per report with its figures, and «edit» on a cell, like Excel.
// A report that was sent or approved is frozen (Q-72 (5), 0060): editing a figure never overwrites what was sent. It adds a correction record beside the report
// (site_daily_report_corrections, append-only), written by the server as «<field>: <before> → <after>», with its audit row in the same transaction. The table
// shows the latest corrected value of each figure, marked as corrected, beside what was sent. A draft is edited in the report screen itself (not here).
// The progress a report's approval moved is in the entries table's progress rows (source «daily report»), reversed there (batch 1).
// Who: whoever holds project.manage on the project, any report; anyone else, the reports they prepared, sent within the last 24 hours, with project.field.manage.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { auditLogs, siteDailyReportCorrections, siteDailyReports, users } from "../drizzle/schema";
import { authorize, READ_PERMISSIONS } from "./siteReports";
import { OWN_ENTRY_WINDOW_HOURS } from "./pmcEntries";

type Scope = { userId: number; tenantId: string; projectId: string };
const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT", message: string) => new TRPCError({ code, message });
const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, input: Scope) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const REPORT_ENTRIES_MAX = 500;

/** The figures of a report that may be corrected from the table: the correction's section, the kind of value and its bounds. */
export const REPORT_FIELDS = {
  mainLabourCount: { section: "labour", kind: "int", min: 0, max: 100_000 },
  subLabourCount: { section: "labour", kind: "int", min: 0, max: 100_000 },
  workHours: { section: "weather", kind: "number", min: 0, max: 24 },
  remainingDays: { section: "summary", kind: "int", min: 0, max: 100_000 },
  dayProgressPercent: { section: "summary", kind: "number", min: 0, max: 100 },
  summary: { section: "summary", kind: "text", max: 5_000 },
  obstacles: { section: "obstacles", kind: "text", max: 5_000 },
  recommendations: { section: "other", kind: "text", max: 5_000 },
} as const;
export type ReportField = keyof typeof REPORT_FIELDS;
export const REPORT_FIELD_KEYS = Object.keys(REPORT_FIELDS) as ReportField[];
const ARROW = " → ";
const EMPTY = "—";

async function managesProject(input: Scope) {
  try { await authorize(input, "project.manage"); return true; } catch { return false; }
}
async function holds(input: Scope, permission: string) {
  try { await authorize(input, permission); return true; } catch { return false; }
}

/** A figure as the report holds it, in the words a correction note uses. */
function shown(value: unknown): string {
  if (value === null || value === undefined || value === "") return EMPTY;
  return String(value);
}

/** The value a typed entry stands for, checked against the field's bounds; throws with a named reason. */
function parsed(field: ReportField, raw: string): string {
  const rule = REPORT_FIELDS[field];
  const text = raw.trim();
  if (rule.kind === "text") {
    if (text.length > rule.max) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
    return text.replaceAll(ARROW, " -> ") || EMPTY; // the arrow parts a correction note, so a typed one is written plainly
  }
  if (!/^\d+(\.\d+)?$/.test(text)) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
  const value = Number(text);
  if (!Number.isFinite(value) || value < rule.min || value > rule.max || (rule.kind === "int" && !Number.isInteger(value))) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
  return String(value);
}

/** The latest corrected value of each figure, from the report's correction notes (oldest first). Notes typed elsewhere in words are left out. */
function correctedOf(notes: string[]): Partial<Record<ReportField, string>> {
  const out: Partial<Record<ReportField, string>> = {};
  for (const note of notes) {
    const colon = note.indexOf(": ");
    if (colon < 0) continue;
    const field = note.slice(0, colon) as ReportField;
    if (!(field in REPORT_FIELDS)) continue;
    const rest = note.slice(colon + 2);
    const arrow = rest.lastIndexOf(ARROW);
    if (arrow < 0) continue;
    out[field] = rest.slice(arrow + ARROW.length);
  }
  return out;
}

function figuresOf(report: typeof siteDailyReports.$inferSelect): Record<ReportField, string> {
  return {
    mainLabourCount: shown(report.mainLabourCount), subLabourCount: shown(report.subLabourCount), workHours: shown(report.workHours === null ? null : Number(report.workHours)),
    remainingDays: shown(report.remainingDays), dayProgressPercent: shown(report.dayProgressPercent === null ? null : Number(report.dayProgressPercent)),
    summary: shown(report.summary), obstacles: shown(report.obstacles), recommendations: shown(report.recommendations),
  };
}

function mayChange(input: Scope, report: { preparedByUserId: number; submittedAt: Date | null }, manager: boolean, fieldManager: boolean, now: number) {
  if (manager) return true;
  return fieldManager && report.preparedByUserId === input.userId && report.submittedAt !== null && now - report.submittedAt.getTime() <= OWN_ENTRY_WINDOW_HOURS * 3_600_000;
}

/** The project's daily reports, newest first, with their figures as sent, the corrected ones, and whether the caller may correct each. */
export async function listDailyReportEntries(input: Scope & { from?: string; to?: string; status?: "draft" | "submitted" | "approved" | "rejected" }) {
  for (const day of [input.from, input.to]) if (day !== undefined && !DAY.test(day)) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_DATE_INVALID");
  const db = await authorize(input, READ_PERMISSIONS);
  const manager = await managesProject(input);
  const fieldManager = manager || await holds(input, "project.field.manage");
  const reports = await db.select().from(siteDailyReports)
    .where(and(mine(siteDailyReports, input), input.status ? eq(siteDailyReports.status, input.status) : undefined, input.from ? gte(siteDailyReports.reportDate, input.from) : undefined, input.to ? lte(siteDailyReports.reportDate, input.to) : undefined))
    .orderBy(desc(siteDailyReports.reportDate), desc(siteDailyReports.createdAt)).limit(REPORT_ENTRIES_MAX + 1);
  const listed = reports.slice(0, REPORT_ENTRIES_MAX);
  const ids = listed.map(report => report.id);
  const notes = ids.length
    ? await db.select({ reportId: siteDailyReportCorrections.reportId, note: siteDailyReportCorrections.note }).from(siteDailyReportCorrections)
      .where(and(mine(siteDailyReportCorrections, input), inArray(siteDailyReportCorrections.reportId, ids))).orderBy(asc(siteDailyReportCorrections.createdAt), asc(siteDailyReportCorrections.id))
    : [];
  const notesOf = new Map<string, string[]>();
  for (const row of notes) notesOf.set(row.reportId, [...(notesOf.get(row.reportId) ?? []), row.note]);
  const preparerIds = Array.from(new Set(listed.map(report => report.preparedByUserId)));
  const names = preparerIds.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, preparerIds)) : [];
  const nameOf = new Map(names.map(row => [row.id, row.name]));
  const now = Date.now();
  return {
    reports: listed.map(report => {
      const sent = report.status === "submitted" || report.status === "approved";
      return {
        id: report.id, reportDate: report.reportDate, reportNumber: report.reportNumber, label: report.label, status: report.status,
        preparedByUserId: report.preparedByUserId, preparedByName: nameOf.get(report.preparedByUserId) ?? null,
        figures: figuresOf(report), corrected: correctedOf(notesOf.get(report.id) ?? []), corrections: (notesOf.get(report.id) ?? []).length,
        canCorrect: sent && mayChange(input, report, manager, fieldManager, now),
      };
    }),
    truncated: reports.length > REPORT_ENTRIES_MAX,
    manager,
    fields: REPORT_FIELD_KEYS,
  };
}

/** «Edit» a figure of a sent or approved report: a correction record «<field>: <before> → <after>» beside it, with its audit row. The sent figures stay. */
export async function correctDailyReportField(input: Scope & { reportId: string; field: ReportField; value: string }) {
  if (!(input.field in REPORT_FIELDS)) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_FIELD_INVALID");
  const value = parsed(input.field, input.value);
  const db = await authorize(input, READ_PERMISSIONS);
  const manager = await managesProject(input);
  if (!manager) await authorize(input, "project.field.manage");
  return db.transaction(async tx => {
    const [report] = await tx.select().from(siteDailyReports).where(and(mine(siteDailyReports, input), eq(siteDailyReports.id, input.reportId))).limit(1).for("update");
    if (!report) throw refuse("NOT_FOUND", "PROJECT_OS_SITE_REPORT_NOT_FOUND"); // another company's or project's report is not found here
    if (report.status !== "submitted" && report.status !== "approved") throw refuse("CONFLICT", "PROJECT_OS_SITE_REPORT_CORRECTION_NOT_SENT");
    if (!mayChange(input, report, manager, true, Date.now())) throw refuse("FORBIDDEN", "PROJECT_OS_ENTRY_NOT_YOURS");
    const notes = await tx.select({ note: siteDailyReportCorrections.note }).from(siteDailyReportCorrections)
      .where(and(mine(siteDailyReportCorrections, input), eq(siteDailyReportCorrections.reportId, report.id))).orderBy(asc(siteDailyReportCorrections.createdAt), asc(siteDailyReportCorrections.id));
    const before = correctedOf(notes.map(row => row.note))[input.field] ?? figuresOf(report)[input.field];
    if (before === value) throw refuse("BAD_REQUEST", "PROJECT_OS_REPORT_ENTRY_SAME_VALUE");
    const note = `${input.field}: ${before}${ARROW}${value}`;
    const id = randomUUID();
    await tx.insert(siteDailyReportCorrections).values({ id, tenantId: input.tenantId, projectId: input.projectId, reportId: report.id, section: REPORT_FIELDS[input.field].section, note, createdByUserId: input.userId });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "site_report.field_corrected", entityType: "site_daily_report", entityId: report.id,
      metadata: JSON.stringify({ projectId: input.projectId, correctionId: id, field: input.field, from: before, to: value, asManager: manager }) });
    return { id, reportId: report.id, field: input.field, from: before, to: value };
  });
}
