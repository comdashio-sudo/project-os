import { Field, Select, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { SERVICE_GROUPS, STORE_SERVICES, serviceById, serviceHalalas, workingDays } from "@shared/storeServices";
import React, { useState } from "react";
import { useLocation } from "wouter";
import { STORE_CONTACT } from "./contact";
import { storeMoney, withVat } from "./money";
import { useServiceRows } from "./ServicesSection";
import { serviceWords } from "./serviceWords";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the short order for a done-for-you service. It goes where the store's other requests go (storeCommerce.lead: an
// e-mail to the owner at once, server/storeLeads.ts), with the service's code. No file and no payment here: the scope is agreed in writing first, then the
// bank transfer is made on the invoice's details. We answer within one business day, as the store's policies say.
export function ServiceOrderForm({ service, onService }: { service: string | null; onService: (id: string) => void }) {
  const { language } = useLanguage();
  const [location] = useLocation();
  const rows = useServiceRows();
  const words = serviceWords(language);
  const t = pickLanguage(language, {
    ar: { title: "اطلب الخدمة", line: "أربع خانات فقط. لا ترفع ملفاً ولا تدفع شيئاً الآن.", name: "الاسم", phone: "رقم الجوال أو واتساب", phoneHint: "مع رمز الدولة، مثل ⁦+966 5x xxx xxxx⁩", service: "الخدمة", pick: "اختر الخدمة", need: "ماذا تحتاج، في سطر؟", send: "أرسل الطلب", sending: "يُرسل...", privacy: "نستعمل الاسم والرقم للتواصل معك بخصوص هذا الطلب فقط، ولا نشاركهما مع أحد.", errName: "اكتب اسمك (حرفان على الأقل).", errPhone: "اكتب رقم جوال صحيحاً مع رمز الدولة، مثل ⁦+966 5x xxx xxxx⁩.", errService: "اختر الخدمة التي تريدها.", errMany: "أرسلت طلبات كثيرة في وقت قصير. حاول بعد عشر دقائق، أو راسلنا على TikTok.", errSend: "لم يصل طلبك الآن. راسلنا على TikTok ونرد عليك.", done: "وصل طلبك", reply: "نرد عليك خلال يوم عمل واحد، على الرقم الذي كتبته.", next: "ما يحدث بعدها", steps: ["نكتب لك النطاق والسعر والموعد، وتوافق عليها.", "تصلك فاتورة، وتدفع بتحويل بنكي على بياناتها.", "نستلم ملفاتك ونؤكد لك كتابةً أننا بدأنا، ثم تستلم العمل."], nothing: "لم تدفع شيئاً، ولست ملزماً بشيء حتى توافق على النطاق.", or: "أو راسلنا على TikTok", yours: "الخدمة المطلوبة" },
    en: { title: "Order a service", line: "Four fields only. No file to upload and nothing to pay now.", name: "Name", phone: "Mobile or WhatsApp number", phoneHint: "With the country code, for example +966 5x xxx xxxx", service: "Service", pick: "Choose the service", need: "What do you need, in one line?", send: "Send the order", sending: "Sending...", privacy: "We use your name and number only to contact you about this order, and share them with nobody.", errName: "Enter your name (at least two letters).", errPhone: "Enter a valid mobile number with the country code, for example +966 5x xxx xxxx.", errService: "Choose the service you want.", errMany: "You sent many requests in a short time. Try again in ten minutes, or message us on TikTok.", errSend: "Your order did not arrive just now. Message us on TikTok and we will answer.", done: "Your order arrived", reply: "We answer within one business day, on the number you gave.", next: "What happens next", steps: ["We write you the scope, the price and the date, and you agree to them.", "You receive an invoice and pay by bank transfer to its details.", "We receive your files, confirm in writing that we have started, then you receive the work."], nothing: "You have paid nothing, and you are bound to nothing until you agree to the scope.", or: "Or message us on TikTok", yours: "The service you ordered" },
    ur: { title: "سروس منگوائیں", line: "صرف چار خانے۔ ابھی نہ فائل اپ لوڈ کریں نہ کچھ ادا کریں۔", name: "نام", phone: "موبائل یا واٹس ایپ نمبر", phoneHint: "ملک کے کوڈ کے ساتھ، مثلاً ⁦+966 5x xxx xxxx⁩", service: "سروس", pick: "سروس چنیں", need: "ایک سطر میں، آپ کو کیا چاہیے؟", send: "آرڈر بھیجیں", sending: "بھیجا جا رہا ہے...", privacy: "ہم نام اور نمبر صرف اس آرڈر کے بارے میں رابطے کے لیے استعمال کرتے ہیں، اور کسی کو نہیں دیتے۔", errName: "اپنا نام لکھیں (کم از کم دو حروف)۔", errPhone: "ملک کے کوڈ کے ساتھ درست موبائل نمبر لکھیں، مثلاً ⁦+966 5x xxx xxxx⁩۔", errService: "مطلوبہ سروس چنیں۔", errMany: "آپ نے کم وقت میں بہت سی درخواستیں بھیجیں۔ دس منٹ بعد کوشش کریں، یا TikTok پر پیغام بھیجیں۔", errSend: "آپ کا آرڈر ابھی نہیں پہنچا۔ TikTok پر پیغام بھیجیں، ہم جواب دیں گے۔", done: "آپ کا آرڈر پہنچ گیا", reply: "ہم ایک کاروباری دن میں آپ کے دیے ہوئے نمبر پر جواب دیتے ہیں۔", next: "اس کے بعد کیا ہوگا", steps: ["ہم آپ کو کام کا دائرہ، قیمت اور تاریخ لکھ کر دیتے ہیں، اور آپ منظور کرتے ہیں۔", "آپ کو انوائس ملتی ہے، اور آپ اس کی تفصیل پر بینک ٹرانسفر سے ادائیگی کرتے ہیں۔", "ہمیں آپ کی فائلیں ملتی ہیں، ہم تحریری تصدیق کرتے ہیں کہ کام شروع ہو گیا، پھر آپ کو کام ملتا ہے۔"], nothing: "آپ نے کچھ ادا نہیں کیا، اور دائرہ منظور کرنے تک آپ کسی چیز کے پابند نہیں۔", or: "یا TikTok پر پیغام بھیجیں", yours: "منگوائی گئی سروس" },
  });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [need, setNeed] = useState("");
  const [website, setWebsite] = useState("");
  // the keys of the errors, not their words, so an error follows a language switch
  const [errors, setErrors] = useState<{ name?: "errName"; phone?: "errPhone"; service?: "errService" }>({});
  const lead = trpc.storeCommerce.lead.useMutation();
  const chosen = serviceById(service);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = { name: name.trim().length < 2 ? ("errName" as const) : undefined, phone: /^\d{8,15}$/.test(phone.replace(/[\s()+-]/g, "")) ? undefined : ("errPhone" as const), service: chosen ? undefined : ("errService" as const) };
    setErrors(next);
    if (next.name || next.phone || !chosen) return;
    lead.mutate({ name: name.trim(), phone: phone.trim(), product: chosen.id, message: need.trim(), language, page: /^\/[A-Za-z0-9/_-]*$/.test(location) ? location.slice(0, 200) : undefined, website });
  };
  const failure = lead.error ? (lead.error.message.includes("TOO_MANY") ? t.errMany : lead.error.message.includes("BAD_PHONE") ? t.errPhone : t.errSend) : null;
  const tiktok = <a className="sl-btn sl-btn-ghost" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.or} {STORE_CONTACT.inText}</bdi></a>;
  const summary = chosen ? <><b>{chosen.name[language]}</b><span>{storeMoney(serviceHalalas(chosen, rows), language)} {words.beforeVat}{language === "en" ? "," : "،"} {withVat(serviceHalalas(chosen, rows), language)}</span><span>{workingDays(chosen.days, language)}</span></> : null;
  if (lead.isSuccess) return (
    <div className="sl-lead-form sv-done" data-order="sent">
      <h2 className="sl-lead-title" role="status">{t.done}</h2>
      <p className="sv-done-reply">{t.reply}</p>
      {summary ? <p className="sv-chosen"><small>{t.yours}</small>{summary}</p> : null}
      <h3>{t.next}</h3>
      <ol className="sv-next">{t.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p className="sl-fine">{t.nothing}</p>
      <div className="sl-ctas">{tiktok}</div>
    </div>
  );
  return (
    <div className="sl-lead-form" data-order="form">
      <h2 className="sl-lead-title">{t.title}</h2>
      <p className="sl-lead-line">{t.line}</p>
      <form noValidate onSubmit={submit} className="sl-lead-fields">
        <Field label={t.name} required error={errors.name ? t[errors.name] : undefined}>{props => <TextInput {...props} autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} />}</Field>
        <Field label={t.phone} hint={t.phoneHint} required error={errors.phone ? t[errors.phone] : undefined}>{props => <TextInput {...props} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" maxLength={24} value={phone} onChange={event => setPhone(event.target.value)} />}</Field>
        <Field label={t.service} required error={errors.service ? t[errors.service] : undefined}>{props => <Select id={props.id} aria-describedby={props["aria-describedby"]} invalid={props["aria-invalid"]} aria-required placeholder={t.pick} value={service ?? undefined} onValueChange={onService}
          options={SERVICE_GROUPS.flatMap(group => STORE_SERVICES.filter(item => item.group === group.id).map(item => ({ value: item.id, label: item.name[language], description: `${storeMoney(serviceHalalas(item, rows), language)} ${words.beforeVat}`, group: group.title[language] })))} />}</Field>
        {summary ? <p className="sv-chosen" aria-live="polite">{summary}</p> : null}
        <Field label={t.need} optional>{props => <TextArea {...props} maxLength={500} rows={2} value={need} onChange={event => setNeed(event.target.value)} />}</Field>
        {/* for bots only: hidden from people and from screen readers, never focused */}
        <div aria-hidden="true" className="sl-lead-trap"><input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={event => setWebsite(event.target.value)} /></div>
        {failure ? <p role="alert" className="sl-lead-error" data-order="failed">{failure}</p> : null}
        <div className="sl-ctas"><button type="submit" className="sl-btn sl-btn-main" data-cta="order-submit" disabled={lead.isPending}>{lead.isPending ? t.sending : t.send}</button>{failure ? tiktok : null}</div>
        <p className="sl-fine">{t.privacy}</p>
      </form>
    </div>
  );
}
