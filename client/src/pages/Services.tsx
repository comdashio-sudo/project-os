import { DirectionProvider } from "@/components/ds";
import { LanguageToggle } from "@/components/LanguageToggle";
import { FIRST_PAINT_ID, useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { storeMoney, withVat } from "@/components/store/money";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { ServiceSample } from "@/components/store/ServiceSample";
import { ServiceFacts, ServiceGroups, useServiceRows } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SERVICE_GROUPS, SERVICES_PATH, serviceAnchor, serviceHalalas, servicesOf, workingDays, type ServiceGroupId, type StoreService } from "@shared/storeServices";
import { GROUP_PAGES, SERVICE_PAGES } from "@shared/storeServicePages";
import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import "@/components/store/liveShift.css";
import "./servicesPage.css";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services' own pages. /services holds the six groups, how an order goes and the order form;
// /services/<group> holds each service of the group: what the buyer receives, what we need from them, what is outside it, its price before and with VAT, its
// working days and its order button. Prices: the store's live rows, or the approved table (shared/storeServices.ts). Card payment is not open: the buyer
// pays by bank transfer on the invoice's details once the scope is agreed, so no bank detail stands on the page.

function usePageWords() {
  const { language } = useLanguage();
  return pickLanguage(language, {
    ar: { home: "الصفحة الرئيسية", store: "المتجر", all: "كل الخدمات", list: "الخدمات وأسعارها", gets: "ما تستلمه", needs: "ما نحتاجه منك", outside: "خارج السعر:", before: "قبل الضريبة", withVatDays: "من الدفع واكتمال ملفاتك", orderThis: "اطلب هذه الخدمة", order: "اطلب الخدمة", see: "شاهد الأسعار", how: "كيف تتم الخدمة", steps: [["تطلب", "أربع خانات فقط، ونرد خلال يوم عمل واحد."], ["نكتب لك النطاق", "ما الذي ستستلمه، وبأي سعر، ومتى. لا نبدأ قبل موافقتك."], ["تستلم الملف", "بعد الدفع واكتمال ملفاتك نبدأ، وتستلم في الموعد المكتوب، ولك جولتا تعديل."]],
      terms: "الشروط بوضوح", rules: [["الدفع", "بتحويل بنكي على بيانات الفاتورة، بعد موافقتك على النطاق وقبل بدء العمل. الدفع بالبطاقة لم يُفتح بعد."], ["التعديلات", "جولتا تعديل ضمن النطاق المكتوب. ما يخرج عنه نسعّره لك قبل تنفيذه."], ["المدة", "أيام عمل، تُحسب من وصول الدفع واكتمال الملفات المطلوبة."], ["حدود السعر", "السعر للحدود المكتوبة في كل خدمة. إن كان عملك أكبر منها نخبرك بالسعر قبل أن تلتزم بشيء."]], refund: "الاسترداد", refundLine: "كامل المبلغ قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا.", policy: "سياسة الاسترداد",
      others: "خدمات أخرى", missing: "لا توجد مجموعة خدمات بهذا العنوان.", foot: "داشيو. كل الأمثلة في هذه الصفحة بيانات مختلقة." },
    en: { home: "Home", store: "The store", all: "All services", list: "Services and prices", gets: "What you receive", needs: "What we need from you", outside: "Not in the price:", before: "before VAT", withVatDays: "from payment and complete files", orderThis: "Order this service", order: "Order a service", see: "See the prices", how: "How it goes", steps: [["You order", "Four fields only, and we answer within one business day."], ["We write the scope", "What you will receive, at what price and when. We do not start before you agree."], ["You receive the file", "We start once payment and your files have arrived, deliver on the written date, and you have two revision rounds."]],
      terms: "The terms, plainly", rules: [["Payment", "By bank transfer to the details on the invoice, after you agree to the scope and before the work starts. Card payment is not open yet."], ["Revisions", "Two rounds within the written scope. Anything beyond it is priced for you before we do it."], ["Time", "Business days, counted from when the payment and all the files we need have arrived."], ["Limits of the price", "The price covers the limits written in each service. If your work is larger, we tell you the price before you commit to anything."]], refund: "Refund", refundLine: "In full before the work starts, none after it unless the fault is ours.", policy: "Refund policy",
      others: "Other services", missing: "There is no group of services at this address.", foot: "DASHIO. Every example on this page is made-up data." },
    ur: { home: "ہوم", store: "اسٹور", all: "تمام خدمات", list: "خدمات اور قیمتیں", gets: "آپ کو کیا ملتا ہے", needs: "ہمیں آپ سے کیا چاہیے", outside: "قیمت میں شامل نہیں:", before: "ٹیکس سے پہلے", withVatDays: "ادائیگی اور مکمل فائلوں کے بعد سے", orderThis: "یہ سروس منگوائیں", order: "سروس منگوائیں", see: "قیمتیں دیکھیں", how: "کام کیسے ہوتا ہے", steps: [["آپ آرڈر دیتے ہیں", "صرف چار خانے، اور ہم ایک کاروباری دن میں جواب دیتے ہیں۔"], ["ہم دائرہ لکھتے ہیں", "آپ کو کیا ملے گا، کس قیمت پر اور کب۔ آپ کی منظوری سے پہلے کام شروع نہیں ہوتا۔"], ["آپ کو فائل ملتی ہے", "ادائیگی اور آپ کی فائلیں ملنے پر ہم شروع کرتے ہیں، لکھی ہوئی تاریخ پر دیتے ہیں، اور دو بار ترمیم آپ کا حق ہے۔"]],
      terms: "شرائط، صاف الفاظ میں", rules: [["ادائیگی", "دائرہ منظور کرنے کے بعد اور کام شروع ہونے سے پہلے، انوائس پر دی گئی تفصیل پر بینک ٹرانسفر سے۔ کارڈ سے ادائیگی ابھی نہیں کھلی۔"], ["ترامیم", "لکھے ہوئے دائرے کے اندر دو بار۔ اس سے باہر کا کام کرنے سے پہلے اس کی قیمت بتائی جاتی ہے۔"], ["مدت", "کاروباری دن، ادائیگی اور تمام مطلوبہ فائلیں ملنے کے وقت سے۔"], ["قیمت کی حد", "قیمت ہر سروس میں لکھی حدوں کے لیے ہے۔ کام اس سے بڑا ہو تو کسی پابندی سے پہلے قیمت بتاتے ہیں۔"]], refund: "رقم کی واپسی", refundLine: "کام شروع ہونے سے پہلے پوری رقم، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔", policy: "واپسی کی پالیسی",
      others: "دیگر خدمات", missing: "اس پتے پر خدمات کا کوئی گروپ نہیں۔", foot: "داشیو۔ اس صفحے کی تمام مثالیں فرضی ڈیٹا ہیں۔" },
  });
}

