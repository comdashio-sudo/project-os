import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import type { OutgoingMail } from "./_core/auth/mailer";
import { useMailerForTests } from "./emailNotifications";
import { resetStoreLeadLimitsForTests, submitCvRating } from "./storeLeads";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner, 2026-12-28 («نعم، أضف الجدول»): the free CV page's answers are kept in store_cv_ratings (0093), on a real database under the application's restricted role.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the free CV's ratings table", () => {
  const sent: OutgoingMail[] = [];
  const env = { OWNER_EMAIL: "owner@example.com" } as NodeJS.ProcessEnv;
  const vote = { liked: true, profession: "nurse" as const, cvLanguage: "ar" as const, design: "soft" as const };
  const run = async (query: ReturnType<typeof sql>) => ((await (await getDb())!.execute(query)) as unknown as { rows: Record<string, unknown>[] }).rows;
  beforeEach(async () => {
    sent.length = 0;
    resetStoreLeadLimitsForTests();
    await run(sql`DELETE FROM store_cv_ratings`);
    for (const [key, value] of Object.entries({ EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", EMAIL_FROM: "store@example.com" })) vi.stubEnv(key, value);
    useMailerForTests({ send: async mail => { sent.push(mail); } });
  });
  afterEach(async () => { useMailerForTests(undefined); vi.unstubAllEnvs(); await run(sql`DELETE FROM store_cv_ratings`); });

  it("keeps the answer and the comment without a number or an address in it, and mails the comment with the count", async () => {
    await submitCvRating(vote, "203.0.113.1", env);
    await submitCvRating(vote, "203.0.113.2", env);
    await submitCvRating({ ...vote, liked: false, note: "أريد لوناً أخضر، جوالي 0500000101 وبريدي a@example.com" }, "203.0.113.3", env);
    const rows = await run(sql`SELECT liked, note, profession, cv_language, design FROM store_cv_ratings ORDER BY created_at`);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({ liked: true, note: "", profession: "nurse", cv_language: "ar", design: "soft" });
    expect(String(rows[2].note)).toContain("لوناً أخضر"); expect(String(rows[2].note)).not.toMatch(/0500000101|example\.com/);
    expect(sent).toHaveLength(2); // the day's first answer and the comment, not the bare second vote
    expect(sent[1].text).toContain("المجموع: أعجبت 2 من 3، منها 3 في آخر 24 ساعة");
  });

  it("stands when the mail does not go: the row is the record", async () => {
    useMailerForTests({ send: async () => { throw new Error("smtp down"); } });
    await expect(submitCvRating({ ...vote, note: "جميلة" }, "203.0.113.4", env)).resolves.toMatchObject({ received: true });
    expect(await run(sql`SELECT note FROM store_cv_ratings`)).toEqual([{ note: "جميلة" }]);
  });

  it("stops at the day's limit: a comment is told so, a bare vote is not kept", async () => {
    await run(sql`INSERT INTO store_cv_ratings (id, liked, profession, cv_language, design) SELECT 'fill-' || n, true, 'nurse', 'ar', 'soft' FROM generate_series(1, 2000) n`);
    await expect(submitCvRating({ ...vote, note: "x" }, "203.0.113.5", env)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(submitCvRating(vote, "203.0.113.5", env)).resolves.toMatchObject({ received: true });
    expect(await run(sql`SELECT count(*)::int AS n FROM store_cv_ratings`)).toEqual([{ n: 2000 }]);
  });
});
