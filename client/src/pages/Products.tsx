import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, Logo, PageIntro, Segmented } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, PRODUCTS, modulesOf, productPath, type CatalogLanguage, type CatalogProductCode } from "@shared/productCatalog";
import React, { useState } from "react";
import { Link, useLocation } from "wouter";

// GPT-D95-CATALOG: the public catalogue of the three products a company can take on its own. It reads shared/productCatalog.ts and nothing else;
// what a company may actually open is decided by the server on its licence. No amount of money is shown: prices are a reserved owner decision.
export default function Products() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [filter, setFilter] = useState<"ALL" | CatalogProductCode>("ALL");
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { title: "منتجات داشيو", summary: "ثلاثة منتجات، يعمل كل منها وحده، ويمكن جمعها في اشتراك واحد.", filter: "لمن المنتج", all: "الكل", buyer: "لمن", problem: "المشكلة التي يحلها", inside: "ما بداخله", standalone: "يعمل وحده", start: "ابدأ بهذا المنتج", activation: "تبدأ الشركة بتجربة على هذا المنتج وحده، ويفعّل فريق داشيو الاشتراك بعد الاتفاق.", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول" },
    en: { title: "DASHIO products", summary: "Three products, each one works on its own, and they can be combined in one subscription.", filter: "Who it is for", all: "All", buyer: "For", problem: "The problem it solves", inside: "What is inside", standalone: "Works on its own", start: "Start with this product", activation: "A company starts with a trial of this product alone, and the DASHIO team activates the subscription once agreed.", home: "Home", signIn: "Sign in" },
    ur: { title: "داشیو کی مصنوعات", summary: "تین مصنوعات، ہر ایک الگ کام کرتی ہے، اور انہیں ایک سبسکرپشن میں جمع کیا جا سکتا ہے۔", filter: "یہ کس کے لیے ہے", all: "سب", buyer: "کس کے لیے", problem: "جو مسئلہ یہ حل کرتا ہے", inside: "اس کے اندر کیا ہے", standalone: "الگ کام کرتا ہے", start: "اس پروڈکٹ سے شروع کریں", activation: "کمپنی صرف اس پروڈکٹ کے ٹرائل سے شروع کرتی ہے، اور معاہدے کے بعد داشیو ٹیم سبسکرپشن فعال کرتی ہے۔", home: "ہوم", signIn: "سائن ان" },
  });
  const choose = (code: CatalogProductCode) => {
    try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, code); } catch { /* no storage: the choice is only a convenience, the person picks the plan again */ }
    if (isAuthenticated) navigate("/"); else startLogin();
  };
  const shown = PRODUCTS.filter(product => filter === "ALL" || product.code === filter);
  return (
    <DirectionProvider direction="a">
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8"><Link href="/" aria-label={t.home}><Logo size={28} /></Link><div className="flex items-center gap-2"><LanguageToggle />{isAuthenticated ? null : <Button variant="secondary" size="sm" onClick={() => startLogin()}>{t.signIn}</Button>}</div></div></header>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <PageIntro title={t.title} summary={t.summary} details={<p className="max-w-2xl text-sm text-muted-foreground">{t.activation}</p>} />
          <Segmented label={t.filter} value={filter} onValueChange={value => setFilter(value as "ALL" | CatalogProductCode)} options={[{ value: "ALL", label: t.all }, ...PRODUCTS.map(product => ({ value: product.code, label: product.name[lang] }))]} />
          <section className="grid gap-4 lg:grid-cols-3" aria-label={t.title}>
            {shown.map(product => (
              <Card as="article" key={product.code} className="flex flex-col gap-4 p-5" data-product={product.code}>
                <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold"><Link href={productPath(product.code)} className="hover:underline">{product.name[lang]}</Link></h2><Badge tone="success">{t.standalone}</Badge></div>
                <div><p className="text-xs font-semibold text-muted-foreground">{t.buyer}</p><p className="mt-1 text-sm">{product.buyer[lang]}</p></div>
                <div><p className="text-xs font-semibold text-muted-foreground">{t.problem}</p><p className="mt-1 text-sm leading-6">{product.problem[lang]}</p></div>
                <div><p className="text-xs font-semibold text-muted-foreground">{t.inside}</p><ul className="mt-2 flex flex-wrap gap-2">{modulesOf(product.code).map(module => <li key={module.id}><Badge tone="neutral">{module.name[lang]}</Badge></li>)}</ul></div>
                <Button className="mt-auto" data-cta="choose-product" onClick={() => choose(product.code)}>{t.start}</Button>
              </Card>
            ))}
          </section>
        </div>
      </main>
    </DirectionProvider>
  );
}
