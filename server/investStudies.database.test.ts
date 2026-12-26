import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CLOSED_REFUSAL, whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import { users } from "../drizzle/schema";
import { sampleInvestInput } from "../shared/investFeasibility";
import { defaultCashflowOptions } from "../shared/investCashflow";
import { plannedActuals } from "../shared/investMonitor";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// DASHIO Invest, step 7, through the real router on a real database under the application's restricted role: a follow-up re-reads a study on the facts
// (the sample free, own work through the trial); keeping a study and its follow-ups opens only after a recorded purchase; each person sees and deletes only
// their own, and deleting removes the follow-ups with it. Synthetic people (*.example.test), made-up phone numbers; every row written is removed.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Dashio Invest: kept studies and follow-ups (step 7)", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["owner", "other", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `ist-${name}-${stamp}`, name, email: `ist-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const anonymous = appRouter.createCaller({ user: null } as unknown as TrpcContext);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const own = { ...sampleInvestInput(), landPrice: 18_000_000 };
  const sold = { ...plannedActuals(own), asOfMonth: 8, soldArea: 5_000, soldValue: 5_000 * 4_900 };
  const rows = async (table: "invest_studies" | "invest_study_checks", userId: number) => {
    const db = await getDb();
    const out = await db!.execute(sql`SELECT COUNT(*)::int AS n FROM ${sql.identifier(table)} WHERE user_id = ${userId}`);
    return (out as unknown as { rows: { n: number }[] }).rows[0].n;
  };

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `ist-${name}-${stamp}`, name, email: `ist-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `ist-${name}-${stamp}`));
      ids[name] = row!.id;
    }
  });
  afterAll(async () => {
    const db = await getDb(); if (!db) return;
    const list = sql.join(Object.values(ids).map(id => sql`${id}`), sql`, `);
    await db.execute(sql`DELETE FROM invest_studies WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trials WHERE started_by_user_id IN (${list})`);
    const identities = await db.execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${list})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await db.execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
    await db.delete(users).where(like(users.email, `%-${stamp}@example.test`));
  });
  const approveAll = async () => { for (const item of await caller("admin").productTrials.pendingIdentities()) await caller("admin").productTrials.reviewIdentity({ identityId: item.identityId, approve: true }); };

  it("a follow-up on the sample is free; on own figures it goes through the trial; impossible facts and anonymous callers are refused", whileOwnFileClosed("INVEST", async () => {
    const sample = await caller("owner").investSimulator.monitor({ data: sampleInvestInput(), actuals: { ...sold, soldArea: 1_000, soldValue: 1_000 * 5_200 } });
    expect(sample.kind).toBe("sample");
    expect(await code(caller("owner").investSimulator.monitor({ data: own, actuals: sold }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REQUIRED");
    expect(await code(caller("owner").investSimulator.monitor({ data: own, actuals: { ...sold, soldArea: 99_999 } }))).toBe("PROJECT_OS_INVEST_ACTUALS_INVALID");
    expect(await code(anonymous.investSimulator.monitor({ data: own, actuals: sold }))).not.toBe("no error");
    await caller("owner").productTrials.registerIdentity({ phone: "0550000401" });
    await caller("other").productTrials.registerIdentity({ phone: "0550000402" });
    await approveAll();
    const running = await caller("owner").investSimulator.monitor({ data: own, actuals: sold });
    expect(running.kind).toBe("result");
    if (running.kind === "result") expect(running.monitor.warnings).toContainEqual({ code: "priceBelowPlan", achieved: 4_900, planned: 5_200 });
  }));

  it("keeping a study is locked during the trial and writes nothing; after a recorded purchase it is kept, followed and listed", whileOwnFileClosed("INVEST", async () => {
    expect(await caller("owner").investSimulator.saveStudy({ name: "North plot", data: own })).toEqual({ kind: "locked", access: { state: "trial", endsAt: expect.any(String) } });
    expect(await rows("invest_studies", ids.owner)).toBe(0);
    await caller("owner").productTrials.testPurchase({ product: "INVEST" });
    const saved = await caller("owner").investSimulator.saveStudy({ name: "North plot", data: own });
    expect(saved.kind).toBe("saved");
    const studyId = saved.kind === "saved" ? saved.id : "";
    const check = await caller("owner").investSimulator.addStudyCheck({ studyId, actuals: sold, note: "Month 8 review" });
    expect(check.kind).toBe("saved");
    if (check.kind === "saved") expect(check.monitor.change.netProfit).toBeLessThan(0);
    const list = await caller("owner").investSimulator.listStudies();
    expect(list).toEqual([expect.objectContaining({ id: studyId, name: "North plot", latest: expect.objectContaining({ asOfMonth: 8, warnings: 1 }) })]);
    const detail = await caller("owner").investSimulator.getStudy({ studyId });
    expect(detail.checks.map(c => c.note)).toEqual(["Month 8 review"]);
    expect(detail.input).toEqual(own);
    expect(await caller("owner").investSimulator.saveStudy({ studyId, name: "North plot, revised", data: { ...own, landPrice: 17_500_000 } })).toEqual({ kind: "saved", id: studyId });
    expect((await caller("owner").investSimulator.getStudy({ studyId })).checks.length).toBe(1); // replacing the plan keeps its follow-ups
    expect(await rows("invest_study_checks", ids.owner)).toBe(1);
  }));

  it("another person sees none of it and cannot read, follow, change or delete it; deleting removes the follow-ups too", whileOwnFileClosed("INVEST", async () => {
    const [study] = await caller("owner").investSimulator.listStudies();
    expect(await caller("other").investSimulator.listStudies()).toEqual([]);
    expect(await code(caller("other").investSimulator.getStudy({ studyId: study.id }))).toBe("PROJECT_OS_INVEST_STUDY_NOT_FOUND");
    expect(await code(caller("other").investSimulator.addStudyCheck({ studyId: study.id, actuals: sold }))).toBe("PROJECT_OS_INVEST_STUDY_NOT_FOUND");
    expect(await code(caller("other").investSimulator.saveStudy({ studyId: study.id, name: "x", data: own }))).toBe("PROJECT_OS_INVEST_STUDY_NOT_FOUND");
    expect(await code(caller("other").investSimulator.deleteStudy({ studyId: study.id }))).toBe("PROJECT_OS_INVEST_STUDY_NOT_FOUND");
    expect(await code(anonymous.investSimulator.listStudies())).not.toBe("no error");
    expect(await caller("owner").investSimulator.deleteStudy({ studyId: study.id })).toEqual({ deleted: true });
    expect(await rows("invest_studies", ids.owner)).toBe(0);
    expect(await rows("invest_study_checks", ids.owner)).toBe(0);
  }, async () => {
    // closed: no study could be kept; a study kept before the tool closed stays the owner's alone, readable and deletable, while following it is refused
    const db = await getDb(); const old = { id: randomUUID() };
    await db!.execute(sql`INSERT INTO invest_studies (id, user_id, name, input, cashflow) VALUES (${old.id}, ${ids.owner}, ${"Kept before closing"}, ${JSON.stringify(own)}::jsonb, ${JSON.stringify(defaultCashflowOptions())}::jsonb)`);
    expect((await caller("owner").investSimulator.listStudies()).map(study => study.id)).toContain(old.id);
    expect(await caller("other").investSimulator.listStudies()).toEqual([]);
    expect(await code(caller("other").investSimulator.getStudy({ studyId: old.id }))).toBe("PROJECT_OS_INVEST_STUDY_NOT_FOUND");
    await expect(caller("owner").investSimulator.addStudyCheck({ studyId: old.id, actuals: sold })).rejects.toMatchObject(CLOSED_REFUSAL);
    await expect(caller("owner").investSimulator.saveStudy({ studyId: old.id, name: "x", data: own })).rejects.toMatchObject(CLOSED_REFUSAL);
    expect(await caller("owner").investSimulator.deleteStudy({ studyId: old.id })).toEqual({ deleted: true });
    expect(await rows("invest_studies", ids.owner)).toBe(0);
  }));
});
