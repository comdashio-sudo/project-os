import { LanguageToggle } from "@/components/LanguageToggle";
import { DirectionProvider, Field, Segmented, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { STORE_CONTACT } from "@/components/store/contact";
import { StoreTitle } from "@/components/store/LiveStage";
import { FormPrivacyNote } from "@/components/store/PoliciesLink";
import { useFirstMissing } from "@/components/store/useFirstMissing";
import { latinDigits } from "@shared/latinDigits";
import React, { useEffect, useRef, useState } from "react";
import { StoreWay } from "@/components/store/StoreWay";
import { Link } from "wouter";
import "./Products.store.css";
import "@/components/store/liveShift.css";

// The store's place for companies (owner, 2026-12-23: «لا أضيع صفقة كبيرة»). A company owner sees in seconds what each full platform does, its modules, how
// it is priced, and asks for a quote or a demo. Only prices already approved and published are written: TASLEEM's plans as its own pricing page states them
// (read 2026-12-25: list price, founders' price and set-up fee, for a project of 51 to 200 units), and TASLEEM Money's, which is under test and not on sale yet.
// DASHIO's own subscription says «on request». The request reaches the owner by e-mail at once (server/storeLeads.ts submitCompanyQuote), and two signs of serious
// interest with nothing personal in them are sent once each: the prices seen again, and the form started and left unsent.
export const FOR_COMPANIES_PATH = "/for-companies";
const VIEWS_KEY = "dashio.companies.views";
const SENT_KEY = (signal: string) => `dashio.companies.intent.${signal}`;
const TASLEEM_PRICING = "https://app.tasleemsa.com/pricing";

type Platform = "DASHIO" | "TASLEEM" | "BOTH";
type TeamSize = "1-10" | "11-50" | "51-200" | "200+";
// the order of each language's cards below
const PLATFORM_IDS = ["DASHIO", "TASLEEM"] as const;

const readNumber = (key: string) => { try { return Number(localStorage.getItem(key) ?? "0") || 0; } catch { return 0; } };
const remember = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* no storage: nothing is counted, nothing is sent */ } };

