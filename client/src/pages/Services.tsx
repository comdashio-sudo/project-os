import { DirectionProvider } from "@/components/ds";
import { LanguageToggle } from "@/components/LanguageToggle";
import { FIRST_PAINT_ID, useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { AgentCards, agentsNow } from "@/components/store/AgentCards";
import { DeliverySample } from "@/components/store/DeliverySample";
import { MonthMatch } from "@/components/store/MonthMatch";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { AI_TODAY, FlatBox, OrderHow, ServicePriceTop } from "@/components/store/ServicePriceTop";
import { ServiceSample } from "@/components/store/ServiceSample";
import { ServiceWays } from "@/components/store/ServiceWays";
import { AI_STATES, AssistantLink, CheckBadge, FromPrice, LeadServices, ServiceFacts, ServiceGroups, StateBadge, useServiceRows, pricedNow } from "@/components/store/ServicesSection";
import { flatWords } from "@/components/store/flatWords";
import { serviceWords } from "@/components/store/serviceWords";
import { SpeedChoice } from "@/components/store/SpeedChoice";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { QUICK_WORDS, quickOrder } from "@shared/quickOrder";
import { AI_SERVICES, flatsNow, OFFER_SERVICES, offersOf, orderedBy, SAMPLE_PATHS, SERVICE_GROUPS, serviceAnchor, serviceById, serviceHalalas, servicePath, SERVICES_PATH, servicesOf, underCheck, type AiService, type ServiceGroupId, type ServiceSpeed, type StoreService } from "@shared/storeServices";
import { AI_PAGES, EXAMPLES, GROUP_PAGES, OFFER_PAGES, SERVICE_PAGES, type AiPage, type ServicePage } from "@shared/storeServicePages";
import React, { useEffect, useRef, useState } from "react";
import { StoreWay } from "@/components/store/StoreWay";
import { Link, useLocation, useParams } from "wouter";
import "@/components/store/liveShift.css";
import "./servicesPage.css";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services' own pages. /services holds the groups, how an order goes and the order form;
// /services/<group> holds each service of the group: what the buyer receives, what we need from them, what is outside it, its two speeds (standard and
// urgent) with the price before and with VAT and the working days, and its order button. /services/ai shows each AI service in its true state. Prices: the store's live rows, or the approved table (shared/storeServices.ts). Payment, for these
// services only and until Moyasar works: by bank transfer after the scope and date are agreed in writing (owner, 2026-12-25 «نعم، للخدمات فقط»). No account number stands on the page.

export function usePageWords() {
  const { language } = useLanguage();
  return pickLanguage(language, {
    ar: { home: "الصفحة الرئيسية", store: "المتجر", all: "كل الخدمات", list: "الخدمات وأسعارها", gets: "ما تستلمه", needs: "ما نحتاجه منك", outside: "خارج السعر:", orderKind: "اطلب: ", flatSteps: ["تطلب وترسل ما عندك", "نتفق كتابةً، ثم تدفع", "نسألك، ثم تستلم"], oneSpeed: "سرعة واحدة بالمدة المكتوبة. لا يوجد طلب مستعجل لهذه الخدمة الآن.", withVatDays: "المدة من الدفع واكتمال ملفاتك", orderThis: "اطلب هذه الخدمة", order: "اطلب الخدمة", see: "شاهد الأسعار", aiList: "الخدمات وحالة كل واحدة", stages: { open: "تطلبها اليوم بسعرها", quote: "بعرض سعر مكتوب", soon: "قيد التطوير، ولا تُطلب بعد" }, seeAi: "شاهد الخدمات", through: "تُطلب اليوم بهذه الخدمات:", quoteLine: "نكتب لك النطاق والسعر والموعد، ثم تقرر. مستعجل؟ اخترها في الطلب ونخبرك إن كان ممكناً.", quoteThis: "اطلب عرض سعر", waits: "ماذا تنتظر:", tellMe: "أخبرني حين تُفتح", worked: "شاهد مثالاً كاملاً وجرّبه", how: "كيف تتم الخدمة", steps: [["تطلب", "تختار السرعة وتكتب اسمك وبريدك، ونرد عليك بالبريد خلال يوم عمل واحد."], ["نكتب لك النطاق", "ما الذي ستستلمه، وبأي سعر، ومتى. لا نبدأ قبل موافقتك."], ["ترسل ملفاتك وتستلم", "ترسل ملفاتك رداً على رسالتنا. نبدأ حين يصل الدفع والملفات كاملة، وتستلم في الموعد المكتوب، ولك جولتا تعديل."]],
      terms: "الشروط بوضوح", limits: "الحدود والشروط، كلها هنا", oneRound: "وخدمة كُتب في صفحتها جولة واحدة، فلها جولة واحدة.", rules: [["الدفع", "بتحويل بنكي، بعد أن نتفق كتابةً على النطاق والسعر والموعد ونؤكد طلبك، ثم نبدأ العمل. لا تحوّل شيئاً قبل هذا التأكيد. والطلب نفسه مجاني ولا يلزمك بشيء."], ["التعديلات", "جولتا تعديل ضمن النطاق المكتوب. ما يخرج عنه نسعّره لك قبل تنفيذه."], ["السرعة", "عادي أو مستعجل، بسعر ومدة مكتوبين لكل منهما. ونؤكد لك موعد المستعجل في النطاق قبل أن تدفع."], ["المدة", "أيام عمل، تُحسب من وصول الدفع واكتمال الملفات المطلوبة."], ["حدود السعر", "السعر للحدود المكتوبة في كل خدمة. إن كان عملك أكبر منها نخبرك بالسعر قبل أن تلتزم بشيء."]], refund: "الاسترداد", refundLine: "كامل المبلغ قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا.", policy: "سياسة الاسترداد",
      others: "خدمات أخرى", missing: "لا توجد مجموعة خدمات بهذا العنوان.", foot: "داشيو. كل الأمثلة في هذه الصفحة بيانات مختلقة." },
    en: { home: "Home", store: "The store", all: "All services", list: "Services and prices", gets: "What you receive", needs: "What we need from you", outside: "Not in the price:", orderKind: "Order: ", flatSteps: ["You order and send what you have", "We agree in writing, then you pay", "We ask, then you receive it"], oneSpeed: "One speed, in the written time. There is no urgent order for this service yet.", withVatDays: "Counted from payment and complete files", orderThis: "Order this service", order: "Order a service", see: "See the prices", aiList: "The services, and where each one stands", stages: { open: "Order today, at its price", quote: "On a written quote", soon: "In development, not open to order yet" }, seeAi: "See the services", through: "Order it today through:", quoteLine: "We write you the scope, the price and the date, then you decide. Urgent? Choose it in the order and we tell you if it is possible.", quoteThis: "Ask for a quote", waits: "What it waits for:", tellMe: "Tell me when it opens", worked: "See and try a full example", how: "How it goes", steps: [["You order", "Choose the speed and write your name and e-mail, and we answer by e-mail within one business day."], ["We write the scope", "What you will receive, at what price and when. We do not start before you agree."], ["You send your files and receive the work", "You send your files as a reply to our e-mail. We start once the payment and all the files have arrived, deliver on the written date, and you have two revision rounds."]],
      terms: "The terms, plainly", limits: "Limits and terms, all here", oneRound: "A service whose own page says one round has one.", rules: [["Payment", "By bank transfer, after we agree the scope, the price and the date in writing and confirm your order, and then the work starts. Transfer nothing before that confirmation. The order itself is free and commits you to nothing."], ["Revisions", "Two rounds within the written scope. Anything beyond it is priced for you before we do it."], ["Speed", "Standard or urgent, each with its own written price and time. We confirm the urgent date in the scope before you pay."], ["Time", "Business days, counted from when the payment and all the files we need have arrived."], ["Limits of the price", "The price covers the limits written in each service. If your work is larger, we tell you the price before you commit to anything."]], refund: "Refund", refundLine: "In full before the work starts, none after it unless the fault is ours.", policy: "Refund policy",
      others: "Other services", missing: "There is no group of services at this address.", foot: "DASHIO. Every example on this page is made-up data." },
    ur: { home: "ہوم", store: "اسٹور", all: "تمام خدمات", list: "خدمات اور قیمتیں", gets: "آپ کو کیا ملتا ہے", needs: "ہمیں آپ سے کیا چاہیے", outside: "قیمت میں شامل نہیں:", orderKind: "منگوائیں: ", flatSteps: ["آپ آرڈر دیتے اور جو ہے وہ بھیجتے ہیں", "ہم تحریری اتفاق کرتے ہیں، پھر آپ ادائیگی کرتے ہیں", "ہم پوچھتے ہیں، پھر آپ کو ملتا ہے"], oneSpeed: "ایک ہی رفتار، لکھی ہوئی مدت میں۔ اس سروس کے لیے ابھی فوری آرڈر نہیں۔", withVatDays: "مدت ادائیگی اور مکمل فائلوں کے بعد سے", orderThis: "یہ سروس منگوائیں", order: "سروس منگوائیں", see: "قیمتیں دیکھیں", aiList: "خدمات اور ہر ایک کی حالت", stages: { open: "آج اپنی قیمت پر منگوائیں", quote: "قیمت لکھ کر", soon: "زیر تیاری، ابھی نہیں منگوا سکتے" }, seeAi: "خدمات دیکھیں", through: "آج ان خدمات سے منگوائیں:", quoteLine: "ہم دائرہ، قیمت اور تاریخ لکھ کر دیتے ہیں، پھر آپ فیصلہ کرتے ہیں۔ فوری چاہیے؟ آرڈر میں چنیں، ہم بتائیں گے ممکن ہے یا نہیں۔", quoteThis: "قیمت لکھوائیں", waits: "کس چیز کا انتظار ہے:", tellMe: "کھلنے پر مجھے بتائیں", worked: "مکمل مثال دیکھیں اور آزمائیں", how: "کام کیسے ہوتا ہے", steps: [["آپ آرڈر دیتے ہیں", "رفتار چنیں، نام اور ای میل لکھیں، ہم ایک کاروباری دن میں ای میل پر جواب دیتے ہیں۔"], ["ہم دائرہ لکھتے ہیں", "آپ کو کیا ملے گا، کس قیمت پر اور کب۔ آپ کی منظوری سے پہلے کام شروع نہیں ہوتا۔"], ["آپ فائلیں بھیجتے اور کام پاتے ہیں", "آپ ہماری ای میل کے جواب میں فائلیں بھیجتے ہیں۔ ادائیگی اور تمام فائلیں ملنے پر ہم شروع کرتے ہیں، لکھی ہوئی تاریخ پر دیتے ہیں، اور دو بار ترمیم آپ کا حق ہے۔"]],
      terms: "شرائط، صاف الفاظ میں", limits: "حدود اور شرائط، سب یہاں", oneRound: "جس سروس کے اپنے صفحے پر ایک بار لکھا ہو، اس میں ایک بار۔", rules: [["ادائیگی", "بینک ٹرانسفر سے، جب دائرہ، قیمت اور تاریخ تحریری طور پر طے ہو جائیں اور ہم آپ کے آرڈر کی تصدیق کر دیں، پھر کام شروع ہوتا ہے۔ اس تصدیق سے پہلے کچھ منتقل نہ کریں۔ آرڈر دینا مفت ہے اور آپ کسی چیز کے پابند نہیں ہوتے۔"], ["ترامیم", "لکھے ہوئے دائرے کے اندر دو بار۔ اس سے باہر کا کام کرنے سے پہلے اس کی قیمت بتائی جاتی ہے۔"], ["رفتار", "عام یا فوری، ہر ایک کی لکھی ہوئی قیمت اور مدت۔ فوری کی تاریخ ہم ادائیگی سے پہلے دائرے میں پکی کرتے ہیں۔"], ["مدت", "کاروباری دن، ادائیگی اور تمام مطلوبہ فائلیں ملنے کے وقت سے۔"], ["قیمت کی حد", "قیمت ہر سروس میں لکھی حدوں کے لیے ہے۔ کام اس سے بڑا ہو تو کسی پابندی سے پہلے قیمت بتاتے ہیں۔"]], refund: "رقم کی واپسی", refundLine: "کام شروع ہونے سے پہلے پوری رقم، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔", policy: "واپسی کی پالیسی",
      others: "دیگر خدمات", missing: "اس پتے پر خدمات کا کوئی گروپ نہیں۔", foot: "داشیو۔ اس صفحے کی تمام مثالیں فرضی ڈیٹا ہیں۔" },
  });
}

type Points = (typeof SERVICE_PAGES)[string]["gets"];
function Scope({ gets, needs }: { gets: Points; needs: Points }) {
  const { language } = useLanguage();
  const t = usePageWords();
  const points = (items: Points) => <ul>{items.map(item => <li key={item.en}>{item[language]}</li>)}</ul>;
  return <div className="sv-cols"><div data-gets=""><h4>{t.gets}</h4>{points(gets)}</div><div data-needs=""><h4>{t.needs}</h4>{points(needs)}</div></div>;
}

/** The service's trade name, small under the name a buyer reads: who knows it searches for it by that. */
function Formal({ id }: { id: string }) {
  const { language } = useLanguage();
  return EXAMPLES[id]?.formal ? <p className="sv-formal">{EXAMPLES[id].formal![language]}</p> : null;
}
/** One example a shop owner takes in at a glance, before and after, from a sample we keep (shared/storeServicePages.ts EXAMPLES). */
function Example({ id }: { id: string }) {
  const { language } = useLanguage();
  const item = EXAMPLES[id], t = pickLanguage(language, { ar: ["قبل", "بعد"], en: ["Before", "After"], ur: ["پہلے", "بعد"] });
  return item?.before && item.after ? <dl className="sv-example" data-example={id}><div><dt>{t[0]}</dt><dd>{item.before[language]}</dd></div><div><dt>{t[1]}</dt><dd>{item.after[language]}</dd></div></dl> : null;
}

/** `scope`: the words of a job sold under this service on a page of its own; its general scope, samples and ways stay on the group's page. */
export function ServiceItem({ service, speed, onSpeed, onOrder, worked = true, scope }: { service: StoreService; worked?: boolean; scope?: ServicePage; speed: ServiceSpeed; onSpeed: (speed: ServiceSpeed) => void; onOrder: () => void }) {
  const { language } = useLanguage();
  const t = usePageWords();
  const page = scope ?? SERVICE_PAGES[service.id], words = serviceWords(language), checking = underCheck(service.id);
  return (
    <article id={serviceAnchor(service.id)} className="sv-item" data-service-item={service.id}>
      <div>
        <h3>{service.name[language]} <CheckBadge id={service.id} /></h3>
        <Formal id={service.id} />
        {checking ? <p className="sv-condition" data-under-check="">{words.checkLine}</p> : null}
        <p className="sv-purpose">{page.purpose[language]}</p>
        {scope ? null : <Example id={service.id} />}
        <Scope gets={page.gets} needs={page.needs} />
        {page.condition ? <p className="sv-condition" data-condition="">{page.condition[language]}</p> : null}
        <p className="sv-outside"><b>{t.outside}</b> {page.outside[language]}</p>
        {worked && SAMPLE_PATHS[service.id] ? <p className="sv-worked"><Link href={SAMPLE_PATHS[service.id]} data-cta="worked-sample">{t.worked}</Link></p> : null}
      </div>
      {/* under its final check: no price and no days, as in the order form and its mail; we write them in the quote (quality, 2026-12-27) */}
      <div className="sv-buy" data-service-price={checking ? undefined : service.id}>
        {checking ? <span>{t.quoteLine}</span> : <><SpeedChoice name={`speed-${serviceAnchor(service.id)}`} service={service} speed={speed} onSpeed={onSpeed} />
        <span>{t.withVatDays}</span></>}
        <a href="#order" className="sl-btn sl-btn-main" data-cta="order-this" onClick={onOrder}>{checking ? words.checkAsk : t.orderThis}</a>
      </div>
      {scope ? null : <><DeliverySample service={service.id} name={service.name[language]} /><ServiceWays service={service.id} /></>}
    </article>
  );
}

/** An AI service in its state: an open one leads to the priced services that do it, a quoted one to the order form, and one in development says what it waits for. */
export function AiItem({ service, onOrder, worked = true, limits = true }: { service: AiService; onOrder: (id: string) => void; worked?: boolean; /** False where the page holds its limits in one place under the price (FlatLimits). */ limits?: boolean }) {
  const { language } = useLanguage();
  const t = usePageWords();
  const rows = useServiceRows();
  const flats = flatsNow(service.id, rows), words = AI_PAGES[service.id] ?? OFFER_PAGES[service.id];
  // in development: what it is and what it waits for; its scope is a promise that shows once it can be ordered
  const page: AiPage = service.state === "soon" ? { purpose: words.purpose, waits: words.waits } : { ...words, waits: undefined };
  return (
    <article id={serviceAnchor(service.id)} className="sv-item sv-ai-item" data-service-item={service.id} data-state={service.state}>
      <div>
        <h3>{service.name[language]} <StateBadge state={service.state} /></h3>
        <Formal id={service.id} />
        <p className="sv-purpose">{page.purpose[language]}</p>
        <Example id={service.id} />
        {page.gets && page.needs ? <Scope gets={page.gets} needs={page.needs} /> : null}
        {page.outside && limits ? <p className="sv-outside"><b>{t.outside}</b> {page.outside[language]}</p> : null}
        {worked && service.state !== "soon" && SAMPLE_PATHS[service.id] ? <p className="sv-worked"><Link href={SAMPLE_PATHS[service.id]} data-cta="worked-sample">{t.worked}</Link></p> : null}
        {page.waits ? <p className="sv-outside" data-waits=""><b>{t.waits}</b> {page.waits[language]}</p> : null}
        {service.by ? <><p className="sv-through">{t.through}</p><ul className="sv-by">{service.by.map(id => serviceById(id)!).map(item => <li key={item.id}><Link href={servicePath(item)} data-service={item.id}><span className="sv-name">{item.name[language]}</span><span>{underCheck(item.id) ? serviceWords(language).check : <FromPrice halalas={serviceHalalas(item, rows)} />}</span></Link></li>)}</ul></> : null}
      </div>
      {/* at a price of its own: each choice with its total, its days and its own order button */}
      {flats.length ? <div className="sv-buy" data-service-price={service.id}>
        {flats.map(flat => <div key={flat.id} className="sv-flat"><div className="sv-speeds" data-one=""><FlatBox service={flat} label={flat.kind[language]} /></div><a href="#order" className="sl-btn sl-btn-main" data-cta="order-this" onClick={() => onOrder(flat.id)}>{t.orderKind}{flat.kind[language]}</a></div>)}
        <span>{flatWords(service.id, language).clock}</span>
      </div> : service.state === "open" ? null : <div className="sv-buy">
        {service.state === "quote" ? <span>{page.decides ? <><b>{page.decides[language]}</b> </> : null}{t.quoteLine}</span> : null}
        <a href="#order" className={`sl-btn ${service.state === "quote" ? "sl-btn-main" : "sl-btn-ghost"}`} data-cta={service.state === "quote" ? "quote-this" : "tell-me"} onClick={() => onOrder(service.id)}>{service.state === "quote" ? t.quoteThis : t.tellMe}</a>
      </div>}
    </article>
  );
}

/** A link to a service opens on that service (its anchor), once the page is there; a page opened from inside the store starts at its top. */
export function useAnchor(key: string) {
  // the first page of the visit keeps where the reader had scrolled in its drawn copy (firstPaint.ts); after that, a new page starts at its top
  const first = useRef(typeof document !== "undefined" && Boolean(document.getElementById(FIRST_PAINT_ID)));
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    const target = /^[a-z0-9-]+$/.test(anchor) ? document.getElementById(anchor.startsWith("order-") ? "order" : anchor) : null;
    if (target) target.scrollIntoView?.();
    else if (!anchor && window.scrollY > 0 && !first.current) window.scrollTo(0, 0);
    first.current = false;
  }, [key]);
}

