import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OutgoingMail } from "./_core/auth/mailer";
import { useMailerForTests } from "./emailNotifications";
import { buildLeadConfirmation, newLeadRef, replyAddress, resetConfirmationLimitsForTests } from "./leadConfirmation";
import { UNDER_CHECK } from "../shared/storeServices";
import { resetStoreLeadLimitsForTests, storeLeadInput, submitStoreLead } from "./storeLeads";

// Owner's order 2026-12-26: an immediate automatic answer to each store request, which can never be used to write to a stranger in our name.
const sent: OutgoingMail[] = [];
const env = { OWNER_EMAIL: "owner@example.com" } as NodeJS.ProcessEnv;
const lead = { name: "عميل http://spam.example", phone: "0500000101", product: "CLAIM_REVIEW", message: "اشترِ الآن http://spam.example", language: "ar" as const, email: "Buyer@Example.com" };
const toBuyer = () => sent.filter(mail => mail.to === "buyer@example.com");

describe("the automatic confirmation of a store request", () => {
  beforeEach(() => {
    sent.length = 0;
    resetStoreLeadLimitsForTests(); resetConfirmationLimitsForTests();
    for (const [key, value] of Object.entries({ EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", SMTP_USER: "u", SMTP_PASSWORD: "p", EMAIL_FROM: "store@example.com" })) vi.stubEnv(key, value);
    useMailerForTests({ send: async mail => { sent.push(mail); } });
  });
  afterEach(() => { useMailerForTests(undefined); vi.unstubAllEnvs(); });

  it("three services in one order (the team of three): both mails name each with its price and days and add them up, worked out here; what is not a service at one price is left out", async () => {
    await submitStoreLead({ name: "أحمد", email: "buyer@example.com", language: "ar", product: "SHOP_REPLY_AGENT", also: ["INVOICES_TO_EXCEL_30", "MENU_TWO_SIDES", "MENU_TWO_SIDES", "NOT_A_SERVICE"], page: "/services/digital-team" }, "198.51.100.9", env);
    const owner = sent.find(mail => mail.to === "owner@example.com")!, buyer = toBuyer()[0].text;
    expect(owner.subject).toContain("(SHOP_REPLY_AGENT) + 2");
    for (const part of ["السعر المعتمد: 199 ريال", "(INVOICES_TO_EXCEL_30)، 49 ريال", "(MENU_TWO_SIDES)، 99 ريال", "المجموع: 347 ريال شامل الضريبة، بلا خصم"]) expect(owner.text).toContain(part);
    for (const part of ["199 ريال شامل الضريبة، 3 أيام عمل", "49 ريال شامل الضريبة", "99 ريال شامل الضريبة", "المجموع: 347 ريال شامل الضريبة (301.74 ريال قبلها)"]) expect(buyer).toContain(part);
    expect(owner.text + buyer).not.toContain("NOT_A_SERVICE");
    await submitStoreLead({ name: "أحمد", email: "buyer@example.com", language: "ar", product: "MENU_TWO_SIDES" }, "198.51.100.10", env);
    expect(toBuyer()[1].text).not.toContain("المجموع");
  });

  it("carries one number in the owner's mail, the visitor's mail and the answer to the page, and the price worked out here", async () => {
    const answer = await submitStoreLead({ ...lead, speed: "urgent" }, "198.51.100.1", env);
    expect(answer.ref).toMatch(/^D-\d{6}-[2-9A-HJKMNP-Z]{4}$/);
    expect(answer.mailed).toBe(true);
    expect(sent.find(mail => mail.to === "owner@example.com")?.text).toContain(`رقم الطلب: ${answer.ref}`);
    expect(sent.find(mail => mail.to === "owner@example.com")?.text).toContain("البريد: buyer@example.com");
    expect(toBuyer()).toHaveLength(1);
    expect(toBuyer()[0].subject).toContain(answer.ref);
    expect(toBuyer()[0].text).toContain("815.35 ريال شامل الضريبة");
    expect(toBuyer()[0].text).toContain("يوم عمل واحد");
  });

  it("repeats nothing the visitor typed, so nobody can send their own words or link to a stranger through us", async () => {
    await submitStoreLead(lead, "198.51.100.2", env);
    for (const part of [toBuyer()[0].subject, toBuyer()[0].text, toBuyer()[0].html]) expect(part).not.toMatch(/spam|اشترِ|500000101|عميل/);
    expect(toBuyer()[0].text).not.toMatch(/https?:/);
    expect(toBuyer()[0].replyTo).toBe("orders@mail.tasleemsa.com");
  });

  it("writes to one address at most twice a day, and from one source three times an hour, while every request still arrives", async () => {
    for (let n = 0; n < 4; n++) await submitStoreLead(lead, `198.51.100.${10 + n}`, env);
    expect(toBuyer()).toHaveLength(2);
    sent.length = 0;
    const answers = [];
    for (let n = 0; n < 4; n++) answers.push(await submitStoreLead({ ...lead, email: `b${n}@example.com` }, "198.51.100.20", env));
    expect(answers.map(answer => answer.mailed)).toEqual([true, true, true, false]);
    expect(sent.filter(mail => mail.to === "owner@example.com")).toHaveLength(4);
  });

  it("no e-mail, no confirmation; a bot is told the same as a person; a refused address does not lose the request", async () => {
    expect((await submitStoreLead({ ...lead, email: "" }, "198.51.100.30", env)).mailed).toBe(false);
    expect(sent).toHaveLength(1);
    const bot = await submitStoreLead({ ...lead, website: "x" }, "198.51.100.31", env);
    expect(bot).toMatchObject({ received: true, ref: expect.stringMatching(/^D-/) });
    expect(sent).toHaveLength(1);
    useMailerForTests({ send: async mail => { if (mail.to !== "owner@example.com") throw new Error("refused"); sent.push(mail); } });
    await expect(submitStoreLead(lead, "198.51.100.32", env)).resolves.toMatchObject({ received: true, mailed: false });
    for (const email of ["a@b.com,c@d.com", "a@b.com\nBcc: c@d.com", "not an address"]) expect(storeLeadInput.safeParse({ ...lead, email }).success, email).toBe(false);
  });

  // the independent release test of 2026-12-27: the mail for these stated a price, days from payment and «after the written agreement you pay»
  it.each(UNDER_CHECK)("%s, under its final check: the mail says so, and states no price, no days and no payment step", id => {
    for (const language of ["ar", "en", "ur"] as const) {
      const mail = buildLeadConfirmation({ ref: "D-261227-K7QX", product: id, language }, "b@example.com", [], "orders@example.com");
      for (const part of [mail.text, mail.html]) {
        expect(part, language).toContain({ ar: "في الفحص الأخير", en: "Under final checks", ur: "آخری جانچ میں" }[language]);
        expect(part, language).not.toMatch(/\d+(\.\d+)? (ريال|ریال)|SAR|شامل الضريبة|with VAT|ٹیکس|وصول الدفع|your payment|تدفع،|you pay|ادائیگی|working days|أيام عمل|15 (ميجابايت|MB)/);
      }
    }
  });

  it("promises no price for a request on quote, and no work for a service that is not open", () => {
    const base = { ref: "D-261226-K7QX", language: "ar" as const };
    expect(buildLeadConfirmation({ ...base, product: "STORE" }, "a@example.com").text).toContain("نكتب لك السعر قبل أن تلتزم بشيء");
    const soon = buildLeadConfirmation({ ...base, product: "SALES_FILE" }, "a@example.com").text;
    expect(soon).toContain("لم نفتح بيعها بعد");
    expect(soon).not.toMatch(/ريال|تدفع/);
  });

  it("the video ad: the choice by its name at its own total with VAT and its days, no speed, and the transfer only after the written agreement", () => {
    // one video ad at its launch price while the store's list says it stands (or is not read), its own 99 once the list says the launch is over (shared/launchOffers.ts)
    const over = buildLeadConfirmation({ ref: "D-261227-K7QX", product: "VIDEO_AD_ONE", language: "ar" }, "a@example.com", [{ sku: "VIDEO_AD_ONE", amountHalalas: 8609, launch: null }] as never, "orders@example.com").text;
    expect(over).toContain("99 ريال شامل الضريبة (86.09 ريال قبلها)");
    for (const [product, name, total, before, days] of [["VIDEO_AD_ONE", "فيديو إعلاني واحد", "79", "68.70", "يومان من أيام العمل"], ["VIDEO_AD_THREE", "ثلاثة فيديوهات إعلانية لمتجر واحد", "249", "216.52", "3 أيام عمل"]]) {
      const text = buildLeadConfirmation({ ref: "D-261227-K7QX", product, language: "ar" }, "a@example.com", [], "orders@example.com").text;
      for (const part of [`طلبك: ${name}`, `${total} ريال شامل الضريبة (${before} ريال قبلها)`, days, product === "VIDEO_AD_ONE" ? "لا تدفع شيئاً قبل أن تصلك بيانات التحويل" : "لا تدفع شيئاً قبل أن يصلك الاتفاق مكتوباً"]) expect(text, product).toContain(part);
      expect(text).not.toMatch(/السرعة|نكتب لك السعر قبل|لم نفتح بيعها/);
    }
  });

  it("a small fixed service: the mail is the written confirmation of its scope, price and time, with the next step, and never an account number (2026-12-31)", () => {
    for (const [product, scope, bring] of [["CV_ONE_LANGUAGE", "نسختين", "سيرتك الحالية"], ["DECK_SMALL", "من 5 إلى 7 شرائح", "محتوى العرض"], ["INVOICES_TO_EXCEL_30", "حتى 30 سطراً", "أوراقك"], ["PRODUCT_PICTURE_ONE", "3 صور", "صور المنتج"], ["VIDEO_AD_ONE", "بثلاث نسخ", "صورك والسعر"], ["MENU_TWO_SIDES", "من وجهين", "أصنافك"]]) {
      const mail = buildLeadConfirmation({ ref: "D-261231-K7QX", product, language: "ar" }, "a@example.com", [], "orders@example.com");
      for (const part of [scope, bring, "هما الاتفاق المكتوب", "بيانات التحويل خلال يوم عمل واحد (الأحد إلى الخميس)", "شامل الضريبة", product === "CV_ONE_LANGUAGE" ? "خلال 24 ساعة من وصول الدفع وكل ما نطلبه منك، في أي يوم من الأسبوع" : "يومان من أيام العمل", "من وصول الدفع وكل ما نطلبه منك"]) expect(mail.text, product).toContain(part);
      expect(mail.text.includes("نسألك حتى 10 أسئلة"), product).toBe(product === "CV_ONE_LANGUAGE"); // the page tells of the questions, so the mail does too
      expect(mail.text + mail.html, product).not.toMatch(/IBAN|آيبان|SA\d{2}/);
      expect(mail.text.includes("والفيديو التالي 99"), product).toBe(product === "VIDEO_AD_ONE");
      const english = buildLeadConfirmation({ ref: "D-261231-K7QX", product, language: "en" }, "a@example.com", [], "orders@example.com"); expect(english.text + english.html, product).not.toMatch(/[\u0600-\u06FF]/);
    }
  });

  it("صنّارة: the buyer's mail says that his requests are counted first, and that nothing is paid before the number and the agreement (owner, 2027-01-02)", () => {
    for (const [language, count, none] of [["ar", "نعدّ طلبات تخصصك", "لا نأخذ منك اشتراكاً"], ["en", "We count the requests for your speciality", "take no subscription from you"], ["ur", "کام گن کر", "سبسکرپشن نہیں لیتے"]] as const) {
      const text = buildLeadConfirmation({ ref: "D-270102-K7QX", product: "SINNARA_MONTH", language }, "a@example.com", [], "orders@example.com").text;
      expect(text).toContain("99"); expect(text).toContain(count); expect(text).toContain(none); expect(text).not.toMatch(/mostaql\.com|IBAN/i);
    }
  });

  it("the posts calculator: both mails state what he chose and its total, worked out here; a number it does not offer is refused", async () => {
    const plan = { tiktok: "D1", instagram: "W3" } as const;
    const mail = buildLeadConfirmation({ ref: "D-270102-K7QX", product: "MARKETING_BASIC", plan, language: "ar" }, "a@example.com", [], "orders@example.com").text;
    for (const part of ["تيك توك: منشور واحد كل يوم", "إنستغرام: 3 منشورات في الأسبوع", "898"]) expect(mail).toContain(part);
    expect(mail).not.toContain("299");
    const { buildLeadEmail, storeLeadInput } = await import("./storeLeads");
    const ours = buildLeadEmail({ name: "أحمد", email: "a@example.com", product: "MARKETING_BASIC", message: "", language: "ar", plan, referrer: "سارة" }, "us@example.com", new Date("2027-01-02T09:00:00Z")).text;
    for (const part of ["اختار في الحاسبة: تيك توك: منشور واحد كل يوم", "898 ريال", "10 صور على الأقل", "دلّه علينا: سارة"]) expect(ours).toContain(part);
    expect(ours).not.toContain("عرض التطبيقين");
    // how to fix it in the store's admin, app by app: an app opens only for who paid for it (owner, 2027-01-02, 12:03)
    expect(ours).toContain("لتثبيته في الإدارة: MARKETING_ONE_D1 (تيك توك)، ثم MARKETING_BASIC (إنستغرام)."); expect(ours).not.toContain("التطبيق:");
    const pack = (app?: "instagram") => buildLeadEmail({ name: "أحمد", email: "a@example.com", product: "MARKETING_GROWTH", message: "", language: "ar", app }, "us@example.com", new Date("2027-01-02T09:00:00Z")).text;
    expect(pack("instagram")).toContain("التطبيق: إنستغرام. لا يُفتح له غيره."); expect(pack()).toContain("لم يختر. اسأله عنه");
    // both platforms at one number of posts: the offer's price in both mails (owner, 2027-01-02)
    for (const [level, sum, singles] of [["W3", "499", "598"], ["D1", "999", "1198"]] as const) {
      const both = { tiktok: level, instagram: level };
      expect(buildLeadConfirmation({ ref: "D-270102-K7QX", product: "MARKETING_BASIC", plan: both, language: "ar" }, "a@example.com", [], "orders@example.com").text).toContain(sum);
      expect(buildLeadEmail({ name: "أحمد", email: "a@example.com", product: "MARKETING_BASIC", message: "", language: "ar", plan: both }, "us@example.com", new Date("2027-01-02T09:00:00Z")).text).toContain(`عرض التطبيقين معاً: ${sum} ريال بدل ${singles} ريال`);
    }
    const sent = { name: "أحمد", email: "a@example.com", product: "MARKETING_BASIC" };
    expect(storeLeadInput.safeParse({ ...sent, plan }).success).toBe(true);
    for (const wrong of [{ tiktok: "D3" }, { tiktok: "D1", total: 1 }]) expect(storeLeadInput.safeParse({ ...sent, plan: wrong }).success).toBe(false);
  });

  it("an agent's sample: free in both mails, its own subject, and what he sends or gets next, with nothing about paying", async () => {
    const { buildLeadEmail } = await import("./storeLeads");
    for (const [product, subject, next] of [["MAGNET_SAMPLE", "عينة مغناطيس", "أرفق صورة واحدة لمنتجك"], ["SINNARA_SAMPLE", "عينة صنّارة", "نعدّ الطلبات المناسبة لتخصصك"]] as const) {
      const ours = buildLeadEmail({ name: "أحمد", email: "a@example.com", product, message: "محل عبايات", language: "ar" }, "us@example.com", new Date("2027-01-02T09:00:00Z"));
      expect(ours.subject.startsWith(subject)).toBe(true); expect(ours.text).toContain("لأول 20 شخصاً"); expect(ours.text).not.toContain("السعر المعتمد");
      const his = buildLeadConfirmation({ ref: "D-270102-K7QX", product, language: "ar" }, "a@example.com", [], "orders@example.com").text;
      expect(his).toContain(next); expect(his).toContain("مجاناً، بلا التزام"); expect(his).not.toMatch(/ريال|تحويل/);
    }
  });

  it("reads whole in each language, and says replies are not read only when they are not", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      const mail = buildLeadConfirmation({ ref: "D-261226-K7QX", product: "P6_SMALL", language }, "a@example.com");
      expect(mail.html).toContain(`lang="${language}"`);
      if (language === "en") expect(mail.text + mail.html).not.toMatch(/[\u0600-\u06FF]/);
    }
    const en = (replyTo: string | null) => buildLeadConfirmation({ ref: "D-1", product: "P6_SMALL", language: "en" }, "a@example.com", [], replyTo);
    expect(en(null).text).toContain("do not read replies");
    expect(en(null).text).toContain("https://dashio.tasleemsa.com/services");
    expect(en("r@example.com").text).toContain("Reply to this message");
    expect(en("r@example.com").text).not.toContain("do not read replies");
    expect([{}, { STORE_REPLY_TO: "Other@Example.com" }, { STORE_REPLY_TO: "off" }, { STORE_REPLY_TO: "a@b.com, c@d.com" }].map(env => replyAddress(env as NodeJS.ProcessEnv))).toEqual(["orders@mail.tasleemsa.com", "other@example.com", null, "orders@mail.tasleemsa.com"]);
  });

  it("dates the number by Riyadh's day", () => { expect(newLeadRef(new Date("2026-12-26T21:30:00Z"))).toMatch(/^D-261227-/); });

  it("the free sample (owner, 2026-12-26): free in both mails, the invoices come as a reply, and nothing about paying", async () => {
    const day = new Date("2026-12-27T09:00:00Z");
    await submitStoreLead({ ...lead, product: "DOCS_FREE_SAMPLE" }, "198.51.100.40", env, day);
    const owner = sent.find(mail => mail.to === "owner@example.com")!;
    expect(owner.subject).toContain("عينة مجانية"); expect(owner.text).toContain("عينة واحدة لكل منشأة"); expect(owner.text).not.toContain("السعر المعتمد");
    for (const part of ["عينة مجانية: أول 5 فواتير", "مجاناً", "يومان من أيام العمل من وصول فواتيرك", "رد على هذه الرسالة وأرفق"]) expect(toBuyer()[0].text, part).toContain(part);
    for (const part of [toBuyer()[0].text, toBuyer()[0].html]) expect(part).not.toMatch(/قبل الضريبة|تدفع|لا تدفع شيئاً قبل/);
    for (const language of ["ar", "en", "ur"] as const) expect(buildLeadConfirmation({ ref: "D-261227-K7QX", product: "DOCS_FREE_SAMPLE", language }, "b@example.com").text, language).not.toMatch(/15 ميجابايت|15 MB/); // replies not read: we write first
  });

  it("a sample asked for after its end, or after it was closed, is refused before any mail leaves", async () => {
    const ask = (at: string, more = {}) => submitStoreLead({ ...lead, product: "DOCS_FREE_SAMPLE" }, "198.51.100.41", { ...env, ...more }, new Date(at));
    await expect(ask("2027-01-01T21:00:00Z")).rejects.toThrow("PROJECT_OS_STORE_SAMPLE_CLOSED");
    await expect(ask("2026-12-28T09:00:00Z", { STORE_FREE_SAMPLE: "off" })).rejects.toThrow("PROJECT_OS_STORE_SAMPLE_CLOSED");
    expect(sent).toHaveLength(0);
  });
});
