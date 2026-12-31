import { StoreAccountButton } from "@/components/store/StoreAccountButton";
import { Button, DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { PAYMENT } from "@shared/storeMarketing";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { LeadForm } from "@/components/store/LeadForm";
import { PathChooser } from "@/components/store/PathChooser";
import { LAUNCH_OPEN, launchOf } from "@shared/launchOffers";
import { CustomTool, FrontHero, FrontMenu, NeedSections, NowStrip, StaffBlock, availableNow, frontItems, usePriceRows, type FrontItem } from "@/components/store/StoreFront";
import type { StorePath } from "@shared/storePaths";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { usePageSeo } from "@/components/store/pageSeo";
import { STORE_MAIL } from "@/components/store/contact";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { RESTORE_FLAG, readPlace, rememberPlace } from "@/components/store/storeNav";

/** How many offers each way holds, from the same lists the page draws (owner 2026-12-25: the visitor picks the way first). */
function pathCounts(items: readonly FrontItem[]) {
  const live = items.filter(item => item.state !== "soon");
  const of = (path: StorePath) => { const held = live.filter(item => item.path === path); return { open: held.filter(availableNow).length, all: held.length }; };
  return { self: of("self"), done: of("done"), auto: of("auto") };
}

// The store's front (owner's approval 2026-12-26 of the design of 2026-12-25: «خطة رفع متجر DASHIO إلى 10/10» with the three ways of his MASTER EXECUTION
// ORDER): one store for DASHIO and TASLEEM, without merging their accounts. The front is for shopping (components/store/StoreFront.tsx); every live demo
// is on the product's own page. Prices come from the server; what anyone may open is decided by the servers, never by this page.

export default function Products() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { home: "الصفحة الرئيسية", myWorkspace: "مساحة عملي", signIn: "تسجيل الدخول", whyTitle: "لماذا داشيو؟", why2: "تدفع لما تحتاجه فقط، وترى المثال قبل أن تدفع.", why3: "بالعربية أولاً: مصمّم لملفاتك وسوقك ولغتك.", companiesTitle: "لشركتك منصة كاملة: داشيو وتسليم", companiesLine: "إدارة المشاريع والمحفظة والتسليمات والمستخلصات لشركة المقاولات والتطوير، بعرض سعر على قدر مشاريعك وعرض توضيحي على بياناتك.", companiesCta: "اطّلع واطلب عرض سعر", startTitle: "ابدأ مجاناً", startLine: "قالب فحص الفاتورة الضريبية مجاني، واترك بريدك لنخبرك حين تُفتح الأداة التي تريدها على ملفك.", leaveNumber: "اترك بريدك", freeTemplate: "قالب فحص الفاتورة الضريبية مجاناً", orderService: "اطلب خدمة", foot: "داشيو. كل الأمثلة في هذه الصفحة بيانات اصطناعية.", platform: "منصة داشيو للشركات" },
    en: { home: "Home", myWorkspace: "My workspace", signIn: "Sign in", whyTitle: "Why DASHIO?", why2: "Pay only for what you need, and see the example before you pay.", why3: "Made for this market: your files and your market, in Arabic, English or Urdu.", companiesTitle: "A full platform for your company: DASHIO and TASLEEM", companiesLine: "Projects, portfolio, deliverables and valuations for contractors and developers, with a quote sized to your projects and a demo on your data.", companiesCta: "See it and request a quote", startTitle: "Start free", startLine: "The VAT invoice check template is free, and your e-mail is all we need to tell you when the tool you want opens to your file.", leaveNumber: "Leave your e-mail", freeTemplate: "Free VAT invoice check template", orderService: "Order a service", foot: "DASHIO. Every example on this page is synthetic data.", platform: "The DASHIO platform for companies" },
    ur: { home: "ہوم", myWorkspace: "میرا ورک اسپیس", signIn: "سائن ان", whyTitle: "داشیو کیوں؟", why2: "صرف ضرورت کی ادائیگی، اور ادائیگی سے پہلے مثال دیکھیں۔", why3: "اس مارکیٹ کے لیے بنا: آپ کی فائلیں اور آپ کی مارکیٹ، عربی، انگریزی یا اردو میں۔", companiesTitle: "آپ کی کمپنی کے لیے مکمل پلیٹ فارم: داشیو اور تسلیم", companiesLine: "ٹھیکیداروں اور ڈیولپرز کے لیے پروجیکٹس، پورٹ فولیو، ڈیلیوریبلز اور بل، آپ کے پروجیکٹس کے مطابق قیمت کے ساتھ۔", companiesCta: "دیکھیں اور قیمت مانگیں", startTitle: "مفت شروع کریں", startLine: "VAT انوائس جانچ ٹیمپلیٹ مفت ہے، اور اپنی ای میل چھوڑیں تاکہ جب آپ کا ٹول آپ کی فائل پر کھلے تو ہم بتا دیں۔", leaveNumber: "اپنی ای میل چھوڑیں", freeTemplate: "مفت VAT انوائس جانچ ٹیمپلیٹ", orderService: "سروس منگوائیں", foot: "داشیو۔ اس صفحے کی تمام مثالیں فرضی ڈیٹا ہیں۔", platform: "کمپنیوں کے لیے داشیو پلیٹ فارم" },
  });
  const rows = usePriceRows();
  // the list is built again only when a launch price ends (launchOffers.ts), not at every drawing
  const launches = LAUNCH_OPEN.filter(id => launchOf(id, rows)).join();
  const items = React.useMemo(() => frontItems(rows), [launches]);
  const counts = React.useMemo(() => pathCounts(items), [items]);
  const [path, setPath] = useState<StorePath | "all">("all");

  // the mobile bar appears once the first call to action has scrolled away, so the first screen never shows the same button twice
  useDropFirstPaint();
  // the tab's title and description in the visitor's language, from the page's own HTML (search words, shared/storeSeo.ts)
  usePageSeo(language);
  // the other store page's code is fetched while the browser is idle, so opening an offer (or going back to the list) does not wait for it
  useEffect(() => {
    const fetchOther = () => { void import("./ProductDetail"); };
    const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
    const handle = idle ? idle(fetchOther, { timeout: 3000 }) : window.setTimeout(fetchOther, 1500);
    return () => { if (!idle) window.clearTimeout(handle); };
  }, []);
  // owner 2026-12-23 («لم اعرف كيف اعود للقائمة»): the press that leaves the front keeps the page and the scroll, so «كل الحلول» on the offer's page
  // comes back here, to the same place (storeNav.ts); a return asked with RESTORE_FLAG goes back to that scroll
  useEffect(() => {
    let restore = false;
    try { restore = sessionStorage.getItem(RESTORE_FLAG) === "1"; sessionStorage.removeItem(RESTORE_FLAG); } catch { /* nothing kept */ }
    const place = restore ? readPlace() : null;
    if (place) window.requestAnimationFrame(() => window.scrollTo(0, place.y));
    const here = window.location.pathname;
    const onPress = (event: Event) => {
      const next = (event.target as Element | null)?.closest?.("a[href]")?.getAttribute("href")?.split("?")[0];
      if (next && !next.startsWith("#")) rememberPlace({ path: here, need: "ALL", y: window.scrollY, next });
    };
    document.addEventListener("pointerdown", onPress, true);
    document.addEventListener("keydown", onPress, true);
    return () => { document.removeEventListener("pointerdown", onPress, true); document.removeEventListener("keydown", onPress, true); };
  }, []);
  const [barShown, setBarShown] = useState(false);
  useEffect(() => {
    // the bar shows only once the offers (#now) have scrolled by, so it never covers the first offers (independent review, 2026-12-25)
    const onScroll = () => { const now = document.getElementById("now"); setBarShown(now ? now.getBoundingClientRect().bottom < 0 : window.scrollY > 520); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // «الوردية الحية» (owner's choice, 2026-12-22, liveShift.css): navy night (owner's navy + teal, 22-12), the aqua only where the AI is working. TASLEEM's mark appears only beside its own
  // products, never in DASHIO's header.
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <FrontMenu home={t.home} account={<StoreAccountButton myWorkspace={t.myWorkspace} signIn={t.signIn} />} />
        {/* owner's review 2026-12-25: the title, what we sell, the search that understands the problem, the three ways, the nine sections, then what can be
            ordered or tried today. No live demo here: those are on each product's page */}
        <FrontHero items={items} rows={rows} />
        <StaffBlock rows={rows} />
        <section className="sl-sec sf-paths" data-section="paths"><div className="sl-wrap"><PathChooser counts={counts} onPick={setPath} /></div></section>
        <NeedSections items={items} rows={rows} path={path} setPath={setPath} />
        <NowStrip items={items} rows={rows} />
        <CustomTool />
        <div className="sl-wrap">
          <section className="sl-sec" aria-label={t.whyTitle} data-section="why" style={{ paddingTop: 0 }}>
            <h2 className="sl-h2">{t.whyTitle}</h2>
            <ul className="sl-facts" style={{ marginTop: 16 }}>
              {[t.why2, t.why3].map(line => (
                <li key={line}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{line}</span></li>
              ))}
            </ul>
          </section>
          <section className="sl-panel" data-section="companies" aria-label={t.companiesTitle} style={{ marginBottom: 40 }}><h2 className="sl-h2" style={{ fontSize: "clamp(24px,2.4vw,32px)" }}>{t.companiesTitle}</h2><p className="sl-h2-line">{t.companiesLine}</p><div className="sl-ctas"><Link href="/for-companies" className="sl-btn sl-btn-main" data-cta="companies-band">{t.companiesCta}</Link></div></section>
        </div>
        <section className="sl-sec sl-trial" aria-label={t.startTitle} data-section="trial"><div className="sl-wrap">
          {/* no example countdown here (coordinator, 2026-12-23: «5 أيام متبقية، مثال» read as pressure); a clock shows only inside a real trial */}
          <div style={{ gridColumn: "1 / -1", maxWidth: 820 }}>
            {/* coordinator, 2026-12-25: the three steps repeated what the cards above already say, so one line stays */}
            <h2 className="sl-h2">{t.startTitle}</h2>
            <p className="sl-h2-line">{t.startLine}</p>
            <div className="sl-ctas"><a href="#store-lead" className="sl-btn sl-btn-main" data-cta="final-lead">{t.leaveNumber}</a><Link href="/free/vat-invoice-check" className="sl-btn sl-btn-ghost" data-cta="hero-free-template">{t.freeTemplate}</Link></div>
          </div>
        </div></section>
        <div className="sl-wrap"><section id="store-lead" className="sl-sec" data-section="lead"><LeadForm product="STORE" forTool /></section></div>
        <footer className="sl-foot"><div className="sl-wrap">{t.foot} <Link href="/dashio" data-cta="platform-page">{t.platform}</Link> · <PoliciesLink /> · {{ ar: "الطلبات:", en: "Orders:", ur: "آرڈرز:" }[language]} <a href={`mailto:${STORE_MAIL}`} data-cta="foot-mail" dir="ltr"><bdi>{STORE_MAIL}</bdi></a></div></footer>
        <div className="sl-mbar" data-shown={barShown ? "" : undefined}><a href="#now" className="sl-btn sl-btn-main" data-cta="bar-order">{t.orderService}</a></div>
      </main>
    </DirectionProvider>
  );
}
