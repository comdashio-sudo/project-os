import { Field, Select, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { latinDigits } from "@shared/latinDigits";
import { FREE_SAMPLE, FREE_SAMPLE_TERMS, isFreeSample } from "@shared/freeSample";
import { AI_SERVICES, aiServiceById, FLAT_SERVICES, flatById, flatsOf, SERVICE_GROUPS, serviceById, serviceHalalas, speedDays, speedHalalas, STORE_SERVICES, underCheck, workingDays, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { STORE_CONTACT } from "./contact";
import { flatWords } from "./flatWords";
import { storeMoney, withVat } from "./money";
import { LeadNumber } from "./LeadEmail";
import { FormPrivacyNote } from "./PoliciesLink";
import { useServiceRows } from "./ServicesSection";
import { serviceWords } from "./serviceWords";
import { SpeedChoice } from "./SpeedChoice";
import { useFirstMissing } from "./useFirstMissing";

// Owner, 2026-12-24 («جهّز قسم الخدمات»): the short order for a done-for-you service. It goes where the store's other requests go (storeCommerce.lead: an
// e-mail to the owner at once, server/storeLeads.ts), with the service's code. No file and no payment here: the scope is agreed in writing first, then the
// payment is by bank transfer, for the services only and until Moyasar works (owner, 2026-12-25 «نعم، للخدمات فقط»); no account number is shown. We answer within one business day, as the store's policies say, by e-mail: nobody follows the store's number, so no page or form promises WhatsApp or a call (owner, 2026-12-26: «عدم الإعلان عن قناة تواصل لا يتابعها أحد»). The number is optional. The buyer picks the speed here too. An AI
// service on quote is asked for in the same form without a price, and one in development leaves a number to be told when it opens, nothing more.
// `initialNeed`: what the visitor already told the store's assistant (pages/StoreAssistant.tsx), so the form opens with it written and they add nothing twice.
// `sample`: the free sample (shared/freeSample.ts) is on, so the list opens with it; chosen, it has no price and no speed, only its conditions.
// A service with a price of its own (FLAT_SERVICES) has one speed, so the form shows its total and asks in its own words (flatWords.ts). `only`: on a page that
// sells one such service, the list holds its choices and nothing else.
export function ServiceOrderForm({ sample = false, service, onService, speed, onSpeed, only, initialNeed = "" }: { sample?: boolean; only?: string; service: string | null; onService: (id: string) => void; speed: ServiceSpeed; onSpeed: (speed: ServiceSpeed) => void; initialNeed?: string }) {
  const { language } = useLanguage();
  const [location] = useLocation();
  // the assistant sends the buyer of a service with its own page to that page: its order says so, and is counted as the assistant's
  const from = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("from") === "assistant" && location !== "/assistant" ? `/assistant${location}` : location;
  const rows = useServiceRows();
  const words = serviceWords(language);
  const t = pickLanguage(language, {
    ar: { sampleTitle: "اطلب العينة المجانية", sampleLine: "اسمك وبريدك فقط. لا تدفع شيئاً ولا ترفع ملفاً هنا: ترسل فواتيرك الخمس رداً على رسالتنا.", sampleSend: "أرسل طلب العينة", sampleFree: "مجاناً", sampleDone: "وصل طلب العينة", sampleNow: "أرسل فواتيرك الآن: رد على الرسالة التي وصلت بريدك وأرفقها، صوراً أو PDF، حتى 15 ميجابايت في كل رسالة. إن لم تجدها فابحث في مجلد الرسائل غير المرغوبة.", sampleReply: "نرد عليك خلال يوم عمل واحد على البريد الذي كتبته، وترسل فواتيرك الخمس رداً على رسالتنا، صوراً أو PDF. إن لم تجد ردنا فابحث في مجلد الرسائل غير المرغوبة.", sampleSteps: ["نتأكد أن الفواتير بشكل واحد ونصها مطبوع، ونخبرك إن كان فيها ما لا يناسب العينة.", "تستلم ملف Excel خلال يومي عمل من وصولها.", "تقرر بعدها: إن أردت باقي الشهر نكتب لك النطاق والسعر، وإن لم ترد فلا شيء عليك."], sampleNote: "العينة مجانية. لم تدفع شيئاً، ولست ملزماً بشيء.", sampleNeed: "ما نشاطك، وكم فاتورة عندك في الشهر؟", errSample: "انتهى عرض العينة المجانية. يمكنك طلب الخدمة بسعرها من القائمة.", title: "اطلب الخدمة", line: "اسمك وبريدك والخدمة، وتختار السرعة. لا ترفع ملفاً ولا تدفع شيئاً الآن: ترسل ملفاتك رداً على رسالتنا بعد أن نتفق.", quoteLine: "السعر يُكتب لك بعد أن نفهم عملك", soonTitle: "أخبرني حين تُفتح", soonLine: "هذه الخدمة قيد التطوير. اترك بريدك ونخبرك حين تُفتح، ولا شيء غير ذلك.", soonSend: "أخبرني", soonDone: "سجّلنا طلبك", soonReply: "نراسلك على بريدك حين تُفتح هذه الخدمة.", soonNote: "لم تدفع شيئاً ولم تطلب عملاً. هذا تنبيه فقط.", name: "الاسم", email: "البريد الإلكتروني", emailHint: "نرد عليك فيه، وترسل ملفاتك رداً على رسالتنا.", phone: "رقم الجوال", phoneHint: "مع رمز الدولة، مثل ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩", service: "الخدمة", pick: "اختر الخدمة", need: "ماذا تحتاج، في سطر؟", send: "أرسل الطلب", sending: "يُرسل...", errName: "اكتب اسمك (حرفان على الأقل).", errEmail: "اكتب بريداً إلكترونياً صحيحاً، مثل name@example.com.", errPhone: "اكتب رقم جوال صحيحاً مع رمز الدولة، مثل ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩.", errService: "اختر الخدمة التي تريدها.", errMany: "أرسلت طلبات كثيرة في وقت قصير. حاول بعد عشر دقائق، أو راسلنا على TikTok.", errSend: "لم يصل طلبك الآن. راسلنا على TikTok ونرد عليك.", done: "وصل طلبك", reply: "نرد عليك خلال يوم عمل واحد على البريد الذي كتبته. إن لم تجد ردنا فابحث في مجلد الرسائل غير المرغوبة.", next: "ما يحدث بعدها", steps: ["نكتب لك النطاق والسعر والموعد، وتوافق عليها.", "بعد الاتفاق المكتوب تدفع بتحويل بنكي. لا تحوّل شيئاً قبله.", "ترسل ملفاتك رداً على رسالتنا (حتى 15 ميجابايت في كل رسالة)، ونؤكد لك كتابةً أننا بدأنا، ثم تستلم العمل."], nothing: "لم تدفع شيئاً، ولست ملزماً بشيء حتى توافق على النطاق.", or: "أو راسلنا على TikTok", yours: "الخدمة المطلوبة", docs: "أوراقك بخط اليد، أو أكبر من هذا الحد، أو فيها أكثر من شكل للجدول؟ اكتب ذلك في السطر الأخير، ونرد عليك بسعر لها." },
    en: { sampleTitle: "Ask for the free sample", sampleLine: "Only your name and e-mail. Nothing to pay and no file to upload here: you send your five invoices as a reply to our e-mail.", sampleSend: "Send the sample request", sampleFree: "Free", sampleDone: "Your sample request arrived", sampleNow: "You can send your invoices now: reply to the message in your inbox and attach them, as pictures or PDF, up to 15 MB in each message. If you do not see it, look in your spam folder.", sampleReply: "We answer within one business day, to the e-mail address you gave, and you send your five invoices as a reply, as pictures or PDF. If you do not see our answer, look in your spam folder.", sampleSteps: ["We check that the invoices share one layout and are printed, and tell you if something in them does not fit the sample.", "You receive the Excel file within two business days of their arrival.", "Then you decide: for the rest of the month we write you the scope and the price, and if you do not want it you owe nothing."], sampleNote: "The sample is free. You have paid nothing, and you are bound to nothing.", sampleNeed: "What is your business, and how many invoices do you have a month?", errSample: "The free sample offer has ended. You can order the service at its price from the list.", title: "Order a service", line: "Your name, your e-mail and the service, and a choice of speed. No file to upload and nothing to pay now: you send your files as a reply to our e-mail once we agree.", quoteLine: "We write you the price once we understand your work", soonTitle: "Tell me when it opens", soonLine: "This service is in development. Leave your e-mail and we tell you when it opens, and nothing else.", soonSend: "Tell me", soonDone: "We noted your request", soonReply: "We write to your e-mail when this service opens.", soonNote: "You have paid nothing and ordered no work. This is a notice only.", name: "Name", email: "E-mail address", emailHint: "We answer you there, and you send your files as a reply.", phone: "Mobile number", phoneHint: "With the country code, for example +966\u00A05x\u00A0xxx\u00A0xxxx", service: "Service", pick: "Choose the service", need: "What do you need, in one line?", send: "Send the order", sending: "Sending...", errName: "Enter your name (at least two letters).", errEmail: "Enter a valid e-mail address, for example name@example.com.", errPhone: "Enter a valid mobile number with the country code, for example +966\u00A05x\u00A0xxx\u00A0xxxx.", errService: "Choose the service you want.", errMany: "You sent many requests in a short time. Try again in ten minutes, or message us on TikTok.", errSend: "Your order did not arrive just now. Message us on TikTok and we will answer.", done: "Your order arrived", reply: "We answer within one business day, to the e-mail address you gave. If you do not see our answer, look in your spam folder.", next: "What happens next", steps: ["We write you the scope, the price and the date, and you agree to them.", "After the written agreement you pay by bank transfer. Transfer nothing before it.", "You send your files as a reply to our e-mail (up to 15 MB in each message), we confirm in writing that we have started, then you receive the work."], nothing: "You have paid nothing, and you are bound to nothing until you agree to the scope.", or: "Or message us on TikTok", yours: "The service you ordered", docs: "Handwritten papers, more than this limit, or more than one table layout? Say so in the last line, and we answer with a price for them." },
    ur: { sampleTitle: "مفت نمونہ منگوائیں", sampleLine: "صرف آپ کا نام اور ای میل۔ نہ کچھ ادا کریں نہ یہاں فائل اپ لوڈ کریں: ہماری ای میل کے جواب میں پانچ انوائسز بھیجیں۔", sampleSend: "نمونے کی درخواست بھیجیں", sampleFree: "مفت", sampleDone: "آپ کی نمونے کی درخواست پہنچ گئی", sampleNow: "آپ ابھی انوائسز بھیج سکتے ہیں: اپنے ان باکس میں آئے پیغام کا جواب دیں اور تصاویر یا PDF منسلک کریں، ہر پیغام میں 15 MB تک۔ نظر نہ آئے تو اسپام فولڈر دیکھیں۔", sampleReply: "ہم ایک کاروباری دن میں آپ کی دی ہوئی ای میل پر جواب دیتے ہیں، اور آپ جواب میں پانچ انوائسز بھیجتے ہیں، تصاویر یا PDF۔ جواب نظر نہ آئے تو اسپام فولڈر دیکھیں۔", sampleSteps: ["ہم دیکھتے ہیں کہ انوائسز ایک ہی شکل کی اور چھپی ہوئی ہیں، اور کچھ نمونے کے لیے مناسب نہ ہو تو بتاتے ہیں۔", "ان کے پہنچنے کے بعد دو کاروباری دنوں میں Excel فائل ملتی ہے۔", "پھر آپ فیصلہ کرتے ہیں: باقی مہینے کے لیے ہم دائرہ اور قیمت لکھ کر دیتے ہیں، اور نہ چاہیں تو آپ پر کچھ واجب نہیں۔"], sampleNote: "نمونہ مفت ہے۔ آپ نے کچھ ادا نہیں کیا، اور آپ کسی چیز کے پابند نہیں۔", sampleNeed: "آپ کا کاروبار کیا ہے، اور مہینے میں کتنی انوائسز ہوتی ہیں؟", errSample: "مفت نمونے کی پیشکش ختم ہو گئی۔ آپ فہرست سے سروس اس کی قیمت پر منگوا سکتے ہیں۔", title: "سروس منگوائیں", line: "آپ کا نام، ای میل اور سروس، اور رفتار کا انتخاب۔ ابھی نہ فائل اپ لوڈ کریں نہ کچھ ادا کریں: اتفاق کے بعد ہماری ای میل کے جواب میں فائلیں بھیجیں۔", quoteLine: "آپ کا کام سمجھنے کے بعد قیمت لکھ کر دیتے ہیں", soonTitle: "کھلنے پر مجھے بتائیں", soonLine: "یہ سروس زیر تیاری ہے۔ ای میل چھوڑیں، کھلنے پر ہم بتائیں گے، اور کچھ نہیں۔", soonSend: "مجھے بتائیں", soonDone: "آپ کی درخواست درج ہو گئی", soonReply: "یہ سروس کھلنے پر ہم آپ کو ای میل کریں گے۔", soonNote: "آپ نے کچھ ادا نہیں کیا اور کوئی کام نہیں منگوایا۔ یہ صرف اطلاع ہے۔", name: "نام", email: "ای میل", emailHint: "ہم یہیں جواب دیتے ہیں، اور آپ جواب میں فائلیں بھیجتے ہیں۔", phone: "موبائل نمبر", phoneHint: "ملک کے کوڈ کے ساتھ، مثلاً ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩", service: "سروس", pick: "سروس چنیں", need: "ایک سطر میں، آپ کو کیا چاہیے؟", send: "آرڈر بھیجیں", sending: "بھیجا جا رہا ہے...", errName: "اپنا نام لکھیں (کم از کم دو حروف)۔", errEmail: "درست ای میل لکھیں، مثلاً name@example.com۔", errPhone: "ملک کے کوڈ کے ساتھ درست موبائل نمبر لکھیں، مثلاً ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩۔", errService: "مطلوبہ سروس چنیں۔", errMany: "آپ نے کم وقت میں بہت سی درخواستیں بھیجیں۔ دس منٹ بعد کوشش کریں، یا TikTok پر پیغام بھیجیں۔", errSend: "آپ کا آرڈر ابھی نہیں پہنچا۔ TikTok پر پیغام بھیجیں، ہم جواب دیں گے۔", done: "آپ کا آرڈر پہنچ گیا", reply: "ہم ایک کاروباری دن میں آپ کی دی ہوئی ای میل پر جواب دیتے ہیں۔ جواب نظر نہ آئے تو اسپام فولڈر دیکھیں۔", next: "اس کے بعد کیا ہوگا", steps: ["ہم آپ کو کام کا دائرہ، قیمت اور تاریخ لکھ کر دیتے ہیں، اور آپ منظور کرتے ہیں۔", "تحریری اتفاق کے بعد آپ بینک ٹرانسفر سے ادائیگی کرتے ہیں۔ اس سے پہلے کچھ منتقل نہ کریں۔", "آپ ہماری ای میل کے جواب میں فائلیں بھیجتے ہیں (ہر پیغام میں 15 MB تک)، ہم تحریری تصدیق کرتے ہیں کہ کام شروع ہو گیا، پھر آپ کو کام ملتا ہے۔"], nothing: "آپ نے کچھ ادا نہیں کیا، اور دائرہ منظور کرنے تک آپ کسی چیز کے پابند نہیں۔", or: "یا TikTok پر پیغام بھیجیں", yours: "منگوائی گئی سروس", docs: "ہاتھ سے لکھے کاغذ، اس حد سے زیادہ، یا جدول کی ایک سے زیادہ شکلیں؟ آخری سطر میں لکھیں، ہم ان کی قیمت بتائیں گے۔" },
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [need, setNeed] = useState(initialNeed);
  const [website, setWebsite] = useState("");
  // the keys of the errors, not their words, so an error follows a language switch
  const [errors, setErrors] = useState<{ name?: "errName"; email?: "errEmail"; phone?: "errPhone"; service?: "errService" }>({});
  const lead = trpc.storeCommerce.lead.useMutation();
  // the answer is shorter than the form, so on a phone the page would stay below it and the buyer would not see that the request arrived (seen live 2026-12-25)
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => { if (lead.isSuccess) answer.current?.scrollIntoView?.({ block: "start" }); }, [lead.isSuccess]);
  const fields = useFirstMissing(errors);
  const priced = serviceById(service), ai = priced ? null : aiServiceById(service);
  const free = isFreeSample(service);
  const flat = flatById(service), own = !free && (flat || only) ? flatWords(flat?.of ?? only!, language) : null;
  const chosen = free ? FREE_SAMPLE : priced ?? flat ?? ai, soon = ai?.state === "soon";
  const checking = underCheck(priced?.id); // under its final check: nothing after sending speaks of paying or of files
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = { name: name.trim().length < 2 ? ("errName" as const) : undefined, email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? undefined : ("errEmail" as const), phone: !phone.trim() || /^\d{8,15}$/.test(latinDigits(phone).replace(/[\s()+-]/g, "")) ? undefined : ("errPhone" as const), service: chosen ? undefined : ("errService" as const) };
    setErrors(next);
    if (next.name || next.email || next.phone || !chosen) return;
    lead.mutate({ name: name.trim(), email: email.trim(), ...(phone.trim() ? { phone: latinDigits(phone).trim() } : {}), product: chosen.id, message: need.trim(), ...(soon || free || flat ? {} : { speed }), language, page: /^\/[A-Za-z0-9/_-]*$/.test(from) ? from.slice(0, 200) : undefined, website });
  };
  const failure = lead.error ? (lead.error.message.includes("TOO_MANY") ? t.errMany : lead.error.message.includes("SAMPLE_CLOSED") ? t.errSample : lead.error.message.includes("BAD_PHONE") ? t.errPhone : /email/i.test(lead.error.message) ? t.errEmail : t.errSend) : null;
  const tiktok = <a className="sl-btn sl-btn-ghost" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.or} {STORE_CONTACT.inText}</bdi></a>;
  const state = ai ? words.states[ai.state] : null, comma = language === "en" ? ", " : "، ";
  const cost = priced ? speedHalalas(priced, speed, rows) : 0;
  // a service under its final check: no price and no days before or after sending, since we have yet to write them, as in its mail
  const summary = checking && chosen ? <><b>{chosen.name[language]}</b><span data-under-check="">{words.check}</span></> : chosen ? <><b>{chosen.name[language]}</b>{free ? <><span>{t.sampleFree}</span><span>{workingDays(FREE_SAMPLE.days, language)}</span></> : priced ? <><span>{words.speeds[speed]}{comma}{storeMoney(cost, language)} {words.beforeVat}{comma}{withVat(cost, language)}</span><span>{workingDays(speedDays(priced, speed), language)}</span></> : flat ? <><span>{storeMoney(flat.totalHalalas, language)} {words.withVat}</span><span>{workingDays(flat.days, language)}</span><span>{own!.clock}</span></> : <span>{state}{soon ? null : <>{comma}{words.speeds[speed]}{comma}{t.quoteLine}</>}</span>}</> : null;
  if (lead.isSuccess) return (
    <div ref={answer} className="sl-lead-form sv-done" data-order="sent">
      <h2 className="sl-lead-title" role="status">{free ? t.sampleDone : soon ? t.soonDone : t.done}</h2>
      <LeadNumber answer={lead.data} />
      <p className="sv-done-reply">{free ? (lead.data?.mailed ? t.sampleNow : t.sampleReply) : soon ? t.soonReply : t.reply}</p>
      {summary ? <p className="sv-chosen"><small>{t.yours}</small>{summary}</p> : null}
      {soon ? null : <><h3>{t.next}</h3><ol className="sv-next">{(free ? t.sampleSteps : checking ? [words.checkLine] : own?.steps ?? t.steps).map(step => <li key={step}>{step}</li>)}</ol></>}
      <p className="sl-fine">{free ? t.sampleNote : soon ? t.soonNote : checking ? null : t.nothing}</p>
      <div className="sl-ctas">{tiktok}</div>
    </div>
  );
  return (
    <div className="sl-lead-form" data-order="form">
      <h2 className="sl-lead-title">{free ? t.sampleTitle : soon ? t.soonTitle : t.title}</h2>
      <p className="sl-lead-line">{free ? t.sampleLine : soon ? t.soonLine : own?.formLine ?? t.line}</p>
      <form ref={fields} noValidate onSubmit={submit} className="sl-lead-fields">
        <Field label={t.name} required error={errors.name ? t[errors.name] : undefined}>{props => <TextInput {...props} autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} />}</Field>
        <Field label={t.email} hint={t.emailHint} required error={errors.email ? t[errors.email] : undefined}>{props => <TextInput {...props} type="email" inputMode="email" autoComplete="email" dir="ltr" maxLength={200} value={email} onChange={event => setEmail(event.target.value)} />}</Field>
        <Field label={t.phone} hint={t.phoneHint} optional error={errors.phone ? t[errors.phone] : undefined}>{props => <TextInput {...props} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" maxLength={24} value={phone} onChange={event => setPhone(event.target.value)} />}</Field>
        <Field label={t.service} required error={errors.service ? t[errors.service] : undefined}>{props => <Select id={props.id} aria-describedby={props["aria-describedby"]} invalid={props["aria-invalid"]} aria-required placeholder={t.pick} value={service ?? undefined} onValueChange={value => { if (value) onService(value); /* the list reports an empty choice while it is still being drawn */ }}
          options={only ? flatsOf(only).map(item => ({ value: item.id, label: item.name[language], description: `${storeMoney(item.totalHalalas, language)} ${words.withVat}` })) : [...(sample || free ? [{ value: FREE_SAMPLE.id as string, label: FREE_SAMPLE.name[language], description: t.sampleFree, group: SERVICE_GROUPS.find(group => group.id === "data")!.title[language] }] : []), ...SERVICE_GROUPS.flatMap(group => group.id === "ai"
            ? [...FLAT_SERVICES.map(item => ({ value: item.id, label: item.name[language], description: `${storeMoney(item.totalHalalas, language)} ${words.withVat}`, group: group.title[language] })), ...AI_SERVICES.filter(item => item.state !== "open").map(item => ({ value: item.id, label: item.name[language], description: words.states[item.state], group: group.title[language] }))]
            : STORE_SERVICES.filter(item => item.group === group.id).map(item => ({ value: item.id, label: item.name[language], description: underCheck(item.id) ? words.check : `${storeMoney(serviceHalalas(item, rows), language)} ${words.beforeVat}`, group: group.title[language] })))]} />}</Field>
        {soon || free || own || checking ? null : <SpeedChoice name="speed-order" service={priced} quote={Boolean(ai)} speed={speed} onSpeed={onSpeed} />}
        {summary ? <p className="sv-chosen" aria-live="polite">{summary}</p> : null}
        {free ? <ul className="sl-fine sv-free-terms" data-sample-terms="">{FREE_SAMPLE_TERMS[language].map(term => <li key={term}>{term}</li>)}</ul> : null}
        {checking ? <p className="sl-fine" data-under-check="">{words.checkLine}</p> : null}
        {priced?.id.startsWith("DOCS_TO_EXCEL") ? <p className="sl-fine" data-quote-instead="">{t.docs}</p> : null}
        {own ? <p className="sl-fine" data-flat-note="">{own.note}</p> : null}
        <Field label={free ? t.sampleNeed : own?.need ?? t.need} hint={own?.needHint} optional>{props => <TextArea {...props} maxLength={500} rows={2} value={need} onChange={event => setNeed(event.target.value)} />}</Field>
        {/* for bots only: hidden from people and from screen readers, never focused */}
        <div aria-hidden="true" className="sl-lead-trap"><input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={event => setWebsite(event.target.value)} /></div>
        {failure ? <p role="alert" className="sl-lead-error" data-order="failed">{failure}</p> : null}
        <div className="sl-ctas"><button type="submit" className="sl-btn sl-btn-main" data-cta="order-submit" disabled={lead.isPending}>{lead.isPending ? t.sending : free ? t.sampleSend : soon ? t.soonSend : t.send}</button>{failure ? tiktok : null}</div>
        <FormPrivacyNote about="order" />
      </form>
    </div>
  );
}
