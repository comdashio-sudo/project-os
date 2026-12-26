import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { CatalogLanguage } from "@shared/productCatalog";
import { STORE_CATEGORIES, type StoreCategory } from "@shared/storeCategories";
import { say } from "@shared/storeMarketing";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { buildOffers, offerPath, shownInStore, type Offer } from "./offers";
import { RESTORE_FLAG, backHref, placeFor } from "./storeNav";
import { sectionOf, shownSections } from "./storeSections";
import "./storeNav.css";

const TEXTS = {
  ar: { back: "كل الحلول", product: "صفحة المنتج", sections: "أقسام المتجر", here: "قسم هذا المنتج", pick: "الأقسام", walk: "تنقّل في القسم", prev: "السابق", next: "التالي", of: (i: number, n: number) => `${i} من ${n}` },
  en: { back: "All solutions", product: "Product page", sections: "Store sections", here: "This product's section", pick: "Sections", walk: "Walk this section", prev: "Previous", next: "Next", of: (i: number, n: number) => `${i} of ${n}` },
  ur: { back: "تمام حل", product: "پروڈکٹ کا صفحہ", sections: "اسٹور کے حصے", here: "اس پروڈکٹ کا حصہ", pick: "حصے", walk: "اس حصے میں چلیں", prev: "پچھلا", next: "اگلا", of: (i: number, n: number) => `${n} میں سے ${i}` },
};
// the store front's nine sections, with the front's names, in its order (storeSections.ts): the bar and the front cannot name them differently
const title = (id: StoreCategory, lang: CatalogLanguage) => { const one = STORE_CATEGORIES.find(category => category.id === id)!; return one.title[lang] || one.title.ar; };
const ARROW = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Owner 2026-12-23 («لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج ولم اعرف كيف اعود للقائمة الرئيسية او الى الاقسام»، «اريد ابداع»): on an offer page
 *  the way back sits in the sticky header, seen without scrolling and kept while scrolling. «كل الحلول» returns to the list where the buyer left it (its
 *  section and its scroll, storeNav.ts) and names that section; the store's sections stay one tap away, each with its family's colour, this offer's own marked:
 *  side by side on a wide screen, and on a phone behind one «الأقسام» button that opens them as a panel (a <details>, so it works before the app starts). */
export function StoreNav({ section, product }: { section: StoreCategory | null; product?: string }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = pickLanguage(language, TEXTS);
  const [back, setBack] = useState("/products");
  const [from, setFrom] = useState<StoreCategory | null>(null);
  const shown = shownSections();
  useEffect(() => {
    const here = window.location.pathname;
    setBack(backHref(here, section));
    const left = placeFor(here)?.need;
    setFrom(shown.some(one => one.id === left) ? left as StoreCategory : section);
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps
  const keep = () => { try { if (placeFor(window.location.pathname)) sessionStorage.setItem(RESTORE_FLAG, "1"); } catch { /* nothing kept */ } };
  const link = (one: (typeof STORE_CATEGORIES)[number]) => (
    <Link href={`/products?section=${one.id}`} aria-current={one.id === section ? "true" : undefined} title={one.id === section ? t.here : undefined} data-section={one.id}>
      <i aria-hidden="true" />{title(one.id, lang)}
    </Link>
  );
  return (
    <nav className="sl-nav" aria-label={t.sections}><div className="sl-nav-in">
      <Link href={back} className="sl-back" data-cta="back-to-store" onClick={keep}>
        {ARROW}<span>{t.back}</span>{from ? <small data-from={from}>{title(from, lang)}</small> : null}
      </Link>
      {product ? <Link href={product} className="sl-prod" data-cta="back-to-product">{t.product}</Link> : null}
      <ul className="sl-nav-sections">{shown.map(one => <li key={one.id}>{link(one)}</li>)}</ul>
      <details className="sl-nav-pick">
        <summary>{t.pick}{section && section !== from ? <b>{title(section, lang)}</b> : null}</summary>
        <ul>{shown.map(one => <li key={one.id}>{link(one)}</li>)}</ul>
      </details>
    </div></nav>
  );
}

/** Owner 2026-12-23: a try page is where a buyer gets lost too, so it carries the same way back on its own sticky top: «كل الحلول» and «صفحة المنتج». */
export function TryBar({ productId }: { productId: string }) {
  const { language } = useLanguage();
  const offer = buildOffers().find(one => one.id === productId);
  return <div className="sl-trybar"><StoreNav section={sectionOf(productId)} product={offer ? offerPath(offer, language) : undefined} /></div>;
}

/** At the end of an offer page, the buyer walks on through the same section without going back to the list: the previous and the next offer of that
 *  section, by name and outcome, and where this one stands in it («3 من 8»). The section wraps round, so the last offer leads to the first. */
export function SectionWalk({ offer, offers }: { offer: Offer; offers: readonly Offer[] }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = pickLanguage(language, TEXTS);
  const section = sectionOf(offer.id);
  const holds = section ? STORE_CATEGORIES.find(category => category.id === section)!.items : [];
  // only what the store shows (STORE_LISTED) and this page itself: a product kept off the list is never offered from another one's page
  const line = section ? offers.filter(one => holds.includes(one.id) && (shownInStore(one) || one.id === offer.id)) : [];
  const at = line.findIndex(one => one.id === offer.id);
  if (!section || at < 0 || line.length < 2) return null;
  const prev = line[(at - 1 + line.length) % line.length];
  const next = line[(at + 1) % line.length];
  const card = (one: Offer, label: string, side: "prev" | "next") => (
    <Link href={offerPath(one, lang)} className="sl-walk-card" data-side={side} data-cta={`walk-${side}`}>
      <small>{label}</small><b>{one.name ? say(one.name, lang) : say(one.pitch.outcome, lang)}</b><span>{say(one.pitch.outcome, lang)}</span>
    </Link>
  );
  return (
    <nav className="sl-walk" aria-label={t.walk} data-section={section}>
      <p><i aria-hidden="true" />{title(section, lang)} · {t.of(at + 1, line.length)}</p>
      <div>{card(prev, t.prev, "prev")}{card(next, t.next, "next")}</div>
    </nav>
  );
}
