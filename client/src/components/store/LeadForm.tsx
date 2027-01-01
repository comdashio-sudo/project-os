import { Field, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { latinDigits } from "@shared/latinDigits";
import React, { useState } from "react";
import { useLocation } from "wouter";
import { STORE_CONTACT, STORE_INSTAGRAM } from "./contact";
import { LeadNumber } from "./LeadEmail";
import { FormPrivacyNote } from "./PoliciesLink";
import { useFirstMissing } from "./useFirstMissing";

// Coordinator's order 2026-12-23 (owner's «ابدأ بما تراه مناسب»): the store's main call to action while online payment is off. A visitor leaves a name and an
// e-mail address, where we answer (a mobile number only if they want to: nobody follows the store's number, 2026-12-26), the server e-mails it to the owner at once (server/storeLeads.ts), and TikTok stays as the second way. The hidden «website»
// field is for bots only: a person never sees it, and the server sends nothing when it is filled.
// `closed`: the tool is closed to buyers' own files (shared/storeCatalog.ts OWN_FILE_CLOSED), so the form promises to tell them when it opens, not to set
// it up; `saleClosed`: the tool is open and only its sale is not (a one-time price or a subscription; shared/storeHeldTrial.ts), so it promises to tell them when that opens; `bare`: the form sits inside a frame of its own (one frame on a phone, coordinator 2026-12-24), so it draws none
// `forTool`: the store's own forms (its «اطلب أداتك» and the one at the bottom of the store) ask about a tool to agree on, not a product to set up, because
// nothing has been bought there (coordinator, 2026-12-24: «nothing is being activated for these people, so the current words are wrong»)
// `says`: the line under the title where the page has its own (the store's assistant, a request outside every written price)
export function LeadForm({ product, compact = false, heading: Heading = "h2", closed = false, saleClosed = false, bare = false, forTool = false, initialMessage, says }: { product: string; compact?: boolean; heading?: "h2" | "h3"; closed?: boolean; saleClosed?: boolean; bare?: boolean; forTool?: boolean; initialMessage?: string; says?: string }) {
  const { language } = useLanguage();
  const [location] = useLocation();
  const t = pickLanguage(language, {
    ar: { lineSale: "اترك اسمك وبريدك، ونخبرك بالبريد حين يُفتح البيع.", lineTool: "اترك اسمك وبريدك، ونكتب لك بالبريد لنتفق على أداتك.", lineClosed: "اترك اسمك وبريدك، ونخبرك بالبريد حين تُفتح الأداة.", title: "اطلب تواصلاً الآن", line: "اترك اسمك وبريدك، ونكتب لك بالبريد لنفعّل لك المنتج.", name: "الاسم", email: "البريد الإلكتروني", emailHint: "نرد عليك فيه.", phone: "رقم الجوال", phoneHint: "مع رمز الدولة، مثل ⁦+966 5x xxx xxxx⁩", message: "ماذا تريد أن تنجز؟", send: "أرسل طلب التواصل", sending: "يُرسل...", done: "وصل طلبك. نرد عليك خلال يوم عمل واحد على البريد الذي كتبته. إن لم تجد ردنا فابحث في مجلد الرسائل غير المرغوبة.", doneLater: "وصل طلبك. نكتب لك على بريدك حين تُفتح.", or: "أو راسلنا على TikTok", errName: "اكتب اسمك (حرفان على الأقل).", errEmail: "اكتب بريداً إلكترونياً صحيحاً، مثل name@example.com.", errPhone: "اكتب رقم جوال صحيحاً مع رمز الدولة، مثل ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩ أو ⁦+44\u00A07xxx\u00A0xxxxxx⁩.", errMany: "أرسلت طلبات كثيرة في وقت قصير. حاول بعد عشر دقائق، أو راسلنا على TikTok.", errSend: "لم يصل طلبك الآن. راسلنا على TikTok ونرد عليك." },
    en: { lineSale: "Leave your name and e-mail, and we write to you when sale opens.", lineTool: "Leave your name and e-mail, and we write to you to agree on your tool.", lineClosed: "Leave your name and e-mail, and we write to you when the tool opens.", title: "Ask us to contact you", line: "Leave your name and e-mail, and we write to you to set the product up.", name: "Name", email: "E-mail address", emailHint: "We answer you there.", phone: "Mobile number", phoneHint: "With the country code, for example +966 5x xxx xxxx", message: "What do you want to get done?", send: "Send the request", sending: "Sending...", done: "Your request arrived. We answer within one business day, to the e-mail address you gave. If you do not see our answer, look in your spam folder.", doneLater: "Your request arrived. We write to your e-mail when it opens.", or: "Or message us on TikTok", errName: "Enter your name (at least two letters).", errEmail: "Enter a valid e-mail address, for example name@example.com.", errPhone: "Enter a valid mobile number with its country code, such as +966\u00A05x\u00A0xxx\u00A0xxxx or +44\u00A07xxx\u00A0xxxxxx.", errMany: "Too many requests in a short time. Try again in ten minutes, or message us on TikTok.", errSend: "Your request did not go through just now. Message us on TikTok and we will reply." },
    ur: { lineSale: "اپنا نام اور ای میل چھوڑیں، فروخت شروع ہونے پر ہم آپ کو ای میل کریں گے۔", lineTool: "اپنا نام اور ای میل چھوڑیں، ہم آپ کے ٹول پر بات طے کرنے کے لیے ای میل کریں گے۔", lineClosed: "اپنا نام اور ای میل چھوڑیں، ٹول کھلنے پر ہم آپ کو ای میل کریں گے۔", title: "رابطے کی درخواست کریں", line: "اپنا نام اور ای میل چھوڑیں، ہم پروڈکٹ فعال کرنے کے لیے آپ کو ای میل کریں گے۔", name: "نام", email: "ای میل", emailHint: "ہم یہیں جواب دیتے ہیں۔", phone: "موبائل نمبر", phoneHint: "ملک کے کوڈ کے ساتھ، مثلاً ⁦+966 5x xxx xxxx⁩", message: "آپ کیا کرنا چاہتے ہیں؟", send: "درخواست بھیجیں", sending: "بھیجی جا رہی ہے...", done: "آپ کی درخواست پہنچ گئی۔ ہم ایک کاروباری دن میں آپ کی دی ہوئی ای میل پر جواب دیتے ہیں۔ جواب نظر نہ آئے تو اسپام فولڈر دیکھیں۔", doneLater: "آپ کی درخواست پہنچ گئی۔ کھلنے پر ہم آپ کو ای میل کریں گے۔", or: "یا TikTok پر پیغام بھیجیں", errName: "اپنا نام لکھیں (کم از کم دو حروف)۔", errEmail: "درست ای میل لکھیں، مثلاً name@example.com۔", errPhone: "ملک کے کوڈ کے ساتھ درست موبائل نمبر لکھیں، جیسے ⁦+966\u00A05x\u00A0xxx\u00A0xxxx⁩ یا ⁦+44\u00A07xxx\u00A0xxxxxx⁩۔", errMany: "کم وقت میں بہت زیادہ درخواستیں۔ دس منٹ بعد کوشش کریں یا TikTok پر پیغام بھیجیں۔", errSend: "آپ کی درخواست ابھی نہیں پہنچی۔ TikTok پر پیغام بھیجیں۔" },
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  // `initialMessage`: what the visitor typed in the store's search when nothing was found, so «اطلب أداتك» opens with it already written
  const [message, setMessage] = useState(initialMessage ?? "");
  const [website, setWebsite] = useState("");
  // the keys of the errors, not their words: an error shown before a language switch reads in the new language after it (language check 2026-12-23)
  const [errors, setErrors] = useState<{ name?: "errName"; email?: "errEmail"; phone?: "errPhone" }>({});
  const form = useFirstMissing(errors);
  const lead = trpc.storeCommerce.lead.useMutation();
  const digits = latinDigits(phone).replace(/[\s()+-]/g, "");
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = { name: name.trim().length < 2 ? ("errName" as const) : undefined, email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? undefined : ("errEmail" as const), phone: !phone.trim() || /^\d{8,15}$/.test(digits) ? undefined : ("errPhone" as const) };
    setErrors(next);
    if (next.name || next.email || next.phone) return;
    lead.mutate({ name: name.trim(), email: email.trim(), ...(phone.trim() ? { phone: latinDigits(phone).trim() } : {}), product, message: message.trim(), language: language === "en" || language === "ur" ? language : "ar", page: /^\/[A-Za-z0-9/_-]*$/.test(location) ? location.slice(0, 200) : undefined, website });
  };
  const failure = lead.error ? (lead.error.message.includes("TOO_MANY") ? t.errMany : lead.error.message.includes("BAD_PHONE") ? t.errPhone : /email/i.test(lead.error.message) ? t.errEmail : t.errSend) : null;
  // both accounts, as beside the order form: whoever came from Instagram finds us there too (critic, 2027-01-01)
  const accounts = <><a className="sl-btn sl-btn-ghost" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.or} {STORE_CONTACT.inText}</bdi></a><a className="sl-btn sl-btn-ghost" href={STORE_INSTAGRAM.url} target="_blank" rel="noopener noreferrer" data-cta="contact-instagram"><bdi>{STORE_INSTAGRAM.name} {STORE_INSTAGRAM.inText}</bdi></a></>;
  return (
    <div className="sl-lead-form" data-lead-form={product} data-compact={compact ? "" : undefined} data-bare={bare ? "" : undefined}>
      <Heading className="sl-lead-title">{t.title}</Heading>
      <p className="sl-lead-line">{says ?? (saleClosed ? t.lineSale : closed ? t.lineClosed : forTool ? t.lineTool : t.line)}</p>
      {lead.isSuccess ? (
        <><p role="status" className="sl-lead-done" data-lead="sent">{closed || saleClosed ? t.doneLater : t.done}</p><LeadNumber answer={lead.data} /><div className="sl-ctas">{accounts}</div></>
      ) : (
        <form ref={form} noValidate onSubmit={submit} className="sl-lead-fields">
          <Field label={t.name} required error={errors.name ? t[errors.name] : undefined}>{props => <TextInput {...props} autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} />}</Field>
          <Field label={t.email} hint={t.emailHint} required error={errors.email ? t[errors.email] : undefined}>{props => <TextInput {...props} type="email" inputMode="email" autoComplete="email" dir="ltr" maxLength={200} value={email} onChange={event => setEmail(event.target.value)} />}</Field>
          <Field label={t.phone} hint={t.phoneHint} optional error={errors.phone ? t[errors.phone] : undefined}>{props => <TextInput {...props} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" maxLength={24} value={phone} onChange={event => setPhone(event.target.value)} />}</Field>
          {compact && initialMessage === undefined ? null : <Field label={t.message} optional>{props => <TextArea {...props} maxLength={500} rows={3} value={message} onChange={event => setMessage(event.target.value)} />}</Field>}
          {/* for bots only: hidden from people and from screen readers, never focused */}
          <div aria-hidden="true" className="sl-lead-trap"><input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={event => setWebsite(event.target.value)} /></div>
          {failure ? <p role="alert" className="sl-lead-error" data-lead="failed">{failure}</p> : null}
          <div className="sl-ctas"><button type="submit" className="sl-btn sl-btn-main" data-cta="lead-submit" disabled={lead.isPending}>{lead.isPending ? t.sending : t.send}</button>{accounts}</div>
          <FormPrivacyNote />
        </form>
      )}
    </div>
  );
}
