// DASHIO Invest, step 7 of the feasibility analyst: a study kept, and followed with what actually happens.
//
//   - monitor:  the plan and the facts so far in, the study re-read on those facts out (shared/investMonitor.ts). Own work goes through the trial like every
//               other result; the illustrative sample is free.
//   - save / addCheck: keeping a study and each follow-up. Open only after a server-verified payment for INVEST (the trial previews; it does not keep).
//   - list / get / remove: the person's own studies only. Reading and deleting stay open whatever the payment state, so nothing is held hostage.
//
// These are a person's records, not a company's: global tables (migration 0082, like the store's trials), read and written only for the signed-in caller
// (every query carries user_id), and gone with the account (ON DELETE CASCADE). audit_logs belongs to a company, so there is no audit row; the rows carry
// their own times. Nothing here charges or publishes anything; the only thing sent is the weekly summary a person switched on for their own study (0083),
// through the platform's mail switch and daily budget.
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { boolean, foreignKey, index, integer, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { emailOutbox, users } from "../drizzle/schema";
import { getDb } from "./_core/database";
import { defaultCashflowOptions, validateCashflowOptions, type CashflowOptions } from "../shared/investCashflow";
import { isSampleInvestInput, validateInvestInput, type InvestInput } from "../shared/investFeasibility";
import { monitorStudy, validateActuals, type Actuals, type Monitor } from "../shared/investMonitor";
import { gate, investAccess, type AccessState } from "./investSimulatorService";
import type { Mailer } from "./_core/auth/mailer";
import { emailNotificationsActive, linkTo, mailerFromEnv } from "./emailNotifications";
import { isReservedMailDomain, mailGateConfigFromEnv, notificationAllowance, startOfUtcDay, type MailGateConfig } from "./emailGate";
import { investWeeklyEmail, WEEKLY_SUMMARY_GAP_MS, type WeeklyStudyLine } from "./domain/investWeeklySummary";

export const MAX_STUDIES = 50;
export const MAX_CHECKS = 120;

export const investStudies = pgTable(
  "invest_studies",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: integer("user_id").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    input: jsonb("input").$type<InvestInput>().notNull(),
    cashflow: jsonb("cashflow").$type<CashflowOptions>().notNull(),
    // 0083: the owner asked for a weekly e-mail on this study (off until they switch it on), and when the last one went (at most one in seven days)
    weeklySummary: boolean("weekly_summary").default(false).notNull(),
    lastSummaryAt: timestamp("last_summary_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [index("invest_studies_user_idx").on(table.userId), foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "invest_studies_user_fk" }).onDelete("cascade")],
);

export const investStudyChecks = pgTable(
  "invest_study_checks",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    studyId: varchar("study_id", { length: 36 }).notNull(),
    userId: integer("user_id").notNull(),
    actuals: jsonb("actuals").$type<Actuals>().notNull(),
    note: varchar("note", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [
    index("invest_study_checks_study_idx").on(table.studyId),
    foreignKey({ columns: [table.studyId], foreignColumns: [investStudies.id], name: "invest_study_checks_study_fk" }).onDelete("cascade"),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "invest_study_checks_user_fk" }).onDelete("cascade"),
  ],
);

const finite = z.number().finite();
export const actualsSchema = z.object({
  asOfMonth: finite, spentToDate: finite.nullable(), soldArea: finite, soldValue: finite, constructionCostPerM2Now: finite, delayMonths: finite,
}).strict();

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  return db;
}

function refuse(code: string, cause?: unknown): never {
  throw new TRPCError({ code: "BAD_REQUEST", message: code, cause });
}
function checkPlan(data: InvestInput, cash: CashflowOptions) {
  const inputErrors = validateInvestInput(data);
  const errors = [...inputErrors, ...(inputErrors.some(e => e.field === "durationMonths") ? [] : validateCashflowOptions(cash, data.durationMonths))];
  if (errors.length) refuse("PROJECT_OS_INVEST_INPUT_INVALID", { errors });
}
function checkActuals(data: InvestInput, actuals: Actuals) {
  const errors = validateActuals(data, actuals);
  if (errors.length) refuse("PROJECT_OS_INVEST_ACTUALS_INVALID", { errors });
}
function runMonitor(data: InvestInput, cash: CashflowOptions, actuals: Actuals): Monitor {
  try { return monitorStudy(data, cash, actuals); } catch { refuse("PROJECT_OS_INVEST_ACTUALS_INVALID"); }
}

