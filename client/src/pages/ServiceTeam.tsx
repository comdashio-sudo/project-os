import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { laterPrice, launchLine, storeMoney, withVatAndBefore } from "@/components/store/money";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { ServiceGroups, useServiceRows } from "@/components/store/ServicesSection";
import { TeamFace, TeamTerms } from "@/components/store/TeamFaces";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { launchOf, totalNow } from "@shared/launchOffers";
import { sumNow, TEAM, teamFlats, type MemberKey } from "@shared/staffTeam";
import { flatBefore, flatById, flatDays, SAMPLE_PATHS, SERVICES_PATH, serviceGroupPath, TEAM_PATH, TEAM_OPEN } from "@shared/storeServices";
import React, { useEffect, useState } from "react";
import { Link, Redirect } from "wouter";
import { Frame, useAnchor, usePageWords } from "./Services";
import "./serviceTeam.css";

// «موظفك الرقمي» as a team of three (coordinator, 2026-12-31, shared/staffTeam.ts): each has a name, a face, one job, what the shop's owner still does, the price of the
// service behind it and an order button; or all three at their sum. Every limit written here is the one on the service's own page.
type Words = { vat: string; title: string; lead: string; choose: string; all: string; allButton: string; sum: string; does: string; you: string; order: (name: string) => string; see: string; days: string; who: Record<MemberKey, readonly [string, string]>; free: string; once: string; honestTitle: string; honest: readonly string[]; pickTitle: string; pickFirst: string; form: { line: string; need: string; needHint: string; note: string }; foot: string; how: readonly (readonly [string, string])[] };

export default function ServiceTeam() {
  return TEAM_OPEN && teamFlats().length === TEAM.length ? <OpenTeam /> : <Redirect to={serviceGroupPath("ai")} replace />;
}

