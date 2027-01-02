import { AgentSampleButton, AgentSampleForm } from "@/components/store/AgentSampleForm";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { flatWords } from "@/components/store/flatWords";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { FlatBox, OrderHow } from "@/components/store/ServicePriceTop";
import { ServiceGroups, useServiceRows } from "@/components/store/ServicesSection";
import { storeMoney } from "@/components/store/money";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { aiServiceById, aiServicePath, flatsNow, offerById, SAMPLE_PATHS, serviceGroupPath, SERVICES_PATH, type ServiceSpeed } from "@shared/storeServices";
import { agentSampleOf } from "@shared/agentSample";
import { PLAN_SKU, type PostsPlan } from "@shared/postsPlan";
import React, { useEffect, useState } from "react";
import { Link, Redirect } from "wouter";
import { AiItem, FlatLimits, Frame, HowAndTerms, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";
import "./serviceFlat.css";

// The page of a service sold at one price with the VAT in it (shared/storeServices.ts FLAT_SERVICES; owner, 2026-12-26): the total and the days on the first
// screen, the sample, what is received and needed with each choice's own order button, what we do not do, how it goes, and an order form that holds this service only.
export type FlatPageWords = { /** The first button, where it names the service. */ order?: string; title: string; name: string; lead: string; /** What this gives over the free tool of the same name in the store. */ versus?: string; /** What comes free with an order, sent with the finished work. */ gift?: string; /** What we do when it goes wrong (owner, 2027-01-02: «موافق وبشدة ويجب توضيح ذلك»): large, by the price, with its limits under it. */ promise?: readonly [string, string?]; see: string; price: string; /** What this service does and does not do, under its price with the terms (FlatLimits). */ honest: readonly string[]; /** Where one choice leads and the other is offered small under it: the words before and after the second one's total. */ more?: readonly [string, string]; back: string; foot: string };

/** The picture that says what an agent does, before a word is read (owner, 2027-01-02): one wide picture, under the title on a phone and beside it on a wide screen. Two sizes of one file, so a phone loads the small one. */
export function Scene({ name, alt, at }: { name: string; alt: string; /** Which of its two places this is: each shows at its own widths. */ at: "phone" | "wide" }) {
  const from = `/store/scenes/${name}`;
  return <img className="fl-scene" data-scene={at} src={`${from}-720.webp`} srcSet={`${from}-720.webp 720w, ${from}-1344.webp 1344w`} sizes="(min-width:1000px) 600px, 92vw" alt={at === "phone" ? alt : ""} width={1344} height={832} decoding="async" {...(at === "phone" ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />;
}

type FlatPageProps = { /** The service's own picture (Scene): in place of `picture` and `peek` on the first screen. */ scene?: { name: string; alt: string }; /** How a buyer starts, in three steps with a drawn phone each, right under the title's part (components/store/HowToStart.tsx). */ start?: React.ReactNode; /** The first choice alone (or the first `top` of them) leads the title; this line under it names the others and their totals. */ others?: React.ReactNode; /** The way to a larger or smaller service: under the buttons, so the price and the order button stay on a phone's first screen. */ aside?: React.ReactNode; top?: number; /** The form opens with the first choice already in it, though the title shows them all. */ first?: true; of: string; words: FlatPageWords; /** Beside the title on a wide screen; a phone goes straight to the price and does not load it. */ picture?: { src: string; width: number; height: number }; /** A conversation in place of pictures: the short one a phone shows before the price, and the whole one beside the title on a wide screen. */ talk?: readonly [React.ReactNode, React.ReactNode]; /** The samples a phone shows before the price, small, and the order button right after it; the lead comes below. */ peek?: readonly { src: string; width: number; height: number; film?: boolean }[]; /** A part under the title where the buyer builds his own order; its button opens the form with that order in it. */ build?: (order: (plan: PostsPlan) => void) => React.ReactNode; children: React.ReactNode };

/** Until the service is opened (shared/flatOpen.ts) its address leads to its line in the list, which says what it waits for. */
export function FlatPage(props: FlatPageProps) {
  const service = aiServiceById(props.of); // one that stands in no list while it is closed leads to the list itself
  return SAMPLE_PATHS[props.of] ? <OpenPage {...props} /> : <Redirect to={service ? aiServicePath(service) : SERVICES_PATH} replace />;
}

const Promised = ({ words }: { words: readonly [string, string?] }) => <p className="fl-promise" data-promise=""><b>{words[0]}</b>{words[1] ? <small>{words[1]}</small> : null}</p>;

function OpenPage({ scene, start, others, aside, top = 1, of, first, words: t, picture, peek, talk, build, children }: FlatPageProps) {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language), own = flatWords(of, language);
  const rows = useServiceRows();
  const group = offerById(of)?.group ?? "ai";
  // a set of several (three videos) waits while one alone costs less at its launch price, then comes back small under the price (`more`)
  const path = SAMPLE_PATHS[of], shown = flatsNow(of, rows), flats = shown.filter(flat => !t.more || !flat.several), several = t.more ? shown.find(flat => flat.several) : undefined, same = flats.every(flat => flat.totalHalalas === flats[0].totalHalalas);
  const [chosen, setChosen] = useState<string | null>(flats.length === 1 || t.more || first ? flats[0].id : null);
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  const [plan, setPlan] = useState<PostsPlan | null>(null);
  const pick = (id: string) => { setChosen(id); setPlan(null); };
  const early = Boolean(peek || talk || scene);
  useDropFirstPaint();
  useAnchor(path);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, path);
  return (
    <Frame id={group}>
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero fl-hero" data-peek={early ? of : undefined}>
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={serviceGroupPath(group)} data-cta="group">{t.back}</Link></nav>
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          {scene ? <Scene {...scene} at="phone" /> : null}
          {peek ? <a href="#sample" className="fl-peek" data-cta="peek-sample" aria-label={t.see}>{peek.map(({ src, width, height, film }) => <span key={src} data-film={film ? "" : undefined} data-wide={width > height ? "" : undefined}><img src={src} alt="" width={width} height={height} decoding="async" /></span>)}</a> : null}
          {talk ? <a href="#sample" className="fl-talk" data-cta="peek-sample" aria-label={t.see}>{talk[0]}</a> : null}
          <div className="sv-top" data-price-top={of}>
            <p className="sv-top-name"><b>{t.name}</b></p>
            <div className="sv-speeds" data-one={same || (others && top === 1) ? "" : undefined}>{(same ? flats.slice(0, 1) : others ? flats.slice(0, top) : flats).map(flat => <FlatBox key={flat.id} service={flat} label={same ? null : flat.kind[language]} />)}</div>
            {others ? <p className="sv-top-note" data-others="">{others}</p> : null}
            {t.more && several ? <p className="sv-top-note" data-more={several.id}>{t.more[0]} {storeMoney(several.totalHalalas, language)} {t.more[1]}</p> : null}
            {early ? null : <p className="sv-top-note">{own.clock}</p>}
          </div>
          {early ? null : <p className="sl-lead">{t.lead}</p>}
          {t.gift ? <p className="sv-top-note" data-gift="">{t.gift}</p> : null}
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{t.order ?? page.orderThis}</a><AgentSampleButton of={of} /><a href="#sample" className="sl-btn sl-btn-ghost" data-cta="see-sample">{t.see}</a></div>
          {t.promise ? <Promised words={t.promise} /> : null}
          {aside ? <p className="sv-top-note" data-aside="">{aside}</p> : null}
          {t.versus ? <p className="sl-lead" data-versus="">{t.versus}</p> : null}
          {early ? <><p className="sl-lead">{t.lead}</p><p className="sv-top-note">{own.clock}</p></> : null}
          <OrderHow files={false} /><p className="sv-top-note">{own.bring}</p>
        </div>
        {picture ? <a href="#sample" className="fl-hero-picture" data-tall={picture.height > picture.width ? "" : undefined} tabIndex={-1} aria-hidden="true"><img src={picture.src} alt="" width={picture.width} height={picture.height} loading="lazy" decoding="async" /></a> : null}
        {scene ? <div className="fl-hero-picture"><Scene {...scene} at="wide" /></div> : null}
        {talk ? <div className="fl-hero-picture fl-hero-talk" aria-hidden="true">{talk[1]}</div> : null}
      </div></section>
      {start}
      {build ? build(made => { setChosen(PLAN_SKU); setPlan(made); }) : null}
      <section id="sample" className="sl-sec sf-sample" data-section="sample"><div className="sl-wrap">{children}</div></section>
      <section id="prices" className="sl-sec" style={{ paddingTop: 0 }} data-section="service-list"><div className="sl-wrap">
        <h2 className="sl-h2">{t.price}</h2>
        {t.promise ? <Promised words={t.promise} /> : null}
        <div className="sv-list"><AiItem service={aiServiceById(of)!} worked={false} limits={false} onOrder={pick} /></div>
        <FlatLimits of={of} honest={t.honest} />
      </div></section>
      <HowAndTerms flat={of} />
      {agentSampleOf(of) ? <div className="sl-wrap"><AgentSampleForm of={of} /></div> : null}
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={pick} speed={speed} onSpeed={setSpeed} only={of} plan={plan} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{words.all}</h2><ServiceGroups except={group} /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
