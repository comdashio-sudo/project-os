import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { forBuyers } from "@shared/storeCatalog";
import { AI_SERVICES, aiServiceById, aiServicePath, flatBefore, flatsNow, LEAD_SERVICES, LEAD_SOON, offersOf, SAMPLE_PATHS, SERVICE_GROUPS, SERVICE_SPEEDS, serviceById, serviceGroupPath, serviceHalalas, servicePath, SERVICES_PATH, servicesOf, speedDays, speedHalalas, STORE_SERVICES, underCheck, workingDays, type AiState, type FlatService, type ServiceGroupId, type ServiceSpeed, type StoreService } from "@shared/storeServices";
import { totalNow } from "@shared/launchOffers";
import { ASSISTANT_OPEN } from "@shared/assistantSwitch";
import React from "react";
import { Link } from "wouter";
import { storeMoney, storeVat, withVatAndBefore } from "./money";
import { serviceWords } from "./serviceWords";
import "./services.css";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services on the store's front, on a ground of their own so nobody takes them for the tools: seven
// groups, each with its own picture and colour, every service with its two speeds side by side (price before and with VAT, working days), and a page where
// it is ordered. The AI services show a state instead of a price: available, on quote or in development.

type Rows = Parameters<typeof serviceHalalas>[1];
/** The live price rows (an owner's change in the store's admin shows at once); while they load, or if they fail, the approved prices stand. */
export function useServiceRows(): NonNullable<Rows> {
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  return forBuyers({ items: (prices.isError ? [] : prices.data?.items ?? []) as unknown as (NonNullable<Rows>[number] & { tools?: unknown })[] }).items;
}

/** One speed of a service: its name, the total to pay with VAT as the large figure and the price before it beside it (26 Dec 2026: the buyer pays the total, so it
 *  is the figure they read first), and its working days. */
export function SpeedFigures({ service, speed, rows }: { service: StoreService; speed: ServiceSpeed; rows: NonNullable<Rows> }) {
  const { language } = useLanguage();
  const t = serviceWords(language), halalas = speedHalalas(service, speed, rows);
  return <><i>{t.speeds[speed]}</i><b>{storeMoney(halalas + storeVat(halalas), language)}</b><small>{withVatAndBefore(halalas, language)}</small><em>{workingDays(speedDays(service, speed), language)}</em></>;
}
/** The two speeds side by side, to read, on the front's list: the total with VAT, then the price before it. The service's own page has them to choose from
 *  (SpeedChoice.tsx). A service under its final check shows no price and no days, here as on its own card: we write them in its quote (quality, 2026-12-27). */
export function ServiceSpeeds({ service, rows }: { service: StoreService; rows: NonNullable<Rows> }) {
  const { language } = useLanguage();
  const t = serviceWords(language);
  if (underCheck(service.id)) return <span className="sv-ask-price">{t.checkAsk}</span>;
  return <span className="sv-speeds" data-service-price={service.id}>{SERVICE_SPEEDS.map(speed => {
    const halalas = speedHalalas(service, speed, rows);
    return <span key={speed} data-speed={speed}><span className="sv-speed-hd"><i>{t.speeds[speed]}</i><em>{workingDays(speedDays(service, speed), language)}</em></span><b>{storeMoney(halalas + storeVat(halalas), language)}</b><small>{withVatAndBefore(halalas, language)}</small></span>;
  })}</span>;
}
export function StateBadge({ state }: { state: AiState }) {
  const { language } = useLanguage();
  return <span className="sv-state" data-state={state}>{serviceWords(language).states[state]}</span>;
}
/** «Under final checks», beside the name of a service whose quality verdict is not in yet (UNDER_CHECK); nothing for the others. */
export function CheckBadge({ id }: { id: string }) {
  const { language } = useLanguage();
  return underCheck(id) ? <span className="sv-state sv-check" data-state="check">{serviceWords(language).check}</span> : null;
}