/** The service whose sample the buyer can try and open comes first on its group's page, and one whose sample is only a drawing of screens last: the strongest
 *  proof first (critic's page scores, 26 Dec 2026). */
const proof = (id: string) => (SAMPLE_PATHS[id] ? 0 : id === "APPSHEET_APP" ? 2 : 1);
const provenFirst = <T extends { id: string }>(services: readonly T[]) => [...services].sort((a, b) => proof(a.id) - proof(b.id));

/** An offer of this group that anyone can order today with one revision round, not the two of every other service. */
const oneRound = (group: ServiceGroupId | "all") => (group === "all" ? [...AI_SERVICES, ...OFFER_SERVICES] : group === "ai" ? AI_SERVICES : offersOf(group)).some(service => flatsNow(service.id).length && flatWords(service.id, "ar").rounds);

function RefundRow() {
  const t = usePageWords();
  return <div data-service-refund=""><dt>{t.refund}</dt><dd>{t.refundLine} <Link href="/policies">{t.policy}</Link></dd></div>;
}

/** How an order goes and its terms: the same words on every services page. A service at one price and one speed (`flat`) has its own steps here, and its terms stand with
 *  its limits under its price (FlatLimits). `listed`: a page that lists several services says so where one of them has a single revision round. */
export function HowAndTerms({ flat, listed }: { flat?: string; listed?: ServiceGroupId | "all" }) {
  const { language } = useLanguage();
  const t = usePageWords(), rows = useServiceRows(), own = flat ? flatWords(flat, language) : null;
  // the page has a small fixed service: its shorter way (shared/quickOrder.ts); a larger choice beside it keeps its written scope, and the page says so
  const kinds = flat ? flatsNow(flat, rows) : [], quick = quickOrder(kinds.find(kind => quickOrder(kind.id))?.id), q = QUICK_WORDS[language];
  const short = own && quick ? [...q.steps(quick.bring[language], null), own.steps[2]].map((line, index) => index || kinds.every(kind => quickOrder(kind.id)) ? line : `${line} ${q.larger}`) : null;
  const steps = own ? (short ? q.names : t.flatSteps).map((name, index) => [name, (short ?? own.steps)[index]]) : t.steps;
  const rules = listed && oneRound(listed) ? t.rules.map(([name, line], index) => [name, index === 1 ? `${line} ${t.oneRound}` : line]) : t.rules;
  return (
    <section className="sl-sec" style={{ paddingTop: 0 }} data-section="service-how"><div className={own ? "sl-wrap" : "sl-wrap sv-how"}>
      <div><h2 className="sl-h2">{t.how}</h2><ol className="sl-steps">{steps.map(([name, line]) => <li key={name}><div><b>{name}</b><span>{line}</span></div></li>)}</ol></div>
      {own ? null : <div><h2 className="sl-h2">{t.terms}</h2><dl className="sv-terms">{rules.map(([name, line]) => <div key={name}><dt>{name}</dt><dd>{line}</dd></div>)}<RefundRow /></dl></div>}
    </div></section>
  );
}

