import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { assertToolOperation, getToolAccess } from "./productTrials";
import { appRouter } from "./routers";
import { accessEnd, freeAccessOf, redeemAccessCode, resetAccessCodeLimitsForTests } from "./storeAccessCodes";
import { sampleInvestInput } from "@shared/investFeasibility";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// every tool counts as open here except the ones a test closes, and none has a closed period (its days would stand still, shared/ownFilePause.ts)
const closed = vi.hoisted(() => new Set<string>());
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: (id: string) => !closed.has(id), OWN_FILE_CLOSED_PERIODS: {} }));

// Owner, 2026-12-24: free access to a tool by a code he issues, through the real router on a real database under the application's restricted role.
// Synthetic people (*.example.test) and made-up phone numbers only. Nothing is charged, sold or sent.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the owner's free-access codes", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["admin", "anna", "badr", "carl", "dina", "emad", "faye", "gala", "hadi"] as const;
  type Name = (typeof names)[number];
  // seven different people: dina shares carl's mobile number in a test below, so she is the same person as him
  const crowd = ["anna", "badr", "carl", "emad", "faye", "gala", "hadi"] as const;
  const ids = {} as Record<Name, number>;
  const email = (name: Name) => `code-${name}-${stamp}@example.test`;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `code-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const answer = (promise: Promise<unknown>) => promise.then(() => "ok", (error: { message?: string }) => error.message ?? "error");
  const DAY = 86_400_000;
  type Input = Parameters<ReturnType<typeof caller>["storeAccess"]["create"]>[0];
  const make = (extra: Partial<Input> = {}) => caller("admin").storeAccess.create({ product: "INVEST", lengthCount: 1, lengthUnit: "month", maxPeople: 1, usableUntil: new Date(Date.now() + 30 * DAY).toISOString(), note: "", ...extra });
  const listed = async (id: string) => { const all = await caller("admin").storeAccess.overview(); if (!all.allowed) throw new Error("not allowed"); return all.codes.find(item => item.id === id)!; };
  const db = async () => { const found = await getDb(); if (!found) throw new Error("Database not available"); return found; };
  const rows = async (query: ReturnType<typeof sql>) => ((await (await db()).execute(query)) as unknown as { rows: Record<string, unknown>[] }).rows;
  const saved = process.env.INTEGRATION_SECRET_KEY;

  beforeAll(async () => {
    process.env.INTEGRATION_SECRET_KEY = randomUUID() + randomUUID();
    for (const name of names) {
      await (await db()).insert(users).values({ openId: `code-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await (await db()).select({ id: users.id }).from(users).where(like(users.openId, `code-${name}-${stamp}`));
      ids[name] = row!.id;
    }
  });
  beforeEach(() => { closed.clear(); resetAccessCodeLimitsForTests(); });
  afterAll(async () => {
    if (saved === undefined) delete process.env.INTEGRATION_SECRET_KEY; else process.env.INTEGRATION_SECRET_KEY = saved;
    await (await db()).execute(sql`DELETE FROM store_access_grants WHERE code_id IN (SELECT id FROM store_access_codes WHERE created_by_user_id = ${ids.admin})`);
    await (await db()).execute(sql`DELETE FROM store_access_codes WHERE created_by_user_id = ${ids.admin}`);
    // an identity left waiting here would be reviewed by the next test file's administrator, who could then not be removed
    const mine = sql.join(Object.values(ids).map(id => sql`${id}`), sql`, `);
    const identities = await (await db()).execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${mine})`);
    await (await db()).execute(sql`DELETE FROM product_trials WHERE started_by_user_id IN (${mine})`);
    await (await db()).execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${mine})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await (await db()).execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
  });

  it("only the store owner makes, lists, copies, stops a code or ends an access; anyone else is refused and nothing is written", async () => {
    const mine = await make();
    const before = await rows(sql`SELECT count(*)::int AS n FROM store_access_codes`);
    const anna = caller("anna").storeAccess;
    expect(await anna.overview()).toEqual({ allowed: false });
    expect(await answer(anna.create({ product: "INVEST", lengthCount: 1, lengthUnit: "month", maxPeople: 1000, usableUntil: new Date(Date.now() + DAY).toISOString(), note: "" }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await answer(anna.reveal({ id: mine.id }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await answer(anna.setActive({ id: mine.id, active: false }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await answer(anna.endAccess({ grantId: randomUUID() }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    // a session that only claims to be an administrator is refused as well: the role is read from the database
    const claimed = appRouter.createCaller({ user: { id: ids.anna, openId: "x", name: "x", email: email("anna"), loginMethod: "test", role: "admin" } } as unknown as TrpcContext);
    expect(await claimed.storeAccess.overview()).toEqual({ allowed: false });
    expect(await answer(claimed.storeAccess.reveal({ id: mine.id }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await answer(appRouter.createCaller({ user: null } as unknown as TrpcContext).storeAccess.redeem({ code: mine.code }))).not.toBe("ok");
    expect(await rows(sql`SELECT count(*)::int AS n FROM store_access_codes`)).toEqual(before);
    expect((await listed(mine.id)).active).toBe(true);
  });

  it("the readable code is given to the owner alone: never in the database, the list, the log", async () => {
    const made = await make({ note: "Ahmad" });
    const plain = made.code.replace(/-/g, "");
    expect(made.code).toMatch(/^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}$/);
    const everything = JSON.stringify([await rows(sql`SELECT * FROM store_access_codes WHERE id = ${made.id}`), await rows(sql`SELECT * FROM store_admin_log WHERE entity_id = ${made.id}`), await caller("admin").storeAccess.overview()]);
    expect(everything).toContain(made.id);
    for (const secret of [plain, made.code]) expect(everything).not.toContain(secret);
    expect(await caller("admin").storeAccess.reveal({ id: made.id })).toEqual({ id: made.id, code: made.code });
    expect(await answer(caller("admin").storeAccess.reveal({ id: randomUUID() }))).toBe("PROJECT_OS_ACCESS_CODE_NOT_FOUND");
  });

  it("refuses a length, a number of people, a date or a tool outside the rules", async () => {
    expect(await answer(make({ lengthCount: 25 }))).toBe("PROJECT_OS_ACCESS_CODE_LENGTH");
    expect(await answer(make({ lengthCount: 0 }))).not.toBe("ok");
    expect(await answer(make({ maxPeople: 0 }))).not.toBe("ok");
    expect(await answer(make({ maxPeople: 1001 }))).not.toBe("ok");
    expect(await answer(make({ usableUntil: new Date(Date.now() - 1000).toISOString() }))).toBe("PROJECT_OS_ACCESS_CODE_DATE");
    expect(await answer(make({ usableUntil: new Date(Date.now() + 400 * DAY).toISOString() }))).toBe("PROJECT_OS_ACCESS_CODE_DATE");
    expect(await answer(make({ product: "NOT_A_TOOL" as Input["product"] }))).not.toBe("ok");
  });

  it("a code opens its whole tool with no payment, for that person and that tool only, and access ends by itself with nothing sold", async () => {
    const made = await make({ lengthCount: 2 });
    expect((await caller("anna").productTrials.access({ product: "INVEST" })).allowed.export).toBe(false);
    const start = Date.now();
    const got = await caller("anna").storeAccess.redeem({ code: ` ${made.code.toLowerCase().replace(/-/g, " ")} ` });
    expect(got.product).toBe("INVEST");
    expect(Math.abs(new Date(got.endsAt!).getTime() - accessEnd(new Date(start), 2, "month").getTime())).toBeLessThan(60_000);
    const access = await caller("anna").productTrials.access({ product: "INVEST" });
    expect(access).toMatchObject({ state: "paid", freeUntil: got.endsAt, freeEnded: false });
    expect(Object.values(access.allowed).every(Boolean)).toBe(true);
    await expect(assertToolOperation(ids.anna, "INVEST", "export")).resolves.toMatchObject({ state: "paid" });
    // nobody else, and no other tool
    expect((await caller("badr").productTrials.access({ product: "INVEST" })).state).not.toBe("paid");
    expect((await caller("anna").productTrials.access({ product: "ZERO_DATA_ENTRY" })).state).not.toBe("paid");
    // one second before its end it is open; at its end it is closed, and the screens are told why
    const end = new Date(got.endsAt!).getTime();
    expect((await getToolAccess(ids.anna, "INVEST", () => new Date(end - 1000))).state).toBe("paid");
    const after = await getToolAccess(ids.anna, "INVEST", () => new Date(end));
    expect(after).toMatchObject({ freeUntil: null, freeEnded: true });
    expect(after.state).not.toBe("paid");
    expect(after.allowed.export).toBe(false);
    expect(await answer(assertToolOperation(ids.anna, "INVEST", "export", () => new Date(end + DAY)))).not.toBe("ok");
    // no purchase, so nothing in the sales figures and nothing to renew or charge
    expect(await rows(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.anna}`)).toEqual([{ n: 0 }]);
    expect((await listed(made.id)).people).toMatchObject([{ email: email("anna"), open: true, endedEarly: false, endsAt: got.endsAt }]);
  });

  it("one account uses a code once, even after its period ended, and two codes are never added up", async () => {
    const many = await make({ maxPeople: 5 }), second = await make(), third = await make();
    await caller("badr").storeAccess.redeem({ code: many.code });
    expect(await answer(caller("badr").storeAccess.redeem({ code: many.code }))).toBe("PROJECT_OS_ACCESS_CODE_USED_BY_YOU");
    // a second code while the first period runs is refused and stays unused
    expect(await answer(caller("badr").storeAccess.redeem({ code: second.code }))).toBe("PROJECT_OS_ACCESS_ALREADY_OPEN");
    expect((await listed(second.id)).people).toHaveLength(0);
    // months later: the old code still refuses this account
    const later = () => new Date(Date.now() + 20 * DAY);
    await (await db()).execute(sql`UPDATE store_access_grants SET ended_early_at = now() WHERE user_id = ${ids.badr}`);
    expect(await answer(redeemAccessCode(ids.badr, many.code, async () => false, later))).toBe("PROJECT_OS_ACCESS_CODE_USED_BY_YOU");
    // two new codes in the same moment: exactly one starts
    const both = await Promise.all([second, third].map(one => answer(caller("badr").storeAccess.redeem({ code: one.code }))));
    expect(both.sort()).toEqual(["PROJECT_OS_ACCESS_ALREADY_OPEN", "ok"]);
    expect((await listed(second.id)).people.length + (await listed(third.id)).people.length).toBe(1);
  });

  it("a second account of the same person (same mobile number) cannot use the same code again", async () => {
    const digits = String(parseInt(stamp.replace(/[^0-9a-f]/g, "").slice(0, 6) || "1", 16) % 1_000_000).padStart(6, "0");
    await caller("carl").productTrials.registerIdentity({ phone: `0554${digits}` });
    await caller("dina").productTrials.registerIdentity({ phone: `0554${digits}` });
    const made = await make({ maxPeople: 5 });
    await caller("carl").storeAccess.redeem({ code: made.code });
    expect(await answer(caller("dina").storeAccess.redeem({ code: made.code }))).toBe("PROJECT_OS_ACCESS_CODE_USED_BY_YOU");
  });

  it("seven people at the same moment on a code for three: exactly three get in", async () => {
    const made = await make({ product: "AUTOPILOT", maxPeople: 3 });
    const results = await Promise.all(crowd.map(name => answer(caller(name).storeAccess.redeem({ code: made.code }))));
    expect(results.filter(one => one === "ok")).toHaveLength(3);
    expect(new Set(results.filter(one => one !== "ok"))).toEqual(new Set(["PROJECT_OS_ACCESS_CODE_FULL"]));
    expect(await listed(made.id)).toMatchObject({ state: "full" });
    expect((await listed(made.id)).people).toHaveLength(3);
    // the same person pressing five times at once uses one place
    const again = await make({ product: "ZERO_DATA_ENTRY", maxPeople: 5 });
    const pressed = await Promise.all(Array.from({ length: 5 }, () => answer(caller("hadi").storeAccess.redeem({ code: again.code }))));
    expect(pressed.filter(one => one === "ok")).toHaveLength(1);
    expect((await listed(again.id)).people).toHaveLength(1);
  });

  it("a stopped code and a code past its last day open nothing; stopping keeps what was already given, and the owner can end that too", async () => {
    const made = await make({ maxPeople: 2 });
    const got = await caller("emad").storeAccess.redeem({ code: made.code });
    await caller("admin").storeAccess.setActive({ id: made.id, active: false });
    expect((await listed(made.id)).state).toBe("stopped");
    expect(await answer(caller("faye").storeAccess.redeem({ code: made.code }))).toBe("PROJECT_OS_ACCESS_CODE_STOPPED");
    expect((await caller("emad").productTrials.access({ product: "INVEST" })).freeUntil).toBe(got.endsAt);
    const [grant] = (await listed(made.id)).people;
    expect(await caller("admin").storeAccess.endAccess({ grantId: grant.grantId })).toEqual({ grantId: grant.grantId, ended: true });
    expect(await caller("emad").productTrials.access({ product: "INVEST" })).toMatchObject({ freeUntil: null, freeEnded: true });
    // started again it works; past its last day it does not
    await caller("admin").storeAccess.setActive({ id: made.id, active: true });
    expect(await answer(redeemAccessCode(ids.faye, made.code, async () => false, () => new Date(Date.now() + 31 * DAY)))).toBe("PROJECT_OS_ACCESS_CODE_EXPIRED");
    expect(await answer(caller("faye").storeAccess.redeem({ code: made.code }))).toBe("ok");
    expect(await answer(caller("admin").storeAccess.setActive({ id: randomUUID(), active: false }))).toBe("PROJECT_OS_ACCESS_CODE_NOT_FOUND");
    expect(await answer(caller("admin").storeAccess.endAccess({ grantId: randomUUID() }))).toBe("PROJECT_OS_ACCESS_CODE_NOT_FOUND");
    // every step of the owner's is in the append-only log
    const actions = (await rows(sql`SELECT action FROM store_admin_log WHERE entity = 'access_code' AND entity_id = ${made.id} ORDER BY created_at, id`)).map(row => row.action);
    expect(actions.sort()).toEqual(["activate", "create", "deactivate", "update"]);
  });

  it("a tool closed to customers' own files is not opened by a code, and the code stays good for the day it opens", async () => {
    closed.add("INVEST");
    const made = await make();
    expect((await listed(made.id)).state).toBe("tool_closed");
    expect(await caller("gala").storeAccess.redeem({ code: made.code })).toEqual({ opened: false, product: "INVEST", endsAt: null, experimental: false });
    expect((await caller("gala").productTrials.access({ product: "INVEST" })).state).not.toBe("paid");
    expect((await listed(made.id)).people).toHaveLength(0);
    closed.clear();
    expect(await caller("gala").storeAccess.redeem({ code: made.code })).toMatchObject({ opened: true });
  });

  it("the instant CV, a page and not a tool of the list, takes a code too: closed, it opens for the owner alone and for a customer it waits", async () => {
    closed.add("CV_NOW");
    const all = await caller("admin").storeAccess.overview(); if (!all.allowed) throw new Error("not allowed");
    expect(all.tools.find(item => item.id === "CV_NOW")).toMatchObject({ name: { ar: "سيرة ذاتية فورية" }, open: false });
    const mine = await make({ product: "CV_NOW", maxPeople: 5 });
    expect((await caller("admin").productTrials.access({ product: "CV_NOW" })).state).not.toBe("paid");
    expect(await caller("hadi").storeAccess.redeem({ code: mine.code })).toMatchObject({ opened: false, product: "CV_NOW" });
    expect((await caller("hadi").productTrials.access({ product: "CV_NOW" })).allowed.export).toBe(false);
    expect(await caller("admin").storeAccess.redeem({ code: mine.code })).toMatchObject({ opened: true, product: "CV_NOW" });
    expect(await caller("admin").productTrials.access({ product: "CV_NOW" })).toMatchObject({ state: "paid", allowed: { export: true } });
    await expect(assertToolOperation(ids.admin, "CV_NOW", "export")).resolves.toMatchObject({ state: "paid" });
    expect(await answer(assertToolOperation(ids.hadi, "CV_NOW", "export"))).not.toBe("ok");
  });

  it("the owner's own code opens a closed tool on his own account only, marked as not yet checked; nobody else gets in, by the code or around it", async () => {
    closed.add("INVEST");
    const sample = { data: sampleInvestInput(), format: "csv" as const };
    const mine = await make({ maxPeople: 5 });
    // before he uses a code, being the owner is not enough; and a customer with the same code stays out
    expect(await answer(caller("admin").investSimulator.export(sample))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    expect(await caller("hadi").storeAccess.redeem({ code: mine.code })).toMatchObject({ opened: false });
    expect(await answer(caller("hadi").investSimulator.export(sample))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    expect(await caller("admin").storeAccess.redeem({ code: mine.code })).toMatchObject({ opened: true, experimental: true });
    expect(await caller("admin").productTrials.access({ product: "INVEST" })).toMatchObject({ state: "paid", experimental: true });
    const csv = await caller("admin").investSimulator.export(sample);
    expect(csv.fileName).toMatch(/^EXPERIMENTAL-/);
    expect(Buffer.from(csv.base64, "base64").toString("utf8").split("\r\n")[0]).toContain("تجريبي، لم يجتز فحص الدقة");
    // an account that opened the tool while it was open does not carry on once it closes
    expect(await answer(caller("faye").investSimulator.export(sample))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    // the owner ends it himself, and it is closed to him too
    const grant = (await listed(mine.id)).people.find(person => person.email === email("admin"))!;
    await caller("admin").storeAccess.endAccess({ grantId: grant.grantId });
    expect(await answer(caller("admin").investSimulator.export(sample))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    // an open tool is never marked
    closed.clear();
    const again = await make();
    await caller("admin").storeAccess.redeem({ code: again.code });
    expect((await caller("admin").productTrials.access({ product: "INVEST" })).experimental).toBe(false);
    expect((await caller("admin").investSimulator.export(sample)).fileName).toBe("dashio-invest.csv");
  });

  it("days given on a closed tool run, and a later closing holds them still", async () => {
    const start = new Date("2027-03-01T09:00:00.000Z"), now = Date.parse("2027-03-20T09:00:00.000Z");
    const id = randomUUID(), code = await make({ maxPeople: 2 });
    await (await db()).execute(sql`INSERT INTO store_access_grants (id, code_id, product_code, user_id, starts_at, ends_at) VALUES (${id}, ${code.id}, 'AUTOPILOT', ${ids.dina}, ${start.toISOString()}::timestamptz, ${new Date(start.getTime() + 10 * DAY).toISOString()}::timestamptz)`);
    const during = { AUTOPILOT: [{ from: "2027-02-01T00:00:00Z" }] }, after = { AUTOPILOT: [{ from: "2027-03-05T00:00:00Z" }] };
    expect((await freeAccessOf(ids.dina, "AUTOPILOT", now, during)).open).toBe(false);
    expect((await freeAccessOf(ids.dina, "AUTOPILOT", now, after)).open).toBe(true);
  });

  it("guessing is stopped after ten tries in ten minutes, and a wrong code says nothing more than wrong", async () => {
    const tries: string[] = [];
    for (let i = 0; i < 12; i += 1) tries.push(await answer(caller("anna").storeAccess.redeem({ code: "ABCD-EFGH-JKMN" })));
    expect(tries.slice(0, 10).every(one => one === "PROJECT_OS_ACCESS_CODE_WRONG")).toBe(true);
    expect(tries.slice(10)).toEqual(["PROJECT_OS_ACCESS_CODE_TOO_MANY", "PROJECT_OS_ACCESS_CODE_TOO_MANY"]);
    // another person is not held back by it
    expect(await answer(caller("badr").storeAccess.redeem({ code: "ABCD-EFGH-JKMP" }))).toBe("PROJECT_OS_ACCESS_CODE_WRONG");
  });

  it("the database itself refuses to lengthen an access, hand it over, or change what a code opens", async () => {
    const refused = (query: ReturnType<typeof sql>) => db().then(one => one.execute(query)).then(() => "ok", (error: { message?: string; cause?: { message?: string } }) => `${error.cause?.message ?? ""} ${error.message ?? ""}`);
    expect(await refused(sql`UPDATE store_access_grants SET ends_at = ends_at + interval '30 days' WHERE user_id = ${ids.gala}`)).toContain("PROJECT_OS_FREE_ACCESS_FIXED");
    expect(await refused(sql`UPDATE store_access_grants SET user_id = ${ids.anna} WHERE user_id = ${ids.gala}`)).toContain("PROJECT_OS_FREE_ACCESS_FIXED");
    expect(await refused(sql`UPDATE store_access_codes SET length_count = 24 WHERE created_by_user_id = ${ids.admin}`)).toContain("PROJECT_OS_ACCESS_CODE_FIXED");
  });
});