/** What a follow-up shows: no month series, the readings and their change. */
const summaryOf = (m: Monitor) => ({ plan: m.plan, now: m.now, change: m.change, drivers: m.drivers, sales: m.sales, spend: m.spend, warnings: m.warnings, revised: { salePricePerM2: m.revised.salePricePerM2, constructionCostPerM2: m.revised.constructionCostPerM2, durationMonths: m.revised.durationMonths } });
export type MonitorSummary = ReturnType<typeof summaryOf>;

export type MonitorAnswer = { kind: "sample"; monitor: MonitorSummary } | { kind: "result"; access: AccessState; monitor: MonitorSummary } | { kind: "locked"; access: AccessState };

export async function monitorForUser(input: { userId: number; data: InvestInput; cashflow?: CashflowOptions; actuals: Actuals; now?: Date }): Promise<MonitorAnswer> {
  const cash = input.cashflow ?? defaultCashflowOptions();
  checkPlan(input.data, cash);
  checkActuals(input.data, input.actuals);
  const monitor = summaryOf(runMonitor(input.data, cash, input.actuals));
  if (isSampleInvestInput(input.data) && JSON.stringify(cash) === JSON.stringify(defaultCashflowOptions())) return { kind: "sample", monitor };
  const opened = await gate(input.userId, input.now ?? new Date(Date.now()));
  return opened.open ? { kind: "result", access: opened.access, monitor } : { kind: "locked", access: opened.access };
}

async function paidOrLocked(userId: number, now: Date): Promise<AccessState | null> {
  const access = await investAccess(userId, now);
  return access.state === "paid" ? null : access;
}

async function ownStudy(userId: number, studyId: string) {
  const db = await database();
  const [row] = await db.select().from(investStudies).where(and(eq(investStudies.id, studyId), eq(investStudies.userId, userId))).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_INVEST_STUDY_NOT_FOUND" });
  return row;
}

export type SaveAnswer = { kind: "saved"; id: string } | { kind: "locked"; access: AccessState };

/** Keep a study, or replace the plan of one already kept (its follow-ups stay). Only after payment. */
export async function saveStudyForUser(input: { userId: number; studyId?: string; name: string; data: InvestInput; cashflow?: CashflowOptions; now?: Date }): Promise<SaveAnswer> {
  const cash = input.cashflow ?? defaultCashflowOptions();
  checkPlan(input.data, cash);
  if (input.studyId) await ownStudy(input.userId, input.studyId); // someone else's study is not found, paid or not
  const locked = await paidOrLocked(input.userId, input.now ?? new Date(Date.now()));
  if (locked) return { kind: "locked", access: locked };
  const db = await database();
  if (input.studyId) {
    const changed = await db.update(investStudies).set({ name: input.name, input: input.data, cashflow: cash }).where(and(eq(investStudies.id, input.studyId), eq(investStudies.userId, input.userId))).returning({ id: investStudies.id });
    if (changed.length !== 1) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_INVEST_STUDY_NOT_FOUND" }); // deleted in between: say so, never a silent zero
    return { kind: "saved", id: input.studyId };
  }
  const [{ total }] = await db.select({ total: count() }).from(investStudies).where(eq(investStudies.userId, input.userId));
  if (total >= MAX_STUDIES) refuse("PROJECT_OS_INVEST_STUDY_LIMIT");
  const id = randomUUID();
  await db.insert(investStudies).values({ id, userId: input.userId, name: input.name, input: input.data, cashflow: cash });
  return { kind: "saved", id };
}

export type CheckAnswer = { kind: "saved"; id: string; monitor: MonitorSummary } | { kind: "locked"; access: AccessState };

/** Record what has actually happened on a kept study, and return the study re-read on it. Only after payment. */
export async function addStudyCheckForUser(input: { userId: number; studyId: string; actuals: Actuals; note?: string; now?: Date }): Promise<CheckAnswer> {
  const study = await ownStudy(input.userId, input.studyId);
  checkActuals(study.input, input.actuals);
  const monitor = summaryOf(runMonitor(study.input, study.cashflow, input.actuals));
  const locked = await paidOrLocked(input.userId, input.now ?? new Date(Date.now()));
  if (locked) return { kind: "locked", access: locked };
  const db = await database();
  const [{ total }] = await db.select({ total: count() }).from(investStudyChecks).where(eq(investStudyChecks.studyId, study.id));
  if (total >= MAX_CHECKS) refuse("PROJECT_OS_INVEST_CHECK_LIMIT");
  const id = randomUUID();
  await db.insert(investStudyChecks).values({ id, studyId: study.id, userId: input.userId, actuals: input.actuals, note: input.note?.trim() || null });
  await db.update(investStudies).set({ updatedAt: new Date() }).where(and(eq(investStudies.id, study.id), eq(investStudies.userId, input.userId))).returning({ id: investStudies.id }); // the check row above is the record; this only reorders the list
  return { kind: "saved", id, monitor };
}

