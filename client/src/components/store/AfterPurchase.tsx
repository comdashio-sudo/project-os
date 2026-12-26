import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { CatalogLanguage } from "@shared/productCatalog";
import { PAYMENT, say } from "@shared/storeMarketing";
import React from "react";
import { Link } from "wouter";
import { STORE_CONTACT } from "./contact";
import { forSale, offerPath, type Offer } from "./offers";
import { OfferPrice } from "./StoreOffers";

// Owner's order V6 (2026-12-23): every offer page for sale says what happens after paying, in one panel of three short lines: how it is delivered, how to
// reach us, and the refund rule with the link to the store's policies (/policies, the owner's approved text of 2026-12-23, client/src/pages/StorePolicies.tsx
// on main). Every line repeats what the page and the policies already say, nothing more:
//  · delivery: the trial's own words (export, download and sharing locked until the payment is confirmed; a ready solution's full version opens when the buyer
//    signs in with the e-mail they bought with), the bank-transfer steps (the DASHIO team confirms the money arrived), the service FAQ (scope and date agreed
//    before the work starts, then the file) and the policies (the work starts when we confirm in writing that we received the files; a monthly subscription
//    does not renew by itself). Once PAYMENT.online is true the tools' line says what the policies' payment section says: it opens as soon as the payment
//    gateway confirms the payment, not before.
//  · support: the store's one contact (components/store/contact.ts, TikTok messages) and Support inside the account, as the page's payment line says; the
//    policies: a refund request gets a written decision within one business day.
//  · refund: the policies' refund section, for a tool (seven days with no use, none after the first use) or a done-for-you service (in full before the work
//    starts, none after unless the fault is ours).
export type AfterKind = "once" | "subscription" | "service";
export const afterKindOf = (offer: Offer): AfterKind => (offer.kind === "service" ? "service" : offer.item?.staticPath ? "once" : "subscription");

const ICONS = {
  delivery: <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5zM4 7.5l8 4.5 8-4.5M12 12v9" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /></svg>,
  support: <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4.5 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /><path d="M8.5 10.5h7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>,
  refund: <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 8v4l3 2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>,
};

