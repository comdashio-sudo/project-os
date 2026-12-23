import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { useLocation } from "wouter";

// A rating after a use (owner, 2026-12-23: «تقييم للخدمة وملاحظات من العميل على أي شيء لم يعجبه... بشكل سهل وسلس وسريع»). One tap on a star sends it; below
// five, quick reasons and an optional line can follow with one more tap. No sign-up. The server e-mails each rating to the owner with one searchable
// subject («تقييم داشيو»), and 3 or below also to the alert addresses, so the daily improvement routine reads them (server/storeLeads.ts submitRating).
type Reason = "slow" | "inaccurate" | "unclear" | "price" | "other";
const REASONS: Reason[] = ["slow", "inaccurate", "unclear", "price", "other"];

export function RatingBar({ product }: { product: string }) {
  const { language } = useLanguage();
  const [location] = useLocation();
  const t = pickLanguage(language, {
    ar: { ask: "كيف كانت تجربتك؟", star: (n: number) => `${n} من 5`, thanks: "شكراً، وصل تقييمك.", whatNot: "ما الذي لم يعجبك؟", reasons: { slow: "بطيء", inaccurate: "غير دقيق", unclear: "غير واضح", price: "السعر", other: "شيء آخر" }, note: "اكتب ملاحظتك (اختياري)", send: "أرسل الملاحظة", sent: "وصلت ملاحظتك، وستصل لفريق التطوير.", failed: "لم يصل التقييم الآن. حاول بعد قليل." },
    en: { ask: "How was it?", star: (n: number) => `${n} of 5`, thanks: "Thank you, your rating arrived.", whatNot: "What didn't you like?", reasons: { slow: "Slow", inaccurate: "Inaccurate", unclear: "Unclear", price: "Price", other: "Something else" }, note: "Write a note (optional)", send: "Send the note", sent: "Your note arrived and goes to the team that improves the product.", failed: "The rating did not go through just now. Try again in a moment." },
    ur: { ask: "آپ کا تجربہ کیسا رہا؟", star: (n: number) => `5 میں سے ${n}`, thanks: "شکریہ، آپ کی ریٹنگ پہنچ گئی۔", whatNot: "آپ کو کیا پسند نہیں آیا؟", reasons: { slow: "سست", inaccurate: "غلط", unclear: "غیر واضح", price: "قیمت", other: "کچھ اور" }, note: "اپنا نوٹ لکھیں (اختیاری)", send: "نوٹ بھیجیں", sent: "آپ کا نوٹ پہنچ گیا اور بہتری کی ٹیم تک جائے گا۔", failed: "ریٹنگ ابھی نہیں پہنچی۔ تھوڑی دیر بعد کوشش کریں۔" },
  });
  const rate = trpc.storeCommerce.rate.useMutation();
  const [stars, setStars] = useState(0);
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [note, setNote] = useState("");
  const [noteSent, setNoteSent] = useState(false);
  const lang = language === "en" || language === "ur" ? language : "ar";
  const page = /^\/[A-Za-z0-9/_-]*$/.test(location) ? location.slice(0, 200) : undefined;
  const pick = (value: number) => { setStars(value); rate.mutate({ product, stars: value, page, language: lang }); };
  const sendNote = () => rate.mutate({ product, stars, reasons, note: note.trim(), page, language: lang }, { onSuccess: () => setNoteSent(true) });
  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4" aria-label={t.ask} data-rating={product}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">{t.ask}</h2>
        <div className="flex gap-1" role="radiogroup" aria-label={t.ask}>
          {[1, 2, 3, 4, 5].map(value => (
            <button key={value} type="button" role="radio" aria-checked={stars === value} aria-label={t.star(value)} data-star={value} disabled={rate.isPending || noteSent}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-xl transition-colors hover:border-primary aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground"
              onClick={() => pick(value)}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill={value <= stars ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
            </button>
          ))}
        </div>
      </div>
      {rate.isError ? <p role="alert" className="text-sm text-destructive" data-rating-state="failed">{t.failed}</p> : null}
      {stars && !rate.isError ? <p role="status" className="text-sm text-muted-foreground" data-rating-state="sent">{noteSent ? t.sent : t.thanks}</p> : null}
      {stars > 0 && stars < 5 && !noteSent ? (
        <div className="flex flex-col gap-2" data-rating-reasons>
          <p className="text-sm font-medium">{t.whatNot}</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map(reason => (
              <button key={reason} type="button" aria-pressed={reasons.includes(reason)} data-reason={reason}
                className="min-h-10 rounded-full border border-border px-3 text-sm transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => setReasons(current => current.includes(reason) ? current.filter(item => item !== reason) : [...current, reason])}>{t.reasons[reason]}</button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm">{t.note}<textarea className="min-h-20 rounded-[var(--radius)] border border-input bg-card px-3 py-2 text-sm" maxLength={500} value={note} onChange={event => setNote(event.target.value)} /></label>
          <button type="button" className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={rate.isPending || (!reasons.length && !note.trim())} data-cta="rating-note" onClick={sendNote}>{t.send}</button>
        </div>
      ) : null}
    </section>
  );
}
