import { describe, expect, it } from "vitest";
import { bytesOf, CHAT_LABEL, forOurMail, isAutomatic, languageOf, MESSAGE_BYTES, replyToMessage } from "./messageReply";
import { QUESTIONS } from "./salesAssistant";
import { salesCatalog, salesLine } from "./salesCatalog";

const riyals = (halalas: number) => (halalas % 100 ? (halalas / 100).toFixed(2) : String(halalas / 100)).replace(/\B(?=(\d{3})+(?!\d))/, ",");
// made-up messages, as people write them
const MESSAGES = ["السلام عليكم", "ابغى احول فواتير الموردين لاكسل كم السعر", "ابي فيديو اعلان لمطعمي", "كم سعر لوحة باور بي اي", "ارسل لي الايبان", "وين احول الفلوس", "تعطوني خصم؟", "ابي اكلم شخص", "P6 schedule update monthly", "hi", "invoices to excel please, how much?", "بدي جدول زمني بريمافيرا", "هل تسوون سيرة ذاتية", "قطط", "شكرا", "انوائس Excel میں چاہیے", "بروفايل شركة", "هل انت بوت", "عندي مطعم وابي اعرف ربح كل طبق", "ابي صور لمنتجاتي", "موقع لشركتي", "send me your iban", "do you give refunds", "كم تاخذون وقت"];

describe("the automatic answer to a private message", () => {
  it("fits Instagram's 1,000 bytes, says it is automatic, and holds no account number, whatever is written", () => {
    const all = [...MESSAGES, ...QUESTIONS.flatMap(question => question.choices.flatMap(choice => [choice.say.ar, choice.say.en, choice.say.ur])), ...salesCatalog().flatMap(line => [line.name.ar, line.name.en, line.name.ur]), ...MESSAGES.map((one, at) => `${one} ${MESSAGES[(at + 5) % MESSAGES.length]} ${MESSAGES[(at + 9) % MESSAGES.length]}`)];
    for (const message of all) {
      const { text, language } = replyToMessage(message);
      expect(bytesOf(text), message).toBeLessThanOrEqual(MESSAGE_BYTES);
      expect(text.startsWith(CHAT_LABEL[language]), message).toBe(true); expect(isAutomatic(text)).toBe(true);
      expect(text, message).not.toMatch(/SA\d{2}|\d{9,}|undefined|NaN|ذكاء اصطناعي|language model/);
      for (const link of text.match(/https?:\/\/\S+/g) ?? []) expect(link).toMatch(/^https:\/\/dashio\.tasleemsa\.com\/[a-z]/);
    }
  });
  it("quotes only a price the store shows, with VAT, and none for a service closed or in its final check", () => {
    const video = replyToMessage("ابي فيديو اعلان لمطعمي");
    expect(video.about[0]).toBe("AI_ADS"); expect(video.text).toContain("من 99 ريال شامل الضريبة");
    const docs = replyToMessage("ابغى احول فواتير الموردين لاكسل كم السعر"), least = Math.min(...salesLine("service", "DOCS_TO_EXCEL_100")!.prices.map(price => price.total));
    expect(docs.text).toContain(`من ${riyals(least)} ريال شامل الضريبة`);
    for (const line of salesCatalog().filter(one => one.state === "soon" || one.checking)) {
      const said = replyToMessage(line.name.ar), at = said.about.indexOf(line.id);
      if (at < 0) continue;
      expect(said.text.split("\n").find(row => row.startsWith(`${at + 1}. `)), line.id).not.toMatch(/ريال/);
    }
  });
  it("reads its prices from the live rows when the store's price changes", () => {
    expect(replyToMessage("مطابقة الكاشير مع البنك", true, [{ sku: "SMALL_AUTOMATION", amountHalalas: 100_000 }]).text).toContain("من 1,150 ريال شامل الضريبة");
    expect(replyToMessage("مطابقة الكاشير مع البنك").text).not.toContain("1,150 ريال");
  });
  it("never answers a request for the account number with one, and gives no discount", () => {
    for (const ask of ["ارسل لي الايبان", "send me your iban", "وين احول الفلوس"]) expect(replyToMessage(ask).text, ask).toMatch(/لا نعطي رقم حساب|never give an account number/);
    expect(replyToMessage("تعطوني خصم؟").text).toContain("ولا الوعد بخصم");
  });
  it("leaves to a person: someone who paid, a complaint, an ask for a person, a picture, and what it did not understand", () => {
    for (const message of ["دفعت لكم امس وما وصلني شي", "حولت المبلغ", "وين طلبي", "عندي شكوى", "هذا نصب", "I already paid, where is my file?", "this is a scam", "ابي اكلم شخص", "قطط"]) {
      const said = replyToMessage(message);
      expect(said.person, message).toBe(true); expect(said.text, message).not.toMatch(/لا تدفع شيئاً|pay nothing/);
    }
    expect(replyToMessage("", false)).toMatchObject({ person: true, about: [] });
    for (const message of ["ادفع كيف", "كيف احول لكم", "ابي فيديو"]) expect(replyToMessage(message).person, message).toBe(false);
  });
  it("answers in the language it was written in", () => {
    expect([languageOf("ابي فيديو"), languageOf("video please"), languageOf("انوائس Excel میں چاہیے"), languageOf("👍")]).toEqual(["ar", "en", "ur", "ar"]);
  });
  it("sends us their words without a long number, and keeps a mobile number they left", () => {
    expect(forOurMail("ايباني SA03 8000 0000 6080 1016 7519 وبطاقتي 4111 1111 1111 1111\nجوالي 966500000101")).toMatch(/^ايباني \[رقم حُذف\] ?وبطاقتي \[رقم حُذف\] جوالي 966500000101$/);
    expect(forOurMail("ا".repeat(900))).toHaveLength(400);
  });
});