const AFTER = {
  ar: {
    title: "بعد الدفع", delivery: "الاستلام", support: "الدعم", refund: "الاسترداد", policies: "سياسات المتجر",
    once: PAYMENT.online
      ? "فور تأكيد بوابة الدفع، لا قبل ذلك، تُفتح النسخة الكاملة (الحفظ والتصدير والعمل على ملفاتك) داخل الأداة حين تسجّل الدخول بالبريد الذي اشتريت به."
      : "بعد أن يتأكد فريق داشيو من دفعتك، تُفتح النسخة الكاملة (الحفظ والتصدير والعمل على ملفاتك) داخل الأداة حين تسجّل الدخول بالبريد الذي اشتريت به.",
    subscription: PAYMENT.online
      ? "فور تأكيد بوابة الدفع، لا قبل ذلك، يُفتح في حسابك التصدير والتنزيل والمشاركة. الاشتراك الشهري لا يتجدد وحده، وتجدده بدفعة جديدة إن أردت."
      : "بعد أن يتأكد فريق داشيو من دفعتك، يُفتح في حسابك التصدير والتنزيل والمشاركة. الاشتراك الشهري لا يتجدد وحده، وتجدده بدفعة جديدة إن أردت.",
    service: "نتفق معك على النطاق والموعد، ويبدأ التنفيذ حين نؤكد لك كتابةً أننا استلمنا ملفاتك، ثم تستلم الملف.",
    supportLine: `راسلنا على TikTok ${STORE_CONTACT.handle} أو من «الدعم» داخل حسابك. طلب الاسترداد نردّ عليه بقرار مكتوب خلال يوم عمل واحد.`,
    refundTool: "استرداد كامل إن لم تستعمل الأداة ولم تنزّل منها ملفاً خلال سبعة أيام من الشراء، ولا استرداد بعد أول استعمال إلا إن تعطلت الخدمة من جانبنا.",
    refundService: "استرداد كامل قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا.",
  },
  en: {
    title: "After you pay", delivery: "Delivery", support: "Support", refund: "Refunds", policies: "Store policies",
    once: PAYMENT.online
      ? "As soon as the payment gateway confirms the payment, not before, the full version (saving, exporting and working on your own files) opens inside the tool when you sign in with the e-mail you bought with."
      : "Once the DASHIO team confirms your payment, the full version (saving, exporting and working on your own files) opens inside the tool when you sign in with the e-mail you bought with.",
    subscription: PAYMENT.online
      ? "As soon as the payment gateway confirms the payment, not before, export, download and sharing open in your account. A monthly subscription does not renew by itself; you renew it with a new payment if you wish."
      : "Once the DASHIO team confirms your payment, export, download and sharing open in your account. A monthly subscription does not renew by itself; you renew it with a new payment if you wish.",
    service: "We agree the scope and the date with you; the work starts when we confirm in writing that we received your files, then you receive the file.",
    supportLine: `Message us on TikTok ${STORE_CONTACT.handle} or through Support inside your account. A refund request gets a written decision within one business day.`,
    refundTool: "A full refund if you have not used the tool or downloaded a file from it within seven days of buying; none after the first use, unless the service fails on our side.",
    refundService: "A full refund before the work starts, none after it unless the fault is ours.",
  },
  ur: {
    title: "ادائیگی کے بعد", delivery: "حوالگی", support: "مدد", refund: "رقم کی واپسی", policies: "اسٹور کی پالیسیاں",
    once: PAYMENT.online
      ? "ادائیگی گیٹ وے کی تصدیق ہوتے ہی، اس سے پہلے نہیں، مکمل ورژن (محفوظ کرنا، ایکسپورٹ اور اپنی فائلوں پر کام) ٹول کے اندر کھل جاتا ہے جب آپ اسی ای میل سے سائن ان کریں جس سے خریدا۔"
      : "جب داشیو ٹیم آپ کی ادائیگی کی تصدیق کر لے، تو مکمل ورژن (محفوظ کرنا، ایکسپورٹ اور اپنی فائلوں پر کام) ٹول کے اندر کھل جاتا ہے جب آپ اسی ای میل سے سائن ان کریں جس سے خریدا۔",
    subscription: PAYMENT.online
      ? "ادائیگی گیٹ وے کی تصدیق ہوتے ہی، اس سے پہلے نہیں، آپ کے اکاؤنٹ میں ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ کھل جاتے ہیں۔ ماہانہ سبسکرپشن خود بخود تجدید نہیں ہوتی؛ چاہیں تو نئی ادائیگی سے تجدید کریں۔"
      : "جب داشیو ٹیم آپ کی ادائیگی کی تصدیق کر لے، تو آپ کے اکاؤنٹ میں ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ کھل جاتے ہیں۔ ماہانہ سبسکرپشن خود بخود تجدید نہیں ہوتی؛ چاہیں تو نئی ادائیگی سے تجدید کریں۔",
    service: "ہم آپ کے ساتھ دائرہ اور تاریخ طے کرتے ہیں؛ کام تب شروع ہوتا ہے جب ہم تحریری طور پر بتائیں کہ آپ کی فائلیں مل گئیں، پھر آپ کو فائل ملتی ہے۔",
    supportLine: `ہمیں TikTok ${STORE_CONTACT.handle} پر یا اپنے اکاؤنٹ میں سپورٹ سے پیغام بھیجیں۔ واپسی کی درخواست پر ایک کاروباری دن میں تحریری فیصلہ دیا جاتا ہے۔`,
    refundTool: "اگر خریداری کے سات دن کے اندر آپ نے ٹول استعمال نہیں کیا اور اس سے کوئی فائل ڈاؤن لوڈ نہیں کی تو پوری رقم واپس؛ پہلے استعمال کے بعد نہیں، سوائے اس کے کہ سروس ہماری طرف سے بند ہو۔",
    refundService: "کام شروع ہونے سے پہلے پوری رقم واپس، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔",
  },
};

/** «بعد الدفع»: delivery, support and the refund rule, on an offer page that is for sale. */
// What counts as the first use of a tool whose free try is the tool itself (coordinator 2026-12-25, with the payment thread's first-use record): the first
// paid-only action after paying. The free try before paying never counts.
export const FIRST_USE: Readonly<Record<string, Readonly<Record<CatalogLanguage, string>>>> = {
  MENU_PROFIT: {
    ar: "في ربح المنيو أول استعمال هو أول ملف Excel أو طباعة أو نسخة محفوظة أو طبق سادس من أطباقك بعد الدفع؛ ما جرّبته مجاناً قبل الدفع لا يُحسب.",
    en: "For Menu Profit, first use is the first Excel file, print, saved version or sixth dish of your own after paying; what you tried free before paying does not count.",
    ur: "مینو کا منافع میں پہلا استعمال ادائیگی کے بعد پہلی Excel فائل، پرنٹ، محفوظ ورژن یا آپ کی چھٹی ڈش ہے؛ ادائیگی سے پہلے مفت آزمائش شمار نہیں ہوتی۔",
  },
  PROFIT_LENS: {
    ar: "في عدسة الربح أول استعمال هو أول تنزيل لملف Excel الكامل بعد الدفع؛ ما جرّبته مجاناً قبل الدفع لا يُحسب.",
    en: "For Profit Lens, first use is the first download of the full Excel file after paying; what you tried free before paying does not count.",
    ur: "پرافٹ لینس میں پہلا استعمال ادائیگی کے بعد مکمل Excel فائل کا پہلا ڈاؤن لوڈ ہے؛ ادائیگی سے پہلے مفت آزمائش شمار نہیں ہوتی۔",
  },
};
export function AfterPayment({ offer }: { offer: Offer }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, AFTER);
  const kind = afterKindOf(offer);
  const rows: [keyof typeof ICONS, string, React.ReactNode][] = [
    ["delivery", t.delivery, t[kind]],
    ["support", t.support, t.supportLine],
    ["refund", t.refund, <>{kind === "service" ? t.refundService : t.refundTool}{FIRST_USE[offer.id] ? <> <span data-first-use={offer.id}>{pickLanguage(language, FIRST_USE[offer.id])}</span></> : null} <Link href="/policies" data-cta="policies">{t.policies}</Link></>],
  ];
  return (
    <section className="sl-panel pd-paid" aria-label={t.title} data-section="after-pay" data-after-kind={kind}>
      <h2 className="sl-h2 pd-h2">{t.title}</h2>
      <ul>{rows.map(([id, label, line]) => <li key={id} data-after={id}><span className="pd-paid-ic">{ICONS[id]}</span><div><b>{label}</b><p>{line}</p></div></li>)}</ul>
    </section>
  );
}