function OpenTeam() {
  const { language } = useLanguage();
  const page = usePageWords(), rows = useServiceRows(), flats = teamFlats();
  const [picked, setPicked] = useState<MemberKey | "all" | null>(null);
  const t: Words = pickLanguage(language, {
    ar: { vat: "الأسعار شاملة الضريبة", title: "موظفك الرقمي: ثلاثة، ولكل واحد عمل واحد", lead: "أنت مشغول بمحلك. اختر من يحمل عنك عملاً، أو خذ الثلاثة. تدفع مرة واحدة، بلا اشتراك معنا.", choose: "اختر موظفك", all: "الثلاثة معاً", allButton: "اطلب الثلاثة", sum: "مجموع الأسعار الثلاثة كما هي اليوم، بلا خصم.", does: "عمله", you: "ويبقى عليك", order: name => `اطلب ${name}`, see: "شاهد مثالاً من عمله", days: "بعد وصول دفعك وما نحتاجه منك",
      who: { replies: ["تلصق له رسالة الزبون، فيحسب السعر من قائمتك ويكتب رداً جاهزاً.", "تقرأ الرد وترسله أنت. ردّاد لا يرد على زبائنك وحده. نجهّزه لحسابك على Gemini أو Claude، لا لحساب ChatGPT الشخصي، ونتأكد معك من عمله عند التسليم."], invoices: ["يحوّل حتى 5 صفحات من فواتيرك المطبوعة إلى جدول Excel، حتى 30 سطراً، كل صنف في سطر.", "تصوّر الفواتير وترسلها، وتجيب عما لم يُقرأ بوضوح."], menu: ["يرتب أصنافك وأسعارك في منيو من وجهين، حتى 30 صنفاً، للطباعة والجوال.", "تحدد أنت الأصناف والأسعار، وتطبعه عند المطبعة التي تختارها."] },
      free: "احسب ربح أطباقك أولاً، مجاناً", once: "السعر لطلب واحد، وليس راتباً شهرياً.", honestTitle: "من هم فعلاً؟", honest: ["ردّاد وجدول وذوّاق أسماء ووجوه رسمناها لثلاث خدمات نبيعها. ليسوا أشخاصاً.", "ردّاد ملف تشغّله أنت في حسابك. أما جدول وذوّاق فننفذ عملهما نحن بأدوات ذكاء اصطناعي، ونفحصه قبل أن يصلك.", "جرّبنا ردّاد عندنا، ولم نجرّبه بعد داخل حساب مشترٍ على Gemini أو Claude. وإن لم يعمل في حسابك ولم نستطع إصلاحه، يعود مبلغك كاملاً.", "كل واحد يعمل في الحدود المكتوبة في صفحته. وإن كان عملك أكبر، نكتب لك السعر قبل أن تدفع.", "لا نعد بمبيعات، ولا نطلب كلمة سرك."],
      pickTitle: "من تريد؟", pickFirst: "اختر واحداً أو الثلاثة، فيظهر لك نموذج الطلب.", form: { line: "اسمك، وبريدك أو جوالك، وماذا يبيع محلك. لا ترفع ملفاً ولا تدفع شيئاً الآن.", need: "ماذا يبيع محلك؟", needHint: "مثال: مطعم في حي الملقا، 24 صنفاً، و4 فواتير من موردين.", note: "نطلب منك الأسعار والفواتير والصور حين نرد عليك. احذف أسماء زبائنك وأرقامهم، ولا ترسل كلمة سر." }, foot: "داشيو. ردّاد وجدول وذوّاق شخصيات رسمناها، وليسوا أشخاصاً.",
      how: [["تطلب", "بلا دفع. ونرد عليك خلال يوم عمل واحد."], ["نتفق كتابةً، ثم تدفع", "نكتب لك ما ستستلمه وسعره وموعده. ثم تدفع بتحويل بنكي، ولا تحوّل شيئاً قبل ذلك."], ["ترسل ما عندك وتستلم", "ترسل أسعارك أو فواتيرك أو صورك رداً على رسالتنا، وتستلم كل عمل في موعده المكتوب."]] },
    en: { vat: "Prices include VAT", title: "Your digital staff: three, with one job each", lead: "You are busy with your shop. Choose who takes a job off you, or take all three. You pay once, with no subscription to us.", choose: "Choose yours", all: "All three", allButton: "Order all three", sum: "The three prices added up as they are today, with no discount.", does: "The job", you: "Left to you", order: name => `Order ${name}`, see: "See an example", days: "after your payment and what we need have arrived",
      who: { replies: ["You paste a customer's message; it works out the price from your list and writes a ready reply.", "You read the reply and send it yourself. Raddad does not answer your customers alone. We prepare it for your own Gemini or Claude account, not for a personal ChatGPT one, and check with you at delivery that it works."], invoices: ["Turns up to 5 pages of your printed invoices into an Excel table of up to 30 rows, a row for every item.", "You photograph and send the invoices, and answer us on anything that could not be read clearly."], menu: ["Sets your dishes and prices on a two-sided menu, up to 30 dishes, to print and to share. Its words are in Arabic.", "You decide the dishes and the prices, and print it where you choose."] },
      free: "Work out each dish's profit first, free", once: "The price is for one order, not a monthly wage.", honestTitle: "Who are they really?", honest: ["Raddad, Jadwal and Thawwaq are names and faces we drew for three services we sell. They are not people.", "Raddad is a file that you run in your own account. The work of Jadwal and Thawwaq we do ourselves with AI tools, and check before it reaches you.", "We tried Raddad here, and not yet inside a buyer's own Gemini or Claude account. If it does not work in yours and we cannot fix it, you get all your money back.", "Each works within the limits written on its own page. If your work is larger, we write you the price before you pay.", "We promise no sales, and never ask for your password."],
      pickTitle: "Who do you want?", pickFirst: "Choose one or all three, and the order form opens.", form: { line: "Your name, your e-mail or mobile, and what your shop sells. No file to upload and nothing to pay now.", need: "What does your shop sell?", needHint: "For example: a restaurant in Al Malqa, 24 dishes, and 4 invoices from suppliers.", note: "We ask for the prices, invoices and photos when we answer you. Take out your customers' names and numbers, and send no password." }, foot: "DASHIO. Raddad, Jadwal and Thawwaq are characters we drew, not people.",
      how: [["You order", "Nothing to pay. We answer within one business day."], ["We agree in writing, then you pay", "We write you what you will receive, its price and its date. Then you pay by bank transfer; transfer nothing before that."], ["You send what you have and receive the work", "You send your prices, invoices or photos as a reply to our message, and receive each job on its written date."]] },
    ur: { vat: "قیمتیں ٹیکس سمیت ہیں", title: "آپ کا ڈیجیٹل عملہ: تین، ہر ایک کا ایک کام", lead: "آپ اپنی دکان میں مصروف ہیں۔ چنیں کہ کون آپ کا ایک کام سنبھالے، یا تینوں لیں۔ ادائیگی ایک بار، ہمارے ساتھ کوئی سبسکرپشن نہیں۔", choose: "اپنا چنیں", all: "تینوں ایک ساتھ", allButton: "تینوں منگوائیں", sum: "آج کی تینوں قیمتوں کا مجموعہ، بغیر رعایت کے۔", does: "کام", you: "آپ کے ذمے", order: name => `${name} منگوائیں`, see: "کام کی مثال دیکھیں", days: "آپ کی ادائیگی اور ضروری چیزیں پہنچنے کے بعد",
      who: { replies: ["آپ گاہک کا پیغام پیسٹ کریں، یہ آپ کی فہرست سے قیمت نکال کر تیار جواب لکھتا ہے۔", "جواب آپ پڑھیں اور آپ ہی بھیجیں۔ ردّاد خود گاہکوں کو جواب نہیں دیتا، ہم اسے آپ کے Gemini یا Claude اکاؤنٹ کے لیے تیار کرتے ہیں، ذاتی ChatGPT کے لیے نہیں، اور حوالگی پر آپ کے ساتھ دیکھتے ہیں کہ چلتا ہے۔"], invoices: ["آپ کی چھپی انوائسز کے 5 صفحات تک کو Excel جدول میں بدلتا ہے، 30 سطروں تک، ہر چیز کی الگ سطر۔", "آپ انوائسز کی تصویر لے کر بھیجیں، اور جو صاف نہ پڑھا جائے اس کا جواب دیں۔"], menu: ["آپ کے کھانے اور قیمتیں دو طرفہ مینو میں ترتیب دیتا ہے، 30 کھانوں تک، پرنٹ اور موبائل کے لیے۔ الفاظ عربی میں ہیں۔", "کھانے اور قیمتیں آپ طے کریں، اور جہاں چاہیں پرنٹ کروائیں۔"] },
      free: "پہلے ہر کھانے کا منافع نکالیں، مفت", once: "قیمت ایک آرڈر کی ہے، ماہانہ تنخواہ نہیں۔", honestTitle: "یہ اصل میں کون ہیں؟", honest: ["ردّاد، جدول اور ذوّاق وہ نام اور چہرے ہیں جو ہم نے اپنی تین خدمات کے لیے بنائے۔ یہ لوگ نہیں ہیں۔", "ردّاد ایک فائل ہے جو آپ اپنے اکاؤنٹ میں چلاتے ہیں۔ جدول اور ذوّاق کا کام ہم خود AI ٹولز سے کرتے ہیں، اور آپ تک پہنچنے سے پہلے جانچتے ہیں۔", "ردّاد کو ہم نے اپنے ہاں آزمایا، کسی خریدار کے Gemini یا Claude اکاؤنٹ میں ابھی نہیں۔ اگر آپ کے اکاؤنٹ میں نہ چلے اور ہم ٹھیک نہ کر سکیں تو پوری رقم واپس۔", "ہر ایک اپنے صفحے پر لکھی حدوں میں کام کرتا ہے۔ کام بڑا ہو تو ادائیگی سے پہلے قیمت لکھ کر دیتے ہیں۔", "ہم فروخت کا وعدہ نہیں کرتے، اور پاس ورڈ نہیں مانگتے۔"],
      pickTitle: "آپ کو کون چاہیے؟", pickFirst: "ایک یا تینوں چنیں، آرڈر فارم کھل جائے گا۔", form: { line: "آپ کا نام، ای میل یا موبائل، اور آپ کی دکان کیا بیچتی ہے۔ ابھی نہ فائل اپ لوڈ کریں نہ کچھ ادا کریں۔", need: "آپ کی دکان کیا بیچتی ہے؟", needHint: "مثلاً: حی الملقا میں ریستوران، 24 کھانے، اور سپلائرز کی 4 انوائسز۔", note: "قیمتیں، انوائسز اور تصاویر ہم جواب دیتے وقت مانگتے ہیں۔ گاہکوں کے نام اور نمبر ہٹا دیں، اور پاس ورڈ نہ بھیجیں۔" }, foot: "داشیو۔ ردّاد، جدول اور ذوّاق ہمارے بنائے ہوئے کردار ہیں، لوگ نہیں۔",
      how: [["آپ آرڈر دیتے ہیں", "کوئی ادائیگی نہیں۔ ہم ایک کاروباری دن میں جواب دیتے ہیں۔"], ["تحریری اتفاق، پھر ادائیگی", "ہم لکھتے ہیں کہ آپ کو کیا ملے گا، کس قیمت پر اور کب۔ پھر آپ بینک ٹرانسفر کرتے ہیں؛ اس سے پہلے کچھ منتقل نہ کریں۔"], ["جو ہے وہ بھیجیں اور کام پائیں", "قیمتیں، انوائسز یا تصاویر ہمارے پیغام کے جواب میں بھیجیں، اور ہر کام اپنی لکھی ہوئی تاریخ پر پائیں۔"]] },
  });
  const sum = sumNow(flats, rows), member = TEAM.find(item => item.key === picked) ?? null;
  useDropFirstPaint();
  useAnchor(TEAM_PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, TEAM_PATH);
  return (
    <Frame id="ai">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap tm-hero">
        <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link></nav>
        <StoreTitle className="sl-h1">{t.title}</StoreTitle>
        <ul className="tm-row" data-team="row">{TEAM.map(({ key, sku, name, job }) => <li key={key}><a href={`#member-${key}`} data-cta={`face-${key}`}><TeamFace of={key} /><b>{name[language]}</b><span>{job[language]}</span><strong>{storeMoney(totalNow(flatById(sku)!, rows), language)}</strong></a></li>)}</ul>
        <p className="sl-lead">{t.lead}</p>
        <TeamTerms className="tm-terms" rows={rows} vat={t.vat} />
        <div className="sl-ctas"><a href="#team" className="sl-btn sl-btn-main" data-cta="choose-member">{t.choose}</a><a href="#order" className="sl-btn sl-btn-ghost" data-cta="order-all-top" onClick={() => setPicked("all")}>{t.allButton} <bdi>{storeMoney(sum, language)}</bdi></a></div>
      </div></section>
      <section id="team" className="sl-sec tm-team" data-section="team"><div className="sl-wrap">
        <ul className="tm-cards">{TEAM.map(({ key, of, sku, name, job }) => {
          const flat = flatById(sku)!, total = totalNow(flat, rows), launch = launchOf(sku, rows);
          return (
            <li key={key} id={`member-${key}`} data-member={key} data-flat={sku}>
              <div className="tm-head"><TeamFace of={key} /><div><h2>{name[language]}</h2><p>{job[language]}</p></div></div>
              <dl><div><dt>{t.does}</dt><dd>{t.who[key][0]}</dd></div><div data-owner=""><dt>{t.you}</dt><dd>{t.who[key][1]}</dd></div></dl>
              <p className="tm-price"><strong>{storeMoney(total, language)}</strong><small>{withVatAndBefore(flatBefore({ totalHalalas: total }), language)}</small><small>{flatDays(flat, language)} {t.days}</small>{launch ? <small data-launch={launch.first}>{launchLine(launch.first, laterPrice(flat.totalHalalas, language), language, sku)}</small> : null}</p>
              <a href="#order" className="sl-btn sl-btn-main" data-cta={`order-${key}`} onClick={() => setPicked(key)}>{t.order(name[language])}</a>
              <p className="tm-links"><Link href={SAMPLE_PATHS[of]} data-cta={`see-${key}`}>{t.see}</Link>{key === "menu" ? <a href="/products/menu-profit" data-cta="free-menu-profit">{t.free}</a> : null}</p>
            </li>
          );
        })}</ul>
        <div className="tm-all" data-team="all">
          <span className="tm-faces">{TEAM.map(({ key }) => <TeamFace key={key} of={key} />)}</span>
          <div><h2>{t.all}: <bdi>{storeMoney(sum, language)}</bdi></h2><p>{withVatAndBefore(flatBefore({ totalHalalas: sum }), language)}</p><p>{t.sum}</p><p>{t.once}</p></div>
          <a href="#order" className="sl-btn sl-btn-main" data-cta="order-all" onClick={() => setPicked("all")}>{t.allButton}</a>
        </div>
      </div></section>
      <section className="sl-sec" style={{ paddingTop: 0 }} data-section="service-how"><div className="sl-wrap tm-two">
        <div data-honest=""><h2 className="sl-h2">{t.honestTitle}</h2><ul className="tm-honest">{t.honest.map(line => <li key={line}>{line}</li>)}</ul></div>
        <div><h2 className="sl-h2">{page.how}</h2><ol className="sl-steps">{t.how.map(([name, line]) => <li key={name}><div><b>{name}</b><span>{line}</span></div></li>)}</ol><p className="tm-refund" data-service-refund=""><b>{page.refund}:</b> {page.refundLine} <Link href="/policies">{page.policy}</Link></p></div>
      </div></section>
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order">
        <div className="tm-pick" role="group" aria-label={t.pickTitle}><b>{t.pickTitle}</b><div>{TEAM.map(({ key, sku, name }) => <button key={key} type="button" aria-pressed={picked === key} data-pick={key} onClick={() => setPicked(key)}><TeamFace of={key} /><span>{name[language]}</span><em>{storeMoney(totalNow(flatById(sku)!, rows), language)}</em></button>)}<button type="button" aria-pressed={picked === "all"} data-pick="all" onClick={() => setPicked("all")}><span className="tm-faces">{TEAM.map(({ key }) => <TeamFace key={key} of={key} />)}</span><span>{t.all}</span><em>{storeMoney(sum, language)}</em></button></div></div>
        {picked === null ? <p className="tm-first">{t.pickFirst}</p> : <ServiceOrderForm service={member?.sku ?? flats[0].id} onService={() => undefined} speed="normal" onSpeed={() => undefined} only={member?.of} set={member ? undefined : { ids: flats.map(flat => flat.id), name: t.all, ...t.form }} />}
      </section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{page.others}</h2><ServiceGroups /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
