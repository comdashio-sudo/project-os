// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SERVICE_WAYS, wayTool } from "@shared/storeServiceWays";
import { DELIVERIES } from "@shared/storeDeliveries";
// the services at one price before any opens (shared/flatOpen.ts); ServiceFlat.test.tsx holds them open, so opening one changes no test
vi.mock("@shared/flatOpen", () => ({ FLAT_OPEN: [], FLAT_HELD: ["AD_TEMPLATE"], FLAT_WAITING: [] }));
import { AI_SERVICES, aiServicePath, LEAD_SERVICES, LEAD_SOON, SERVICE_GROUPS, STORE_SERVICES, serviceAnchor, servicePath, servicesOf, UNDER_CHECK, underCheck } from "@shared/storeServices";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", group: undefined as string | undefined, items: [] as unknown[], mutate: vi.fn(), isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({ group: state.group }), useLocation: () => [state.group ? `/services/${state.group}` : "/services", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: state.items }, isError: false }) }, lead: { useMutation: () => ({ mutate: state.mutate, isPending: false, isSuccess: state.isSuccess, error: state.error }) } } } }));
import { ServicesSection } from "@/components/store/ServicesSection";
import Services from "./Services";

beforeAll(() => {
  // what the ds Select (Radix) asks of a browser and jsdom lacks
  Object.assign(Element.prototype, { hasPointerCapture: () => false, setPointerCapture: () => undefined, releasePointerCapture: () => undefined, scrollIntoView: () => undefined });
});
afterEach(() => { cleanup(); state.language = "ar"; state.group = undefined; state.items = []; state.isSuccess = false; state.error = null; state.mutate.mockClear(); window.location.hash = ""; }); // a press on an «#order» link leaves its anchor in the address, which the next page would scroll to

describe("the price stands right under the title of every page a service is ordered from (critic's walk, 26 Dec 2026)", () => {
  it.each(SERVICE_GROUPS.filter(group => group.id !== "ai" && group.id !== "planning").map(group => group.id))("%s: its lowest-priced service by name, both totals with VAT as the large figures", id => {
    state.group = id;
    const { container } = render(<Services />);
    const top = container.querySelector(".sl-h1")?.nextElementSibling as HTMLElement;
    const lowest = servicesOf(id).filter(service => !underCheck(service.id)).reduce((low, service) => (service.halalas < low.halalas ? service : low));
    expect(top.dataset.priceTop).toBe(lowest.id);
    expect(top.textContent).toContain(lowest.name.ar);
    const total = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2 }).format((lowest.halalas * 1.15) / 100);
    expect(top.querySelector('[data-speed="normal"] b')?.textContent).toContain(total);
    expect(top.querySelectorAll(".sv-speeds em")).toHaveLength(2);
    expect(top.textContent).toMatch(/من وصول دفعك وملفاتك/);
    expect(container.querySelector("[data-order-how]")?.textContent).toContain("نرد على طلبك خلال يوم عمل");
  });
  it("planning, all under its final check: on a written quote, with no price and no days", () => {
    state.group = "planning";
    const { container } = render(<Services />);
    const top = container.querySelector("[data-price-top]")?.textContent ?? "";
    expect(top).toMatch(/في الفحص الأخير.*بعرض سعر مكتوب/); expect(top).not.toMatch(/ريال|\d/);
    expect(container.querySelector('[data-cta="see-prices"]')?.textContent).toBe("شاهد الخدمات"); expect(container.querySelector("#prices-title")?.textContent).not.toContain("أسعار");
  });
});

describe("the AI group's first screen (critic's page scores, 26 Dec 2026)", () => {
  it("gives the lowest price that can be ordered today, says the rest is on quote, and leads the open services to their worked samples", () => {
    state.group = "ai";
    const { container } = render(<Services />);
    const top = container.querySelector("[data-price-top]") as HTMLElement;
    expect(top.dataset.priceTop).toBe("DOCS_TO_EXCEL_100");
    expect(top.textContent).toMatch(/المتاح اليوم.*228\.85.*بعرض سعر/);
    expect(Array.from(container.querySelectorAll('[data-state="open"] [data-cta="worked-sample"]')).map(link => link.getAttribute("href"))).toEqual(["/services/invoice-reminders", "/services/documents-to-excel", "/services/branch-closing"]);
    expect(container.querySelector('[data-service-item="AI_APPS"] .sv-buy')?.textContent).toContain("عدد الشاشات");
  });
});