function ServiceItem({ service, onOrder }: { service: StoreService; onOrder: () => void }) {
  const { language } = useLanguage();
  const t = usePageWords();
  const rows = useServiceRows();
  const page = SERVICE_PAGES[service.id], halalas = serviceHalalas(service, rows);
  const points = (items: (typeof page)["gets"]) => <ul>{items.map(item => <li key={item.en}>{item[language]}</li>)}</ul>;
  return (
    <article id={serviceAnchor(service.id)} className="sv-item" data-service-item={service.id}>
      <div>
        <h3>{service.name[language]}</h3>
        <p className="sv-purpose">{page.purpose[language]}</p>
        <div className="sv-cols"><div data-gets=""><h4>{t.gets}</h4>{points(page.gets)}</div><div data-needs=""><h4>{t.needs}</h4>{points(page.needs)}</div></div>
        {page.condition ? <p className="sv-condition" data-condition="">{page.condition[language]}</p> : null}
        <p className="sv-outside"><b>{t.outside}</b> {page.outside[language]}</p>
      </div>
      <div className="sv-buy" data-service-price={service.id}>
        <b>{storeMoney(halalas, language)}</b><span>{t.before}{language === "en" ? "," : "،"} {withVat(halalas, language)}</span>
        <span className="sv-time">{workingDays(service.days, language)}</span><span>{t.withVatDays}</span>
        <a href="#order" className="sl-btn sl-btn-main" data-cta="order-this" onClick={onOrder}>{t.orderThis}</a>
      </div>
    </article>
  );
}