/** The services whose price can be shown: not those under their final check. */
export const pricedNow = (services: readonly StoreService[]) => services.filter(service => !underCheck(service.id));
const lowest = (services: readonly StoreService[], rows: NonNullable<Rows>) => Math.min(...pricedNow(services).map(service => serviceHalalas(service, rows)));
/** «from 228.85 with VAT, 199 before it»: the total the buyer pays is the larger figure, as on the services' own pages. */
export function FromPrice({ halalas, one = false, word }: { halalas: number; one?: boolean; word?: string }) {
  const { language } = useLanguage();
  const t = serviceWords(language), total = storeMoney(halalas + storeVat(halalas), language), from = one ? word ?? "" : t.from;
  return <>{(language === "ur" ? `${total} ${one ? "" : from}` : `${from} ${total}`).trim()} <small>{withVatAndBefore(halalas, language)}</small></>;
}
/** The lowest of a service's own prices that hold the VAT already (FLAT_SERVICES), in the same words: «من 79 ريال شامل الضريبة، و68.70 قبلها». */
export function FlatFrom({ services }: { services: readonly FlatService[] }) {
  const { language } = useLanguage();
  const rows = useServiceRows();
  const totals = services.map(service => totalNow(service, rows));
  const t = serviceWords(language), totalHalalas = Math.min(...totals), total = storeMoney(totalHalalas, language);
  const one = totals.every(other => other === totalHalalas);
  return <span className="sv-from" data-flat-from={totalHalalas}>{one ? total : language === "ur" ? `${total} ${t.from}` : `${t.from} ${total}`} <small>{withVatAndBefore(flatBefore({ totalHalalas }), language)}</small></span>;
}
/** The least of several services' totals, as a figure with the part before the VAT: inside a group's card. */
function FlatLeast({ services }: { services: readonly FlatService[] }) {
  const { language } = useLanguage();
  const rows = useServiceRows(), totalHalalas = Math.min(...services.map(service => totalNow(service, rows)));
  return <span data-flat-from={totalHalalas}>{storeMoney(totalHalalas, language)} <small>{withVatAndBefore(flatBefore({ totalHalalas }), language)}</small></span>;
}
export const AI_STATES: readonly AiState[] = ["open", "quote", "soon"];

/** The groups as cards: the picture and the starting price always, every service with its two speeds where there is room (from 760 px). */
export function ServiceGroups({ except }: { except?: ServiceGroupId }) {
  const { language } = useLanguage();
  const t = serviceWords(language);
  const rows = useServiceRows();
  return (
    <div className="sv-groups" data-full={except ? undefined : ""}>
      {SERVICE_GROUPS.filter(group => group.id !== except).map(group => {
        const services = servicesOf(group.id), ai = group.id === "ai", offers = offersOf(group.id), flats = offers.flatMap(offer => flatsNow(offer.id, rows));
        return (
          <article key={group.id} className="sv-group" data-service-group={group.id}>
            <Link href={serviceGroupPath(group.id)} className="sv-group-hd" data-cta="service-group">
              <picture>{group.id === "planning" && !except ? <source media="(min-width:1000px)" srcSet="/store/services/planning-wide.svg" width={1280} height={360} /> : null}<img src={`/store/services/${group.id}.svg`} alt="" width={320} height={180} loading="lazy" decoding="async" /></picture>
              <span className="sv-group-text">
                <strong>{group.title[language]}</strong>
                <span>{group.line[language]}</span>
                {ai ? <span className="sv-from sv-states">{AI_STATES.map(state => <span key={state} data-state={state}>{AI_SERVICES.filter(service => service.state === state).length} {t.byState[state]}</span>)}</span> : <span className="sv-from"><span className="sv-count">{t.count(services.length + offers.length)}<i>{language === "en" ? ", " : "، "}</i></span>{flats.length ? <>{t.from} <FlatLeast services={flats} /></> : pricedNow(services).length ? <FromPrice halalas={lowest(services, rows)} one={services.length === 1} word={t.price} /> : t.check}</span>}
              </span>
            </Link>
            {except ? null : (
              <ul className="sv-rows">{ai ? AI_SERVICES.map(service => (
                <li key={service.id}><Link href={aiServicePath(service)} data-ai-service={service.id}><span className="sv-name">{service.name[language]}</span><StateBadge state={service.state} /></Link></li>
              )) : <>{offers.map(offer => (
                <li key={offer.id}><Link href={SAMPLE_PATHS[offer.id]} data-offer={offer.id}><span className="sv-name">{offer.name[language]}</span><FlatFrom services={flatsNow(offer.id, rows)} /></Link></li>
              ))}{services.map(service => (
                <li key={service.id}><Link href={servicePath(service)} data-service={service.id}><span className="sv-name">{service.name[language]} <CheckBadge id={service.id} /></span><ServiceSpeeds service={service} rows={rows} /></Link></li>
              ))}</>}</ul>
            )}
          </article>
        );
      })}
    </div>
  );
}

