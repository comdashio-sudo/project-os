import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, DirectionProvider, PageIntro } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, isCatalogProductCode } from "@shared/productCatalog";
import { toolSlug } from "@shared/storeCatalog";
import React from "react";
import { Link, useLocation } from "wouter";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { StorePrices } from "@/components/store/StorePrices";
import { StoreOffers, type StoreActions } from "@/components/store/StoreOffers";
import "./Products.store.css";

// Owner's orders D121 / D125 / D126, and P0 of 2026-12-22: one store for DASHIO and TASLEEM, without merging their accounts, arranged by what the customer
// needs (components/store/StoreOffers.tsx, words in shared/storeMarketing.ts). Prices come from the server; what anyone may open is decided by the servers.
export default function Products() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const t = pickLanguage(language, {
    ar: { title: "متجر داشيو وتسليم", summary: "حلول جاهزة لمشاريع البناء والعقار: تقرأ وتراجع وتحسب، وتدفع بعد أن ترى النتيجة.", lede: "ارفع ملف الموقع كما هو، وشاهد النتيجة على بياناتك قبل أن تدفع.", startTrial: "جرّب على ملفك 30 دقيقة", browse: "اختر حسب حاجتك", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول", trust1: "كل شركة معزولة عن غيرها في قاعدة البيانات", trust2: "التصدير والتنزيل يُفتحان بعد الاشتراك فقط", trust3: "التجربة بلا بطاقة ولا خصم تلقائي", trust4: "تجربة واحدة لكل شخص لكل أداة", trustLabel: "ضماناتك" },
    en: { title: "DASHIO and TASLEEM store", summary: "Solutions for construction and real-estate projects: they read, check and calculate, and you pay after the result.", lede: "Upload the site file as it is, and see the result on your own data before you pay.", startTrial: "Try it on your file for 30 minutes", browse: "Choose by what you need", home: "Home", signIn: "Sign in", trust1: "Each company is kept apart from the others in the database", trust2: "Export and download open only after you subscribe", trust3: "The trial needs no card and charges nothing", trust4: "One trial per person per tool", trustLabel: "What you can count on" },
    ur: { title: "داشیو اور تسلیم اسٹور", summary: "تعمیر اور رئیل اسٹیٹ منصوبوں کے لیے تیار حل: پڑھتے، جانچتے اور حساب کرتے ہیں، اور آپ نتیجہ دیکھ کر ادائیگی کرتے ہیں۔", lede: "سائٹ کی فائل جیسی ہے اپ لوڈ کریں، اور ادائیگی سے پہلے اپنے ڈیٹا پر نتیجہ دیکھیں۔", startTrial: "اپنی فائل پر 30 منٹ آزمائیں", browse: "ضرورت کے مطابق چنیں", home: "ہوم", signIn: "سائن ان", trust1: "ہر کمپنی ڈیٹا بیس میں دوسروں سے الگ رکھی جاتی ہے", trust2: "ایکسپورٹ اور ڈاؤن لوڈ صرف سبسکرپشن کے بعد کھلتے ہیں", trust3: "ٹرائل کے لیے کارڈ نہیں اور کوئی کٹوتی نہیں", trust4: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل", trustLabel: "آپ کی ضمانتیں" },
  });
  const keep = (id: string) => { try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, id); } catch { /* no storage: the choice is only a convenience, the person picks again */ } };
  const actions: StoreActions = {
    tryTool: id => { keep(id); if (isAuthenticated) navigate(`/try/${toolSlug(id)}`); else startLogin(); },
    choosePackage: id => { if (isCatalogProductCode(id)) keep(id); if (isAuthenticated) navigate("/"); else startLogin(); },
    // a service is ordered from Support inside the account (the same way as before): the visitor signs in first
    requestService: () => { if (isAuthenticated) navigate("/"); else startLogin(); },
  };

  // Direction C on DASHIO's own colours (.store-c). TASLEEM's mark appears only beside its own products, never in DASHIO's header.
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground">
        <header className="sticky top-0 z-10 border-b border-border bg-background/95"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link href="/" aria-label={t.home} className="flex items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-xl font-bold">Dashio</span></Link>
          <div className="flex items-center gap-2"><LanguageToggle dark />{isAuthenticated ? null : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-8 md:px-8">
          <section className="grid items-start gap-6 lg:grid-cols-2" data-section="hero">
            <div className="flex flex-col gap-4">
              <PageIntro title={t.title} summary={t.summary} />
              <p className="max-w-xl text-2xl font-bold leading-tight md:text-3xl">{t.lede}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-primary px-6 text-base font-bold text-primary-foreground" data-cta="hero-trial" onClick={() => actions.tryTool("ZERO_DATA_ENTRY")}>{t.startTrial}</button>
                <a href="#store-needs" className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-border px-6 text-base font-semibold" data-cta="hero-browse">{t.browse}</a>
              </div>
            </div>
            <ZeroDataEntryExample />
          </section>
          <ul className="grid gap-3 border-y border-border py-5 text-sm sm:grid-cols-2 xl:grid-cols-4" aria-label={t.trustLabel} data-section="trust">
            {[t.trust1, t.trust2, t.trust3, t.trust4].map(line => (
              <li key={line} className="flex items-start gap-2"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="mt-0.5 shrink-0"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" /></svg><span>{line}</span></li>
            ))}
          </ul>
          <StoreOffers actions={actions} />
          <StorePrices />
        </div>
      </main>
    </DirectionProvider>
  );
}
