import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OutgoingMail } from "./_core/auth/mailer";
import { useMailerForTests } from "./emailNotifications";
import { buildLeadEmail, normalizeLeadPhone, resetStoreLeadLimitsForTests, submitStoreLead } from "./storeLeads";

const sent: OutgoingMail[] = [];
const env = { OWNER_EMAIL: "Owner@Example.com" } as NodeJS.ProcessEnv;
const lead = { name: "أحمد", phone: "0551234567", product: "ZERO_DATA_ENTRY", message: "أريد تجربة على فواتير الشهر", language: "ar" as const, page: "/products/zero-data-entry" };

describe("store leads (coordinator's order 2026-12-23): name and number go to the owner's inbox at once", () => {
  beforeEach(() => {
    sent.length = 0;
    resetStoreLeadLimitsForTests();
    for (const [key, value] of Object.entries({ EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", EMAIL_FROM: "store@example.com" })) vi.stubEnv(key, value);
    useMailerForTests({ send: async mail => { sent.push(mail); } });
  });
  afterEach(() => { useMailerForTests(undefined); vi.unstubAllEnvs(); });

  it("writes a Saudi mobile number the way WhatsApp opens it, and refuses what is not a number", () => {
    expect(normalizeLeadPhone("055 123 4567")).toBe("966551234567");
    expect(normalizeLeadPhone("+966 55 123 4567")).toBe("966551234567");
    expect(normalizeLeadPhone("00971501234567")).toBe("971501234567");
    expect(normalizeLeadPhone("call me")).toBeNull();
    expect(normalizeLeadPhone("12345")).toBeNull();
  });

  it("sends one e-mail to the owner's address with the name, the number, the product and a WhatsApp link", async () => {
    await expect(submitStoreLead(lead, "198.51.100.1", env)).resolves.toEqual({ received: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("owner@example.com");
    expect(sent[0].subject).toContain("ZERO_DATA_ENTRY");
    expect(sent[0].text).toContain("+966551234567");
    expect(sent[0].text).toContain("https://wa.me/966551234567");
    expect(sent[0].text).toContain("فواتير الشهر");
  });

  it("escapes what the visitor typed in the HTML, and never lets a line break into the subject", () => {
    const mail = buildLeadEmail({ name: "<b>x</b>\nBcc: a@b.c", phone: "966551234567", product: "STORE", message: "<script>", language: "ar" }, "o@example.com", new Date(0));
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.subject).not.toMatch(/[\r\n]/);
  });

  it("tells a bot that fills the hidden field it was received, and sends nothing", async () => {
    await expect(submitStoreLead({ ...lead, website: "http://spam.example" }, "198.51.100.2", env)).resolves.toEqual({ received: true });
    expect(sent).toHaveLength(0);
  });

  it("stops the sixth try from one address within ten minutes", async () => {
    for (let i = 0; i < 5; i++) await submitStoreLead(lead, "198.51.100.3", env);
    await expect(submitStoreLead(lead, "198.51.100.3", env)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(sent).toHaveLength(5);
  });

  it("says the lead was not sent when no sender or owner address is set, instead of pretending", async () => {
    await expect(submitStoreLead(lead, "198.51.100.4", {} as NodeJS.ProcessEnv)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
    useMailerForTests({ send: async () => { throw new Error("smtp down"); } });
    await expect(submitStoreLead(lead, "198.51.100.5", env)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
  });

  it("refuses a number that is not a phone number", async () => {
    await expect(submitStoreLead({ ...lead, phone: "not a phone" }, "198.51.100.6", env)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
  });
});