// one still line drawing per leading service, in its group's colour
const LEAD_ART: Record<string, string> = {
  "month-content": "M4 5h18v17H4zM4 10h18M9 3v4M17 3v4M11 13l5 3-5 3z",
  "shop-website": "M3 4h20v17H3zM3 9h20M6 6.500h1M9 6.500h1M7 13h6M7 17h4M16 13h4v4h-4z",
  "month-plan": "M4 5h18v17H4zM4 10h18M9 3v4M17 3v4M8 14h6M8 18h10",
  "marketing-employee": "M4 11v6h4l9 5V6l-9 5zM20 10a5 5 0 0 1 0 8",
  invitations: "M3 6h20v15H3zM3 6l10 8 10-8",
  "motion-video": "M3 5h20v14H3zM11 9v6l5-3zM6 22h3M12 22h3M18 22h3",
  "made-for-you": "M4 4h18v13H4zM9 22h8M13 17v5M11 8l5 2.6-5 2.6z",
  menu: "M5 3h16v20H5zM9 8h8M9 12h8M9 16h5",
  "deck-from-files": "M3 4h20v13H3zM13 17v5M9 22h8M8 13V9M13 13V7M18 13v-3",
  "ai-reading": "M3 5h20v16H3zM3 10h20M7 14h8M7 17h5M17 15l1.5 1.5L21 14",
  "ai-agent": "M4 4h18v13H12l-5 5v-5H4zM9 9h8M9 12.5h5",
  automation: "M5 8h6M5 14h4M20 5v5h-5M20 10a8 8 0 1 0 1 6",
  documents: "M4 3h8l4 4v5M4 3v18h6M7 9h5M7 13h3M13 14h9v7h-9zM13 17.5h9M17.5 14v7",
  dashboards: "M3 4h20v15H3zM8 15v-4M13 15V8M18 15v-5M9 22h8",
  "branch-closing": "M3 10l2-6h16l2 6M4 10v12h18V10M10 22v-7h6v7",
  "ad-videos": "M3 5h20v14H3zM11 9v6l5-3zM8 23h10",
  presentations: "M3 4h20v13H3zM13 17v5M9 22h8M8 13V9M13 13V7M18 13v-3",
  "product-pictures": "M3 7h5l2-3h6l2 3h5v14H3zM13 10a4 4 0 1 0 .1 0",
  "small-table": "M4 3h8l4 4v5M4 3v18h6M7 9h5M7 13h3M13 14h9v7h-9zM13 17.5h9M17.5 14v7",
  "sales-answer": "M3 4h20v15H3zM8 15v-4M13 15V8M18 15v-5M9 22h8",
  "small-claim": "M5 3h12l4 4v16H5zM9 10h8M9 14h5M15 19l2 2 4-5",
  cv: "M6 2h14v22H6zM10 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M10 15h6M10 19h6",
};
/** The leading services that show a picture of their own sample. */
const LEAD_PICTURES: Record<string, string> = { cv: "/store/samples/cv/card.webp", "ad-videos": "/store/samples/ads/card.webp", "shop-website": "/store/samples/site/card.webp", "month-plan": "/store/samples/plan/card.webp", "marketing-employee": "/store/samples/staff/card.webp", invitations: "/store/samples/invite/card.webp", "motion-video": "/store/samples/motion/card.webp", "made-for-you": "/store/samples/decks/card.webp", menu: "/store/samples/made/menu-card.webp", "ai-agent": "/store/samples/agent/card.webp", "ai-reading": "/store/samples/reading/card.webp", "deck-from-files": "/store/samples/decks/cafe-card.webp", "month-content": "/store/samples/month/card.webp", documents: "/store/services/documents-before-after.webp" };
/** The services the store leads with: what comes out of each, and its lowest price with and before VAT. `soon`: those in development, lower on the page, with
 *  their state and no price. */