export default function ForCompanies() {
  const { language } = useLanguage();
  const t = pickLanguage(language, WORDS);
  const intent = trpc.storeCommerce.companyIntent.useMutation();
  const quote = trpc.storeCommerce.companyQuote.useMutation();
  const [platform, setPlatform] = useState<Platform>("DASHIO");
  const [kind, setKind] = useState<"quote" | "demo">("quote");
  const [teamSize, setTeamSize] = useState<TeamSize>("11-50");
  const [fields, setFields] = useState({ company: "", name: "", role: "", phone: "", email: "", projects: "", need: "", website: "" });
  // the keys of the errors, not their words, so a language switch changes them too (language check 2026-12-23)
  const [errors, setErrors] = useState<Partial<Record<"company" | "name" | "phone" | "email" | "projects", "errCompany" | "errName" | "errPhone" | "errEmail" | "errProjects">>>({});
  const form = useFirstMissing(errors);
  const started = useRef(false);
  const done = useRef(false);
  const lang = language === "en" || language === "ur" ? language : "ar";

  // the prices seen again: counted in this browser only, sent once
  useEffect(() => {
    const views = readNumber(VIEWS_KEY) + 1;
    remember(VIEWS_KEY, String(views));
    if (views >= 2 && !readNumber(SENT_KEY("pricing_repeat"))) { remember(SENT_KEY("pricing_repeat"), "1"); intent.mutate({ signal: "pricing_repeat", views, language: lang }); }
    // the form started and left: when the page is hidden or closed before a request was sent, once per browser
    const leave = () => {
      if (!started.current || done.current || readNumber(SENT_KEY("form_abandoned"))) return;
      remember(SENT_KEY("form_abandoned"), "1");
      intent.mutate({ signal: "form_abandoned", language: lang });
    };
    const onHide = () => { if (document.visibilityState === "hidden") leave(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", leave);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", leave); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (key: keyof typeof fields) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { started.current = true; setFields(current => ({ ...current, [key]: event.target.value })); };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const digits = latinDigits(fields.phone).replace(/[\s()+-]/g, "");
    const projects = fields.projects.trim() === "" ? undefined : Number(latinDigits(fields.projects));
    const next = {
      company: fields.company.trim().length < 2 ? ("errCompany" as const) : undefined,
      name: fields.name.trim().length < 2 ? ("errName" as const) : undefined,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fields.email.trim()) ? undefined : ("errEmail" as const),
      phone: !fields.phone.trim() || /^\d{8,15}$/.test(digits) ? undefined : ("errPhone" as const),
      projects: projects === undefined || (Number.isInteger(projects) && projects >= 0 && projects <= 10_000) ? undefined : ("errProjects" as const),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    quote.mutate({ platform, intent: kind, company: fields.company.trim(), name: fields.name.trim(), role: fields.role.trim(), email: fields.email.trim(), ...(fields.phone.trim() ? { phone: latinDigits(fields.phone).trim() } : {}), teamSize, projects, need: fields.need.trim(), language: lang, page: FOR_COMPANIES_PATH, website: fields.website }, { onSuccess: () => { done.current = true; } });
  };
  const failure = quote.error ? (quote.error.message.includes("TOO_MANY") ? t.errMany : quote.error.message.includes("BAD_PHONE") ? t.errPhone : /email/i.test(quote.error.message) ? t.errEmail : t.errSend) : null;
  const check = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen" data-page="for-companies">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div><StoreWay back="/products" /></header>
        <section className="sl-hero" data-section="hero"><div className="sl-wrap co-hero">
          <div>
            <Link href="/products" className="sl-crumb">{t.store}</Link>
            <div className="sl-kicker" style={{ marginTop: 12 }}>{t.kicker}</div>
            <StoreTitle className="sl-h1" style={{ margin: 0 }}>{t.title}</StoreTitle>
            <p className="sl-lead">{t.lede}</p>
            <div className="sl-ctas">
              <a href="#quote" className="sl-btn sl-btn-main" data-cta="co-quote" onClick={() => setKind("quote")}>{t.ctaQuote}</a>
              <a href="#quote" className="sl-btn sl-btn-ghost" data-cta="co-demo" onClick={() => setKind("demo")}>{t.ctaDemo}</a>
            </div>
          </div>
        </div></section>
        <div className="sl-wrap">
          <section className="co-grid" aria-label={t.platforms} data-section="platforms">
            {t.cards.map((words, index) => ({ ...words, id: PLATFORM_IDS[index] })).map(card => (
              <article key={card.id} className="sl-panel co-card" data-platform={card.id}>
                <span className="pd-eyebrow" dir="ltr">{card.id}</span>
                <h2 className="sl-h2 co-h2">{card.title}</h2>
                <p className="sl-h2-line">{card.line}</p>
                <h3 className="co-h3">{t.modules}</h3>
                <ul className="co-list">{card.modules.map(item => <li key={item}>{check}<span>{item}</span></li>)}</ul>
                <h3 className="co-h3">{t.pricing}</h3>
                <ul className="co-prices" data-pricing={card.id}>{(card.prices as readonly (readonly string[])[]).map(([what, price, withVat]) => <li key={what}><span>{what}</span><b>{price}{withVat ? <small data-with-vat>{withVat}</small> : null}</b></li>)}</ul>
                <p className="sl-fine">{card.priceNote}</p>
                <div className="sl-ctas">
                  <a href="#quote" className="sl-btn sl-btn-main" data-cta={`co-quote-${card.id}`} onClick={() => setPlatform(card.id)}>{t.ctaQuote}</a>
                  {card.id === "TASLEEM" ? <a href={TASLEEM_PRICING} className="sl-btn sl-btn-ghost" target="_blank" rel="noopener noreferrer" data-cta="tasleem-pricing">{t.tasleemPricing}</a> : <Link href="/dashio" className="sl-btn sl-btn-ghost" data-cta="dashio-platform">{t.dashioPlatform}</Link>}
                </div>
              </article>
            ))}
          </section>
          <section className="sl-sec" aria-label={t.howTitle} data-section="how-pricing">
            <h2 className="sl-h2">{t.howTitle}</h2>
            <ol className="sl-steps">{t.how.map(([title, line]) => <li key={title}><div><b>{title}</b><span>{line}</span></div></li>)}</ol>
          </section>
          <section id="quote" className="sl-sec" style={{ paddingTop: 0 }} aria-label={t.formTitle} data-section="quote">
            <div className="sl-lead-form">
              <h2 className="sl-lead-title">{t.formTitle}</h2>
              <p className="sl-lead-line">{t.formLine}</p>
              {quote.isSuccess ? <p role="status" className="sl-lead-done" data-quote="sent">{t.done}</p> : (
                <form ref={form} noValidate onSubmit={submit} className="co-form">
                  <Segmented label={t.platformLabel} value={platform} onValueChange={value => { started.current = true; setPlatform(value as Platform); }} options={[{ value: "DASHIO", label: t.dashio }, { value: "TASLEEM", label: t.tasleem }, { value: "BOTH", label: t.both }]} />
                  <Segmented label={t.kindLabel} value={kind} onValueChange={value => { started.current = true; setKind(value as "quote" | "demo"); }} options={[{ value: "quote", label: t.kindQuote }, { value: "demo", label: t.kindDemo }]} />
                  <div className="co-two">
                    <Field label={t.company} required error={errors.company ? t[errors.company] : undefined}>{props => <TextInput {...props} autoComplete="organization" maxLength={120} value={fields.company} onChange={set("company")} />}</Field>
                    <Field label={t.name} required error={errors.name ? t[errors.name] : undefined}>{props => <TextInput {...props} autoComplete="name" maxLength={80} value={fields.name} onChange={set("name")} />}</Field>
                    <Field label={t.role} optional>{props => <TextInput {...props} autoComplete="organization-title" maxLength={80} value={fields.role} onChange={set("role")} />}</Field>
                    <Field label={t.email} hint={t.emailHint} required error={errors.email ? t[errors.email] : undefined}>{props => <TextInput {...props} type="email" autoComplete="email" dir="ltr" maxLength={200} value={fields.email} onChange={set("email")} />}</Field>
                    <Field label={t.phone} hint={t.phoneHint} optional error={errors.phone ? t[errors.phone] : undefined}>{props => <TextInput {...props} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" maxLength={24} value={fields.phone} onChange={set("phone")} />}</Field>
                    <Field label={t.projects} optional error={errors.projects ? t[errors.projects] : undefined}>{props => <TextInput {...props} inputMode="numeric" dir="ltr" maxLength={5} value={fields.projects} onChange={set("projects")} />}</Field>
                  </div>
                  <Segmented label={t.teamSize} value={teamSize} onValueChange={value => { started.current = true; setTeamSize(value as TeamSize); }} layout="grid" columns={4} options={(["1-10", "11-50", "51-200", "200+"] as const).map(value => ({ value, label: value }))} />
                  <Field label={t.need} optional>{props => <TextArea {...props} maxLength={1000} rows={4} value={fields.need} onChange={set("need")} />}</Field>
                  {/* for bots only: hidden from people and from screen readers, never focused */}
                  <div aria-hidden="true" className="sl-lead-trap"><input tabIndex={-1} autoComplete="off" name="website" value={fields.website} onChange={set("website")} /></div>
                  {failure ? <p role="alert" className="sl-lead-error" data-quote="failed">{failure}</p> : null}
                  <div className="sl-ctas"><button type="submit" className="sl-btn sl-btn-main" data-cta="quote-submit" disabled={quote.isPending}>{quote.isPending ? t.sending : kind === "demo" ? t.sendDemo : t.sendQuote}</button><a className="sl-btn sl-btn-ghost" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.or} {STORE_CONTACT.handle}</bdi></a></div>
                  <FormPrivacyNote />
                </form>
              )}
            </div>
          </section>
        </div>
        <footer className="sl-foot"><div className="sl-wrap">DASHIO</div></footer>
      </main>
    </DirectionProvider>
  );
}

const WORDS = {
  ar: {
    home: "الصفحة الرئيسية", store: "كل الحلول", kicker: "للشركات", title: "منصة كاملة لشركتك: داشيو وتسليم",
    lede: "لصاحب الشركة ومدير المشاريع: كل ما تحتاجه شركتك في منصة واحدة، مع عرض سعر على قدر مشاريعك وفريقك، وعرض توضيحي على بياناتك.",
    dashioPlatform: "صفحة منصة داشيو", ctaQuote: "اطلب عرض سعر", ctaDemo: "احجز عرضاً توضيحياً", platforms: "المنصتان", modules: "ما بداخلها", pricing: "طريقة التسعير", tasleemPricing: "أسعار تسليم على موقعه",
    cards: [
      { title: "داشيو: إدارة الشركة ومشاريعها", line: "منصة لشركة المقاولات والتطوير ومكتب إدارة المشاريع: الموقع والجودة والتوريد والعقود والربحية والمحفظة، وتقارير الإدارة العليا من مكان واحد.",
        modules: ["الموقع والجودة والتوريد والعقود في منصة واحدة", "التقارير الأسبوعية والشهرية والجدول الحي", "الربحية لكل مشروع", "لوحة المحفظة وسجل المخاطر لمكتب إدارة المشاريع", "اللوحة التنفيذية والاستراتيجية للإدارة العليا", "كل شركة معزولة عن غيرها في قاعدة البيانات"],
        prices: [["الاشتراك", "لكل شركة"], ["السعر", "بعرض سعر"]], priceNote: "يُحسب على عدد المشاريع والمستخدمين والوحدات التي تحتاجها، ويُفعَّل بعد الاتفاق." },
      { title: "تسليم: تسليمات المشروع ومستخلصاته", line: "منصة تسليمات المشاريع في السعودية: طلبات الفحص وتقارير عدم المطابقة والتعليمات والاعتمادات والتقرير اليومي والإغلاق، ومراجعة المستخلصات قبل اعتمادها.",
        modules: ["طلبات الفحص (WIR) وتقارير عدم المطابقة (NCR) والتعليمات (SI)", "مسار الاعتمادات بين المقاول والاستشاري والمالك", "التقرير اليومي ومتابعة الموقع", "ملفات الإغلاق والتسليم", "Money (قيد الاختبار): مراجعة المستخلص مقابل العقد قبل اعتماده"],
        prices: [["باقة التسليمات", "4,000 ريال شهرياً، وللمؤسسين 2,000", "شامل الضريبة 4,600، وللمؤسسين 2,300"], ["باقة التحكم", "6,000 ريال شهرياً، وللمؤسسين 3,000", "شامل الضريبة 6,900، وللمؤسسين 3,450"], ["باقة المستخلصات", "9,000 ريال شهرياً، وللمؤسسين 4,500", "شامل الضريبة 10,350، وللمؤسسين 5,175"], ["التأسيس، مرة واحدة", "10,000 ريال، وللمستخلصات 15,000", "شامل الضريبة 11,500، وللمستخلصات 17,250"], ["Money، قيد الاختبار ولا يُباع بعد", "99 ريالاً شهرياً للمشروع، أو 45 ريالاً للمستخلص", "قبل الضريبة. شامل الضريبة 113.85، أو 51.75"]], priceNote: "أسعار الباقات لمشروع من 51 إلى 200 وحدة، قبل ضريبة القيمة المضافة 15%. سعر المؤسسين نصف السعر لأول 12 شهراً، لعشرة مقاعد، وينتهي في 31 ديسمبر 2026. بقية الأحجام والشروط على موقع تسليم." },
    ],
    howTitle: "كيف يُسعَّر اشتراك شركتك", how: [["أخبرنا عن شركتك", "عدد المشاريع والفريق وما تحتاجه، في دقيقتين."], ["نرسل لك العرض", "سعراً مكتوباً على قدر مشاريعك، مع عرض توضيحي إن أردت."], ["نفعّل منصتك", "بعد الاتفاق، ونهيّئ مشروعك الأول معك."]] as [string, string][],
    formTitle: "اطلب عرض سعر أو عرضاً توضيحياً", formLine: "نرد عليك بالبريد خلال يوم عمل واحد.",
    platformLabel: "المنصة", dashio: "داشيو", tasleem: "تسليم", both: "كلاهما", kindLabel: "تريد", kindQuote: "عرض سعر", kindDemo: "عرضاً توضيحياً",
    company: "اسم الشركة", name: "اسمك", role: "منصبك", phone: "رقم الجوال", phoneHint: "مع رمز الدولة، مثل ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩ أو ⁦+44\u00A07xxx\u00A0xxxxxx⁩", email: "البريد الإلكتروني", emailHint: "نرد عليك فيه.", projects: "عدد المشاريع", teamSize: "حجم الفريق", need: "ما الذي تحتاجه؟",
    sendQuote: "أرسل طلب عرض السعر", sendDemo: "أرسل طلب العرض التوضيحي", sending: "يُرسل...", or: "أو راسلنا على TikTok",
    done: "وصل طلبك. نرد عليك خلال يوم عمل واحد على البريد الذي كتبته. إن لم تجد ردنا فابحث في مجلد الرسائل غير المرغوبة.",
    errCompany: "اكتب اسم الشركة.", errName: "اكتب اسمك (حرفان على الأقل).", errPhone: "اكتب رقم جوال صحيحاً مع رمز الدولة، مثل ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩ أو ⁦+44\u00A07xxx\u00A0xxxxxx⁩.", errEmail: "اكتب بريداً إلكترونياً صحيحاً، مثل name@example.com.", errProjects: "اكتب عدد المشاريع رقماً.",
    errMany: "أرسلت طلبات كثيرة في وقت قصير. حاول بعد عشر دقائق، أو راسلنا على TikTok.", errSend: "لم يصل طلبك الآن. راسلنا على TikTok ونرد عليك.",
  },
  en: {
    home: "Home", store: "All solutions", kicker: "For companies", title: "A full platform for your company: DASHIO and TASLEEM",
    lede: "For company owners and project managers: everything your company needs on one platform, a quote sized to your projects and team, and a demo on your own data.",
    dashioPlatform: "The DASHIO platform page", ctaQuote: "Request a quote", ctaDemo: "Book a demo", platforms: "The two platforms", modules: "What is inside", pricing: "How it is priced", tasleemPricing: "TASLEEM prices on its site",
    cards: [
      { title: "DASHIO: running the company and its projects", line: "A platform for contractors, developers and the PMO: site, quality, supply, contracts, profitability and the portfolio, with senior management reports in one place.",
        modules: ["Site, quality, supply and contracts on one platform", "Weekly and monthly reports and the live schedule", "Profitability per project", "The portfolio board and the risk register for the PMO", "The executive and strategy boards for senior management", "Each company is kept apart from the others in the database"],
        prices: [["Subscription", "Per company"], ["Price", "On request"]], priceNote: "Priced on the projects, users and modules you need, and activated once agreed." },
      { title: "TASLEEM: project deliverables and valuations", line: "The project deliverables platform in Saudi Arabia: inspection requests, non-conformance reports, site instructions, approvals, daily reports and closeout, and valuations checked before approval.",
        modules: ["Inspection requests (WIR), non-conformance reports (NCR) and site instructions (SI)", "The approval path between contractor, consultant and owner", "The daily report and site follow-up", "Closeout and handover files", "Money (under test): a valuation checked against the contract before approval"],
        prices: [["Deliverables plan", "SAR 4,000 a month, founders 2,000", "With VAT 4,600, founders 2,300"], ["Control plan", "SAR 6,000 a month, founders 3,000", "With VAT 6,900, founders 3,450"], ["Valuations plan", "SAR 9,000 a month, founders 4,500", "With VAT 10,350, founders 5,175"], ["Set-up, once", "SAR 10,000, or 15,000 for Valuations", "With VAT 11,500, or 17,250 for Valuations"], ["Money, under test and not on sale yet", "SAR 99 a month per project, or SAR 45 per valuation", "Before VAT. With VAT 113.85, or 51.75"]], priceNote: "Plan prices are for a project of 51 to 200 units, before the 15% VAT. The founders' price is half the list price for the first 12 months, for ten seats, and ends on 31 December 2026. Other sizes and the terms are on TASLEEM's site." },
    ],
    howTitle: "How your company's subscription is priced", how: [["Tell us about your company", "Projects, team and what you need, in two minutes."], ["We send you the quote", "A written price sized to your projects, with a demo if you like."], ["We activate your platform", "Once agreed, and set up your first project with you."]] as [string, string][],
    formTitle: "Request a quote or a demo", formLine: "We answer you by e-mail within one business day.",
    platformLabel: "Platform", dashio: "DASHIO", tasleem: "TASLEEM", both: "Both", kindLabel: "You want", kindQuote: "A quote", kindDemo: "A demo",
    company: "Company name", name: "Your name", role: "Your role", phone: "Mobile number", phoneHint: "With the country code, for example +966\u00A05x\u00A0xxx\u00A0xxxx or +44\u00A07xxx\u00A0xxxxxx", email: "E-mail address", emailHint: "We answer you there.", projects: "Number of projects", teamSize: "Team size", need: "What do you need?",
    sendQuote: "Send the quote request", sendDemo: "Send the demo request", sending: "Sending...", or: "Or message us on TikTok",
    done: "Your request arrived. We answer within one business day, to the e-mail address you gave. If you do not see our answer, look in your spam folder.",
    errCompany: "Enter the company name.", errName: "Enter your name (at least two letters).", errPhone: "Enter a valid mobile number with its country code, such as +966\u00A05x\u00A0xxx\u00A0xxxx or +44\u00A07xxx\u00A0xxxxxx.", errEmail: "Enter a valid e-mail address, for example name@example.com.", errProjects: "Enter the number of projects as a number.",
    errMany: "Too many requests in a short time. Try again in ten minutes, or message us on TikTok.", errSend: "Your request did not go through just now. Message us on TikTok and we will reply.",
  },
  ur: {
    home: "ہوم", store: "تمام حل", kicker: "کمپنیوں کے لیے", title: "آپ کی کمپنی کے لیے مکمل پلیٹ فارم: داشیو اور تسلیم",
    lede: "کمپنی مالکان اور پروجیکٹ مینیجرز کے لیے: ایک پلیٹ فارم پر سب کچھ، آپ کے پروجیکٹس کے مطابق قیمت، اور آپ کے ڈیٹا پر ڈیمو۔",
    dashioPlatform: "داشیو پلیٹ فارم کا صفحہ", ctaQuote: "قیمت کی پیشکش مانگیں", ctaDemo: "ڈیمو بک کریں", platforms: "دونوں پلیٹ فارم", modules: "اس کے اندر کیا ہے", pricing: "قیمت کیسے طے ہوتی ہے", tasleemPricing: "تسلیم کی قیمتیں اس کی سائٹ پر",
    cards: [
      { title: "داشیو: کمپنی اور اس کے پروجیکٹس", line: "ٹھیکیداروں، ڈیولپرز اور PMO کے لیے: سائٹ، کوالٹی، سپلائی، معاہدے، منافع اور پورٹ فولیو، اور اعلیٰ انتظامیہ کی رپورٹس ایک جگہ۔",
        modules: ["سائٹ، کوالٹی، سپلائی اور معاہدے ایک پلیٹ فارم پر", "ہفتہ وار اور ماہانہ رپورٹس اور لائیو شیڈول", "ہر پروجیکٹ کا منافع", "PMO کے لیے پورٹ فولیو بورڈ اور رسک رجسٹر", "اعلیٰ انتظامیہ کے لیے ایگزیکٹو اور حکمت عملی بورڈ", "ہر کمپنی ڈیٹا بیس میں الگ"],
        prices: [["سبسکرپشن", "فی کمپنی"], ["قیمت", "درخواست پر"]], priceNote: "پروجیکٹس، صارفین اور ماڈیولز کے مطابق، معاہدے کے بعد فعال۔" },
      { title: "تسلیم: پروجیکٹ ڈیلیوریبلز اور بل", line: "سعودی عرب میں پروجیکٹ ڈیلیوریبلز کا پلیٹ فارم: معائنے کی درخواستیں، عدم مطابقت رپورٹس، ہدایات، منظوریاں، روزانہ رپورٹ اور اختتام، اور منظوری سے پہلے بلوں کی جانچ۔",
        modules: ["معائنے کی درخواستیں (WIR)، عدم مطابقت رپورٹس (NCR) اور ہدایات (SI)", "ٹھیکیدار، کنسلٹنٹ اور مالک کے درمیان منظوری کا راستہ", "روزانہ رپورٹ اور سائٹ کی پیروی", "اختتام اور حوالگی کی فائلیں", "Money (جانچ میں): منظوری سے پہلے بل کی معاہدے سے جانچ"],
        prices: [["ڈیلیوریبلز پلان", "4,000 ریال ماہانہ، بانیوں کے لیے 2,000", "ٹیکس سمیت 4,600، بانیوں کے لیے 2,300"], ["کنٹرول پلان", "6,000 ریال ماہانہ، بانیوں کے لیے 3,000", "ٹیکس سمیت 6,900، بانیوں کے لیے 3,450"], ["بلوں کا پلان", "9,000 ریال ماہانہ، بانیوں کے لیے 4,500", "ٹیکس سمیت 10,350، بانیوں کے لیے 5,175"], ["سیٹ اپ، ایک بار", "10,000 ریال، بلوں کے پلان کے لیے 15,000", "ٹیکس سمیت 11,500، بلوں کے پلان کے لیے 17,250"], ["Money، جانچ میں، ابھی فروخت نہیں", "99 ریال ماہانہ فی پروجیکٹ، یا 45 ریال فی بل", "ٹیکس سے پہلے۔ ٹیکس سمیت 113.85، یا 51.75"]], priceNote: "پلان کی قیمتیں 51 سے 200 یونٹ کے پروجیکٹ کے لیے، 15% VAT سے پہلے۔ بانیوں کی قیمت پہلے 12 ماہ کے لیے آدھی ہے، دس نشستوں کے لیے، اور 31 دسمبر 2026 کو ختم ہوتی ہے۔ دیگر سائز اور شرائط تسلیم کی سائٹ پر۔" },
    ],
    howTitle: "آپ کی کمپنی کی سبسکرپشن کی قیمت کیسے طے ہوتی ہے", how: [["اپنی کمپنی کے بارے میں بتائیں", "پروجیکٹس، ٹیم اور ضرورت، دو منٹ میں۔"], ["ہم پیشکش بھیجتے ہیں", "آپ کے پروجیکٹس کے مطابق تحریری قیمت، اور چاہیں تو ڈیمو۔"], ["ہم پلیٹ فارم فعال کرتے ہیں", "معاہدے کے بعد، اور آپ کے ساتھ پہلا پروجیکٹ ترتیب دیتے ہیں۔"]] as [string, string][],
    formTitle: "قیمت کی پیشکش یا ڈیمو مانگیں", formLine: "ہم ایک کاروباری دن میں ای میل پر جواب دیتے ہیں۔",
    platformLabel: "پلیٹ فارم", dashio: "داشیو", tasleem: "تسلیم", both: "دونوں", kindLabel: "آپ چاہتے ہیں", kindQuote: "قیمت کی پیشکش", kindDemo: "ڈیمو",
    company: "کمپنی کا نام", name: "آپ کا نام", role: "آپ کا عہدہ", phone: "موبائل نمبر", phoneHint: "ملک کے کوڈ کے ساتھ، مثلاً ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩ یا ⁦+44\u00A07xxx\u00A0xxxxxx⁩", email: "ای میل", emailHint: "ہم یہیں جواب دیتے ہیں۔", projects: "پروجیکٹس کی تعداد", teamSize: "ٹیم کا سائز", need: "آپ کو کیا چاہیے؟",
    sendQuote: "پیشکش کی درخواست بھیجیں", sendDemo: "ڈیمو کی درخواست بھیجیں", sending: "بھیجی جا رہی ہے...", or: "یا TikTok پر پیغام بھیجیں",
    done: "آپ کی درخواست پہنچ گئی۔ ہم ایک کاروباری دن میں آپ کی دی ہوئی ای میل پر جواب دیتے ہیں۔ جواب نظر نہ آئے تو اسپام فولڈر دیکھیں۔",
    errCompany: "کمپنی کا نام لکھیں۔", errName: "اپنا نام لکھیں (کم از کم دو حروف)۔", errPhone: "ملک کے کوڈ کے ساتھ درست موبائل نمبر لکھیں، جیسے ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩ یا ⁦+44\u00A07xxx\u00A0xxxxxx⁩۔", errEmail: "درست ای میل لکھیں، مثلاً name@example.com۔", errProjects: "پروجیکٹس کی تعداد عدد میں لکھیں۔",
    errMany: "کم وقت میں بہت زیادہ درخواستیں۔ دس منٹ بعد کوشش کریں یا TikTok پر پیغام بھیجیں۔", errSend: "آپ کی درخواست ابھی نہیں پہنچی۔ TikTok پر پیغام بھیجیں۔",
  },
};
