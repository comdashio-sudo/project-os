import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OutgoingMail } from "./_core/auth/mailer";
import { useMailerForTests } from "./emailNotifications";
import { resetConfirmationLimitsForTests } from "./leadConfirmation";
import { resetStoreLeadLimitsForTests, submitStoreLead } from "./storeLeads";
import { STORE_SERVICES, UNDER_CHECK, underCheck } from "../shared/storeServices";

// The switch of shared/assistantSwitch.ts: off, a service under its final check sends the buyer no automatic mail, and nothing else changes.
const mail = vi.hoisted(() => ({ on: false }));
vi.mock("../shared/assistantSwitch", () => ({ ASSISTANT_OPEN: false, get UNDER_CHECK_BUYER_MAIL() { return mail.on; } }));
const sent: OutgoingMail[] = [], env = { OWNER_EMAIL: "owner@example.com" } as NodeJS.ProcessEnv, other = STORE_SERVICES.find(service => !underCheck(service.id))!.id;
const ask = (product: string) => submitStoreLead({ name: "أحمد", phone: "", product, message: "", language: "ar", email: "buyer@example.com" }, "198.51.100.60", env);
const to = (address: string) => sent.filter(one => one.to === address).length;

describe("the buyer's mail for a service under its final check", () => {
  beforeEach(() => {
    sent.length = 0; mail.on = false;
    resetStoreLeadLimitsForTests(); resetConfirmationLimitsForTests();
    for (const [key, value] of Object.entries({ EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", EMAIL_FROM: "store@example.com" })) vi.stubEnv(key, value);
    useMailerForTests({ send: async one => { sent.push(one); } });
  });
  afterEach(() => { useMailerForTests(undefined); vi.unstubAllEnvs(); });

  it.each(UNDER_CHECK)("off: %s reaches the owner with its number on the screen, and no mail goes to the buyer", async id => {
    expect(await ask(id)).toMatchObject({ received: true, mailed: false, ref: expect.stringMatching(/^D-/) });
    expect([to("owner@example.com"), to("buyer@example.com")]).toEqual([1, 0]);
  });
  it("off: any other service's buyer still gets the mail", async () => {
    expect((await ask(other)).mailed).toBe(true);
    expect(to("buyer@example.com")).toBe(1);
  });
  it.each(UNDER_CHECK)("on: %s sends the buyer a mail that says it is under its final check", async id => {
    mail.on = true;
    expect((await ask(id)).mailed).toBe(true);
    expect(sent.find(one => one.to === "buyer@example.com")?.text).toContain("في الفحص الأخير");
  });
});
