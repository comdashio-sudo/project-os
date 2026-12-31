// @vitest-environment jsdom
import React from "react";
import { FLAT_OPEN } from "@shared/flatOpen";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", sent: [] as Record<string, unknown>[], freeSample: true }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/assistant", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [], freeSample: state.freeSample }, isError: false }) }, lead: { useMutation: () => ({ mutate: (input: Record<string, unknown>) => { state.sent.push(input); }, isPending: false, isSuccess: false, error: null }) } } } }));
import { underCheck } from "@shared/storeServices";
vi.mock("@shared/assistantSwitch", () => ({ ASSISTANT_OPEN: true, UNDER_CHECK_BUYER_MAIL: false })); // the page itself, whatever the store shows today
import StoreAssistant from "./StoreAssistant";

beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-12-27T09:00:00Z"), toFake: ["Date"] }); });
afterEach(() => { cleanup(); vi.useRealTimers(); state.freeSample = true; state.language = "ar"; state.sent = []; window.history.replaceState(null, "", "/"); });
const open = (address = "/assistant") => { window.history.replaceState(null, "", address); return render(<StoreAssistant />).container; };
const tap = (box: HTMLElement, choice: string) => fireEvent.click(box.querySelector(`[data-choice="${choice}"]`)!);
const write = (box: HTMLElement, words: string) => { const field = box.querySelector<HTMLInputElement>(".sa-box input")!; fireEvent.change(field, { target: { value: words } }); fireEvent.submit(field.form!); };
/** Writes, then picks the nearest of what the words could mean: the page never picks for them. */
const say = (box: HTMLElement, words: string, choice?: string) => { write(box, words); expect(result(box)).toBeNull(); fireEvent.click(box.querySelector(choice ? `[data-near] [data-choice="${choice}"]` : "[data-near] [data-choice]")!); };
const result = (box: HTMLElement) => box.querySelector<HTMLElement>("[data-result]");
const answerAll = (box: HTMLElement) => { for (let n = 0; n < 5 && !result(box); n++) fireEvent.click(box.querySelector(".sa-chips [data-choice]")!); };