/** A link to a service opens on that service (its anchor), once the page is there; a page opened from inside the store starts at its top. */
function useAnchor(key: string) {
  // the first page of the visit keeps where the reader had scrolled in its drawn copy (firstPaint.ts); after that, a new page starts at its top
  const first = useRef(typeof document !== "undefined" && Boolean(document.getElementById(FIRST_PAINT_ID)));
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    const target = /^[a-z0-9-]+$/.test(anchor) ? document.getElementById(anchor) : null;
    if (target) target.scrollIntoView?.();
    else if (!anchor && window.scrollY > 0 && !first.current) window.scrollTo(0, 0);
    first.current = false;
  }, [key]);
}

export default function Services() {
  const { language } = useLanguage();
  const { group: slug } = useParams<{ group?: string }>();
  const t = usePageWords(), words = serviceWords(language);
  const group = SERVICE_GROUPS.find(item => item.id === slug) ?? null;
  const only = (item: typeof group) => { const services = item ? servicesOf(item.id) : []; return services.length === 1 ? services[0].id : null; };
  const [chosen, setChosen] = useState<string | null>(() => only(group));
  const [barShown, setBarShown] = useState(false);
  useDropFirstPaint();
  useAnchor(slug ?? "");
  // another group's page starts with no service chosen; a group of one service has nothing to choose
  useEffect(() => { setChosen(only(group)); }, [group]);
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
  const crumbs = <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{t.store}</Link>{group ? <Link href={SERVICES_PATH} data-cta="all-services">{t.all}</Link> : null}</nav>;
  const order = <a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{t.order}</a>;
  return (
    <Frame id={group?.id ?? null} bar={<div className="sl-mbar" data-shown={barShown ? "" : undefined}>{order}</div>}>
      {group ? <>
        <section className="sv-hero" data-section="service-hero"><div className="sl-wrap">
          <div>
            {crumbs}
            <StoreTitle className="sl-h1">{GROUP_PAGES[group.id].headline[language]}</StoreTitle>
            <p className="sl-lead">{GROUP_PAGES[group.id].lead[language]}</p>
            <p className="sv-hero-count">{group.title[language]}{language === "en" ? ": " : "، "}{words.count(servicesOf(group.id).length)}</p>
            <div className="sl-ctas">{order}<a href="#prices" className="sl-btn sl-btn-ghost" data-cta="see-prices">{t.see}</a></div>
          </div>
          <ServiceSample group={group.id} />
        </div></section>
        <section id="prices" className="sl-sec" data-section="service-list" aria-labelledby="prices-title"><div className="sl-wrap">
          <h2 id="prices-title" className="sl-h2">{t.list}</h2>
          <div className="sv-list">{servicesOf(group.id).map(service => <ServiceItem key={service.id} service={service} onOrder={() => setChosen(service.id)} />)}</div>
        </div></section>
      </> : (
        <section className="sl-sec" style={{ paddingTop: 20 }} data-section="service-groups"><div className="sl-wrap">
          {crumbs}
          <StoreTitle className="sl-h1">{words.title}</StoreTitle>
          <p className="sl-lead">{words.line}</p>
          <ServiceFacts />
          <ServiceGroups />
        </div></section>
      )}
      <section className="sl-sec" style={{ paddingTop: 0 }} data-section="service-how"><div className="sl-wrap sv-how">
        <div><h2 className="sl-h2">{t.how}</h2><ol className="sl-steps">{t.steps.map(([name, line]) => <li key={name}><div><b>{name}</b><span>{line}</span></div></li>)}</ol></div>
        <div><h2 className="sl-h2">{t.terms}</h2><dl className="sv-terms">{t.rules.map(([name, line]) => <div key={name}><dt>{name}</dt><dd>{line}</dd></div>)}<div data-service-refund=""><dt>{t.refund}</dt><dd>{t.refundLine} <Link href="/policies">{t.policy}</Link></dd></div></dl></div>
      </div></section>
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={setChosen} /></section></div>
      {group ? <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{t.others}</h2><ServiceGroups except={group.id} /></div></section> : <div style={{ height: 56 }} />}
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}

function Frame({ id, bar, children }: { id: ServiceGroupId | null; bar?: React.ReactNode; children: React.ReactNode }) {
  const t = usePageWords();
  return (
    <DirectionProvider direction="a">
      <main className="store-live sv-page min-h-screen" data-group={id ?? undefined}>
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div></header>
        {children}
        {bar}
      </main>
    </DirectionProvider>
  );
}
