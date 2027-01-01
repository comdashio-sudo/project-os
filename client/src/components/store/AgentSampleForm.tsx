import { Field, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { AGENT_SAMPLE_FIRST, agentSampleOf } from "@shared/agentSample";
import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { LeadNumber } from "./LeadEmail";
import { FormPrivacyNote } from "./PoliciesLink";
import { useFirstMissing } from "./useFirstMissing";

const WORDS = {
  ar: { ask: "اطلب عينتك", title: "عينتك قبل أن تدفع", once: `عينة واحدة لكل شخص، لأول ${AGENT_SAMPLE_FIRST}. تصلك على بريدك.`, none: "بلا بطاقة ولا اشتراك. وبريدك لهذا الطلب فقط.", name: "اسمك", email: "بريدك", shop: "نوع محلك", shopHint: "مثال: محل عبايات في جدة.", product: "المنتج الذي في الصورة وسعره", productHint: "مثال: عباية سوداء مطرزة، 180 ريالاً.", work: "تخصصك ومهاراتك بكلماتك", workHint: "مثال: معلق صوتي، لهجة خليجية، مونتاج صوت.", missing: "اكتب هذه الخانة.", mail: "اكتب بريداً صحيحاً، مثل name@example.com", sending: "نرسل…", done: "وصل طلب عينتك", look: "إن لم تجد رسالتنا فابحث في مجلد الرسائل غير المرغوبة.", later: "نكتب لك على بريدك خلال يوم عمل واحد (الأحد إلى الخميس).", many: "وصلتنا طلبات كثيرة من جهازك. جرّب بعد قليل.", ended: "انتهت العينات. تستطيع طلب الخدمة من هذه الصفحة.", failed: "لم يصل الطلب. جرّب مرة أخرى." },
  en: { ask: "Ask for your sample", title: "Your sample, before you pay", once: `One sample for each person, for the first ${AGENT_SAMPLE_FIRST}. It comes to your e-mail.`, none: "No card and no subscription. Your e-mail is for this request only.", name: "Your name", email: "Your e-mail", shop: "Your kind of shop", shopHint: "For example: an abaya shop in Jeddah.", product: "The product in the photo, and its price", productHint: "For example: a black embroidered abaya, 180 SAR.", work: "Your speciality and skills, in your own words", workHint: "For example: voice-over, Gulf accent, sound editing.", missing: "Please fill this in.", mail: "Write a correct e-mail, such as name@example.com", sending: "Sending…", done: "Your sample request arrived", look: "If you do not see our message, look in your spam folder.", later: "We write to your e-mail within one business day (Sunday to Thursday).", many: "Many requests came from your device. Please try again in a while.", ended: "The samples are finished. You can order the service on this page.", failed: "The request did not arrive. Please try again." },
  ur: { ask: "اپنا نمونہ منگوائیں", title: "ادائیگی سے پہلے آپ کا نمونہ", once: `ہر شخص کے لیے ایک نمونہ، پہلے ${AGENT_SAMPLE_FIRST} کے لیے۔ آپ کی ای میل پر آتا ہے۔`, none: "نہ کارڈ نہ سبسکرپشن۔ آپ کی ای میل صرف اس درخواست کے لیے ہے۔", name: "آپ کا نام", email: "آپ کی ای میل", shop: "آپ کی دکان کی قسم", shopHint: "مثال: جدہ میں عبایا کی دکان۔", product: "تصویر والی پروڈکٹ اور اس کی قیمت", productHint: "مثال: کڑھائی والی کالی عبایا، 180 ریال۔", work: "آپ کا شعبہ اور مہارتیں، اپنے الفاظ میں", workHint: "مثال: وائس اوور، خلیجی لہجہ، آڈیو ایڈیٹنگ۔", missing: "یہ خانہ لکھیں۔", mail: "درست ای میل لکھیں، جیسے name@example.com", sending: "بھیج رہے ہیں…", done: "آپ کی نمونے کی درخواست پہنچ گئی", look: "ہمارا پیغام نظر نہ آئے تو اسپام فولڈر دیکھیں۔", later: "ہم ایک کاروباری دن (اتوار تا جمعرات) میں آپ کی ای میل پر لکھتے ہیں۔", many: "آپ کے آلے سے بہت سی درخواستیں آئیں۔ کچھ دیر بعد کوشش کریں۔", ended: "نمونے ختم ہو گئے۔ آپ اسی صفحے سے سروس منگوا سکتے ہیں۔", failed: "درخواست نہیں پہنچی۔ دوبارہ کوشش کریں۔" },
};
export const SAMPLE_AT = "try-sample";

/** The way to the sample, beside the order button; nothing once the samples are taken. */
export function AgentSampleButton({ of }: { of: string }) {
  const { language } = useLanguage();
  return agentSampleOf(of) ? <a href={`#${SAMPLE_AT}`} className="sl-btn sl-btn-ghost" data-cta="ask-sample">{pickLanguage(language, WORDS).ask}</a> : null;
}

/** One sample of an agent's work before the payment (shared/agentSample.ts): it goes the way of every request, with no price and no order. The product's photo comes as a reply to our mail. */
export function AgentSampleForm({ of }: { of: string }) {
  const { language } = useLanguage();
  const [location] = useLocation();
  const t = pickLanguage(language, WORDS), sample = agentSampleOf(of), shop = of === "MARKETING_STAFF";
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [about, setAbout] = useState(""), [product, setProduct] = useState(""), [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<{ name?: "missing"; email?: "mail"; about?: "missing"; product?: "missing" }>({});
  const lead = trpc.storeCommerce.lead.useMutation(), fields = useFirstMissing(errors), answer = useRef<HTMLDivElement>(null);
  useEffect(() => { if (lead.isSuccess) answer.current?.scrollIntoView?.({ block: "start" }); }, [lead.isSuccess]);
  if (!sample) return null;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = { name: name.trim().length < 2 ? ("missing" as const) : undefined, email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? undefined : ("mail" as const), about: about.trim().length < 2 ? ("missing" as const) : undefined, product: shop && product.trim().length < 2 ? ("missing" as const) : undefined };
    setErrors(next);
    if (next.name || next.email || next.about || next.product) return;
    lead.mutate({ name: name.trim(), email: email.trim(), product: sample.id, message: shop ? `نوع المحل: ${about.trim()}\nالمنتج وسعره: ${product.trim()}` : about.trim(), language, page: /^\/[A-Za-z0-9/_-]*$/.test(location) ? location.slice(0, 200) : undefined, website });
  };
  const failure = lead.error ? (lead.error.message.includes("TOO_MANY") ? t.many : lead.error.message.includes("SAMPLE_CLOSED") ? t.ended : t.failed) : null;
  return (
    <section id={SAMPLE_AT} className="sv-order" data-section="ask-sample">
      {lead.isSuccess ? <div ref={answer} className="sl-lead-form sv-done" data-sample-ask="sent">
        <h2 className="sl-lead-title" role="status">{t.done}</h2>
        <LeadNumber answer={lead.data} />
        <ol className="sv-next">{[...(lead.data?.mailed ? [] : [t.later]), ...sample.steps[language]].map(step => <li key={step}>{step}</li>)}</ol>
        <p className="sl-fine">{t.look}</p>
      </div> : <div className="sl-lead-form" data-sample-ask="form">
        <h2 className="sl-lead-title">{t.title}</h2>
        <p className="sl-lead-line"><b>{sample.what[language]}</b><br />{t.once}</p>
        <form ref={fields} noValidate onSubmit={submit} className="sl-lead-fields">
          <Field label={t.name} required error={errors.name ? t[errors.name] : undefined}>{props => <TextInput {...props} autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} />}</Field>
          <Field label={t.email} required error={errors.email ? t[errors.email] : undefined}>{props => <TextInput {...props} type="email" inputMode="email" autoComplete="email" dir="ltr" maxLength={200} value={email} onChange={event => setEmail(event.target.value)} />}</Field>
          {shop ? <>
            <Field label={t.shop} hint={t.shopHint} required error={errors.about ? t[errors.about] : undefined}>{props => <TextInput {...props} maxLength={160} value={about} onChange={event => setAbout(event.target.value)} />}</Field>
            <Field label={t.product} hint={t.productHint} required error={errors.product ? t[errors.product] : undefined}>{props => <TextInput {...props} maxLength={160} value={product} onChange={event => setProduct(event.target.value)} />}</Field>
          </> : <Field label={t.work} hint={t.workHint} required error={errors.about ? t[errors.about] : undefined}>{props => <TextArea {...props} maxLength={500} rows={2} value={about} onChange={event => setAbout(event.target.value)} />}</Field>}
          <div aria-hidden="true" className="sl-lead-trap"><input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={event => setWebsite(event.target.value)} /></div>
          {failure ? <p role="alert" className="sl-lead-error">{failure}</p> : null}
          <p className="sl-fine">{t.none}</p>
          <div className="sl-ctas"><button type="submit" className="sl-btn sl-btn-main" data-cta="sample-submit" disabled={lead.isPending}>{lead.isPending ? t.sending : t.ask}</button></div>
          <FormPrivacyNote />
        </form>
      </div>}
    </section>
  );
}
