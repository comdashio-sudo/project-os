import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { Link } from "wouter";
import "./storeNav.css";

/** Owner 2026-12-26 («عند الدخول الى اي قسم لا يوجد زر العودة للخلف او الصفحة الرئيسية»), after the same ask on 2026-12-23: every store page carries the
 *  same two ways out, in the same place, on its sticky top: «رجوع» to where the buyer came from (or the page's parent when it was opened from a link, such as
 *  a post in Instagram's browser, which has no back button of its own) and «الرئيسية» to the store's front. Both are real links, so a tap before the app
 *  starts on a weak phone still goes; both are 44px to tap. storeWay.test.tsx fails when a store page lacks either. */
export const WAY_WORDS = {
  ar: { back: "رجوع", home: "الرئيسية", ways: "طرق الرجوع" },
  en: { back: "Back", home: "Home", ways: "Ways back" },
  ur: { back: "واپس", home: "ہوم", ways: "واپسی کے راستے" },
};
const BACK = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const HOME = <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 9.2 10 3.8l6.5 5.4M5.5 8v8.2h9V8" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** «رجوع»: its address is the parent, so it works with nothing else running; `where` names that place in small type on a wide screen. */
export function WayBack({ href, where, onClick, cta = "way-back" }: { href: string; where?: string | null; onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void; cta?: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WAY_WORDS);
  return <Link href={href} className="sl-back" data-way="back" data-cta={cta} onClick={onClick}>{BACK}<span>{t.back}</span>{where ? <small>{where}</small> : null}</Link>;
}
export function WayHome({ onClick }: { onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WAY_WORDS);
  return <Link href="/" className="sl-home" data-way="home" data-cta="way-home" onClick={onClick}>{HOME}<span>{t.home}</span></Link>;
}

/** The row under a store page's header, inside its sticky top: «رجوع» and «الرئيسية», and whatever else the page puts beside them. */
export function StoreWay({ back, where, children }: { back: string; where?: string | null; children?: React.ReactNode }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, WAY_WORDS);
  return <nav className="sl-nav" aria-label={t.ways} data-way-bar><div className="sl-nav-in"><WayBack href={back} where={where} /><WayHome />{children}</div></nav>;
}