/** The person's kept studies, newest first, each with its plan's reading and its latest follow-up's, so the list itself says which needs a look. */
export async function listStudiesForUser(input: { userId: number }) {
  const db = await database();
  const studies = await db.select().from(investStudies).where(eq(investStudies.userId, input.userId)).orderBy(desc(investStudies.updatedAt));
  const out = [];
  for (const study of studies) {
    const [latest] = await db.select().from(investStudyChecks).where(eq(investStudyChecks.studyId, study.id)).orderBy(desc(investStudyChecks.createdAt), desc(investStudyChecks.id)).limit(1);
    const m = latest ? runMonitor(study.input, study.cashflow, latest.actuals) : null;
    const plan = m ? m.plan : runMonitor(study.input, study.cashflow, { asOfMonth: 0, spentToDate: null, soldArea: 0, soldValue: 0, constructionCostPerM2Now: study.input.constructionCostPerM2, delayMonths: 0 }).plan;
    out.push({
      id: study.id, name: study.name, updatedAt: study.updatedAt.toISOString(), weeklySummary: study.weeklySummary,
      plan: { verdict: plan.verdict.verdict, netProfit: plan.netProfit, equityIrrPercent: plan.equityIrrPercent },
      latest: m && latest ? { checkedAt: latest.createdAt.toISOString(), asOfMonth: latest.actuals.asOfMonth, verdict: m.now.verdict.verdict, netProfitChange: m.change.netProfit, warnings: m.warnings.length } : null,
    });
  }
  return out;
}

/** One kept study: its plan, every follow-up in order with its reading, and the latest in full. */
export async function getStudyForUser(input: { userId: number; studyId: string }) {
  const study = await ownStudy(input.userId, input.studyId);
  const db = await database();
  const checks = await db.select().from(investStudyChecks).where(eq(investStudyChecks.studyId, study.id)).orderBy(asc(investStudyChecks.createdAt), asc(investStudyChecks.id));
  const readings = checks.map(check => ({ id: check.id, checkedAt: check.createdAt.toISOString(), note: check.note, actuals: check.actuals, monitor: summaryOf(runMonitor(study.input, study.cashflow, check.actuals)) }));
  return { id: study.id, name: study.name, input: study.input, cashflow: study.cashflow, createdAt: study.createdAt.toISOString(), updatedAt: study.updatedAt.toISOString(), checks: readings };
}

export type WeeklySummaryAnswer = { kind: "saved"; weeklySummary: boolean; mailOn: boolean } | { kind: "locked"; access: AccessState };

/** Switch the weekly e-mail of one kept study on or off. Switching on is part of keeping, so it needs the payment; switching off is always open. */
export async function setWeeklySummaryForUser(input: { userId: number; studyId: string; on: boolean; now?: Date }): Promise<WeeklySummaryAnswer> {
  await ownStudy(input.userId, input.studyId);
  if (input.on) { const locked = await paidOrLocked(input.userId, input.now ?? new Date(Date.now())); if (locked) return { kind: "locked", access: locked }; }
  const db = await database();
  const changed = await db.update(investStudies).set({ weeklySummary: input.on }).where(and(eq(investStudies.id, input.studyId), eq(investStudies.userId, input.userId))).returning({ id: investStudies.id });
  if (changed.length !== 1) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_INVEST_STUDY_NOT_FOUND" });
  return { kind: "saved", weeklySummary: input.on, mailOn: emailNotificationsActive() }; // said on the page: a choice kept while the platform sends no mail must not look like a promise
}

/** Delete a kept study and its follow-ups. Always open: a person can remove their own data whatever they paid. */
export async function deleteStudyForUser(input: { userId: number; studyId: string }) {
  await ownStudy(input.userId, input.studyId);
  const db = await database();
  await db.delete(investStudies).where(and(eq(investStudies.id, input.studyId), eq(investStudies.userId, input.userId)));
  return { deleted: true as const };
}

/**
 * The weekly summaries (0083), one pass of the daily job. Behind the same switch as every notification (EMAIL_NOTIFICATIONS_ENABLED and the SMTP sender):
 * without it nothing is sent and nothing waits. One mail per person, about every study they switched it on for that has had no summary in seven days,
 * only while they have paid for INVEST, never to a reserved domain, and inside the day's notification budget (what is over waits for tomorrow). Each study
 * is claimed before sending (last_summary_at), so a job that runs twice sends nothing twice; a failed send gives the claim back for the next day.
 */