/** Everything a buyer of a service at one price should know before paying, in one place right under its price (coordinator, 2026-12-30: the limits stood in four places):
 *  the refund, the revisions, the speed, the days, what is not in the price, how it is paid, then what this service does and does not do. */
export function FlatLimits({ of, honest }: { of: string; honest: readonly string[] }) {
  const { language } = useLanguage();
  const t = usePageWords(), kinds = flatsNow(of, useServiceRows()), q = QUICK_WORDS[language], own = flatWords(of, language), outside = (AI_PAGES[of] ?? OFFER_PAGES[of]).outside;
  // a small fixed service is agreed by sending the order (shared/quickOrder.ts): its terms say the same as its steps and its form, not the longer way of a larger service
  const pay = !kinds.some(kind => quickOrder(kind.id)) ? undefined : kinds.every(kind => quickOrder(kind.id)) ? q.payRule : `${q.payRule} ${q.larger}`;
  const mine = [pay, own.rounds, own.speeds ?? t.oneSpeed, own.clock];
  const rules = t.rules.map(([name, line], index) => [name, mine[index] ?? line]);
  return (
    <div className="sv-limits" data-section="limits" data-honest="">
      <h2 className="sl-h2">{t.limits}</h2>
      <dl className="sv-terms"><RefundRow />{outside ? <div data-outside=""><dt>{t.outside.replace(/:$/, "")}</dt><dd>{outside[language]}</dd></div> : null}{rules.map(([name, line]) => <div key={name}><dt>{name}</dt><dd>{line}</dd></div>)}</dl>
      <ul className="fl-honest">{honest.map(line => <li key={line}>{line}</li>)}</ul>
    </div>
  );
}