describe("the AI group's list (critic's lowest page score, 26 Dec 2026)", () => {
  it("stands in three parts: order today, on quote, in development last; and the count says how many of each", () => {
    state.group = "ai";
    const { container } = render(<Services />);
    const parts = Array.from(container.querySelectorAll("[data-stage]"));
    expect(parts.map(part => [part.getAttribute("data-stage"), part.querySelectorAll("[data-service-item]").length])).toEqual([["open", 3], ["quote", 3], ["soon", 16]]);
    expect(container.querySelector(".sv-hero-count")?.textContent).toContain("3 متاحة، 3 بعرض سعر، 16 قيد التطوير");
    for (const link of Array.from(container.querySelectorAll(".sv-by a"))) expect(link.textContent).toMatch(link.getAttribute("data-service") === "POWER_BI_ONE_PAGE" ? /في الفحص الأخير$/ : /شامل الضريبة.*قبلها/);
  });
  it("the automation group shows the monthly match as a made-up example of one workflow, at its price, and one press orders it (coordinator, 2026-12-26)", () => {
    state.group = "automation";
    const { container } = render(<Services />);
    expect(Array.from(container.querySelectorAll("main [data-section]")).map(node => node.getAttribute("data-section")).slice(0, 3)).toEqual(["service-hero", "month-match", "service-list"]);
    expect(container.querySelector("[data-section=service-list]")?.textContent).toContain("كل صف تأخر يظهر بالأحمر في الجدول"); // the film shows it, so the page and the delivery carry it (coordinator, 2026-12-31)
    const box = container.querySelector("#month-match")!;
    expect(box.querySelector("img")?.getAttribute("src")).toBe("/store/samples/before-after/month-match-ar.webp");
    for (const words of ["مختلق", "ولم نجرّبها بعد على ملفات نشاط حقيقي", "عمل متكرر من أوله إلى آخره، يمشي وحده", "1,119"]) expect(box.textContent, words).toContain(words);
    expect(box.textContent).not.toMatch(/ساع|دقيق|أفضل من/); // no time saved and no comparison is promised
    expect(box.querySelector('[data-cta="other-example"]')?.getAttribute("href")).toBe("/services/invoice-reminders");
    fireEvent.click(box.querySelector('[data-cta="order-match"]')!);
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("1,119");
  });
  it("puts the service whose sample is a drawing last among the automation services", () => {
    state.group = "automation";
    const { container } = render(<Services />);
    const items = Array.from(container.querySelectorAll("[data-service-item]")).map(item => item.getAttribute("data-service-item"));
    expect([items[0], items.at(-1)]).toEqual(["APPS_SCRIPT_TASK", "APPSHEET_APP"]);
  });
});

