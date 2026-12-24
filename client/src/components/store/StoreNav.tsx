import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { CatalogLanguage } from "@shared/productCatalog";
import { STORE_NEEDS, say, type StoreNeed } from "@shared/storeMarketing";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { buildOffers, offerPath, shownInStore, type Offer } from "./offers";
import { RESTORE_FLAG, backHref, needOf, placeFor } from "./storeNav";
import "./storeNav.css";

const TEXTS = {
  ar: { back: "كل الحلول", product: "صفحة المنتج", sections: "أقسام المتجر", here: "قسم هذا المنتج", soon: "قريباً", pick: "الأقسام", walk: "تنقّل في القسم", prev: "السابق", next: "التالي", of: (i: number, n: number) => `${i} من ${n}` },
  en: { back: "All solutions", product: "Product page", sections: "Store sections", here: "This product's section", soon: "Soon", pick: "Sections", walk: "Walk this section", prev: "Previous", next: "Next", of: (i: number, n: number) => `${i} of ${n}` },
  ur: { back: "تمام حل", product: "پروڈکٹ کا صفحہ", sections: "اسٹور کے حصے", here: "اس پروڈکٹ کا حصہ", soon: "جلد", pick: "حصے", walk: "اس حصے میں چلیں", prev: "پچھلا", next: "اگلا", of: (i: number, n: number) => `${n} میں سے ${i}` },
};
// the bar's short names: the six full titles do not fit a phone's width side by side
const SHORT: Record<StoreNeed, Record<CatalogLanguage, string>> = {
  automation: { ar: "الأعمال", en: "Business", ur: "کاروبار" },
  business: { ar: "التجارة", en: "Trade", ur: "تجارت" },
  agents: { ar: "التشغيل", en: "Operations", ur: "آپریشنز" },
  careers: { ar: "للأفراد", en: "Personal", ur: "ذاتی" },
  education: { ar: "التعليم والعقار", en: "Learning & property", ur: "تعلیم و جائیداد" },
  engineering: { ar: "المنصات", en: "Platforms", ur: "پلیٹ فارمز" },
};
// the sections with something to try are the only ones the bar links, in the store's own order; a section still «قريباً» shows in the phone's panel as not tappable
const OPEN = STORE_NEEDS.filter(section => !section.soon);
const SOON = STORE_NEEDS.filter(section => section.soon);
const ARROW = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Owner 2026-12-23 («لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج ولم اعرف كيف اعود للقائمة الرئيسية او الى الاقسام»، «اريد ابداع»): on an offer page
 *  the way back sits in the sticky header, seen without scrolling and kept while scrolling. «كل الحلول» returns to the list where the buyer left it (its
 *  section and its scroll, storeNav.ts) and names that section; the six sections stay one tap away, each with its family's colour, this offer's own marked:
 *  side by side on a wide screen, and on a phone behind one «الأقسام» button that opens them as a panel (a <details>, so it works before the app starts). */
export function StoreNav({ need, product }: { need: StoreNeed | null; product?: string }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = pickLanguage(language, TEXTS);
  const [back, setBack] = useState("/products");
  const [from, setFrom] = useState<StoreNeed | null>(null);
  useEffect(() => {
    const here = window.location.pathname;
    setBack(backHref(here, need));
    const left = placeFor(here)?.need;
    setFrom(STORE_NEEDS.some(section => section.id === left) ? left as StoreNeed : need);
  }, [need]);
  const keep = () => { try { if (placeFor(window.location.pathname)) sessionStorage.setItem(RESTORE_FLAG, "1"); } catch { /* nothing kept */ } };
  const link = (section: (typeof STORE_NEEDS)[number]) => (
    <Link href={`/products?need=${section.id}`} aria-current={section.id === need ? "true" : undefined} title={section.id === need ? t.here : undefined} data-need={section.id}>
      <i aria-hidden="true" />{SHORT[section.id][lang]}
    </Link>
  );
  return (
    <nav className="sl-nav" aria-label={t.sections}><div className="sl-nav-in">
      <Link href={back} className="sl-back" data-cta="back-to-store" onClick={keep}>
        {ARROW}<span>{t.back}</span>{from ? <small data-from={from}>{SHORT[from][lang]}</small> : null}
      </Link>
      {product ? <Link href={product} className="sl-prod" data-cta="back-to-product">{t.product}</Link> : null}
      <ul className="sl-nav-sections">{OPEN.map(section => <li key={section.id}>{link(section)}</li>)}</ul>
      <details className="sl-nav-pick">
        <summary>{t.pick}{need && need !== from ? <b>{SHORT[need][lang]}</b> : null}</summary>
        <ul>{OPEN.map(section => <li key={section.id}>{link(section)}</li>)}{SOON.map(section => <li key={section.id}><span className="sl-nav-soon" data-need={section.id} aria-disabled="true"><i aria-hidden="true" />{SHORT[section.id][lang]}<small>{t.soon}</small></span></li>)}</ul>
      </details>
    </div></nav>
  );
}

/** Owner 2026-12-23: a try page is where a buyer gets lost too, so it carries the same way back on its own sticky top: «كل الحلول» and «صفحة المنتج». */
export function TryBar({ productId }: { productId: string }) {
  const { language } = useLanguage();
  const offer = buildOffers().find(one => one.id === productId);
  return <div className="sl-trybar"><StoreNav need={needOf(productId)} product={offer ? offerPath(offer, language) : undefined} /></div>;
}

/** At the end of an offer page, the buyer walks on through the same section without going back to the list: the previous and the next offer of that
 *  section, by name and outcome, and where this one stands in it («3 من 8»). The section wraps round, so the last offer leads to the first. */
export function SectionWalk({ offer, offers }: { offer: Offer; offers: readonly Offer[] }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = pickLanguage(language, TEXTS);
  const need = needOf(offer.id);
  // only what the store shows (STORE_LISTED) and this page itself: a product kept off the list is never offered from another one's page
  const line = need ? offers.filter(one => needOf(one.id) === need && (shownInStore(one) || one.id === offer.id)) : [];
  const at = line.findIndex(one => one.id === offer.id);
  if (!need || at < 0 || line.length < 2) return null;
  const prev = line[(at - 1 + line.length) % line.length];
  const next = line[(at + 1) % line.length];
  const card = (one: Offer, label: string, side: "prev" | "next") => (
    <Link href={offerPath(one, lang)} className="sl-walk-card" data-side={side} data-cta={`walk-${side}`}>
      <small>{label}</small><b>{one.name ? say(one.name, lang) : say(one.pitch.outcome, lang)}</b><span>{say(one.pitch.outcome, lang)}</span>
    </Link>
  );
  return (
    <nav className="sl-walk" aria-label={t.walk} data-need={need}>
      <p><i aria-hidden="true" />{SHORT[need][lang]} · {t.of(at + 1, line.length)}</p>
      <div>{card(prev, t.prev, "prev")}{card(next, t.next, "next")}</div>
    </nav>
  );
}
