import { Field, Select, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { latinDigits } from "@shared/latinDigits";
import { AI_SERVICES, FLAT_SERVICES, SERVICE_GROUPS, STORE_SERVICES, aiServiceById, flatById, flatsOf, serviceById, serviceHalalas, speedDays, speedHalalas, workingDays, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { STORE_CONTACT } from "./contact";
import { flatWords } from "./flatWords";
import { storeMoney, withVat } from "./money";
import { FormPrivacyNote } from "./PoliciesLink";
import { useServiceRows } from "./ServicesSection";
import { serviceWords } from "./serviceWords";
import { SpeedChoice } from "./SpeedChoice";
import { useFirstMissing } from "./useFirstMissing";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the short order for a done-for-you service. It goes where the store's other requests go (storeCommerce.lead: an
// e-mail to the owner at once, server/storeLeads.ts), with the service's code. No file and no payment here: the scope is agreed in writing first, then the
// payment is by bank transfer, for the services only and until Moyasar works (owner, 2026-12-25 «نعم، للخدمات فقط»); no account number is shown. We answer within one business day, as the store's policies say. The buyer picks the speed here too. An AI
// service with a price of its own (FLAT_SERVICES) has one speed, so the form shows its total and asks in its own words (flatWords.ts). An AI service on quote is asked for in the same form without a price, and one in development leaves a number to be told when it opens, nothing more.
/** `only`: on a page that sells one such service, the list holds its choices and nothing else. */
export function ServiceOrderForm({ service, onService, speed, onSpeed, only }: { only?: string; service: string | null; onService: (id: string) => void; speed: ServiceSpeed; onSpeed: (speed: ServiceSpeed) => void }) {
  const { language } = useLanguage();
  const [location] = useLocation();
  const rows = useServiceRows();
  const words = serviceWords(language);
  const t = pickLanguage(language, {
    ar: { title: "اطلب الخدمة", line: "أربع خانات واختيار السرعة. لا ترفع ملفاً ولا تدفع شيئاً الآن: ترسل ملفاتك على واتساب بعد أن نتفق.", quoteLine: "السعر يُكتب لك بعد أن نفهم عملك", soonTitle: "أخبرني حين تُفتح", soonLine: "هذه الخدمة قيد التطوير. اترك رقمك ونخبرك حين تُفتح، ولا شيء غير ذلك.", soonSend: "أخبرني", soonDone: "سجّلنا طلبك", soonReply: "نراسلك على رقمك حين تُفتح هذه الخدمة.", soonNote: "لم تدفع شيئاً ولم تطلب عملاً. هذا تنبيه فقط.", name: "الاسم", phone: "رقم الجوال أو واتساب", phoneHint: "مع رمز الدولة، مثل ⁦+966 5x xxx xxxx⁩", service: "الخدمة", pick: "اختر الخدمة", need: "ماذا تحتاج، في سطر؟", send: "أرسل الطلب", sending: "يُرسل...", errName: "اكتب اسمك (حرفان على الأقل).", errPhone: "اكتب رقم جوال صحيحاً مع رمز الدولة، مثل ⁦+966 5x xxx xxxx⁩.", errService: "اختر الخدمة التي تريدها.", errMany: "أرسلت طلبات كثيرة في وقت قصير. حاول بعد عشر دقائق، أو راسلنا على TikTok.", errSend: "لم يصل طلبك الآن. راسلنا على TikTok ونرد عليك.", done: "وصل طلبك", reply: "نرد عليك خلال يوم عمل واحد، على واتساب أو بالاتصال، على الرقم الذي كتبته.", next: "ما يحدث بعدها", steps: ["نكتب لك النطاق والسعر والموعد، وتوافق عليها.", "بعد الاتفاق المكتوب تدفع بتحويل بنكي. لا تحوّل شيئاً قبله.", "ترسل ملفاتك في محادثة واتساب نفسها، ونؤكد لك كتابةً أننا بدأنا، ثم تستلم العمل."], nothing: "لم تدفع شيئاً، ولست ملزماً بشيء حتى توافق على النطاق.", or: "أو راسلنا على TikTok", yours: "الخدمة المطلوبة", docs: "أوراقك بخط اليد، أو أكبر من هذا الحد، أو فيها أكثر من شكل للجدول؟ اكتب ذلك في السطر الأخير، ونرد عليك بسعر لها." },
    en: { title: "Order a service", line: "Four fields and a choice of speed. No file to upload and nothing to pay now: you send your files on WhatsApp once we agree.", quoteLine: "We write you the price once we understand your work", soonTitle: "Tell me when it opens", soonLine: "This service is in development. Leave your number and we tell you when it opens, and nothing else.", soonSend: "Tell me", soonDone: "We noted your request", soonReply: "We message you on your number when this service opens.", soonNote: "You have paid nothing and ordered no work. This is a notice only.", name: "Name", phone: "Mobile or WhatsApp number", phoneHint: "With the country code, for example +966 5x xxx xxxx", service: "Service", pick: "Choose the service", need: "What do you need, in one line?", send: "Send the order", sending: "Sending...", errName: "Enter your name (at least two letters).", errPhone: "Enter a valid mobile number with the country code, for example +966 5x xxx xxxx.", errService: "Choose the service you want.", errMany: "You sent many requests in a short time. Try again in ten minutes, or message us on TikTok.", errSend: "Your order did not arrive just now. Message us on TikTok and we will answer.", done: "Your order arrived", reply: "We answer within one business day, on WhatsApp or by phone, on the number you gave.", next: "What happens next", steps: ["We write you the scope, the price and the date, and you agree to them.", "After the written agreement you pay by bank transfer. Transfer nothing before it.", "You send your files in the same WhatsApp chat, we confirm in writing that we have started, then you receive the work."], nothing: "You have paid nothing, and you are bound to nothing until you agree to the scope.", or: "Or message us on TikTok", yours: "The service you ordered", docs: "Handwritten papers, more than this limit, or more than one table layout? Say so in the last line, and we answer with a price for them." },
    ur: { title: "سروس منگوائیں", line: "چار خانے اور رفتار کا انتخاب۔ ابھی نہ فائل اپ لوڈ کریں نہ کچھ ادا کریں: اتفاق کے بعد فائلیں واٹس ایپ پر بھیجیں۔", quoteLine: "آپ کا کام سمجھنے کے بعد قیمت لکھ کر دیتے ہیں", soonTitle: "کھلنے پر مجھے بتائیں", soonLine: "یہ سروس زیر تیاری ہے۔ نمبر چھوڑیں، کھلنے پر ہم بتائیں گے، اور کچھ نہیں۔", soonSend: "مجھے بتائیں", soonDone: "آپ کی درخواست درج ہو گئی", soonReply: "یہ سروس کھلنے پر ہم آپ کے نمبر پر پیغام بھیجیں گے۔", soonNote: "آپ نے کچھ ادا نہیں کیا اور کوئی کام نہیں منگوایا۔ یہ صرف اطلاع ہے۔", name: "نام", phone: "موبائل یا واٹس ایپ نمبر", phoneHint: "ملک کے کوڈ کے ساتھ، مثلاً ⁦+966 5x xxx xxxx⁩", service: "سروس", pick: "سروس چنیں", need: "ایک سطر میں، آپ کو کیا چاہیے؟", send: "آرڈر بھیجیں", sending: "بھیجا جا رہا ہے...", errName: "اپنا نام لکھیں (کم از کم دو حروف)۔", errPhone: "ملک کے کوڈ کے ساتھ درست موبائل نمبر لکھیں، مثلاً ⁦+966 5x xxx xxxx⁩۔", errService: "مطلوبہ سروس چنیں۔", errMany: "آپ نے کم وقت میں بہت سی درخواستیں بھیجیں۔ دس منٹ بعد کوشش کریں، یا TikTok پر پیغام بھیجیں۔", errSend: "آپ کا آرڈر ابھی نہیں پہنچا۔ TikTok پر پیغام بھیجیں، ہم جواب دیں گے۔", done: "آپ کا آرڈر پہنچ گیا", reply: "ہم ایک کاروباری دن میں آپ کے دیے ہوئے نمبر پر، واٹس ایپ یا فون سے، جواب دیتے ہیں۔", next: "اس کے بعد کیا ہوگا", steps: ["ہم آپ کو کام کا دائرہ، قیمت اور تاریخ لکھ کر دیتے ہیں، اور آپ منظور کرتے ہیں۔", "تحریری اتفاق کے بعد آپ بینک ٹرانسفر سے ادائیگی کرتے ہیں۔ اس سے پہلے کچھ منتقل نہ کریں۔", "آپ اسی واٹس ایپ چیٹ میں فائلیں بھیجتے ہیں، ہم تحریری تصدیق کرتے ہیں کہ کام شروع ہو گیا، پھر آپ کو کام ملتا ہے۔"], nothing: "آپ نے کچھ ادا نہیں کیا، اور دائرہ منظور کرنے تک آپ کسی چیز کے پابند نہیں۔", or: "یا TikTok پر پیغام بھیجیں", yours: "منگوائی گئی سروس", docs: "ہاتھ سے لکھے کاغذ، اس حد سے زیادہ، یا جدول کی ایک سے زیادہ شکلیں؟ آخری سطر میں لکھیں، ہم ان کی قیمت بتائیں گے۔" },
  });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [need, setNeed] = useState("");
  const [website, setWebsite] = useState("");
  // the keys of the errors, not their words, so an error follows a language switch
  const [errors, setErrors] = useState<{ name?: "errName"; phone?: "errPhone"; service?: "errService" }>({});
  const lead = trpc.storeCommerce.lead.useMutation();
  // the answer is shorter than the form, so on a phone the page would stay below it and the buyer would not see that the request arrived (seen live 2026-12-25)
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => { if (lead.isSuccess) answer.current?.scrollIntoView?.({ block: "start" }); }, [lead.isSuccess]);
  const fields = useFirstMissing(errors);
  const priced = serviceById(service), ai = priced ? null : aiServiceById(service);
  const flat = flatById(service), own = flat || only ? flatWords(flat?.of ?? only!, language) : null;
  const chosen = priced ?? flat ?? ai, soon = ai?.state === "soon";
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = { name: name.trim().length < 2 ? ("errName" as const) : undefined, phone: /^\d{8,15}$/.test(latinDigits(phone).replace(/[\s()+-]/g, "")) ? undefined : ("errPhone" as const), service: chosen ? undefined : ("errService" as const) };
    setErrors(next);
    if (next.name || next.phone || !chosen) return;
    lead.mutate({ name: name.trim(), phone: latinDigits(phone).trim(), product: chosen.id, message: need.trim(), ...(soon || flat ? {} : { speed }), language, page: /^\/[A-Za-z0-9/_-]*$/.test(location) ? location.slice(0, 200) : undefined, website });
  };
  const failure = lead.error ? (lead.error.message.includes("TOO_MANY") ? t.errMany : lead.error.message.includes("BAD_PHONE") ? t.errPhone : t.errSend) : null;
  const tiktok = <a className="sl-btn sl-btn-ghost" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.or} {STORE_CONTACT.inText}</bdi></a>;
  const state = ai ? words.states[ai.state] : null, comma = language === "en" ? ", " : "، ";
  const cost = priced ? speedHalalas(priced, speed, rows) : 0;
  const summary = chosen ? <><b>{chosen.name[language]}</b>{priced ? <><span>{words.speeds[speed]}{comma}{storeMoney(cost, language)} {words.beforeVat}{comma}{withVat(cost, language)}</span><span>{workingDays(speedDays(priced, speed), language)}</span></> : flat ? <><span>{storeMoney(flat.totalHalalas, language)} {words.withVat}</span><span>{workingDays(flat.days, language)}</span><span>{own!.clock}</span></> : <span>{state}{soon ? null : <>{comma}{words.speeds[speed]}{comma}{t.quoteLine}</>}</span>}</> : null;
  if (lead.isSuccess) return (
    <div ref={answer} className="sl-lead-form sv-done" data-order="sent">
      <h2 className="sl-lead-title" role="status">{soon ? t.soonDone : t.done}</h2>
      <p className="sv-done-reply">{soon ? t.soonReply : t.reply}</p>
      {summary ? <p className="sv-chosen"><small>{t.yours}</small>{summary}</p> : null}
      {soon ? null : <><h3>{t.next}</h3><ol className="sv-next">{(own?.steps ?? t.steps).map(step => <li key={step}>{step}</li>)}</ol></>}
      <p className="sl-fine">{soon ? t.soonNote : t.nothing}</p>
      <div className="sl-ctas">{tiktok}</div>
    </div>
  );
  return (
    <div className="sl-lead-form" data-order="form">
      <h2 className="sl-lead-title">{soon ? t.soonTitle : t.title}</h2>
      <p className="sl-lead-line">{soon ? t.soonLine : own?.formLine ?? t.line}</p>
      <form ref={fields} noValidate onSubmit={submit} className="sl-lead-fields">
        <Field label={t.name} required error={errors.name ? t[errors.name] : undefined}>{props => <TextInput {...props} autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} />}</Field>
        <Field label={t.phone} hint={t.phoneHint} required error={errors.phone ? t[errors.phone] : undefined}>{props => <TextInput {...props} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" maxLength={24} value={phone} onChange={event => setPhone(event.target.value)} />}</Field>
        <Field label={t.service} required error={errors.service ? t[errors.service] : undefined}>{props => <Select id={props.id} aria-describedby={props["aria-describedby"]} invalid={props["aria-invalid"]} aria-required placeholder={t.pick} value={service ?? undefined} onValueChange={value => { if (value) onService(value); /* the list reports an empty choice while it is still being drawn */ }}
          options={only ? flatsOf(only).map(item => ({ value: item.id, label: item.name[language], description: `${storeMoney(item.totalHalalas, language)} ${words.withVat}` })) : SERVICE_GROUPS.flatMap(group => group.id === "ai"
            ? [...FLAT_SERVICES.map(item => ({ value: item.id, label: item.name[language], description: `${storeMoney(item.totalHalalas, language)} ${words.withVat}`, group: group.title[language] })), ...AI_SERVICES.filter(item => item.state !== "open").map(item => ({ value: item.id, label: item.name[language], description: words.states[item.state], group: group.title[language] }))]
            : STORE_SERVICES.filter(item => item.group === group.id).map(item => ({ value: item.id, label: item.name[language], description: `${storeMoney(serviceHalalas(item, rows), language)} ${words.beforeVat}`, group: group.title[language] })))} />}</Field>
        {soon || own ? null : <SpeedChoice name="speed-order" service={priced} quote={Boolean(ai)} speed={speed} onSpeed={onSpeed} />}
        {summary ? <p className="sv-chosen" aria-live="polite">{summary}</p> : null}
        {priced?.id.startsWith("DOCS_TO_EXCEL") ? <p className="sl-fine" data-quote-instead="">{t.docs}</p> : null}
        {own ? <p className="sl-fine" data-flat-note="">{own.note}</p> : null}
        <Field label={own?.need ?? t.need} hint={own?.needHint} optional>{props => <TextArea {...props} maxLength={500} rows={2} value={need} onChange={event => setNeed(event.target.value)} />}</Field>
        {/* for bots only: hidden from people and from screen readers, never focused */}
        <div aria-hidden="true" className="sl-lead-trap"><input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={event => setWebsite(event.target.value)} /></div>
        {failure ? <p role="alert" className="sl-lead-error" data-order="failed">{failure}</p> : null}
        <div className="sl-ctas"><button type="submit" className="sl-btn sl-btn-main" data-cta="order-submit" disabled={lead.isPending}>{lead.isPending ? t.sending : soon ? t.soonSend : t.send}</button>{failure ? tiktok : null}</div>
        <FormPrivacyNote about="order" />
      </form>
    </div>
  );
}