export function LeadServices({ soon = false, without = [] }: { soon?: boolean; /** Services that stand in a section of their own on the same page (AgentCards.tsx). */ without?: readonly string[] }) {
  const { language } = useLanguage();
  const t = serviceWords(language);
  const rows = useServiceRows();
  return (
    <ol className="sv-lead" data-soon={soon ? "" : undefined} aria-label={soon ? t.soonTitle : t.leadTitle}>{(soon ? LEAD_SOON : LEAD_SERVICES).filter(lead => !(lead.ai && without.includes(lead.ai))).map(lead => {
      const from = lead.from?.map(id => serviceById(id)!), flats = flatsNow(lead.ai, rows);
      return <li key={lead.id}><Link href={lead.path} data-lead={lead.id} data-service-group={lead.group}>
        {LEAD_PICTURES[lead.id] ? <img src={LEAD_PICTURES[lead.id]} alt={lead.id === "documents" ? t.leadPicture : ""} width={960} height={400} loading="lazy" decoding="async" /> : null}
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d={LEAD_ART[lead.id]} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="sv-lead-text"><strong>{lead.name[language]}</strong><span>{lead.line[language]}</span></span>
        {from ? <span className="sv-from"><FromPrice halalas={lowest(from, rows)} one={from.length === 1} /></span> : flats.length ? <FlatFrom services={flats} /> : <StateBadge state={aiServiceById(lead.ai)!.state} />}
      </Link></li>;
    })}</ol>
  );
}

const CHECK = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export function ServiceFacts() {
  const { language } = useLanguage();
  return <ul className="sv-facts">{serviceWords(language).facts.map(fact => <li key={fact}>{CHECK}<span>{fact}</span></li>)}</ul>;
}

/** On a phone, where the store's first screen has no buttons: one line that leads to the services. */
export function ServicesLink() {
  const { language } = useLanguage();
  const t = serviceWords(language);
  const rows = useServiceRows();
  const price = storeMoney(lowest(STORE_SERVICES, rows), language);
  return <a href="#services" className="sv-hero-link" data-cta="hero-services-phone">{t.title}{language === "en" ? ", " : "، "}{language === "ur" ? `${price} ${t.from}` : `${t.from} ${price}`} {t.beforeVat}<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 4.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></a>;
}

/** To the automatic sales assistant (owner, 2026-12-26), for a visitor who does not know which service fits. */
export function AssistantLink() {
  const { language } = useLanguage();
  if (!ASSISTANT_OPEN) return null;
  const [ask, go] = pickLanguage(language, {
    ar: ["لا تعرف أي خدمة تناسبك؟", "اسأل المساعد الآلي"], en: ["Not sure which service fits?", "Ask the automatic assistant"], ur: ["معلوم نہیں کون سی سروس مناسب ہے؟", "خودکار معاون سے پوچھیں"],
  });
  return <p className="sv-ask">{ask} <Link href="/assistant" data-cta="assistant">{go}</Link></p>;
}

export function ServicesSection() {
  const { language } = useLanguage();
  const t = serviceWords(language);
  return (
    <section id="services" className="sv-band" data-section="services" aria-labelledby="services-title"><div className="sl-wrap">
      <div className="sv-band-hd">
        <div><h2 id="services-title" className="sl-h2">{t.title}</h2><p className="sl-h2-line">{t.line}</p></div>
        <Link href={`${SERVICES_PATH}#order`} className="sl-btn sl-btn-main" data-cta="order-service">{t.order}</Link>
      </div>
      <ServiceFacts />
      <LeadServices />
      <h3 className="sv-all">{t.everything}</h3>
      <ServiceGroups />
      <h3 className="sv-all">{t.soonTitle}</h3>
      <LeadServices soon />
    </div></section>
  );
}