describe("the services on the store's front (owner, 2026-12-24 «جهّز قسم الخدمات»)", () => {
  it("shows the seven groups with every service, its two speeds side by side with the price before and with VAT and the days, and the way to its own place", () => {
    const { container } = render(<ServicesSection />);
    expect(Array.from(container.querySelectorAll("article[data-service-group]")).map(card => card.getAttribute("data-service-group"))).toEqual(SERVICE_GROUPS.map(group => group.id));
    const rows = Array.from(container.querySelectorAll("a[data-service]"));
    expect(rows.map(row => row.getAttribute("href"))).toEqual(SERVICE_GROUPS.flatMap(group => servicesOf(group.id).map(servicePath)));
    const check = container.querySelector('a[data-service="APPS_SCRIPT_TASK"]')?.textContent ?? "";
    expect(check).toContain("419"); expect(check).toContain("481.85"); expect(check).toContain("يومان من أيام العمل");
    const urgent = container.querySelector('a[data-service="APPS_SCRIPT_TASK"] [data-speed="urgent"]')?.textContent ?? "";
    for (const part of ["مستعجل", "499", "573.85", "يوم عمل واحد"]) expect(urgent).toContain(part);
    for (const id of UNDER_CHECK) { const row = container.querySelector(`a[data-service="${id}"]`)?.textContent ?? ""; expect(row, id).toMatch(/في الفحص الأخير.*اطلب عرض سعر/); expect(row, id).not.toMatch(/ريال|عمل/); } // no price and no days
    // the AI services: a state, never a price
    const ai = Array.from(container.querySelectorAll("a[data-ai-service]"));
    expect(ai.map(row => row.getAttribute("href"))).toEqual(AI_SERVICES.map(aiServicePath));
    for (const row of ai) { expect(row.textContent).toMatch(/متاحة|بعرض سعر|قيد التطوير/); expect(row.textContent).not.toMatch(/ريال/); }
    expect(container.querySelector('[data-cta="order-service"]')?.getAttribute("href")).toBe("/services#order");
  });

  it("leads with only what can be ordered now, each on its own page; what is in development stands under the groups with no price (2026-12-27)", () => {
    for (const page of [<ServicesSection key="front" />, <Services key="page" />]) {
      const { container } = render(page);
      const five = Array.from(container.querySelectorAll("a[data-lead]"));
      expect(five.map(link => link.getAttribute("data-lead"))).toEqual(["documents", "branch-closing", "automation", "dashboards", ...LEAD_SOON.map(lead => lead.id)]);
      expect(five.map(link => link.getAttribute("href"))).toEqual([...LEAD_SERVICES, ...LEAD_SOON].map(lead => lead.path));
      ["199", "1,119", "419", "839"].forEach((price, index) => expect(five[index].textContent, String(index)).toContain(price));
      // each price beside its total with VAT, on the cards and on every group (live check, 2026-12-25: they said «before VAT» and no total)
      ["228.85", "1,286.85", "481.85", "964.85"].forEach((total, index) => { const price = five[index].querySelector(".sv-from")!; expect(price.textContent, String(index)).toContain(total); expect(price.querySelector("small")?.textContent, String(index)).not.toContain(total); }); // the total is the larger figure
      for (const card of Array.from(container.querySelectorAll('article[data-service-group]:not([data-service-group="ai"]):not([data-service-group="planning"]) .sv-from'))) expect(card.querySelector("small")?.textContent).toMatch(/شامل الضريبة، و[\u2066-\u2069]*\d.*قبلها/);
      expect(container.querySelector('[data-service-group="planning"] .sv-from')?.textContent).toMatch(/في الفحص الأخير/); expect(container.querySelector('[data-service-group="planning"] .sv-from')?.textContent).not.toMatch(/ريال/);
      for (const link of five.slice(4)) { expect(link.textContent).toContain("قيد التطوير"); expect(link.textContent).not.toMatch(/ريال|\d/); }
      const groups = Array.from(container.querySelectorAll("article[data-service-group]"));
      expect(five[3].compareDocumentPosition(groups[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(five[4].compareDocumentPosition(groups[groups.length - 1]) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
      cleanup();
    }
  });

  it("follows the price the owner sets in the store for a service that has a price row", () => {
    state.items = [{ sku: "SMALL_AUTOMATION", name: { ar: "x", en: "x" }, unit: "service", amountHalalas: 120000, tools: [], vatHalalas: 18000, offer: null }];
    const { container } = render(<ServicesSection />);
    expect(container.querySelector('a[data-service="SMALL_AUTOMATION"]')?.textContent).toContain("1,200");
    expect(container.querySelector('a[data-service="SMALL_AUTOMATION"] [data-speed="urgent"]')?.textContent).toContain("1,439");
  });
});

describe("a service under its final check (owner, 2026-12-26: planning and Power BI)", () => {
  it("says so on its card and in the form, shows no price and no days (quality, 2026-12-27), and takes a request for a quote", () => {
    for (const [group, checked, clear] of [["planning", ["SCHEDULE_CHECK", "P6_MONTHLY_UPDATE", "P6_SMALL", "P6_MEDIUM", "TENDER_PROGRAMME", "EARNED_VALUE"], null], ["dashboards", ["POWER_BI", "POWER_BI_ONE_PAGE"], "EXCEL_DASHBOARD"]] as const) {
      state.group = group;
      const { container } = render(<Services />);
      const card = (id: string) => container.querySelector(`[data-service-item="${id}"]`) as HTMLElement;
      for (const id of checked) { expect(card(id).textContent, id).toMatch(/في الفحص الأخير.*ولا تدفع شيئاً قبل ذلك.*اطلب عرض سعر/); const buy = card(id).querySelector(".sv-buy")!; expect(buy.textContent, id).not.toMatch(/ريال|\d/); expect(buy.querySelector("input"), id).toBeNull(); expect(card(id).textContent, id).not.toContain("السعر الذي في هذه البطاقة"); }
      if (clear) { expect(card(clear).textContent).not.toContain("الفحص الأخير"); expect(card(clear).textContent).toContain("اطلب هذه الخدمة"); }
      fireEvent.click(card(checked[0]).querySelector('[data-cta="order-this"]')!);
      expect(container.querySelector('[data-order="form"] [data-under-check]')).not.toBeNull();
      cleanup();
    }
  });
});

describe("a group's page", () => {
  it("shows a sample of what the buyer receives on each card that has one: a picture that opens the file, in Arabic or in English", () => {
    const shown: string[] = [];
    for (const language of ["ar", "en", "ur"] as const) for (const group of SERVICE_GROUPS) {
      state.language = language; state.group = group.id;
      const { container } = render(<Services />);
      for (const sample of Array.from(container.querySelectorAll<HTMLElement>("[data-delivery]"))) {
        const id = sample.getAttribute("data-delivery")!, suffix = language === "ar" ? "ar" : "en";
        expect(sample.closest("[data-service-item]")?.getAttribute("data-service-item")).toBe(id);
        const link = sample.querySelector('[data-cta="open-delivery"]')!;
        expect(link.getAttribute("href")).toBe(`/store/samples/delivery/${DELIVERIES[id].file}-${suffix}.pdf`);
        expect(sample.querySelector("img")?.getAttribute("src")).toBe(link.getAttribute("href")!.replace(".pdf", ".webp"));
        expect(sample.querySelector("figcaption")?.textContent).toContain(DELIVERIES[id].line[language]);
        shown.push(`${language} ${id}`);
      }
      cleanup();
    }
    expect(shown.sort()).toEqual(["ar", "en", "ur"].flatMap(language => Object.keys(DELIVERIES).map(id => `${language} ${id}`)).sort());
  });

  it("offers the ways to get the same result where a tool of ours does the job, and promises no own-file use of a closed tool", () => {
    for (const language of ["ar", "en", "ur"] as const) for (const group of SERVICE_GROUPS) {
      state.language = language; state.group = group.id;
      const { container } = render(<Services />);
      expect(Array.from(container.querySelectorAll("[data-ways]")).map(box => box.getAttribute("data-ways")).sort()).toEqual(servicesOf(group.id).map(service => service.id).filter(id => SERVICE_WAYS[id]).sort());
      if (group.id === "dashboards") expect(container.querySelector("[data-service-item]")?.getAttribute("data-service-item")).toBe("EXCEL_DASHBOARD");
      for (const box of Array.from(container.querySelectorAll<HTMLElement>("[data-ways]"))) {
        const way = SERVICE_WAYS[box.getAttribute("data-ways")!];
        expect(box.querySelectorAll("li")).toHaveLength(1 + (way.tool ? 1 : 0) + (way.auto ? 1 : 0));
        if (way.auto) expect(box.querySelector('[data-cta="way-auto"]')?.getAttribute("href")).toBe("/services/automation#small-automation");
        if (!way.tool) { expect(box.querySelector('[data-way="self"]')).toBeNull(); continue; } // its tool was taken off the store (STORE_REMOVED)
        expect(box.querySelector('[data-cta="way-tool"]')?.getAttribute("href")).toBe(wayTool(way.tool).path);
        const tool = wayTool(way.tool), self = box.querySelector('[data-way="self"]')?.textContent;
        if (tool.xml && language === "en") { expect(self).toContain("XML"); expect(self).toContain("does not read scanned paper"); }
        else if (!tool.own && language === "en") expect(self).toContain("ready example");
      }
      cleanup();
    }
  });

  it("holds each service with what the buyer receives, what we need, what is outside, its price and its order button", () => {
    for (const group of SERVICE_GROUPS) {
      state.group = group.id;
      const { container } = render(<Services />);
      expect(container.querySelectorAll("h1")).toHaveLength(1);
      expect(container.querySelector(`[data-sample="${group.id}"]`)?.textContent).toContain("ببيانات مختلقة");
      for (const service of servicesOf(group.id)) {
        const item = container.querySelector(`#${serviceAnchor(service.id)}`) as HTMLElement;
        for (const part of ["[data-gets] li", "[data-needs] li", ".sv-outside", ...(underCheck(service.id) ? [] : [".sv-buy [data-speed=normal] b", ".sv-buy [data-speed=urgent] b"]), '[data-cta="order-this"]']) expect(item.querySelector(part), `${service.id} ${part}`).toBeTruthy();
      }
      expect(container.querySelector("[data-service-refund]")?.textContent).toContain("كامل المبلغ قبل بدء التنفيذ");
      // the other six groups, never this one again
      expect(container.querySelectorAll('[data-section="other-services"] [data-service-group]')).toHaveLength(6);
      cleanup();
    }
  });

  it("the AI page: an open service leads to priced ones, a quoted one shows no price, and one in development says what it waits for", () => {
    state.group = "ai";
    const { container } = render(<Services />);
    expect(container.querySelectorAll("[data-service-item]")).toHaveLength(AI_SERVICES.length);
    for (const service of AI_SERVICES) {
      const item = container.querySelector(`#${serviceAnchor(service.id)}`) as HTMLElement;
      expect(item.querySelectorAll("a[data-service]"), service.id).toHaveLength(service.by?.length ?? 0);
      expect(Boolean(item.querySelector('[data-cta="quote-this"]')), service.id).toBe(service.state === "quote");
      expect(Boolean(item.querySelector('[data-cta="tell-me"]') && item.querySelector("[data-waits]")), service.id).toBe(service.state === "soon");
      if (service.state !== "open") expect(item.textContent, service.id).not.toMatch(/ريال/);
    }
  });

  it("says the P6 licence condition before the order, and never asks for a card or a file, or shows a bank account", () => {
    state.group = "planning";
    const { container } = render(<Services />);
    expect(container.querySelectorAll("[data-condition]")).toHaveLength(2);
    expect(container.querySelector('input[type="file"], [data-cta="pay"], [data-payment]')).toBeNull();
    expect(container.textContent).toContain("بتحويل بنكي، بعد أن نتفق كتابةً على النطاق والسعر والموعد ونؤكد طلبك");
    expect(container.textContent).not.toMatch(/ميسر|الدفع الإلكتروني/);
    expect(container.textContent).toContain("ولا يلزمك بشيء");
    expect(container.textContent).not.toMatch(/IBAN|آيبان|linkedin/i);
  });

  it("no Arabic is left on the English page", () => {
    state.language = "en";
    for (const group of [undefined, ...SERVICE_GROUPS.map(item => item.id)]) {
      state.group = group;
      const { container } = render(<Services />);
      expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
      cleanup();
    }
  });

  it("an address with no group says so and leads to all the services", () => {
    state.group = "nothing-here";
    const { container } = render(<Services />);
    expect(screen.getByRole("alert").textContent).toContain("لا توجد مجموعة");
    expect(container.querySelector('a[href="/services"]')).toBeTruthy();
  });
});

describe("ordering a service", () => {
  it("«order this service» fills the form with it, and the order carries its code, the number and the page", async () => {
    state.group = "cost";
    const user = userEvent.setup();
    const { container } = render(<Services />);
    await user.click((container.querySelector("#claim-review") as HTMLElement).querySelector('[data-cta="order-this"]') as HTMLElement);
    const form = container.querySelector('[data-order="form"]') as HTMLElement;
    expect(form.querySelector(".sv-chosen")?.textContent).toContain("اكتشف أخطاء المستخلصات");
    expect(form.querySelector(".sv-chosen")?.textContent).toContain("688.85");
    await user.type(within(form).getByLabelText(/^الاسم/), "أحمد");
    await user.type(within(form).getByLabelText(/بريدك أو جوالك/), "buyer@example.com");
    await user.type(within(form).getByLabelText(/ماذا تحتاج/), "مستخلص 3 لمبنى مكاتب");
    await user.click(within(form).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "CLAIM_REVIEW", message: "مستخلص 3 لمبنى مكاتب", speed: "normal", language: "ar", page: "/services/cost", website: "" });
  });

  it("the speed chosen on the service's card is the one in the form, with its price and time, and the one sent", async () => {
    state.group = "cost";
    const user = userEvent.setup();
    const { container } = render(<Services />);
    const card = container.querySelector("#claim-review") as HTMLElement;
    await user.click(within(card).getByRole("radio", { name: /مستعجل/ }));
    await user.click(card.querySelector('[data-cta="order-this"]') as HTMLElement);
    const form = container.querySelector('[data-order="form"]') as HTMLElement;
    for (const part of ["مستعجل", "709", "815.35", "يوم عمل واحد"]) expect(form.querySelector(".sv-chosen")?.textContent).toContain(part);
    expect((within(form).getByRole("radio", { name: /مستعجل/ }) as HTMLInputElement).checked).toBe(true);
    await user.type(within(form).getByLabelText(/^الاسم/), "أحمد");
    await user.type(within(form).getByLabelText(/بريدك أو جوالك/), "٠٥٥١٢٣٤٥٦٧"); // a mobile alone is enough
    await user.click(within(form).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ product: "CLAIM_REVIEW", speed: "urgent", phone: "0551234567" })); expect(state.mutate.mock.calls.at(-1)?.[0]).not.toHaveProperty("email");
  });

  it("«tell me when it opens» sends the service's code and no speed, and says it is a notice, not an order", async () => {
    state.group = "ai";
    const user = userEvent.setup();
    const { container } = render(<Services />);
    await user.click((container.querySelector("#ai-support") as HTMLElement).querySelector('[data-cta="tell-me"]') as HTMLElement);
    const form = container.querySelector('[data-order="form"]') as HTMLElement;
    expect(form.querySelector("h2")?.textContent).toBe("أخبرني حين تُفتح"); expect(form.querySelector('input[type="radio"]')).toBeNull();
    await user.type(within(form).getByLabelText(/^الاسم/), "أحمد");
    await user.type(within(form).getByLabelText(/البريد الإلكتروني/), "buyer@example.com");
    await user.click(within(form).getByRole("button", { name: "أخبرني" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "AI_SUPPORT", message: "", language: "ar", page: "/services/ai", website: "" });
  });

  it("sends nothing before a name, an e-mail address and a service are there, and says which is missing", async () => {
    const user = userEvent.setup();
    const { container } = render(<Services />);
    await user.click(screen.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).not.toHaveBeenCalled();
    for (const text of ["اكتب اسمك (حرفان على الأقل).", "اختر الخدمة التي تريدها."]) expect(screen.getByText(text)).toBeTruthy();
    expect(container.querySelector(".sl-lead-trap")?.getAttribute("aria-hidden")).toBe("true");
  });

  it.each([
    ["ar", "أرسل الطلب", /^الاسم/, /^بريدك أو جوالك/, /^الخدمة/, ["اكتب اسمك (حرفان على الأقل).", "اكتب بريداً صحيحاً أو رقم جوال صحيحاً", "اختر الخدمة التي تريدها."]],
    ["en", "Send the order", /^Name/, /^Your e-mail or mobile/, /^Service/, ["Enter your name (at least two letters).", "Enter a valid e-mail address or mobile number", "Choose the service you want."]],
    ["ur", "آرڈر بھیجیں", /^نام/, /^آپ کی ای میل یا موبائل/, /^سروس/, ["اپنا نام لکھیں (کم از کم دو حروف)۔", "درست ای میل یا موبائل نمبر لکھیں", "مطلوبہ سروس چنیں۔"]],
  ] as const)("a refused press takes the buyer to the first missing field, with its words beside it (%s)", async (language, send, name, email, service, words) => {
    state.language = language;
    const seen: Element[] = [], scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) { seen.push(this); });
    const user = userEvent.setup();
    const { container } = render(<Services />), form = within(container.querySelector('[data-order="form"]') as HTMLElement);
    expect(seen).toEqual([]); // opening the page moves nothing
    const press = () => user.click(form.getByRole("button", { name: send }));
    const beside = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map(id => document.getElementById(id)?.textContent).join(" ");
    const at = async (label: RegExp, says: string) => { await press(); const field = form.getByLabelText(label); expect(document.activeElement).toBe(field); expect(seen.at(-1)).toBe(field); expect(beside(field)).toContain(says); };
    await at(name, words[0]); await at(name, words[0]); // a second press on the same missing field answers again
    await user.type(form.getByLabelText(name), "Ahmed"); await user.type(form.getByLabelText(email), "ahmed@"); await at(email, words[1]);
    await user.type(form.getByLabelText(email), "example.com"); await at(service, words[2]);
    expect(state.mutate).not.toHaveBeenCalled();
    scroll.mockRestore();
  });

  it("no services page, form or thank-you promises WhatsApp or a call, because nobody follows the number; a number left by choice must still be one (owner, 2026-12-26 «عدم الإعلان عن قناة تواصل لا يتابعها أحد»)", async () => {
    for (const language of ["ar", "en", "ur"] as const) for (const group of [undefined, ...SERVICE_GROUPS.map(item => item.id)]) for (const done of [false, true]) {
      state.language = language; state.group = group; state.isSuccess = done;
      const { container } = render(<Services />);
      expect(container.textContent, `${language} ${group} ${done}`).not.toMatch(/واتساب|whatsapp|واٹس|بالاتصال|by phone|فون پر/i);
      cleanup();
    }
    state.language = "ar"; state.group = "real-estate"; state.isSuccess = false;
    const user = userEvent.setup(), { container } = render(<Services />), form = within(container.querySelector('[data-order="form"]') as HTMLElement);
    await user.type(form.getByLabelText(/^الاسم/), "أحمد"); await user.type(form.getByLabelText(/بريدك أو جوالك/), "12");
    await user.click(form.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).not.toHaveBeenCalled(); expect(document.activeElement).toBe(form.getByLabelText(/بريدك أو جوالك/));
  });

  it("a group of one service has it chosen already", () => {
    state.group = "real-estate";
    const { container } = render(<Services />);
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("احسب ربح مشروعك السكني");
  });

  it("a link that names a service opens the form with it chosen", () => {
    state.group = "planning"; window.location.hash = "#order-p6-small";
    const { container } = render(<Services />);
    window.location.hash = "";
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("300 نشاط");
  });

  it("after the order: when we answer, what happens next, and that nothing was paid", () => {
    state.group = "real-estate"; state.isSuccess = true;
    const moved: Element[] = [], before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () { moved.push(this); };
    const { container } = render(<Services />);
    Element.prototype.scrollIntoView = before;
    const done = container.querySelector('[data-order="sent"]') as HTMLElement;
    expect(moved).toContain(done); // on a phone the answer is brought back into view
    expect(done.textContent).toContain("خلال يوم عمل واحد");
    expect(done.querySelectorAll("ol li")).toHaveLength(3);
    expect(done.textContent).toContain("لم تدفع شيئاً");
    expect(done.querySelector("form")).toBeNull();
  });

  it("NEGATIVE: no services page, form or thank-you shows an account number, a card brand or a date for payment; all say to agree in writing before a transfer (owner, 2026-12-25 «نعم، للخدمات فقط»)", () => {
    const paid = { ar: ["بتحويل بنكي", "كتابةً"], en: ["bank transfer", "in writing"], ur: ["بینک ٹرانسفر", "تحریری"] };
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      for (const isSuccess of [false, true]) {
        state.isSuccess = isSuccess;
        for (const group of [undefined, ...SERVICE_GROUPS.map(item => item.id)]) {
          state.group = group;
          const { container } = render(<><ServicesSection /><Services /></>);
          // each text by itself, so figures drawn side by side do not read as one long number
          const text = Array.from(container.querySelectorAll("*")).flatMap(node => Array.from(node.childNodes).filter(child => child.nodeType === Node.TEXT_NODE).map(child => child.textContent ?? "")).join("\n");
          for (const part of paid[language]) expect(text, `${language} ${group}`).toContain(part);
          expect(text, `${language} ${group}`).not.toMatch(/\bIBAN\b|آيبان|\bSA\d{2}|\d{10,}|visa|mastercard|\bmada\b|apple pay/i);
          cleanup();
        }
      }
    }
  });

  it("NEGATIVE: an order that did not arrive says so and offers TikTok, never «it arrived»", () => {
    state.error = { message: "PROJECT_OS_STORE_LEAD_NOT_SENT" };
    const { container } = render(<Services />);
    expect(container.querySelector('[data-order="failed"]')?.textContent).toContain("لم يصل طلبك");
    expect(container.querySelector('[data-cta="contact-tiktok"]')).toBeTruthy();
    expect(container.querySelector('[data-order="sent"]')).toBeNull();
  });

  it("every service can be chosen in the form", () => { expect(STORE_SERVICES.every(service => /^[A-Z0-9_-]{2,40}$/.test(service.id))).toBe(true); });
});
