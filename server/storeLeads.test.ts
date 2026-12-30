import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OutgoingMail } from "./_core/auth/mailer";
import { useMailerForTests } from "./emailNotifications";
import { buildLeadEmail, noteCompanyIntent, normalizeLeadPhone, resetStoreLeadLimitsForTests, storeLeadInput, submitCompanyQuote, submitCvRating, submitRating, submitStoreLead } from "./storeLeads";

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
    expect(normalizeLeadPhone("٠٥٠٠٠٠٠١٠١")).toBe("966500000101");
    expect(normalizeLeadPhone("+۹۶۶ ۵۰ ۰۰۰ ۰۱۰۱")).toBe("966500000101");
    expect(normalizeLeadPhone("call me")).toBeNull();
    expect(normalizeLeadPhone("12345")).toBeNull();
  });

  it("sends one e-mail to the owner's address with the name, the number, the product and a WhatsApp link", async () => {
    await expect(submitStoreLead(lead, "198.51.100.1", env)).resolves.toMatchObject({ received: true, mailed: false });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("owner@example.com");
    expect(sent[0].subject).toContain("ZERO_DATA_ENTRY");
    // the product's own name, not «المتجر عموماً» (coordinator's buyer check 2026-12-23)
    expect(sent[0].subject).not.toContain("المتجر عموماً");
    expect(sent[0].subject).toMatch(/Zero Data Entry|ZDE|موظف|المستندات|بلا إدخال/);
    expect(sent[0].text).toContain("+966551234567");
    expect(sent[0].text).toContain("https://wa.me/966551234567");
    expect(sent[0].text).toContain("فواتير الشهر");
  });

  it("an order for a service is answered by e-mail: the address stands first and is the way to answer, the number only if it was left (2026-12-26)", async () => {
    const order = { name: "أحمد", email: "buyer@example.com", product: "DATA_CLEANUP", language: "ar" as const, page: "/services/data" };
    await expect(submitStoreLead(order, "198.51.100.60", env)).resolves.toMatchObject({ received: true, mailed: true });
    expect(sent[0].text).toContain("البريد: buyer@example.com"); expect(sent[0].text).toContain("الرد: buyer@example.com");
    expect(sent[0].html).toContain('href="mailto:buyer@example.com"'); expect(`${sent[0].text}${sent[0].html}`).not.toMatch(/wa\.me|الجوال/);
    await submitStoreLead({ ...order, phone: "0551234567" }, "198.51.100.61", env);
    expect(sent.map(mail => mail.to)).toEqual(["owner@example.com", "buyer@example.com", "owner@example.com", "buyer@example.com"]); // the owner first, then the buyer's confirmation
    expect(sent[2].text).toContain("الجوال: +966551234567"); expect(sent[2].text).not.toContain("wa.me");
    // neither an address nor a number, or a wrong one of either, is refused
    await expect(submitStoreLead({ ...order, email: "" }, "198.51.100.62", env)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
    await expect(submitStoreLead({ ...order, phone: "not a phone" }, "198.51.100.63", env)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
    expect(storeLeadInput.safeParse({ ...order, email: "buyer@" }).success).toBe(false);
    expect(storeLeadInput.safeParse({ ...order, email: "a@example.com\nBcc: x@example.com" }).success).toBe(false);
  });

  it("names a done-for-you service (owner, 2026-12-24) with its price and days, not its code alone, and keeps the subject the mail searches look for", () => {
    const mail = buildLeadEmail({ name: "أحمد", phone: "966551234567", product: "CLAIM_REVIEW", message: "", language: "ar", page: "/services/cost" }, "o@example.com", new Date(0));
    expect(mail.subject).toMatch(/^مهتم جديد في متجر داشيو: عادي — خدمة: اكتشف أخطاء المستخلصات والكميات قبل اعتماد الدفعة \(CLAIM_REVIEW\)/);
    expect(mail.text).toContain("السعر المعتمد: 599 ريال قبل الضريبة، و688.85 ريال شامل الضريبة، والمدة 3 أيام عمل");
    expect(mail.text).toContain("الصفحة: /services/cost");
    // a tool's request has no such line
    expect(buildLeadEmail({ name: "أحمد", phone: "966551234567", product: "ZERO_DATA_ENTRY", message: "", language: "ar" }, "o@example.com", new Date(0)).text).not.toContain("السعر المعتمد");
  });

  it("puts the chosen speed first, with the price and the days of that speed worked out on the server (owner, 2026-12-24 «اعتمدها»)", () => {
    const order = { name: "أحمد", phone: "966551234567", message: "", language: "ar", speed: "urgent" as const };
    const mail = buildLeadEmail({ ...order, product: "CLAIM_REVIEW" }, "o@example.com", new Date(0));
    expect(mail.subject).toMatch(/^مهتم جديد في متجر داشيو: مستعجل — خدمة: اكتشف أخطاء المستخلصات والكميات قبل اعتماد الدفعة/);
    expect(mail.text).toContain("السرعة: مستعجل");
    expect(mail.text).toContain("السعر المعتمد: 709 ريال قبل الضريبة، و815.35 ريال شامل الضريبة، والمدة يوم عمل واحد");
    // the store's live price of a service that has one, not the table's
    expect(buildLeadEmail({ ...order, product: "P6_SMALL" }, "o@example.com", new Date(0), [{ sku: "P6_SMALL", amountHalalas: 120000 }]).text).toContain("1439 ريال قبل الضريبة");
    expect(storeLeadInput.safeParse({ ...lead, speed: "now" }).success).toBe(false);
    expect(storeLeadInput.safeParse({ ...lead, price: 1 }).success).toBe(false);
  });

  it("an AI service on quote states no price, and one in development asks only to be told", () => {
    const order = { name: "أحمد", phone: "966551234567", message: "", language: "ar" };
    const quote = buildLeadEmail({ ...order, product: "AI_SITE_TEST", speed: "urgent" }, "o@example.com", new Date(0)), soon = buildLeadEmail({ ...order, product: "AI_VISIBILITY" }, "o@example.com", new Date(0));
    expect(quote.subject).toMatch(/^مهتم جديد في متجر داشيو: عرض سعر، مستعجل — خدمة: نجرّب موقعك كأننا زبون/);
    expect(buildLeadEmail({ ...order, product: "POWER_BI" }, "o@example.com", new Date(0)).text).toContain("في الفحص الأخير");
    expect(soon.subject).toMatch(/^مهتم جديد في متجر داشيو: تنبيه عند الفتح — خدمة: الظهور في إجابات الذكاء/);
    for (const mail of [quote, soon]) expect(mail.text).not.toMatch(/ريال/);
  });

  it("a request still goes out when the live price cannot be read: the approved price stands", async () => {
    await submitStoreLead({ ...lead, product: "P6_SMALL", speed: "urgent" }, "198.51.100.77", env);
    expect(sent[0].text).toContain("1339 ريال قبل الضريبة");
  });

  it("escapes what the visitor typed in the HTML, and never lets a line break into the subject", () => {
    const mail = buildLeadEmail({ name: "<b>x</b>\nBcc: a@b.c", phone: "966551234567", product: "STORE", message: "<script>", language: "ar" }, "o@example.com", new Date(0));
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.subject).not.toMatch(/[\r\n]/);
  });

  it("tells a bot that fills the hidden field it was received, and sends nothing", async () => {
    await expect(submitStoreLead({ ...lead, website: "http://spam.example" }, "198.51.100.2", env)).resolves.toMatchObject({ received: true });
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

describe("companies and ratings (owner's orders 2026-12-23)", () => {
  beforeEach(() => {
    sent.length = 0;
    resetStoreLeadLimitsForTests();
    for (const [key, value] of Object.entries({ EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", EMAIL_FROM: "store@example.com" })) vi.stubEnv(key, value);
    useMailerForTests({ send: async mail => { sent.push(mail); } });
  });
  afterEach(() => { useMailerForTests(undefined); vi.unstubAllEnvs(); });
  const quote = { platform: "TASLEEM" as const, company: "شركة البناء المتقدم", name: "سارة", role: "مدير المشاريع", phone: "0501112222", email: "sara@example.com", teamSize: "51-200" as const, projects: 12, need: "متابعة المستخلصات" };

  it("sends a company's quote request to the owner and to every alert address, each in its own e-mail, marked urgent", async () => {
    await submitCompanyQuote(quote, "203.0.113.1", { OWNER_EMAIL: "owner@example.com", STORE_ALERT_EMAILS: "work@example.com, owner@example.com, not-an-address" } as NodeJS.ProcessEnv);
    expect(sent.map(mail => mail.to).sort()).toEqual(["owner@example.com", "work@example.com"]);
    expect(sent[0].subject).toMatch(/^عاجل: طلب عرض سعر من شركة — شركة البناء المتقدم \(تسليم\)/);
    expect(sent[0].text).toContain("+966501112222");
    expect(sent[0].text).toContain("عدد المشاريع: 12");
    expect(sent[0].html).toContain('href="mailto:sara@example.com"'); expect(sent[0].text + sent[0].html).not.toMatch(/wa\.me|واتساب/);
    // the number is optional, one of the two is not
    await submitCompanyQuote({ ...quote, phone: undefined }, "203.0.113.4", { OWNER_EMAIL: "owner@example.com" } as NodeJS.ProcessEnv);
    expect(sent.at(-1)!.text).toContain("البريد: sara@example.com"); expect(sent.at(-1)!.text).not.toMatch(/الجوال|null/);
    await expect(submitCompanyQuote({ ...quote, phone: "", email: "" }, "203.0.113.5", { OWNER_EMAIL: "owner@example.com" } as NodeJS.ProcessEnv)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_BAD_PHONE" });
  });

  it("still delivers when one of the addresses fails, and says so only when none could be sent", async () => {
    useMailerForTests({ send: async mail => { if (mail.to === "owner@example.com") throw new Error("full"); sent.push(mail); } });
    await submitCompanyQuote(quote, "203.0.113.2", { OWNER_EMAIL: "owner@example.com", STORE_ALERT_EMAILS: "work@example.com" } as NodeJS.ProcessEnv);
    expect(sent.map(mail => mail.to)).toEqual(["work@example.com"]);
    await expect(submitCompanyQuote(quote, "203.0.113.3", { OWNER_EMAIL: "owner@example.com" } as NodeJS.ProcessEnv)).rejects.toMatchObject({ message: "PROJECT_OS_STORE_LEAD_NOT_SENT" });
  });

  it("notes a high-intent visit with nothing personal in it, and no more than twice per address in six hours", async () => {
    for (let i = 0; i < 3; i++) await noteCompanyIntent({ signal: "pricing_repeat", platform: "DASHIO", views: 2 + i }, "203.0.113.4", env);
    expect(sent).toHaveLength(2);
    expect(sent[0].text).toContain("لا نعرف من هو");
  });

  it("e-mails every rating with the same searchable subject, and marks 3 or below for attention", async () => {
    await submitRating({ product: "ZERO_DATA_ENTRY", stars: 5 }, "203.0.113.5", env);
    await submitRating({ product: "ZERO_DATA_ENTRY", stars: 2, reasons: ["slow", "inaccurate"], note: "تأخر الملف" }, "203.0.113.5", env);
    expect(sent[0].subject).toBe("تقييم داشيو 5/5 — ZERO_DATA_ENTRY");
    expect(sent[1].subject).toBe("تنبيه: تقييم داشيو 2/5 — ZERO_DATA_ENTRY");
    expect(sent[1].text).toContain("ما لم يعجبه: بطيء، غير دقيق");
    await expect(submitRating({ product: "ZERO_DATA_ENTRY", stars: 6 } as never, "203.0.113.5", env)).rejects.toBeTruthy();
  });

  it("takes the free CV's yes or no with an optional comment, and nothing from the CV", async () => {
    const vote = { liked: false, profession: "nurse" as const, cvLanguage: "ar" as const, design: "soft" as const };
    await submitCvRating({ ...vote, note: "أريد <b>لوناً</b> أخضر، جوالي ٠٥٠٠٠٠٠١٠١ وبريدي a@example.com" }, "203.0.113.6", env);
    expect(sent[0].subject).toBe("تقييم السيرة المجانية: لم تعجبه");
    expect(sent[0].text).toContain("المهنة: ممرض");
    expect(sent[0].text).toContain("[رقم محذوف]");
    expect(sent[0].text).not.toMatch(/0500000101|a@example/);
    expect(sent[0].html).not.toContain("<b>لوناً");
    await expect(submitCvRating({ ...vote, name: "نورة" } as never, "203.0.113.6", env)).rejects.toBeTruthy(); // a field from the CV is refused
    await submitCvRating({ ...vote, website: "x" }, "203.0.113.6", env); // a bot
    expect(sent).toHaveLength(1);
  });

  it("NEGATIVE: a flood of CV ratings never eats the mail the orders need, and a comment that is not kept is not thanked for", async () => {
    const vote = { liked: true, profession: "other" as const, cvLanguage: "en" as const, design: "band" as const };
    for (let i = 0; i < 40; i++) await submitCvRating(vote, `203.0.113.${100 + i}`, env);
    expect(sent).toHaveLength(20);
    await expect(submitCvRating({ ...vote, note: "x" }, "203.0.113.200", env)).rejects.toBeTruthy();
    resetStoreLeadLimitsForTests();
    for (let i = 0; i < 10; i++) await submitCvRating(vote, "203.0.113.7", env);
    await expect(submitCvRating(vote, "203.0.113.7", env)).rejects.toBeTruthy();
  });
});