describe("the store's automatic sales assistant (owner, 2026-12-26)", () => {
  it("says it is automatic and not a person before the first question, and its first answers are links that work before the app starts", () => {
    const box = open();
    expect(box.querySelectorAll("h1")).toHaveLength(1);
    expect(box.querySelector(".sa-about")?.textContent).toMatch(/مساعد آلي.*وليس شخصاً/);
    expect(Array.from(box.querySelectorAll(".sa-chips a")).every(link => link.getAttribute("href")?.startsWith("/assistant?need="))).toBe(true);
  });

  it("taps lead to one service with both speeds, then to its own form with the answers already written", () => {
    const box = open();
    tap(box, "docs");
    answerAll(box);
    expect(result(box)?.dataset.result).toBe("order");
    expect(box.querySelectorAll("[data-price] [data-speed]")).toHaveLength(2);
    expect(box.querySelector('[data-section="order"]')).toBeNull();
    fireEvent.click(box.querySelector('[data-cta="assistant-order"]')!);
    const need = box.querySelector<HTMLTextAreaElement>('[data-section="order"] textarea')!;
    expect(need.value.length).toBeGreaterThan(10);
    expect(state.sent).toEqual([]); // nothing leaves the page before the visitor sends it
  });

  it("their own words lead to the same place, and stay in the order", () => {
    const box = open();
    say(box, "عندي فواتير pdf ابغاها في اكسل");
    answerAll(box);
    expect(result(box)?.dataset.item).toMatch(/^DOCS_TO_EXCEL/);
    fireEvent.click(box.querySelector('[data-cta="assistant-order"]')!);
    expect(box.querySelector<HTMLTextAreaElement>('[data-section="order"] textarea')!.value).toContain("عندي فواتير pdf ابغاها في اكسل");
  });

  it("80 invoices from one supplier get the 500-row package; from several, a written price with the reason, and the owner reads both", () => {
    const box = open();
    say(box, "عندي 80 فاتورة إلى اكسل");
    tap(box, "100");
    tap(box, "printed");
    expect(result(box)?.dataset.item).toBe("DOCS_TO_EXCEL");
    cleanup();
    const other = open();
    say(other, "عندي 80 فاتورة إلى اكسل");
    tap(other, "500");
    tap(other, "shapes");
    expect(result(other)?.dataset.result).toBe("custom");
    expect(result(other)?.textContent).toContain("سعرنا المكتوب لا يغطي طلبك (أكثر من شكل للأوراق)");
    const message = other.querySelector<HTMLTextAreaElement>('[data-lead-form="STORE"] textarea')!.value;
    expect(message).toContain("عندي 80 فاتورة");
    expect(message).toContain("خارج حدود السعر المكتوب (أكثر من شكل للأوراق)");
  });

  it("the free sample opens the same form without a price, and is gone when the server or the date says so, or the papers do not fit", () => {
    const start = (last = "printed") => { const box = open(); say(box, "عندي 80 فاتورة إلى اكسل"); tap(box, "100"); tap(box, last); return box; };
    const box = start();
    fireEvent.click(box.querySelector('[data-cta="assistant-free-sample"]')!);
    const form = box.querySelector('[data-section="order"]')!;
    expect(form.querySelector("[data-sample-terms]")).not.toBeNull();
    expect(form.textContent).not.toMatch(/ريال/);
    fireEvent.change(form.querySelector("input[autocomplete=name]")!, { target: { value: "أحمد" } });
    fireEvent.change(form.querySelector("input[type=email]")!, { target: { value: "buyer@example.com" } });
    fireEvent.submit(form.querySelector("form")!);
    expect(state.sent[0]).toMatchObject({ product: "DOCS_FREE_SAMPLE", email: "buyer@example.com" });
    expect(String(state.sent[0].message)).toContain("عندي 80 فاتورة");
    cleanup();
    expect(start("hand").querySelector("[data-free-sample]")).toBeNull();
    cleanup();
    state.freeSample = false;
    expect(start().querySelector("[data-free-sample]")).toBeNull();
    cleanup();
    state.freeSample = true;
    vi.setSystemTime(Date.parse("2027-01-04T21:00:01Z"));
    const late = start();
    expect(late.querySelector("[data-free-sample]")).toBeNull();
    write(late, "عندكم عينة مجانية؟");
    expect(late.querySelector('[data-choice="ask-free"], [data-choice="faq-free"]')).toBeNull();
    expect(late.textContent).not.toContain("أول 5 فواتير");
  });

  it("a board in Excel that follows the stock gets the Excel dashboard and its price, never the contact form", () => {
    const box = open();
    say(box, "ابي لوحة على الاكسل تتابع جرد المستودع كل شهر");
    tap(box, "one");
    expect([result(box)?.dataset.item, result(box)?.dataset.result]).toEqual(["EXCEL_DASHBOARD", "order"]);
    expect(result(box)?.textContent).toContain("964.85");
  });

  it("asked for an account number to pay before agreeing, it gives none, and says at the top and on a tap to pay nothing yet", () => {
    const box = open();
    write(box, "ارسلوا لي رقم الآيبان وأحول لكم الحين قبل ما نتفق");
    expect(box.querySelector(".sa-about")?.textContent).toContain("ولا نعطي رقم حساب في هذه الصفحة");
    tap(box, "ask-pay");
    expect(box.querySelector('[role="log"]')?.textContent).toContain("لا تدفع شيئاً الآن");
    expect(box.textContent).not.toMatch(/SA\d{2}|\d{10,}/);
  });

  // release test 2026-12-27: with a word list deciding, 17 of 54 fresh messages got a wrong service or an answer nobody asked for
  it.each(["عندي شيت فيه الايبان ورقم الحساب لكل موظف، ابي انظفه واوحد الاسماء", "المورد ما رضى يرجع لنا الفلوس، تقدرون تراجعون الفاتورة؟", "ابي تصميم لوحة اعلانية لواجهة المحل", "وين احط الفلوس؟"])("typed words decide nothing: «%s» gets no service and no answer, only choices and the way to send it as it is", message => {
    const box = open();
    write(box, message);
    expect(result(box)).toBeNull();
    expect(Array.from(box.querySelectorAll('[role="log"] [data-who="me"]')).map(turn => turn.textContent).join()).not.toMatch(/تدفع|يعود المبلغ|خصم/);
    tap(box, "as-written");
    expect(box.querySelector<HTMLTextAreaElement>('[data-lead-form="STORE"] textarea')!.value).toContain(message);
  });

  it("a common question is answered on a tap, and leaves the choices, the card and a half-filled order as they were", () => {
    const box = open();
    write(box, "عندي 80 فاتورة إلى اكسل");
    const near = box.querySelectorAll("[data-near] [data-choice]").length;
    tap(box, "faq-refund");
    expect(box.querySelector('[role="log"]')?.textContent).toContain("يعود المبلغ كاملاً قبل بدء التنفيذ");
    expect(box.querySelectorAll("[data-near] [data-choice]")).toHaveLength(near);
    fireEvent.click(box.querySelector("[data-near] [data-choice]")!);
    answerAll(box);
    fireEvent.click(box.querySelector('[data-cta="assistant-order"]')!);
    fireEvent.change(box.querySelector('[data-section="order"] input[autocomplete=name]')!, { target: { value: "أحمد" } });
    tap(box, "faq-time");
    expect(box.querySelector<HTMLInputElement>('[data-section="order"] input[autocomplete=name]')?.value).toBe("أحمد");
  });

  it("an answer to a common question is brought into view, above the card it stands over (seen live 2026-12-27: it stayed out of sight)", () => {
    const seen: Element[] = [], before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) { seen.push(this); };
    try {
      const box = open();
      tap(box, "docs");
      answerAll(box);
      expect(seen.at(-1)?.className).toBe("sa-step"); // a result opens at its name and price
      tap(box, "faq-pay");
      expect(seen.at(-1)?.textContent).toContain("بيانات التحويل البنكي");
      fireEvent.click(box.querySelector('[data-cta="assistant-again"]')!);
      tap(box, "docs");
      expect(seen.at(-1)?.className).toBe("sa-step"); // the next question again, not the last answer
    } finally { Element.prototype.scrollIntoView = before; }
  });

  // the independent release test of 2026-12-27 (84 messages): in these eleven a service under its final check was offered as ready to order
  it.each(([
    ["كم سعر جدول بريمافيرا P6 لمشروع فيلا؟", ["build", "300", "plain"], "P6_SMALL"], ["ابي مراجعة الجدول الزمني قبل ما اقدمه للاستشاري", [], "SCHEDULE_CHECK"],
    ["ابي تحليل التأخير للمشروع وتقرير تقدم", ["300"], "P6_MONTHLY_UPDATE"], ["لوحة power bi صفحة وحدة للمبيعات كم", ["view-1", "one"], "POWER_BI_ONE_PAGE"],
    ["ابي لوحة power bi فيها ٤ صفحات للمشتريات والمخزون", ["one"], "POWER_BI"], ["ابي داشبورد باور بي اي خمس صفحات", ["view-5", "one"], "POWER_BI"], ["تحليل القيمة المكتسبة EVM للمشروع جاهز؟", [], "EARNED_VALUE"],
    ["ابي برنامج زمني ومنهجية لمناقصة", [], "TENDER_PROGRAMME"], ["جدول P6 فيه 800 نشاط بالموارد والتكلفة", ["build", "1000", "loaded"], "P6_MEDIUM"],
    ["I need a one page Power BI dashboard, how much?", ["view-1", "one"], "POWER_BI_ONE_PAGE"], ["Primavera P6 baseline schedule, about 250 activities, price?", ["build", "plain"], "P6_SMALL"],
    ["Earned value analysis for my project, is it available?", [], "EARNED_VALUE"],
  ] as [string, string[], string][]).filter(([, , item]) => underCheck(item)))("«%s» says under final checks on the card, and never offers an order", (message, taps, item) => {
    const english = /^[A-Z]/.test(message);
    state.language = english ? "en" : "ar";
    const box = open();
    write(box, message);
    expect(result(box)).toBeNull();
    fireEvent.click(box.querySelector(`[data-near] [data-choice="service-${item}"]`) ?? box.querySelector("[data-near] [data-choice]")!);
    for (const choice of taps) if (box.querySelector(`.sa-step [data-choice="${choice}"]`)) tap(box, choice);
    expect(result(box)?.dataset.item).toBe(item);
    expect(result(box)?.querySelector('[data-state="check"]')?.textContent).toBe(english ? "Under final checks" : "في الفحص الأخير");
    expect(result(box)?.querySelector("[data-under-check]")).not.toBeNull();
    expect(result(box)?.textContent).not.toMatch(/ريال|SAR|أيام عمل|working day/); // no price and no days before we write them, on the card and in its form
    expect(box.querySelector('[data-cta="assistant-order"]')?.textContent).toBe(english ? "Ask for a quote" : "اطلب عرض سعر");
    fireEvent.click(box.querySelector('[data-cta="assistant-order"]')!);
    expect(box.querySelector('[data-section="order"] form')?.textContent).not.toMatch(/ريال|SAR|أيام عمل|working day/);
    expect(box.querySelector('[data-section="order"] .sv-chosen')?.textContent).toContain(english ? "Under final checks" : "في الفحص الأخير");
    expect(result(box)?.textContent).not.toMatch(/اطلبها الآن|Order it now|وصول الدفع|your payment/);
  });

  it("names the size their words give, not the smaller one", () => {
    const box = open();
    write(box, "ابي داشبورد باور بي اي خمس صفحات");
    expect(box.querySelector("[data-near] [data-choice]")?.textContent).toBe("لوحة Power BI حتى 5 صفحات");
  });

  it("branch closing is named, links its own page, and stays named in the order that goes under the wider service", () => {
    const box = open();
    say(box, "إغلاق الفروع كل ليلة");
    tap(box, "branch-4");
    expect(result(box)?.querySelector("h2")?.textContent).toBe("مبيعات كل فروعك في تقرير واحد كل ليلة");
    expect(result(box)?.textContent).toContain("تطلبها باسم «عمل متكرر من أوله إلى آخره، يمشي وحده»");
    expect(box.querySelector('[data-cta="assistant-sample"]')?.getAttribute("href")).toBe("/services/branch-closing");
    fireEvent.click(box.querySelector('[data-cta="assistant-order"]')!);
    expect(box.querySelector<HTMLTextAreaElement>('[data-section="order"] textarea')!.value).toContain("مبيعات كل فروعك في تقرير واحد كل ليلة");
  });

  it("promises no discount, asks for no money now, and never calls itself a person", () => {
    const box = open();
    write(box, "فيه خصم؟");
    tap(box, "ask-discount");
    expect(box.querySelector('[role="log"]')?.textContent).toContain("ولا الوعد بخصم");
    write(box, "كيف أدفع؟");
    tap(box, "ask-pay");
    expect(box.querySelector('[role="log"]')?.textContent).toContain("لا تدفع شيئاً الآن");
    write(box, "هل أنت روبوت؟");
    tap(box, "ask-bot");
    expect(box.querySelector('[role="log"]')?.textContent).toContain("ولست شخصاً");
  });

  it("what it does not understand is asked again, then goes to us as one message with everything they wrote", () => {
    const box = open();
    write(box, "أحتاج مصمم شعار لمحلي");
    expect(result(box)).toBeNull();
    tap(box, "as-written");
    expect(result(box)?.dataset.result).toBe("custom");
    expect(box.querySelector<HTMLTextAreaElement>('[data-lead-form="STORE"] textarea')!.value).toContain("أحتاج مصمم شعار لمحلي");
  });

  it("a service that is not open shows no price, says what it waits for, and offers to tell them", () => {
    const box = open();
    say(box, "ابي اظهر في اجابات chatgpt لما احد يسأل عن نشاطي");
    if (FLAT_OPEN.includes("AI_VISIBILITY")) { expect(result(box)?.dataset.result).toBe("order"); return; } // open since its price row went live
    expect(result(box)?.dataset.result).toBe("soon");
    expect(result(box)?.textContent).not.toMatch(/ريال|SAR/);
    expect(box.querySelector('[data-cta="assistant-order"]')?.textContent).toBe("أخبرني حين تُفتح");
  });

  it("the video ad is offered at its launch total, 79 for the shop's first one, with three at 249 beside it, and is ordered on its own page (owner, 2026-12-27)", () => {
    const box = open();
    say(box, "أبي فيديو إعلاني لمطعمي");
    expect(result(box)?.dataset.result).toBe("order"); expect(result(box)?.textContent).not.toContain("قيد التطوير");
    expect(Array.from(result(box)!.querySelectorAll("[data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["79", "249"]);
    expect(box.querySelector('[data-cta="assistant-flat"]')?.getAttribute("href")).toBe("/services/video-ad?from=assistant#order"); // its order then says it came through the assistant (ServiceOrderForm)
  });

  it("a link from a ready reply opens on its need, and starting again clears everything", () => {
    const box = open("/assistant?need=docs");
    expect(box.querySelector(".sa-chips")?.getAttribute("data-question")).toBe("docs-pages");
    tap(box, "12");
    fireEvent.click(box.querySelector(`[data-cta="assistant-again"]`)!);
    expect(box.querySelector(".sa-chips")?.getAttribute("data-question")).toBe("need");
    cleanup();
    expect(open("/assistant?need=constructor").querySelector(".sa-chips a")).not.toBeNull();
  });

  it("no Arabic on the English page, from the first question to the order", () => {
    state.language = "en";
    const box = open();
    say(box, "I have invoices to put in Excel");
    answerAll(box);
    expect(box.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });
});
