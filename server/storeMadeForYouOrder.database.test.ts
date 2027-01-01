import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import type { TrpcContext } from "./_core/context";
import type { OutgoingMail } from "./_core/auth/mailer";
import { useMailerForTests } from "./emailNotifications";
import { appRouter } from "./routers";
import { resetStoreLeadLimitsForTests } from "./storeLeads";
import { FLAT_SERVICES } from "../shared/storeServices";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Critic's note 37 of 2026-12-30 (owner 2027-01-01 «اغلق كل ملاحظات الناقد»): one test order from the «حسب طلبك» page, with made-up details, on a real
// database with the price rows as the migrations wrote them (0095), through the same public route the page's form calls. Nothing goes to a live store:
// the mailer is the test one. It shows that an order for each choice on the page reaches the owner's inbox with its name and price, and that the buyer
// gets the confirmation with the same request number.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("an order from the «حسب طلبك» page reaches the owner", () => {
  const sent: OutgoingMail[] = [];
  const choices = FLAT_SERVICES.filter(item => item.of === "MADE_FOR_YOU" || item.also === "MADE_FOR_YOU");
  const caller = (ip: string) => appRouter.createCaller({ user: null, req: { ip, headers: {} }, res: {} } as unknown as TrpcContext);
  const run = async (query: ReturnType<typeof sql>) => ((await (await getDb())!.execute(query)) as unknown as { rows: Record<string, unknown>[] }).rows;
  beforeEach(() => {
    sent.length = 0;
    resetStoreLeadLimitsForTests();
    for (const [key, value] of Object.entries({ OWNER_EMAIL: "owner@example.com", EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", EMAIL_FROM: "store@example.com" })) vi.stubEnv(key, value);
    useMailerForTests({ send: async mail => { sent.push(mail); } });
  });
  afterEach(() => { useMailerForTests(undefined); vi.unstubAllEnvs(); });

  it("the page has choices, and each one has its price row in the database", async () => {
    expect(choices.length).toBeGreaterThan(0);
    const rows = await run(sql`SELECT sku FROM store_prices WHERE sku IN (${sql.join(choices.map(item => sql`${item.id}`), sql`, `)})`);
    expect(rows.map(row => row.sku).sort()).toEqual(choices.map(item => item.id).sort());
  });

  it("each choice, ordered with an e-mail address, sends the owner one mail with its name, code and price, then the buyer a confirmation with the same number", async () => {
    let n = 10;
    for (const item of choices) {
      sent.length = 0;
      const answer = await caller(`203.0.113.${n++}`).storeCommerce.lead({ name: "عميل تجريبي", email: "buyer@example.com", product: item.id, message: "طلب تجريبي ببيانات مختلقة", language: "ar", page: "/services/made-for-you" });
      expect(answer, item.id).toMatchObject({ received: true, mailed: true });
      expect(sent.map(mail => mail.to), item.id).toEqual(["owner@example.com", "buyer@example.com"]);
      expect(sent[0].subject, item.id).toContain(item.id);
      expect(sent[0].text, item.id).toContain(item.name.ar);
      expect(sent[0].text, item.id).toContain("شامل الضريبة");
      expect(sent[0].text, item.id).toContain("buyer@example.com");
      expect(`${sent[0].text}${sent[0].subject}`, item.id).toContain(answer.ref);
      expect(`${sent[1].text}${sent[1].subject}`, item.id).toContain(answer.ref);
    }
  });
});
