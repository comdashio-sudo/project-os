import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { forBuyers } from "@shared/storeCatalog";
import { SERVICE_GROUPS, SERVICES_PATH, serviceGroupPath, serviceHalalas, servicePath, servicesOf, workingDays, type ServiceGroupId, type StoreService } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";
import { storeMoney, withVat } from "./money";
import { serviceWords } from "./serviceWords";
import "./services.css";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services on the store's front, on a ground of their own so nobody takes them for the tools: six
// groups, each with its own picture and colour, every service with its price before and with VAT and its working days, and a page where it is ordered.

type Rows = Parameters<typeof serviceHalalas>[1];
/** The live price rows (an owner's change in the store's admin shows at once); while they load, or if they fail, the approved prices stand. */
export function useServiceRows(): NonNullable<Rows> {
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  return forBuyers({ items: (prices.isError ? [] : prices.data?.items ?? []) as unknown as (NonNullable<Rows>[number] & { tools?: unknown })[] }).items;
}

export function ServicePrice({ service, rows }: { service: StoreService; rows: NonNullable<Rows> }) {
  const { language } = useLanguage();
  const t = serviceWords(language);
  const halalas = serviceHalalas(service, rows);
  return (
    <span className="sv-price" data-service-price={service.id}>
      <b>{storeMoney(halalas, language)}</b> <span>{t.beforeVat}{language === "en" ? "," : "،"} {withVat(halalas, language)}</span>
    </span>
  );
}

const lowest = (group: ServiceGroupId, rows: NonNullable<Rows>) => Math.min(...servicesOf(group).map(service => serviceHalalas(service, rows)));

/** The six groups as cards: the picture and the starting price always, every service with its price where there is room (from 760 px). */
export function ServiceGroups({ except }: { except?: ServiceGroupId }) {
  const { language } = useLanguage();
  const t = serviceWords(language);
  const rows = useServiceRows();
  return (
    <div className="sv-groups" data-count={SERVICE_GROUPS.length - (except ? 1 : 0)}>
      {SERVICE_GROUPS.filter(group => group.id !== except).map(group => {
        const services = servicesOf(group.id), from = storeMoney(lowest(group.id, rows), language);
        return (
          <article key={group.id} className="sv-group" data-service-group={group.id}>
            <Link href={serviceGroupPath(group.id)} className="sv-group-hd" data-cta="service-group">
              <picture>{group.id === "planning" && !except ? <source media="(min-width:1000px)" srcSet="/store/services/planning-wide.svg" width={1280} height={360} /> : null}<img src={`/store/services/${group.id}.svg`} alt="" width={320} height={180} loading="lazy" decoding="async" /></picture>
              <span className="sv-group-text">
                <strong>{group.title[language]}</strong>
                <span>{group.line[language]}</span>
                <span className="sv-from"><span className="sv-count">{t.count(services.length)}<i>{language === "en" ? ", " : "، "}</i></span>{language === "ur" ? `${from} ${services.length > 1 ? t.from : ""}`.trim() : `${services.length > 1 ? t.from : t.price} ${from}`} <small>{t.beforeVat}</small></span>
              </span>
            </Link>
            {except ? null : (
              <ul className="sv-rows">{services.map(service => (
                <li key={service.id}><Link href={servicePath(service)} data-service={service.id}><span className="sv-name">{service.name[language]}</span><span className="sv-days">{workingDays(service.days, language)}</span><ServicePrice service={service} rows={rows} /></Link></li>
              ))}</ul>
            )}
          </article>
        );
      })}
    </div>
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
  const price = storeMoney(Math.min(...SERVICE_GROUPS.map(group => lowest(group.id, rows))), language);
  return <a href="#services" className="sv-hero-link" data-cta="hero-services-phone">{t.title}{language === "en" ? ", " : "، "}{language === "ur" ? `${price} ${t.from}` : `${t.from} ${price}`}<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 4.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></a>;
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
      <ServiceGroups />
    </div></section>
  );
}