export default function Services() {
  const { language } = useLanguage();
  const { group: slug } = useParams<{ group?: string }>();
  const t = usePageWords(), words = serviceWords(language);
  const group = SERVICE_GROUPS.find(item => item.id === slug) ?? null;
  const only = (item: typeof group) => { const services = item ? servicesOf(item.id) : []; return services.length === 1 ? services[0].id : null; };
  const [chosen, setChosen] = useState<string | null>(() => only(group));
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  const [barShown, setBarShown] = useState(false);
  useDropFirstPaint();
  useAnchor(slug ?? "");
  // another group's page starts with no service chosen, unless the link names one (#order-p6-small); a group of one service has nothing to choose
  useEffect(() => { setChosen(orderedBy(window.location.hash)?.id ?? only(group)); }, [group]);
  useEffect(() => {
    // the phone's bar comes once the title's own button has scrolled away, and leaves when the order form is on screen
    const onScroll = () => { const form = document.getElementById("order")?.getBoundingClientRect(); setBarShown(window.scrollY > 520 && !(form && form.top < window.innerHeight * 0.8)); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const title = group ? `${group.title[language]}: ${GROUP_PAGES[group.id].headline[language]}` : words.title;
  useEffect(() => { const before = document.title; document.title = `${title} | DASHIO`; return () => { document.title = before; }; }, [title]);
  // the page's own search words where the HTML is this page's (scripts/build-vercel.mjs, shared/storeServiceSeo.ts); after moving inside the app, the title above
  usePageSeo(language, slug ? `${SERVICES_PATH}/${slug}` : SERVICES_PATH);

  if (slug && !group) return <Frame id={null}><div className="sl-wrap sl-sec"><StoreTitle className="sl-h2">{words.title}</StoreTitle><p role="alert" className="sl-h2-line">{t.missing}</p><div className="sl-ctas"><Link href={SERVICES_PATH} className="sl-btn sl-btn-main">{t.all}</Link></div></div></Frame>;
  const unpriced = Boolean(group) && group!.id !== "ai" && !pricedNow(servicesOf(group!.id)).length; // all under their final check: nothing on the page says «prices»
  const crumbs = <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{t.store}</Link>{group ? <Link href={SERVICES_PATH} data-cta="all-services">{t.all}</Link> : null}</nav>;
  const order = <a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{t.order}</a>;
  return (
    <Frame id={group?.id ?? null} bar={<div className="sl-mbar" data-shown={barShown ? "" : undefined}>{order}</div>}>
      {group ? <>
        <section className="sv-hero" data-section="service-hero"><div className="sl-wrap">
          <div>
            {crumbs}
            <StoreTitle className="sl-h1">{GROUP_PAGES[group.id].headline[language]}</StoreTitle>
            <ServicePriceTop services={group.id === "ai" ? AI_TODAY : servicesOf(group.id)} ai={group.id === "ai"} group={group.id} />
            <p className="sl-lead">{GROUP_PAGES[group.id].lead[language]}</p>
            <div className="sl-ctas">{order}<a href="#prices" className="sl-btn sl-btn-ghost" data-cta="see-prices">{group.id === "ai" || unpriced ? t.seeAi : t.see}</a></div>
            <OrderHow />
            <p className="sv-hero-count">{group.title[language]}{language === "en" ? ": " : "، "}{group.id === "ai" ? AI_STATES.map(state => `${AI_SERVICES.filter(service => service.state === state).length} ${words.byState[state]}`).join(language === "en" ? ", " : "، ") : words.count(servicesOf(group.id).length + offersOf(group.id).length)}</p>
          </div>
          <ServiceSample group={group.id} />
        </div></section>
        {group.id === "automation" ? <MonthMatch onOrder={() => setChosen("SMALL_AUTOMATION")} /> : null}
        <section id="prices" className="sl-sec" data-section="service-list" aria-labelledby="prices-title"><div className="sl-wrap">
          <h2 id="prices-title" className="sl-h2">{group.id === "ai" || unpriced ? t.aiList : t.list}</h2>
          {/* the AI services by where each stands: what is ordered today first, what is still in development last and short */}
          {group.id === "ai" ? AI_STATES.map(state => <section key={state} className="sv-stage" data-stage={state}><h3>{t.stages[state]}</h3><div className="sv-list">{provenFirst(AI_SERVICES.filter(service => service.state === state)).map(service => <AiItem key={service.id} service={service} onOrder={setChosen} />)}</div></section>)
          : <div className="sv-list">{offersOf(group.id).map(service => <AiItem key={service.id} service={service} onOrder={setChosen} />)}{provenFirst(servicesOf(group.id)).map(service => <ServiceItem key={service.id} service={service} speed={speed} onSpeed={setSpeed} onOrder={() => setChosen(service.id)} />)}</div>}
        </div></section>
      </> : (
        <section className="sl-sec" style={{ paddingTop: 20 }} data-section="service-groups"><div className="sl-wrap">
          {crumbs}
          <StoreTitle className="sl-h1">{words.title}</StoreTitle>
          <p className="sl-lead">{words.line}</p>
          <AgentCards />
          <AssistantLink />
          <ServiceFacts />
          <LeadServices without={agentsNow().map(agent => agent.of)} />
          <h2 className="sv-all">{words.everything}</h2>
          <ServiceGroups />
          <h2 className="sv-all">{words.soonTitle}</h2>
          <LeadServices soon />
        </div></section>
      )}
      <HowAndTerms listed={group?.id ?? "all"} />
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={setChosen} speed={speed} onSpeed={setSpeed} /></section></div>
      {group ? <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{t.others}</h2><ServiceGroups except={group.id} /></div></section> : <div style={{ height: 56 }} />}
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}

/** Where «رجوع» leads from a services page opened from a link: a service's own page to its group, a group to all services, all services to the store. */
export function servicesParent(path: string, id: ServiceGroupId | null) {
  const here = path.replace(/\/+$/, "");
  if (here === SERVICES_PATH || !id) return here === SERVICES_PATH ? "/products" : SERVICES_PATH;
  return here === `${SERVICES_PATH}/${id}` ? SERVICES_PATH : `${SERVICES_PATH}/${id}`;
}

export function Frame({ id, bar, children }: { id: ServiceGroupId | null; bar?: React.ReactNode; children: React.ReactNode }) {
  const t = usePageWords();
  const [location] = useLocation();
  return (
    <DirectionProvider direction="a">
      <main className="store-live sv-page min-h-screen" data-group={id ?? undefined}>
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div><StoreWay back={servicesParent(location, id)} /></header>
        {children}
        {bar}
      </main>
    </DirectionProvider>
  );
}
