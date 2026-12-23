import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { CatalogLanguage } from "@shared/productCatalog";
import { STORE_NEEDS, say, type StoreNeed } from "@shared/storeMarketing";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { RESTORE_FLAG, backHref } from "./storeNav";

const TEXTS = {
  ar: { back: "كل الحلول", sections: "أقسام المتجر", here: "قسم هذا المنتج" },
  en: { back: "All solutions", sections: "Store sections", here: "This product's section" },
  ur: { back: "تمام حل", sections: "اسٹور کے حصے", here: "اس پروڈکٹ کا حصہ" },
};

/** Owner 2026-12-23 («لا يوجد رجوع للقائمة بشكل جميل عند الدخول الى المنتج ولم اعرف كيف اعود للقائمة الرئيسية او الى الاقسام»): on an offer page the way back
 *  sits in the sticky header, seen without scrolling and kept while scrolling: «كل الحلول» returns to the list where the buyer left it (its section and
 *  its scroll, storeNav.ts), and the store's sections stay one tap away, this offer's own section marked. */
export function StoreNav({ need }: { need: StoreNeed | null }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = pickLanguage(language, TEXTS);
  const [back, setBack] = useState("/products");
  useEffect(() => { setBack(backHref()); }, []);
  const keep = () => { try { sessionStorage.setItem(RESTORE_FLAG, "1"); } catch { /* nothing kept */ } };
  return (
    <nav className="sl-nav" aria-label={t.sections}><div className="sl-wrap">
      <Link href={back} className="sl-back" data-cta="back-to-store" onClick={keep}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span>{t.back}</span>
      </Link>
      <ul className="sl-nav-sections">
        {STORE_NEEDS.map(section => (
          <li key={section.id}><Link href={`/products?need=${section.id}`} aria-current={section.id === need ? "true" : undefined} title={section.id === need ? t.here : undefined} data-need={section.id}>{say(section.title, lang)}</Link></li>
        ))}
      </ul>
    </div></nav>
  );
}
