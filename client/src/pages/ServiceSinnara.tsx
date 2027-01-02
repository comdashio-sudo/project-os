import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SAMPLE_PATHS, serviceGroupPath, SERVICES_PATH } from "@shared/storeServices";
import React, { useEffect } from "react";
import { Link, Redirect } from "wouter";
import { Scene } from "./ServiceFlat";
import { Frame, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";
import "./serviceFlat.css";

// صنّارة, open to registration only (shared/flatOpen.ts FLAT_WAITING). The source it was to read does not allow an automated tool, and no other
// source is confirmed (2027-01-02): so the page names no source, promises no requests, no daily mail and no count, and takes no payment. The example is invented from end to end, and says so.
type Words = { scene: string; title: string; /** Whom it is for. What the buyer receives is not settled, so the page promises none of it. */ who: string; state: readonly [string, string]; lead: string; price: string; go: string; back: string; how: string; steps: readonly string[]; know: string; honest: readonly string[]; foot: string };

export default function ServiceSinnara() {
  const { language } = useLanguage();
  const page = usePageWords(), path = SAMPLE_PATHS.SINNARA;
  const t = pickLanguage(language, {
    ar: { scene: "صنّارة كبيرة ترفع من البحر شبكة مليئة بقطع ذهبية، وشاب في قارب صغير يسحبها", title: "صنّارة: مساعدك في العمل الحر", who: "لمن يعمل حراً ويبحث عن شغل يناسب تخصصه.", state: ["نجهّزها الآن، ولا تدفع شيئاً.", "سجّل بريدك، ونكتب لك حين تجهز."], lead: "لا نعدك هنا بما لم نتأكد منه: لا عدد طلبات، ولا موعد. حين تجهز نكتب لك ما تستلمه بالضبط، وأنت تقرر.", price: "السعر حين تُفتح: 99 ريالاً للشهر شاملاً الضريبة، ومعه أسبوع إضافي مجاناً.", go: "سجّل بريدك", back: "خدمات الذكاء الاصطناعي",
      how: "كيف يمشي التسجيل", steps: ["تكتب اسمك وبريدك وتخصصك.", "نكتب لك حين تجهز: ما تستلمه، والسعر، وطريقة الدفع.", "تقرر أنت: تشترك أو لا."],
      know: "قبل أن تسجّل", honest: ["الخدمة لم تُفتح بعد، ولا نعدك بموعد.", "لا نعدك بعدد طلبات، ولا بالفوز. العميل يختار.", "لا ندخل حسابك في أي موقع، ولا نطلب كلمة سره.", "بريدك لهذا التنبيه فقط."], foot: "صنّارة خدمة من داشيو." },
    en: { scene: "A big fishing hook lifts a net full of gold coins out of the sea, pulled by a young man in a small boat", title: "Sinnara: your helper in freelance work", who: "For freelancers looking for work that fits their speciality.", state: ["We are preparing it. You pay nothing now.", "Leave your e-mail, and we write to you when it is ready."], lead: "We promise nothing here that we are not sure of: no number of requests and no date. When it is ready, we write to you exactly what you receive, and you decide.", price: "The price when it opens: 99 SAR a month with VAT, with one extra week free.", go: "Leave your e-mail", back: "AI services",
      how: "How registration goes", steps: ["You write your name, e-mail and speciality.", "We write to you when it is ready: what you receive, the price and how to pay.", "You decide: subscribe or not."],
      know: "Before you register", honest: ["The service is not open yet, and we promise no date.", "We promise no number of requests and no win. The client chooses.", "We do not enter your account on any site or ask for its password.", "Your e-mail is for this notice only."], foot: "Sinnara is a DASHIO service." },
    ur: { scene: "ایک بڑا کانٹا سمندر سے سونے کے سکوں سے بھرا جال اٹھاتا ہے، اور چھوٹی کشتی میں ایک نوجوان اسے کھینچتا ہے", title: "صنّارہ: فری لانس کام میں آپ کا مددگار", who: "ان فری لانسرز کے لیے جو اپنے شعبے کا کام ڈھونڈتے ہیں۔", state: ["ہم اسے تیار کر رہے ہیں۔ ابھی کچھ ادا نہ کریں۔", "اپنی ای میل چھوڑیں، تیار ہونے پر ہم آپ کو لکھیں گے۔"], lead: "جس بات کا یقین نہیں، اس کا وعدہ نہیں: نہ کاموں کی تعداد، نہ تاریخ۔ تیار ہونے پر ہم لکھیں گے کہ آپ کو کیا ملے گا، اور فیصلہ آپ کا ہوگا۔", price: "کھلنے پر قیمت: 99 ریال ماہانہ، ٹیکس سمیت، اور ایک اضافی ہفتہ مفت۔", go: "اپنی ای میل چھوڑیں", back: "AI خدمات",
      how: "رجسٹریشن کیسے ہوتی ہے", steps: ["آپ اپنا نام، ای میل اور شعبہ لکھتے ہیں۔", "تیار ہونے پر ہم لکھتے ہیں: آپ کو کیا ملے گا، قیمت اور ادائیگی کا طریقہ۔", "فیصلہ آپ کا: سبسکرائب کریں یا نہیں۔"],
      know: "رجسٹر کرنے سے پہلے", honest: ["سروس ابھی نہیں کھلی، اور ہم کسی تاریخ کا وعدہ نہیں کرتے۔", "ہم کاموں کی تعداد یا کام ملنے کا وعدہ نہیں کرتے۔ انتخاب کلائنٹ کا ہے۔", "ہم کسی سائٹ پر آپ کے اکاؤنٹ میں داخل نہیں ہوتے، اور پاس ورڈ نہیں مانگتے۔", "آپ کی ای میل صرف اس اطلاع کے لیے ہے۔"], foot: "صنّارہ داشیو کی سروس ہے۔" },
  }) as Words;
  useDropFirstPaint();
  useAnchor(path ?? SERVICES_PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, path);
  if (!path) return <Redirect to={SERVICES_PATH} replace />;
  return (
    <Frame id="ai">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero fl-hero" data-peek="SINNARA">
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={serviceGroupPath("ai")} data-cta="group">{t.back}</Link></nav>
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          <Scene name="hook" alt={t.scene} at="phone" />
          <p className="sl-lead">{t.who}</p>
          <p className="fl-promise" data-waiting=""><b>{t.state[0]}</b><small>{t.state[1]}</small></p>
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="register">{t.go}</a></div>
          <p className="sl-lead">{t.lead}</p>
          <p className="sv-top-note" data-price-later="">{t.price}</p>
        </div>
        <div className="fl-hero-picture"><Scene name="hook" alt="" at="wide" /></div>
      </div></section>
      <section className="sl-sec sf-sample" data-section="registration"><div className="sl-wrap">
        <h2 className="sl-h2">{t.how}</h2>
        <ol className="sv-next" data-way="" style={{ margin: "14px 0 44px" }}>{t.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <h2 className="sl-h2">{t.know}</h2>
        <ul className="fl-honest" data-honest="">{t.honest.map(line => <li key={line}>{line}</li>)}</ul>
      </div></section>
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service="SINNARA" only="SINNARA" onService={() => undefined} speed="normal" onSpeed={() => undefined} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{serviceWords(language).all}</h2><ServiceGroups except="ai" /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
