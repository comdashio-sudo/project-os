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
type Words = { scene: string; title: string; /** What lands in the buyer's hand, in one line under the picture. */ gets: string; state: readonly [string, string]; lead: string; price: string; go: string; see: string; back: string; day: string; made: string; request: readonly [string, string]; ask: string; careful: string; offerTitle: string; offer: readonly string[]; how: string; steps: readonly string[]; know: string; honest: readonly string[]; foot: string };

export default function ServiceSinnara() {
  const { language } = useLanguage();
  const page = usePageWords(), path = SAMPLE_PATHS.SINNARA;
  const t = pickLanguage(language, {
    ar: { scene: "صنّارة كبيرة ترفع من البحر شبكة مليئة بقطع ذهبية، وشاب في قارب صغير يسحبها", title: "صنّارة: نكتب لك عروض العمل الحر", gets: "حين نفتح، تستلم عرضاً كاملاً: السعر، وعدد الأيام، والنص.", state: ["نجهّز مصادر الطلبات الآن، ولا تدفع شيئاً.", "سجّل بريدك، ونكتب لك حين تجهز الخدمة."], lead: "حين تجهز: لكل طلب قريب من تخصصك نكتب لك السعر الذي تطلبه، وعدد الأيام، ونص العرض كاملاً. وترسله أنت من حسابك.", price: "السعر حين تُفتح: 99 ريالاً للشهر شاملاً الضريبة، ومعه أسبوع إضافي مجاناً.", go: "سجّل بريدك", see: "شاهد مثالاً", back: "خدمات الذكاء الاصطناعي",
      day: "مثال على ما ستكتبه لك", made: "الطلب والعرض مختلقان من كتابتنا، للتوضيح فقط.", request: ["الطلب", "مطعم عائلي يريد تصميم منيو من 3 صفحات، وعنده الصور والأسعار."], ask: "اطلب 450 ريالاً، والمدة 3 أيام. نحو 6 ساعات عمل.", careful: "انتبه: لم يذكر العميل عدد الأصناف. اسأله قبل أن تلتزم بالمدة.", offerTitle: "نص العرض، تنسخه وترسله بنفسك",
      offer: ["الزبون يقرر في أول نظرة، لذلك أضع الأطباق الأكثر طلباً أعلى كل صفحة بصورة كبيرة، وبقية الأصناف مرتبة بسعر واضح.", "تستلم خلال 3 أيام بسعر 450 ريالاً منيو من 3 صفحات للطباعة وللجوال، مع جولة تعديل واحدة.", "كم صنفاً في المنيو؟"],
      how: "كيف يمشي التسجيل", steps: ["تكتب اسمك وبريدك وتخصصك.", "نكتب لك حين تجهز الخدمة، ومعها السعر وطريقة الدفع.", "تقرر أنت: تشترك أو لا."],
      know: "قبل أن تسجّل", honest: ["الخدمة لم تُفتح بعد، ولا نعدك بموعد.", "لا نعدك بعدد طلبات، ولا بالفوز. العميل يختار.", "لا نرسل العرض عنك، ولا ندخل حسابك في أي موقع، ولا نطلب كلمة سره.", "نكتب العروض بأدوات ذكاء اصطناعي، وتراجعها أنت قبل أن ترسلها.", "بريدك لهذا التنبيه فقط."], foot: "صنّارة خدمة من داشيو." },
    en: { scene: "A big fishing hook lifts a net full of gold coins out of the sea, pulled by a young man in a small boat", title: "Sinnara: we write your freelance offers", gets: "When we open, you receive a whole offer: the price, the days and the text.", state: ["We are preparing the sources of the requests. You pay nothing now.", "Leave your e-mail, and we write to you when it is ready."], lead: "When it is ready: for each request close to your speciality we write the price to ask, the days, and the whole text of the offer. You send it from your own account.", price: "The price when it opens: 99 SAR a month with VAT, with one extra week free.", go: "Leave your e-mail", see: "See an example", back: "AI services",
      day: "An example of what it will write for you", made: "The request and the offer are invented by us, to show the idea only.", request: ["The request", "A family restaurant wants a 3-page menu designed. It has the photos and the prices."], ask: "Ask for 450 SAR, in 3 days. About 6 hours of work.", careful: "Watch out: the client did not say how many dishes. Ask before you commit to the days.", offerTitle: "The offer's text, to copy and send yourself",
      offer: ["A guest decides at first sight, so I put the most ordered dishes at the top of each page with a large photo, and the rest in order with a clear price.", "In 3 days, for 450 SAR, you receive a 3-page menu for print and for phones, with one revision round.", "How many dishes are on the menu?"],
      how: "How registration goes", steps: ["You write your name, e-mail and speciality.", "We write to you when it is ready, with the price and how to pay.", "You decide: subscribe or not."],
      know: "Before you register", honest: ["The service is not open yet, and we promise no date.", "We promise no number of requests and no win. The client chooses.", "We do not send offers for you, enter your account on any site or ask for its password.", "We write the offers with AI tools, and you check them before you send them.", "Your e-mail is for this notice only."], foot: "Sinnara is a DASHIO service." },
    ur: { scene: "ایک بڑا کانٹا سمندر سے سونے کے سکوں سے بھرا جال اٹھاتا ہے، اور چھوٹی کشتی میں ایک نوجوان اسے کھینچتا ہے", title: "صنّارہ: ہم آپ کی فری لانس پیشکشیں لکھتے ہیں", gets: "کھلنے پر آپ کو پوری پیشکش ملے گی: قیمت، دن اور متن۔", state: ["ہم کاموں کے ذرائع تیار کر رہے ہیں۔ ابھی کچھ ادا نہ کریں۔", "اپنی ای میل چھوڑیں، تیار ہونے پر ہم آپ کو لکھیں گے۔"], lead: "تیار ہونے پر: آپ کے شعبے کے قریب ہر کام کے لیے ہم قیمت، دن اور پیشکش کا پورا متن لکھتے ہیں۔ بھیجتے آپ خود اپنے اکاؤنٹ سے ہیں۔", price: "کھلنے پر قیمت: 99 ریال ماہانہ، ٹیکس سمیت، اور ایک اضافی ہفتہ مفت۔", go: "اپنی ای میل چھوڑیں", see: "مثال دیکھیں", back: "AI خدمات",
      day: "مثال: یہ آپ کے لیے کیا لکھے گا", made: "کام اور پیشکش دونوں ہماری بنائی ہوئی مثال ہیں، صرف سمجھانے کے لیے۔", request: ["کام", "ایک فیملی ریستوران کو 3 صفحات کا مینو ڈیزائن چاہیے۔ تصاویر اور قیمتیں موجود ہیں۔"], ask: "450 ریال مانگیں، مدت 3 دن۔ تقریباً 6 گھنٹے کا کام۔", careful: "خیال رکھیں: کلائنٹ نے کھانوں کی تعداد نہیں بتائی۔ مدت طے کرنے سے پہلے پوچھیں۔", offerTitle: "پیشکش کا متن، خود کاپی کر کے بھیجیں",
      offer: ["گاہک پہلی نظر میں فیصلہ کرتا ہے، اس لیے سب سے زیادہ منگوائے جانے والے کھانے ہر صفحے کے اوپر بڑی تصویر کے ساتھ، اور باقی واضح قیمت کے ساتھ ترتیب سے۔", "3 دن میں 450 ریال پر پرنٹ اور موبائل کے لیے 3 صفحات کا مینو، ایک بار ترمیم کے ساتھ۔", "مینو میں کتنے کھانے ہیں؟"],
      how: "رجسٹریشن کیسے ہوتی ہے", steps: ["آپ اپنا نام، ای میل اور شعبہ لکھتے ہیں۔", "تیار ہونے پر ہم قیمت اور ادائیگی کے طریقے کے ساتھ لکھتے ہیں۔", "فیصلہ آپ کا: سبسکرائب کریں یا نہیں۔"],
      know: "رجسٹر کرنے سے پہلے", honest: ["سروس ابھی نہیں کھلی، اور ہم کسی تاریخ کا وعدہ نہیں کرتے۔", "ہم کاموں کی تعداد یا کام ملنے کا وعدہ نہیں کرتے۔ انتخاب کلائنٹ کا ہے۔", "ہم آپ کی جگہ پیشکش نہیں بھیجتے، کسی سائٹ پر آپ کے اکاؤنٹ میں داخل نہیں ہوتے، اور پاس ورڈ نہیں مانگتے۔", "ہم پیشکشیں AI ٹولز سے لکھتے ہیں، اور بھیجنے سے پہلے آپ دیکھتے ہیں۔", "آپ کی ای میل صرف اس اطلاع کے لیے ہے۔"], foot: "صنّارہ داشیو کی سروس ہے۔" },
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
          <p className="fl-gets">{t.gets}</p>
          <p className="fl-promise" data-waiting=""><b>{t.state[0]}</b><small>{t.state[1]}</small></p>
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="register">{t.go}</a><a href="#sample" className="sl-btn sl-btn-ghost" data-cta="see-sample">{t.see}</a></div>
          <p className="sl-lead">{t.lead}</p>
          <p className="sv-top-note" data-price-later="">{t.price}</p>
        </div>
        <div className="fl-hero-picture"><Scene name="hook" alt="" at="wide" /></div>
      </div></section>
      <section id="sample" className="sl-sec sf-sample" data-section="sample"><div className="sl-wrap">
        <h2 className="sl-h2">{t.day}</h2>
        <p className="sl-h2-line">{t.made}</p>
        <div className="fl-chat" data-sample="offer" style={{ maxWidth: 760, margin: "20px 0 44px" }}>
          <div data-who="customer"><p><b>{t.request[0]}</b></p><p>{t.request[1]}</p></div>
          <div data-who="owner"><p>{t.ask}</p><p>{t.careful}</p></div>
          <div data-who="agent"><small>{t.offerTitle}</small>{t.offer.map(line => <p key={line} className="fl-message">{line}</p>)}</div>
        </div>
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