export async function runInvestWeeklySummaries(input: { mailer?: Mailer | null; now?: Date; gate?: MailGateConfig } = {}) {
  const mailer = input.mailer === undefined ? mailerFromEnv() : input.mailer;
  if (!mailer) return { enabled: false as const };
  const now = input.now ?? new Date(Date.now());
  const gateConfig = input.gate ?? mailGateConfigFromEnv();
  const db = await database();
  const summary = { enabled: true as const, sent: 0, failed: 0, skipped: 0, deferred: 0 };
  const dayStart = startOfUtcDay(now);
  const [{ n: outboxToday }] = await db.select({ n: sql<number>`count(*)::int` }).from(emailOutbox).where(and(eq(emailOutbox.status, "sent"), gte(emailOutbox.sentAt, dayStart)));
  const [{ n: summariesToday }] = await db.select({ n: sql<number>`count(DISTINCT ${investStudies.userId})::int` }).from(investStudies).where(gte(investStudies.lastSummaryAt, dayStart));
  let allowance = notificationAllowance(gateConfig, outboxToday + summariesToday);
  const cutoff = new Date(now.getTime() - WEEKLY_SUMMARY_GAP_MS);
  const due = await db.select({ id: investStudies.id, userId: investStudies.userId, lastSummaryAt: investStudies.lastSummaryAt }).from(investStudies)
    .where(and(eq(investStudies.weeklySummary, true), or(isNull(investStudies.lastSummaryAt), lt(investStudies.lastSummaryAt, cutoff)))).orderBy(asc(investStudies.userId), asc(investStudies.createdAt));
  const byUser = new Map<number, typeof due>();
  for (const row of due) byUser.set(row.userId, [...(byUser.get(row.userId) ?? []), row]);
  for (const [userId, studies] of Array.from(byUser.entries())) {
    if (allowance <= 0) { summary.deferred += 1; continue; }
    const paid = await investAccess(userId, now).then(access => access.state === "paid", () => false); // no verified identity throws: such a person has not paid either
    if (!paid) { summary.skipped += 1; continue; } // keeping, and so following, is a paid part: a person who has not paid gets nothing
    const [recipient] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    if (!recipient?.email || (gateConfig.blockReservedDomains && isReservedMailDomain(recipient.email))) { summary.skipped += 1; continue; }
    const claimed = await db.update(investStudies).set({ lastSummaryAt: now })
      .where(and(inArray(investStudies.id, studies.map(study => study.id)), eq(investStudies.userId, userId), eq(investStudies.weeklySummary, true), or(isNull(investStudies.lastSummaryAt), lt(investStudies.lastSummaryAt, cutoff))))
      .returning({ id: investStudies.id });
    if (!claimed.length) continue; // another run took them
    const lines: WeeklyStudyLine[] = [];
    for (const { id } of claimed) {
      const [study] = await db.select().from(investStudies).where(and(eq(investStudies.id, id), eq(investStudies.userId, userId))).limit(1);
      if (!study) continue;
      const [latest] = await db.select().from(investStudyChecks).where(eq(investStudyChecks.studyId, id)).orderBy(desc(investStudyChecks.createdAt), desc(investStudyChecks.id)).limit(1);
      const base = { asOfMonth: 0, spentToDate: null, soldArea: 0, soldValue: 0, constructionCostPerM2Now: study.input.constructionCostPerM2, delayMonths: 0 };
      const reading = monitorStudy(study.input, study.cashflow, latest ? latest.actuals : base);
      lines.push({ name: study.name, planVerdict: reading.plan.verdict.verdict, nowVerdict: latest ? reading.now.verdict.verdict : null, netProfitChange: latest ? reading.change.netProfit : null, warnings: latest ? reading.warnings.length : 0, asOfMonth: latest ? latest.actuals.asOfMonth : null });
    }
    const mail = investWeeklyEmail({ studies: lines, link: linkTo("/invest") });
    if (!mail) continue;
    try {
      await mailer.send({ to: recipient.email, subject: mail.subject, text: mail.text, html: mail.html });
      summary.sent += 1; allowance -= 1;
    } catch {
      // give the claim back, only where it is still ours, so tomorrow's run tries again
      for (const study of studies) await db.update(investStudies).set({ lastSummaryAt: study.lastSummaryAt }).where(and(eq(investStudies.id, study.id), eq(investStudies.userId, userId), eq(investStudies.lastSummaryAt, now))).returning({ id: investStudies.id });
      summary.failed += 1;
    }
  }
  return summary;
}