const SIMILAR = {
  ar: { title: "منتجات مشابهة", tryIt: "جرّبه", order: "اطلبه" },
  en: { title: "Similar products", tryIt: "Try it", order: "Order it" },
  ur: { title: "ملتی جلتی پروڈکٹس", tryIt: "آزمائیں", order: "منگوائیں" },
};

/** Two or three other offers a buyer can buy today, the same section's first (never one still «قريباً», a package on quote or a TASLEEM product priced on
 *  TASLEEM's site): name, price and the way in. */
export function SimilarOffers({ offer, offers, rows, prices }: { offer: Offer; offers: readonly Offer[]; rows: Parameters<typeof OfferPrice>[0]["rows"]; prices: "ready" | "loading" | "failed" }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = pickLanguage(language, SIMILAR);
  const shared = (other: Offer) => other.pitch.needs.filter(need => offer.pitch.needs.includes(need)).length;
  const selling = offers.filter(other => other.id !== offer.id && forSale(other));
  const near = selling.filter(other => shared(other) > 0);
  // the only offer for sale in its section (Dashio Invest among the owner's list) shows the store's first sellers instead of nothing
  const picks = (near.length || !forSale(offer) ? near : selling)
    .map((other, index) => ({ other, index })).sort((a, b) => shared(b.other) - shared(a.other) || a.index - b.index).slice(0, 3).map(({ other }) => other);
  if (!picks.length) return null;
  return (
    <section className="sl-panel" aria-label={t.title} data-section="similar">
      <h2 className="sl-h2 pd-h2">{t.title}</h2>
      <ul className="pd-related">{picks.map(other => (
        <li key={other.id} data-similar={other.id}>
          <Link href={offerPath(other, lang)} data-cta="similar">
            <span>{other.name ? say(other.name, lang) : say(other.pitch.outcome, lang)}</span>
            <small>{say(other.pitch.outcome, lang)}</small>
            <OfferPrice offer={other} rows={rows} language={language} prices={prices} />
            <em className="pd-similar-go">{other.kind === "service" ? t.order : t.tryIt}</em>
          </Link>
        </li>
      ))}</ul>
    </section>
  );
}

const BEFORE = {
  ar: { title: "قبل أن تدفع", line: "شاهد في أعلى الصفحة مثالاً حياً من هذا العمل، ثم اترك طلبك: نتفق معك على النطاق والموعد قبل أن نبدأ، ويُردّ المبلغ كاملاً ما دام التنفيذ لم يبدأ." },
  en: { title: "Before you pay", line: "See a live example of this work at the top of the page, then leave your request: we agree the scope and the date with you before we start, and the full amount is refunded as long as the work has not started." },
  ur: { title: "ادائیگی سے پہلے", line: "صفحے کے اوپر اس کام کی زندہ مثال دیکھیں، پھر اپنی درخواست چھوڑیں: شروع کرنے سے پہلے ہم آپ کے ساتھ دائرہ اور تاریخ طے کرتے ہیں، اور جب تک کام شروع نہ ہو پوری رقم واپس ہوتی ہے۔" },
};

/** A done-for-you service has no trial clock: what the buyer can do before paying is see the live example in the page's hero and leave a request, with
 *  the scope and the date agreed before the work starts (the service FAQ) and a full refund until then (the store's policies). */
export function BeforeOrder({ action }: { action: React.ReactNode }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, BEFORE);
  return (
    <section className="sl-panel" aria-label={t.title} data-section="trial" data-trial="service">
      <h2 className="sl-h2 pd-h2">{t.title}</h2><p className="sl-h2-line">{t.line}</p>{action ? <div className="sl-ctas">{action}</div> : null}
    </section>
  );
}
